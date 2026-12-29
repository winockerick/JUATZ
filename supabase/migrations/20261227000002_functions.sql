-- Everything the website can do. The list of grants is at the bottom.

create function public.today() returns date language sql stable
as $$ select (now() at time zone 'Africa/Dar_es_Salaam')::date $$;

-- Lower case words with single spaces, and a space at each end.
create function public.plain(p text) returns text language sql immutable
as $$ select ' ' || btrim(regexp_replace(lower(coalesce(p, '')), '[^[:alnum:]]+', ' ', 'g')) || ' ' $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from profiles where id = auth.uid() and is_admin) $$;

create function public.require_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
end $$;

create function public.add_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger add_profile after insert on auth.users for each row execute function public.add_profile();

create function public.prepare_listing() returns trigger
language plpgsql set search_path = public as $$
declare base text; n integer := 1;
begin
  new.search_doc := plain(concat_ws(' ', new.name, new.organisation, new.ward, new.district, new.address, new.description));
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  else
    base := coalesce(nullif(left(replace(btrim(plain(new.name)), ' ', '-'), 70), ''), 'listing');
    new.slug := base;
    while exists (select 1 from listings where slug = new.slug) loop
      n := n + 1;
      new.slug := base || '-' || n;
    end loop;
  end if;
  return new;
end $$;
create trigger prepare_listing before insert or update on public.listings
  for each row execute function public.prepare_listing();

create function public.is_live(l public.listings) returns boolean language sql stable set search_path = public
as $$ select l.status = 'published' and (l.expires_on is null or l.expires_on >= today()) $$;

create function public.card(l public.listings) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'slug', l.slug, 'name', l.name, 'summary', left(l.description, 180), 'organisation', l.organisation,
    'category', c.name, 'category_slug', c.slug, 'section', c.section_slug,
    'region', r.name, 'district', l.district, 'ward', l.ward, 'image_url', l.image_url,
    'whatsapp', l.whatsapp, 'phone', l.phone, 'expires_on', l.expires_on, 'verified', l.verified_at is not null)
  from categories c left join regions r on r.slug = l.region_slug
  where c.slug = l.category_slug
$$;

create function public.taxonomy() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'sections', (select jsonb_agg(jsonb_build_object('slug', slug, 'name', name, 'name_sw', name_sw, 'blurb', blurb) order by sort) from sections),
    'categories', (select jsonb_agg(jsonb_build_object('slug', slug, 'name', name, 'section', section_slug) order by sort, name) from categories),
    'regions', (select jsonb_agg(jsonb_build_object('slug', slug, 'name', name) order by name) from regions))
$$;

create function public.home() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'counts', (select coalesce(jsonb_object_agg(section_slug, n), '{}') from (
      select c.section_slug, count(*) n from listings l join categories c on c.slug = l.category_slug where is_live(l) group by 1) t),
    'latest', (select coalesce(jsonb_agg(card(l) order by l.created_at desc), '[]') from (
      select * from listings x where is_live(x) order by created_at desc limit 6) l))
$$;

/*
  Search. "Affordable hotels in Paje" becomes: place = Paje, words = {hotel}.
  Every word must be found in the listing, its category or its section. If
  nothing fits, the closest spellings are returned with exact = false.
  It reads every live listing, which is fast up to tens of thousands of rows.
*/
create function public.search_listings(
  p_q text default '', p_section text default null, p_category text default null, p_region text default null,
  p_limit integer default 20, p_offset integer default 0
) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  q text := plain(left(p_q, 200));
  place place_names;
  wanted text[];
  words text[];
  town text;
  found jsonb;
  is_exact boolean := true;
begin
  select * into place from place_names where q like '% ' || name || ' %' order by char_length(name) desc limit 1;
  if place.name is not null then
    q := replace(q, ' ' || place.name || ' ', '  ');
    if not place.is_region then town := place.name; end if;
  end if;
  wanted := case when p_region is not null then array[p_region] else place.region_slugs end;

  select coalesce(array_agg(distinct word), '{}') into words from (
    select case
      when w ~ '(ch|sh|x|ss)es$' then left(w, -2)
      when w ~ '[^aeiou]ies$' then left(w, -3) || 'y'
      when w ~ '[^s]s$' and char_length(w) > 3 then left(w, -1)
      else w end as word
    from regexp_split_to_table(btrim(q), ' +') w
    where w <> '' and w <> all (array[
      'a','an','the','in','at','on','of','for','to','and','or','near','nearby','me','my','i','is','are','with','around','find','where','need','want','looking',
      'best','good','top','cheap','affordable','tanzania','ya','za','wa','la','cha','vya','kwa','katika','na','ni','karibu','nami','nafuu','bora','nzuri','natafuta','nataka','wapi'])
  ) t;

  for pass in 1..2 loop
    with pool as (
      select l, l.search_doc as doc, plain(l.name) as title, plain(concat_ws(' ', c.name, c.keywords)) as cat,
             plain(concat_ws(' ', s.name, s.name_sw, s.keywords)) as sec
      from listings l join categories c on c.slug = l.category_slug join sections s on s.slug = c.section_slug
      where is_live(l)
        and (p_section is null or c.section_slug = p_section)
        and (p_category is null or c.slug = p_category)
        and (wanted is null or l.region_slug = any (wanted) or l.region_slug is null)
    ), scored as (
      select l, (
        select coalesce(sum(case
          when title like '% ' || w || '%' then 5
          when cat like '% ' || w || '%' then 3
          when doc like '% ' || w || '%' then 2
          when sec like '% ' || w || '%' then 1
          when pass = 2 then 2 * greatest(word_similarity(w, title), word_similarity(w, cat))
          else 0 end), 0) from unnest(words) w)
        + case when town is not null and doc like '% ' || town || ' %' then 8 else 0 end
        + case when wanted is not null and (l).region_slug is not null then 2 else 0 end
        + case when (l).verified_at is not null then 1.5 else 0 end as score
      from pool
      where case when pass = 1
        then not exists (select 1 from unnest(words) w where doc || cat || sec not like '% ' || w || '%')
        else exists (select 1 from unnest(words) w where doc || cat like '% ' || w || '%'
                     or (char_length(w) > 3 and greatest(word_similarity(w, title), word_similarity(w, cat)) >= 0.5))
        end
    )
    select jsonb_build_object('total', (select count(*) from scored), 'results', coalesce(jsonb_agg(card(l) order by score desc, (l).updated_at desc, (l).id), '[]'))
      into found
      from (select * from scored order by score desc, (l).updated_at desc, (l).id
            limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0)) page;
    exit when (found ->> 'total')::int > 0 or cardinality(words) = 0;
    is_exact := false;
  end loop;

  return found || jsonb_build_object('exact', is_exact, 'place', case when p_region is null then initcap(place.name) end);
end $$;

create function public.get_listing(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select card(l) || jsonb_build_object(
    'description', l.description, 'address', l.address, 'latitude', l.latitude, 'longitude', l.longitude,
    'email', l.email, 'website', l.website, 'image_credit', l.image_credit, 'opening_hours', l.opening_hours,
    'source', l.source, 'source_url', l.source_url, 'verified_at', l.verified_at, 'updated_at', l.updated_at,
    'related', (select coalesce(jsonb_agg(card(r)), '[]') from (
      select x.* from listings x where is_live(x) and x.id <> l.id and x.category_slug = l.category_slug
      order by (x.region_slug is not distinct from l.region_slug) desc, x.updated_at desc limit 3) r))
  from listings l where l.slug = p_slug and is_live(l)
$$;

create function public.sitemap() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug', slug, 'updated_at', updated_at)), '[]')
  from (select * from listings l where is_live(l) order by updated_at desc limit 45000) t
$$;

create function public.new_reference() returns text
language sql volatile set search_path = public, extensions as $$
  select 'JTZ-' || string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', get_byte(b, i) % 31 + 1, 1), '')
  from (select gen_random_bytes(8) b) r, generate_series(0, 7) i
$$;

create function public.submit_listing(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare key uuid := (p ->> 'request_key')::uuid; ref text; twin uuid; new_id uuid;
begin
  -- A second tap on a slow connection returns the first answer.
  select reference into ref from submissions where request_key = key;
  if ref is not null then return ref; end if;

  if (select count(*) from submissions where submitter_phone = p ->> 'submitter_phone' and created_at > now() - interval '1 day') >= 10
     or (select count(*) from submissions where created_at > now() - interval '1 hour') >= 200 then
    raise exception 'TOO_MANY';
  end if;

  select id into twin from listings
  where status in ('pending', 'published')
    and (phone = p ->> 'phone'
         or (plain(name) = plain(p ->> 'name') and region_slug is not distinct from p ->> 'region_slug'))
  order by status = 'published' desc, created_at limit 1;

  insert into listings (category_slug, name, description, organisation, region_slug, district, ward, address,
    phone, whatsapp, email, website, opening_hours, expires_on, source)
  values (p ->> 'category_slug', p ->> 'name', p ->> 'description', p ->> 'organisation', p ->> 'region_slug', p ->> 'district',
    p ->> 'ward', p ->> 'address', p ->> 'phone', p ->> 'whatsapp', p ->> 'email', p ->> 'website', p ->> 'opening_hours',
    (p ->> 'expires_on')::date, case when p ->> 'source' = 'owner' then 'owner'::listing_source else 'community' end)
  returning id into new_id;

  insert into submissions (listing_id, reference, request_key, submitter_name, submitter_phone, duplicate_of)
  values (new_id, new_reference(), key, p ->> 'submitter_name', p ->> 'submitter_phone', twin)
  returning reference into ref;
  return ref;
end $$;

create function public.report_listing(p_slug text, p_reason text, p_details text default null) returns void
language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  select id into target from listings l where slug = p_slug and is_live(l);
  if target is null then raise exception 'NOT_FOUND'; end if;
  if (select count(*) from reports where created_at > now() - interval '1 hour') >= 200
     or (select count(*) from reports where listing_id = target and resolved_at is null) >= 20 then
    raise exception 'TOO_MANY';
  end if;
  insert into reports (listing_id, reason, details) values (target, p_reason, nullif(btrim(p_details), ''));
end $$;

create function public.track(p_slug text, p_event text) returns void
language sql volatile security definer set search_path = public as $$
  insert into listing_stats (listing_id, day, event)
  select id, today(), p_event from listings l where slug = p_slug and is_live(l)
  on conflict (listing_id, day, event) do update set total = listing_stats.total + 1
$$;

create function public.log_search(p_q text, p_found integer) returns void
language sql volatile security definer set search_path = public as $$
  insert into search_stats (day, query, empty)
  select today(), q, (p_found = 0)::int from (select left(btrim(plain(p_q)), 80) q) t
  where q <> '' and q !~ '[0-9]{6}' -- never keep something that looks like a phone number
  on conflict (day, query) do update set searches = search_stats.searches + 1, empty = search_stats.empty + excluded.empty
$$;

-- ───────────── Admin ─────────────

create function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare week date := today() - 6;
begin
  perform require_admin();
  return jsonb_build_object(
    'pending', (select count(*) from listings where status = 'pending'),
    'live', (select count(*) from listings l where is_live(l)),
    'verified', (select count(*) from listings l where is_live(l) and verified_at is not null),
    'submitted_week', (select count(*) from submissions where created_at > now() - interval '7 days'),
    'views_week', (select coalesce(sum(total), 0) from listing_stats where day >= week and event = 'view'),
    'contacts_week', (select coalesce(sum(total), 0) from listing_stats where day >= week and event in ('whatsapp', 'call', 'email', 'website')),
    'searches_week', (select coalesce(sum(searches), 0) from search_stats where day >= week),
    'empty_week', (select coalesce(sum(empty), 0) from search_stats where day >= week),
    'missing', (select coalesce(jsonb_agg(t), '[]') from (
      select query, sum(empty)::int as times from search_stats where day >= today() - 29 group by query
      having sum(empty) > 0 order by 2 desc, 1 limit 10) t),
    'reports', (select coalesce(jsonb_agg(t), '[]') from (
      select r.id, r.reason, r.details, r.created_at, l.id as listing_id, l.name from reports r join listings l on l.id = r.listing_id
      where r.resolved_at is null order by r.created_at limit 50) t));
end $$;

create function public.admin_listings(p_status text, p_q text default '') returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin();
  return (select coalesce(jsonb_agg(t), '[]') from (
    select l.id, l.slug, l.name, l.status, l.source, l.verified_at, l.expires_on, l.expires_on < today() as expired, l.created_at,
           c.name as category, r.name as region, s.reference, d.name as duplicate_name, d.id as duplicate_id
    from listings l join categories c on c.slug = l.category_slug left join regions r on r.slug = l.region_slug
    left join submissions s on s.listing_id = l.id left join listings d on d.id = s.duplicate_of
    where l.status = p_status::listing_status
      and (btrim(plain(p_q)) = '' or l.search_doc like '%' || btrim(plain(p_q)) || '%' or s.reference = upper(btrim(p_q)))
    order by case when p_status = 'pending' then l.created_at end, l.updated_at desc limit 200) t);
end $$;

create function public.admin_listing(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin();
  return (select to_jsonb(l) - 'search_doc' || jsonb_build_object('submission', to_jsonb(s) - 'request_key', 'duplicate_name', d.name)
    from listings l left join submissions s on s.listing_id = l.id left join listings d on d.id = s.duplicate_of where l.id = p_id);
end $$;

create function public.admin_save_listing(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v listings; saved uuid;
begin
  perform require_admin();
  v := jsonb_populate_record(null::listings, p);
  if p_id is null then
    insert into listings (category_slug, name, description, organisation, region_slug, district, ward, address, latitude, longitude,
      phone, whatsapp, email, website, image_url, image_credit, opening_hours, expires_on, source_url, source)
    values (v.category_slug, v.name, v.description, v.organisation, v.region_slug, v.district, v.ward, v.address, v.latitude, v.longitude,
      v.phone, v.whatsapp, v.email, v.website, v.image_url, v.image_credit, v.opening_hours, v.expires_on, v.source_url, 'team')
    returning id into saved;
  else
    update listings set category_slug = v.category_slug, name = v.name, description = v.description, organisation = v.organisation,
      region_slug = v.region_slug, district = v.district, ward = v.ward, address = v.address, latitude = v.latitude, longitude = v.longitude,
      -- A changed number has not been checked, so the badge goes.
      verified_at = case when phone is not distinct from v.phone and whatsapp is not distinct from v.whatsapp then verified_at end,
      phone = v.phone, whatsapp = v.whatsapp, email = v.email, website = v.website, image_url = v.image_url, image_credit = v.image_credit,
      opening_hours = v.opening_hours, expires_on = v.expires_on, source_url = v.source_url
    where id = p_id returning id into saved;
    if saved is null then raise exception 'NOT_FOUND'; end if;
  end if;
  return saved;
end $$;

create function public.admin_set_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  -- Job scams are the biggest risk to trust: no closing date or source, no publishing.
  if p_status = 'published' and exists (
    select 1 from listings l join categories c on c.slug = l.category_slug
    where l.id = p_id and c.section_slug = 'opportunities' and (l.expires_on is null or coalesce(l.website, l.source_url) is null)) then
    raise exception 'NEEDS_SOURCE';
  end if;
  update listings set status = p_status::listing_status where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

create function public.admin_set_verified(p_id uuid, p_how text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  update listings set verified_how = nullif(btrim(p_how), ''), verified_at = case when btrim(coalesce(p_how, '')) <> '' then now() end where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

create function public.admin_resolve_report(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  update reports set resolved_at = now() where id = p_id;
end $$;

-- ───────────── Who may call what ─────────────
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.taxonomy(), public.home(), public.search_listings(text, text, text, text, integer, integer), public.get_listing(text),
  public.sitemap(), public.submit_listing(jsonb), public.report_listing(text, text, text), public.track(text, text),
  public.log_search(text, integer)
to anon, authenticated;
grant execute on function
  public.is_admin(), public.admin_overview(), public.admin_listings(text, text), public.admin_listing(uuid),
  public.admin_save_listing(uuid, jsonb), public.admin_set_status(uuid, text), public.admin_set_verified(uuid, text),
  public.admin_resolve_report(uuid)
to authenticated;
