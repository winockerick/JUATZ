// A real PostgreSQL running inside Node (PGlite), dressed up like Supabase:
// same roles, same auth.uid(), same permissive default grants. Used by the
// tests and by `npm run dev:local`. Never used in production.
import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const root = new URL("../supabase/", import.meta.url);

export const SUPABASE_BASE = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema extensions;
  grant usage on schema auth, extensions to anon, authenticated, service_role;
  create extension pg_trgm with schema extensions;
  create extension pgcrypto with schema extensions;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid $$;
  create function auth.role() returns text language sql stable as
    $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role' $$;
  grant execute on all functions in schema auth to anon, authenticated, service_role;
  alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges for role postgres in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated, service_role;
  alter database postgres set search_path = public, extensions;
  set search_path = public, extensions;
`;

export const migrationFiles = async () => (await readdir(new URL("migrations/", root))).sort();
async function migrate(db, { from = 0, to } = {}) {
  for (const file of (await migrationFiles()).slice(from, to)) await db.exec(await readFile(new URL(`migrations/${file}`, root), "utf8"));
}

export async function createLocalDb({ migrations, seeds = ["seed.sql", "seed_places.sql"] } = {}) {
  const db = await PGlite.create({ extensions: { pg_trgm, pgcrypto } });
  await db.exec(SUPABASE_BASE);
  db.migrate = (range) => migrate(db, range);
  await db.migrate({ to: migrations });
  for (const file of seeds) await db.exec(await readFile(new URL(file, root), "utf8"));
  return db;
}

/** Runs work exactly as a browser visitor (user = null) or a signed-in person would. */
export function as(db, user, work) {
  const role = user ? "authenticated" : "anon";
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role, sub: user ?? undefined })]);
    await tx.exec(`set local role ${role}`);
    return work(tx);
  });
}

export async function addUser(db, email, { admin = false } = {}) {
  const { rows } = await db.query("insert into auth.users (email) values ($1) returning id", [email]);
  if (admin) await db.query("update public.profiles set is_admin = true where id = $1", [rows[0].id]);
  return rows[0].id;
}
