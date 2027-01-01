-- Until now 200 submissions or reports an hour, from anybody, closed the form for
-- everybody. Each connection now has its own limit, so one abuser stops only themself.
--
-- The limits are kept here so they survive a restart and hold with several servers.
-- No address is stored: only a fingerprint made with a secret that changes daily and
-- is then deleted, so old fingerprints cannot be turned back into addresses.
--
-- No data is changed or deleted. report_listing gains a parameter, which PostgreSQL
-- allows only by dropping and creating it again, in this one transaction.
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.visitor_secrets (
  day date primary key,
  secret bytea not null
);
create table private.visitor_counts (
  action text not null,
  visitor text not null,
  since timestamptz not null,
  hits integer not null default 1,
  primary key (action, visitor, since)
);
alter table private.visitor_secrets enable row level security;
alter table private.visitor_counts enable row level security;
revoke all on private.visitor_secrets, private.visitor_counts from public, anon, authenticated;

-- Adds one and returns the new total. Rows are locked, so a burst cannot slip past.
create function private.hit(p_action text, p_visitor text, p_since timestamptz) returns integer
language sql volatile set search_path = private as $$
  insert into visitor_counts (action, visitor, since) values (p_action, p_visitor, p_since)
  on conflict (action, visitor, since) do update set hits = visitor_counts.hits + 1
  returning hits
$$;

/*
  Counts this request and stops it if the connection has used up its share.
  A refused request raises an error, which also undoes its own count.
  Many phones in Tanzania share one address, so the limits are generous.
  An IPv6 customer owns a whole /64, so that is counted as one connection, and
  the /48 around it gets five times as much. A missing address means the server
  could not tell visitors apart: those share the old limit of 200 an hour.
*/
create function private.count_visitor(p_action text, p_ip inet, p_hour integer, p_day integer) returns void
language plpgsql volatile set search_path = public, private, extensions as $$
declare
  hour_start timestamptz := date_trunc('hour', now());
  day_start timestamptz := today()::timestamp at time zone 'Africa/Dar_es_Salaam';
  key bytea;
  who text;
begin
  insert into visitor_secrets (day, secret) values (today(), gen_random_bytes(32)) on conflict do nothing;
  if found then -- first request of the day: forget the past
    delete from visitor_secrets where day < today();
    delete from visitor_counts where since < day_start;
  end if;

  if hit(p_action, 'everybody', hour_start) > 2000 then raise exception 'TOO_MANY_TOTAL'; end if;
  if p_ip is null then
    if hit(p_action, 'unknown', hour_start) > 200 then raise exception 'TOO_MANY_TOTAL'; end if;
    return;
  end if;

  select secret into key from visitor_secrets where day = today();
  who := encode(sha256(key || convert_to(host(network(set_masklen(p_ip, case family(p_ip) when 6 then 64 else 32 end))), 'UTF8')), 'hex');
  if hit(p_action, who, hour_start) > p_hour or hit(p_action, who || ' day', day_start) > p_day then
    raise exception 'TOO_MANY_CONNECTION';
  end if;
  if family(p_ip) = 6 then
    who := encode(sha256(key || convert_to(network(set_masklen(p_ip, 48))::text, 'UTF8')), 'hex');
    if hit(p_action, who, hour_start) > p_hour * 5 then raise exception 'TOO_MANY_CONNECTION'; end if;
  end if;
end $$;
revoke execute on all functions in schema private from public, anon, authenticated;

-- The same as before, except for the limits. The website adds "visitor" itself.
create or replace function public.submit_listing(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare key uuid := (p ->> 'request_key')::uuid; ref text; twin uuid; new_id uuid;
begin
  -- A second tap on a slow connection returns the first answer.
  select reference into ref from submissions where request_key = key;
  if ref is not null then return ref; end if;

  if (select count(*) from submissions where submitter_phone = p ->> 'submitter_phone' and created_at > now() - interval '1 day') >= 10 then
    raise exception 'TOO_MANY';
  end if;
  perform private.count_visitor('submit', (p ->> 'visitor')::inet, 20, 60);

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

drop function public.report_listing(text, text, text);
create function public.report_listing(p_slug text, p_reason text, p_details text default null, p_visitor text default null) returns void
language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  select id into target from listings l where slug = p_slug and is_live(l);
  if target is null then raise exception 'NOT_FOUND'; end if;
  if (select count(*) from reports where listing_id = target and resolved_at is null) >= 20 then
    raise exception 'TOO_MANY';
  end if;
  perform private.count_visitor('report', p_visitor::inet, 20, 60);
  insert into reports (listing_id, reason, details) values (target, p_reason, nullif(btrim(p_details), ''));
end $$;
revoke execute on function public.report_listing(text, text, text, text) from public;
grant execute on function public.report_listing(text, text, text, text) to anon, authenticated;

commit;
