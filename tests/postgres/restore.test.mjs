// A real backup and a real restore, on a real PostgreSQL server that exists only for
// this test: own folder, own port, deleted afterwards. npm run test:restore
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { promisify } from "node:util";
import { migrationFiles, SUPABASE_BASE } from "../../scripts/local-db.mjs";
import { tool } from "../../scripts/postgres.mjs";

const run = promisify(execFile);
const WINDOWS = "C:/Program Files/PostgreSQL";
if (!process.env.PG_BIN && existsSync(WINDOWS)) process.env.PG_BIN = `${WINDOWS}/${readdirSync(WINDOWS).filter((d) => existsSync(`${WINDOWS}/${d}/bin/initdb.exe`)).sort((a, b) => b - a)[0]}/bin`;
const bin = (name) => (process.env.PG_BIN ? join(process.env.PG_BIN, name) : name);
const found = await run(bin("initdb"), ["--version"]).then(() => true, () => false);
const skip = found ? false : "PostgreSQL is not installed here";

const PORT = "54329";
let home;
const env = (db) => ({ PGHOST: "127.0.0.1", PGPORT: PORT, PGUSER: "postgres", PGDATABASE: db, PGPASSWORD: "", PGSSLMODE: "disable", PGOPTIONS: "" });
const sql = async (db, text) => String(await tool("psql", ["-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-f", "-"], env(db), text)).trim();
const address = (db) => `postgresql://postgres@127.0.0.1:${PORT}/${db}?sslmode=disable`;
const read = (file) => readFile(new URL(`../../supabase/${file}`, import.meta.url), "utf8");
const script = (name, args, more) => run(process.execPath, [`scripts/${name}.mjs`, ...args], { env: { ...process.env, ...more } });
const migrate = async (db) => { for (const f of await migrationFiles()) await sql(db, await read(`migrations/${f}`)); };
const submit = (ip, n) => `set role anon; select public.submit_listing(jsonb_build_object('request_key', gen_random_uuid(), 'visitor', '${ip}', 'category_slug', 'food-drink',
  'name', 'Mkahawa wa Ng''ambo ${n}', 'description', E'Line one\\nline two\\twith a tab, \\\\ and "quotes" – é', 'region_slug', 'arusha', 'website', 'https://example.test', 'source', 'owner',
  'submitter_name', 'Tester', 'submitter_phone', '2557${String(n).padStart(8, "0")}'));`;

before(async () => {
  if (skip) return;
  home = await mkdtemp(join(tmpdir(), "juatz-restore-"));
  await run(bin("initdb"), ["-D", join(home, "data"), "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C", "--no-sync"]);
  spawn(bin("pg_ctl"), ["-D", join(home, "data"), "-o", `-p ${PORT} -c listen_addresses=127.0.0.1 -c fsync=off${process.platform === "win32" ? "" : ` -k ${home}`}`, "-l", join(home, "log"), "start"], { stdio: "ignore" });
  for (let i = 0; ; i++) { try { await sql("postgres", "select 1"); break; } catch (e) { if (i > 40) throw e; await new Promise((r) => setTimeout(r, 250)); } }
  await sql("postgres", `${SUPABASE_BASE}
    create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, identity_data jsonb not null,
      email text generated always as (lower(identity_data ->> 'email')) stored);`);
  for (const db of ["live", "fresh", "broken"]) await sql("postgres", `create database ${db} template postgres; alter database ${db} set search_path = public, extensions;`);
  await migrate("live");
  for (const f of ["seed.sql", "seed_places.sql"]) await sql("live", await read(f));
  await Promise.all([migrate("fresh"), migrate("broken")]);
});
after(async () => {
  if (!home) return;
  await run(bin("pg_ctl"), ["-D", join(home, "data"), "-m", "immediate", "-w", "stop"]).catch(() => undefined);
  await rm(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

test("30 requests at the same moment cannot pass the limit of 20", { skip }, async () => {
  const results = await Promise.allSettled(Array.from({ length: 30 }, (_, n) => sql("live", submit("41.59.9.9", n))));
  const refused = results.filter((r) => r.status === "rejected");
  assert.equal(refused.length, 10);
  for (const r of refused) assert.match(r.reason.message, /TOO_MANY_CONNECTION/);
  assert.match(await sql("live", submit("41.59.9.10", 99)), /^JTZ-/);
});

test("a backup restores completely into a new database", { skip }, async () => {
  await sql("live", `
    insert into auth.users (email) values ('boss@example.test');
    insert into auth.identities (user_id, identity_data) select id, '{"email":"Boss@example.test"}' from auth.users;
    update public.profiles set is_admin = true;
    update public.listings set verified_at = now(), verified_how = 'Called them', updated_at = '2026-01-02' where slug = 'serengeti-national-park';
    update public.listings set name = 'Renamed Afterwards' where slug = 'kilimanjaro-national-park';
    select public.report_listing('serengeti-national-park', 'other', 'Habari'); select public.track('serengeti-national-park', 'view'); select public.log_search('hotel', 3);`);
  const folder = join(home, "backups");
  await script("backup", [], { BACKUP_DATABASE_URL: address("live"), BACKUP_DIR: folder });
  const [file] = await readdir(folder);
  assert.match(file, /^juatz-.*\.sql\.gz$/);
  const { stdout } = await script("restore", [join(folder, file)], { RESTORE_DATABASE_URL: address("fresh") });
  assert.match(stdout, /Restored and counted 12 tables/);

  // Not only the counts: every value in every table.
  const tables = (await sql("live", "select oid::regclass from pg_class where relkind = 'r' and relnamespace in ('public'::regnamespace, 'auth'::regnamespace) order by 1::text")).split(/\r?\n/);
  assert.equal(tables.length, 12);
  for (const t of tables) {
    const all = `select coalesce(md5(string_agg(r, '|' order by r)), 'empty') from (select to_jsonb(x)::text r from ${t} x) y`;
    assert.equal(await sql("fresh", all), await sql("live", all), t);
  }
  assert.equal(await sql("fresh", "select public.health() ->> 'writable'"), "true");
  assert.match(await sql("fresh", "set role anon; select public.search_listings('wildlife')"), /Serengeti/);
  assert.match(await sql("fresh", submit("41.59.9.9", 200)), /^JTZ-/, "the restored site accepts new listings");
});

test("a restore never touches a database that already has data", { skip }, async () => {
  const [file] = await readdir(join(home, "backups"));
  const before = await sql("live", "select count(*) from public.listings");
  await assert.rejects(script("restore", [join(home, "backups", file)], { RESTORE_DATABASE_URL: address("live") }), /Nothing was changed/);
  assert.equal(await sql("live", "select count(*) from public.listings"), before);
});

test("a damaged backup leaves nothing behind", { skip }, async () => {
  const { gunzipSync, gzipSync } = await import("node:zlib");
  const [file] = await readdir(join(home, "backups"));
  const text = gunzipSync(await readFile(join(home, "backups", file))).toString();
  const bad = join(home, "bad.sql.gz");
  await writeFile(bad, gzipSync(`${text}\nselect * from no_such_table;\n`));
  await assert.rejects(script("restore", [bad], { RESTORE_DATABASE_URL: address("broken") }), /no_such_table/);
  assert.equal(await sql("broken", "select count(*) from public.sections"), "0");
});
