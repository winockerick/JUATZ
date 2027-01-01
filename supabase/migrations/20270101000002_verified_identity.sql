-- "Verified" means a person checked this name and these contacts. Until now only
-- a new phone or WhatsApp number removed the mark, so a checked listing could be
-- given another name, website or email and still look checked.
-- Adds a rule only: no row is changed or deleted.

create function public.check_verified() returns trigger
language plpgsql set search_path = public as $$
begin
  if (new.name, new.phone, new.whatsapp, new.website, new.email)
     is distinct from (old.name, old.phone, old.whatsapp, old.website, old.email) then
    new.verified_at := null;
    new.verified_how := null;
  end if;
  return new;
end $$;
revoke execute on function public.check_verified() from public, anon, authenticated;

create trigger check_verified before update on public.listings
  for each row execute function public.check_verified();
