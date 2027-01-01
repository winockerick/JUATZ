import assert from "node:assert/strict";
import { before, test } from "node:test";
import { as, createLocalDb } from "../scripts/local-db.mjs";

const PUBLIC = ["get_listing", "health", "home", "log_search", "report_listing", "search_listings", "sitemap", "submit_listing", "taxonomy", "track"];
const ADMIN = ["admin_listing", "admin_listings", "admin_overview", "admin_resolve_report", "admin_save_listing", "admin_set_status", "admin_set_verified", "is_admin"];
const TABLE = ["select", "insert", "update", "delete", "truncate", "references", "trigger"];

let db;
const functionsOf = async (role) => (await db.query(`select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
  and has_function_privilege($1, oid, 'execute') order by 1`, [role])).rows.map((r) => r.proname);
const tableRights = async (role, name) => {
  const rights = [];
  for (const right of TABLE) if ((await db.query("select has_table_privilege($1, $2, $3) ok", [role, name, right])).rows[0].ok) rights.push(right);
  return rights;
};

before(async () => {
  db = await createLocalDb();
  // What a later migration might add, by somebody who forgets every rule.
  await db.exec(`
    create table public.future_table (id serial primary key, secret text);
    insert into public.future_table (secret) values ('private');
    create view public.future_view as select * from public.listings;
    create function public.future_function() returns text language sql security definer as $$ select secret from public.future_table $$;
    create table private.future_hidden (id integer);
    create function private.future_helper() returns integer language sql as $$ select 1 $$;`);
});

test("existing: visitors and members reach exactly the listed functions", async () => {
  assert.deepEqual(await functionsOf("anon"), PUBLIC);
  assert.deepEqual(await functionsOf("authenticated"), [...PUBLIC, ...ADMIN].sort());
});

test("existing: no table, view or sequence is open, and every table has row security", async () => {
  const { rows } = await db.query(`select oid::regclass::text as name, relkind, relrowsecurity from pg_class
    where relnamespace in ('public'::regnamespace, 'private'::regnamespace) and relkind in ('r', 'v', 'm', 'p') and relname not like 'future%'`);
  assert.equal(rows.length, 12);
  for (const t of rows) {
    assert.ok(t.relrowsecurity, t.name);
    for (const role of ["anon", "authenticated"]) assert.deepEqual(await tableRights(role, t.name), [], `${role} on ${t.name}`);
  }
});

test("future: a new table, view, sequence or function starts closed", async () => {
  for (const role of ["anon", "authenticated"]) {
    for (const t of ["public.future_table", "public.future_view", "private.future_hidden"]) assert.deepEqual(await tableRights(role, t), [], `${role} on ${t}`);
    assert.equal((await db.query("select has_sequence_privilege($1, 'public.future_table_id_seq', 'usage, select, update') ok", [role])).rows[0].ok, false);
    assert.equal((await db.query("select has_schema_privilege($1, 'public', 'create') ok", [role])).rows[0].ok, false);
  }
  for (const sql of ["select public.future_function()", "select * from public.future_table", "select * from public.future_view", "select private.future_helper()"])
    await assert.rejects(as(db, null, (tx) => tx.query(sql)), /permission denied/);
});

test("future: one grant line opens a new function, and only for who is named", async () => {
  await db.exec("grant execute on function public.future_function() to authenticated");
  assert.equal((await as(db, "00000000-0000-0000-0000-000000000001", (tx) => tx.query("select public.future_function() v"))).rows[0].v, "private");
  await assert.rejects(as(db, null, (tx) => tx.query("select public.future_function()")), /permission denied/);
});

test("Supabase's own service role keeps working, on old and new objects", async () => {
  for (const t of ["public.listings", "public.submissions", "public.future_table"]) assert.deepEqual(await tableRights("service_role", t), TABLE, t);
  const mine = await functionsOf("service_role");
  for (const f of ["submit_listing", "report_listing", "future_function"]) assert.ok(mine.includes(f), f);
  assert.ok((await db.query("select has_sequence_privilege('service_role', 'public.future_table_id_seq', 'usage') ok")).rows[0].ok);
});
