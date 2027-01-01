-- One cheap question for the monitoring: can the website reach its data, and can it save?
-- Supabase makes a database read-only when its disk is full. Visitors would still
-- see pages while every new listing was lost, so that counts as unhealthy.
-- "volatile" is on purpose: Supabase runs "stable" functions read-only.
create function public.health() returns jsonb
language sql volatile security definer set search_path = public as $$
  select jsonb_build_object(
    'readable', exists (select 1 from sections) and exists (select 1 from categories),
    'writable', current_setting('default_transaction_read_only') = 'off' and not pg_is_in_recovery())
$$;
grant execute on function public.health() to anon, authenticated;
