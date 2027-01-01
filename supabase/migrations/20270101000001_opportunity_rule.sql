-- Job scams are the biggest risk to trust. Until now only admin_set_status
-- asked for a closing date and a source, so a live business could be edited
-- into a job without them. The rule now belongs to the table, so it covers
-- creating, editing and publishing, whichever function does the writing.
-- Adds a rule only: no row is changed or deleted.

create function public.check_opportunity() returns trigger
language plpgsql set search_path = public as $$
begin
  -- Rejecting or archiving a bad one must always be possible.
  if new.status in ('pending', 'published')
     and (new.expires_on is null or coalesce(new.website, new.source_url) is null)
     and exists (select 1 from categories where slug = new.category_slug and section_slug = 'opportunities') then
    raise exception 'NEEDS_SOURCE';
  end if;
  return new;
end $$;
revoke execute on function public.check_opportunity() from public, anon, authenticated;

create trigger check_opportunity
  before insert or update of status, category_slug, expires_on, website, source_url on public.listings
  for each row execute function public.check_opportunity();

-- Tells whoever runs this if older rows already break the rule. It does not touch them.
do $$
declare n integer;
begin
  select count(*) into n from public.listings l join public.categories c on c.slug = l.category_slug
  where c.section_slug = 'opportunities' and l.status = 'published'
    and (l.expires_on is null or coalesce(l.website, l.source_url) is null);
  if n > 0 then raise warning '% published opportunities have no closing date or source. Complete or archive them.', n; end if;
end $$;
