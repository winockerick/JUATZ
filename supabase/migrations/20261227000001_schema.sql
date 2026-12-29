-- JUATZ tables. Browsers never touch these directly: every table is closed and
-- the website uses only the functions granted at the end of the next migration.

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create type public.listing_status as enum ('pending', 'published', 'rejected', 'archived');
create type public.listing_source as enum ('owner', 'community', 'team');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Sections and categories are rows, so new ones need no code.
create table public.sections (
  slug text primary key,
  name text not null,
  name_sw text not null,
  blurb text not null,
  keywords text not null default '',
  sort integer not null default 0
);

create table public.categories (
  slug text primary key,
  section_slug text not null references public.sections (slug),
  name text not null,
  keywords text not null default '',
  sort integer not null default 0
);

create table public.regions (
  slug text primary key,
  name text not null unique
);

-- Words people type for a place, in lower case: "dar", "zanzibar", "paje".
create table public.place_names (
  name text primary key check (name = lower(name)),
  region_slugs text[] not null,
  is_region boolean not null default false
);

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category_slug text not null references public.categories (slug),
  name text not null check (char_length(name) between 2 and 120),
  description text not null check (char_length(description) between 20 and 5000),
  organisation text check (char_length(organisation) <= 120),
  -- Empty region means all of Tanzania, or online.
  region_slug text references public.regions (slug),
  district text check (char_length(district) <= 80),
  ward text check (char_length(ward) <= 80),
  address text check (char_length(address) <= 200),
  latitude double precision check (latitude between -12 and 0),
  longitude double precision check (longitude between 29 and 41),
  phone text check (phone ~ '^[1-9][0-9]{8,14}$'),
  whatsapp text check (whatsapp ~ '^[1-9][0-9]{8,14}$'),
  email text check (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' and char_length(email) <= 200),
  website text check (website ~* '^https?://[^[:space:]]+$' and char_length(website) <= 500),
  image_url text check (image_url ~* '^https://[^[:space:]]+$' and char_length(image_url) <= 500),
  image_credit text check (char_length(image_credit) <= 200),
  opening_hours text check (char_length(opening_hours) <= 200),
  expires_on date,
  status public.listing_status not null default 'pending',
  source public.listing_source not null,
  source_url text check (source_url ~* '^https?://[^[:space:]]+$' and char_length(source_url) <= 500),
  verified_at timestamptz,
  verified_how text,
  search_doc text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null)),
  check (verified_at is null or char_length(verified_how) >= 5)
);
create index listings_browse_idx on public.listings (status, category_slug, region_slug);
create index listings_phone_idx on public.listings (phone);

-- Who sent it in. Kept apart so it can never appear on a public page.
create table public.submissions (
  listing_id uuid primary key references public.listings (id) on delete cascade,
  reference text not null unique,
  request_key uuid not null unique,
  submitter_name text not null check (char_length(submitter_name) between 2 and 100),
  submitter_phone text not null check (submitter_phone ~ '^[1-9][0-9]{8,14}$'),
  duplicate_of uuid references public.listings (id) on delete set null,
  created_at timestamptz not null default now()
);
create index submissions_phone_idx on public.submissions (submitter_phone, created_at);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  reason text not null check (reason in ('wrong_contact', 'closed', 'wrong_location', 'scam', 'duplicate', 'other')),
  details text check (char_length(details) <= 1000),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

-- Daily totals only: no visitor is identified and the tables stay small.
create table public.listing_stats (
  listing_id uuid not null references public.listings (id) on delete cascade,
  day date not null,
  event text not null check (event in ('view', 'whatsapp', 'call', 'email', 'website', 'directions', 'share', 'save')),
  total integer not null default 1,
  primary key (listing_id, day, event)
);

create table public.search_stats (
  day date not null,
  query text not null check (char_length(query) <= 80),
  searches integer not null default 1,
  empty integer not null default 0,
  primary key (day, query)
);

alter table public.profiles enable row level security;
alter table public.sections enable row level security;
alter table public.categories enable row level security;
alter table public.regions enable row level security;
alter table public.place_names enable row level security;
alter table public.listings enable row level security;
alter table public.submissions enable row level security;
alter table public.reports enable row level security;
alter table public.listing_stats enable row level security;
alter table public.search_stats enable row level security;
revoke all on all tables in schema public from anon, authenticated;
