import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, test } from "node:test";
import { addUser, as, createLocalDb } from "../scripts/local-db.mjs";

let db, admin, member;
const PUBLIC = ["get_listing", "health", "home", "log_search", "report_listing", "search_listings", "sitemap", "submit_listing", "taxonomy", "track"];

/** Calls a function by name like Supabase does. */
const call = (who, fn, args = {}) =>
  as(db, who, async (tx) => {
    const names = Object.keys(args);
    const { rows } = await tx.query(`select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(", ")}) as out`, Object.values(args));
    return rows[0].out;
  });
const search = (p_q, more = {}) => call(null, "search_listings", { p_q, ...more });
const names = async (q, more) => (await search(q, more)).results.map((r) => r.name);

const listing = (over = {}) => ({
  category_slug: "food-drink", name: "Test Cafe", description: "A sample entry that exists only inside the tests.",
  region_slug: "arusha", phone: "255700000001", source: "owner", submitter_name: "Tester", submitter_phone: "255700000099", request_key: randomUUID(), ...over,
});
async function publish(over) {
  const id = await call(admin, "admin_save_listing", { p_id: null, p: listing(over) });
  await call(admin, "admin_set_status", { p_id: id, p_status: "published" });
  return id;
}

before(async () => {
  db = await createLocalDb();
  admin = await addUser(db, "admin@example.test", { admin: true });
  member = await addUser(db, "member@example.test");
  const place = (name, category_slug, region_slug, over) => publish({ name, category_slug, region_slug, phone: null, ...over });
  await place("Blue Reef Rooms", "hotels-stays", "kusini-unguja", { ward: "Paje" });
  await place("Jambiani Rooms", "hotels-stays", "kusini-unguja", { ward: "Jambiani" });
  await place("Arusha Rooms", "hotels-stays", "arusha");
  await place("Mama Test Kitchen", "food-drink", "dar-es-salaam", { ward: "Sinza" });
  await place("Pixel Test Studio", "design-media", "arusha");
  await place("Test Wheels", "transport-rental", "dar-es-salaam");
  await place("Accounts Clerk", "jobs", null, { expires_on: "2999-01-01", website: "https://example.test/job" });
  await place("Old Job", "jobs", null, { expires_on: "2020-01-01", website: "https://example.test/old" });
});

test("visitors reach only the public functions, and no table", async () => {
  const { rows } = await db.query(`select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute') order by 1`);
  assert.deepEqual(rows.map((r) => r.proname), PUBLIC);
  for (const role of ["anon", "authenticated"]) {
    const { rows: open } = await db.query(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and has_table_privilege($1, oid, 'select, insert, update, delete')`, [role]);
    assert.deepEqual(open, []);
  }
});

test("admin functions refuse an ordinary member", async () => {
  await assert.rejects(call(member, "admin_overview"), /Admins only/);
  await assert.rejects(call(member, "admin_listings", { p_status: "pending" }), /Admins only/);
  await assert.rejects(call(member, "admin_listing", { p_id: randomUUID() }), /Admins only/);
  await assert.rejects(call(member, "admin_save_listing", { p_id: null, p: listing() }), /Admins only/);
  await assert.rejects(call(member, "admin_set_status", { p_id: randomUUID(), p_status: "published" }), /Admins only/);
  await assert.rejects(call(member, "admin_set_verified", { p_id: randomUUID(), p_how: "called them" }), /Admins only/);
  await assert.rejects(call(member, "admin_resolve_report", { p_id: randomUUID() }), /Admins only/);
  await assert.rejects(as(db, member, (tx) => tx.query("update profiles set is_admin = true")));
});

test("the example searches from the brief work", async () => {
  assert.deepEqual(await names("Hotels in Paje"), ["Blue Reef Rooms", "Jambiani Rooms"]);
  assert.deepEqual(await names("Affordable restaurants in Dar es Salaam"), ["Mama Test Kitchen"]);
  assert.deepEqual(await names("Graphic designers in Arusha"), ["Pixel Test Studio"]);
  assert.deepEqual(await names("Jobs in Tanzania"), ["Accounts Clerk"]);
  assert.deepEqual(await names("Tourist attractions in Zanzibar"), ["Stone Town of Zanzibar"]);
  assert.deepEqual(await names("Car rental services near me"), ["Test Wheels"]);
});

test("Swahili, plurals, spelling mistakes and filters work", async () => {
  assert.deepEqual(await names("mgahawa Sinza"), ["Mama Test Kitchen"]);
  assert.deepEqual(await names("nafasi za kazi"), ["Accounts Clerk"]);
  const typo = await search("restarant dar");
  assert.equal(typo.exact, false);
  assert.equal(typo.results[0].name, "Mama Test Kitchen");
  assert.deepEqual(await names("", { p_section: "opportunities" }), ["Accounts Clerk"]);
  assert.deepEqual(await names("hotel", { p_region: "arusha" }), ["Arusha Rooms"]);
  assert.equal((await search("zzqxv")).total, 0);
  assert.equal((await search("%_' ; drop table")).total, 0);
  const page = await search("", { p_limit: 2, p_offset: 2 });
  assert.equal(page.results.length, 2);
  assert.ok(page.total > 4);
});

test("a submission stays hidden until an admin publishes it", async () => {
  const p = listing({ name: "Hidden Cafe", phone: "255700000002" });
  const ref = await call(null, "submit_listing", { p });
  assert.match(ref, /^JTZ-[A-Z2-9]{8}$/);
  assert.equal(await call(null, "submit_listing", { p }), ref, "a double tap gives the same reference");
  assert.equal(await call(null, "get_listing", { p_slug: "hidden-cafe" }), null);
  assert.ok(!(await names("Hidden Cafe")).includes("Hidden Cafe"));
  const [row] = await call(admin, "admin_listings", { p_status: "pending", p_q: ref });
  await call(admin, "admin_set_status", { p_id: row.id, p_status: "published" });
  const live = await call(null, "get_listing", { p_slug: "hidden-cafe" });
  assert.equal(live.verified, false);
  assert.ok(!JSON.stringify(live).includes("255700000099"), "the sender's number stays private");
});

test("a submission cannot publish or verify itself", async () => {
  const ref = await call(null, "submit_listing", { p: listing({ name: "Sneaky Cafe", phone: "255700000003", submitter_phone: "255700000077", status: "published", verified_at: "2026-01-01", source: "team" }) });
  const [row] = await call(admin, "admin_listings", { p_status: "pending", p_q: ref });
  assert.equal(row.verified_at, null);
  assert.equal(row.source, "community");
});

test("duplicates are flagged and floods are stopped", async () => {
  const from = { submitter_phone: "255700000055" };
  await call(null, "submit_listing", { p: listing({ ...from, name: "Twin Shop", phone: "255711000001" }) });
  const ref = await call(null, "submit_listing", { p: listing({ ...from, name: "Another Name", phone: "255711000001" }) });
  const [row] = await call(admin, "admin_listings", { p_status: "pending", p_q: ref });
  assert.equal(row.duplicate_name, "Twin Shop");
  for (let i = 0; i < 8; i++) await call(null, "submit_listing", { p: listing({ ...from, name: `Shop ${i}`, phone: null }) });
  await assert.rejects(call(null, "submit_listing", { p: listing({ ...from, name: "One more" }) }), /TOO_MANY/);
});

test("bad data is refused by the database itself", async () => {
  for (const bad of [{ phone: "0712" }, { website: "javascript:alert(1)" }, { description: "short" }, { category_slug: "nope" }, { email: "x" }])
    await assert.rejects(call(null, "submit_listing", { p: listing({ ...bad, submitter_phone: "255700000044" }) }));
});

test("jobs need a closing date and a source, and leave when they expire", async () => {
  await assert.rejects(publish({ name: "Easy money", category_slug: "jobs" }), /NEEDS_SOURCE/);
  assert.equal(await call(null, "get_listing", { p_slug: "old-job" }), null);
});

test("changing a phone number removes the verified badge", async () => {
  const id = await publish({ name: "Badge Shop", phone: "255722000001" });
  await call(admin, "admin_set_verified", { p_id: id, p_how: "Called the owner" });
  assert.equal((await call(null, "get_listing", { p_slug: "badge-shop" })).verified, true);
  await call(admin, "admin_save_listing", { p_id: id, p: listing({ name: "Badge Shop", phone: "255722000002" }) });
  assert.equal((await call(null, "get_listing", { p_slug: "badge-shop" })).verified, false);
});

test("reports and numbers reach the admin", async () => {
  await call(null, "report_listing", { p_slug: "test-wheels", p_reason: "closed", p_details: "Gate locked" });
  await assert.rejects(call(null, "report_listing", { p_slug: "test-wheels", p_reason: "bogus" }));
  await call(null, "track", { p_slug: "test-wheels", p_event: "whatsapp" });
  await call(null, "track", { p_slug: "test-wheels", p_event: "whatsapp" });
  await call(null, "log_search", { p_q: "Dhow builders", p_found: 0 });
  await call(null, "log_search", { p_q: "0712345678", p_found: 0 });
  const view = await call(admin, "admin_overview");
  assert.equal(view.reports[0].name, "Test Wheels");
  assert.equal(view.contacts_week, 2);
  assert.deepEqual(view.missing, [{ query: "dhow builders", times: 1 }]);
  await call(admin, "admin_resolve_report", { p_id: view.reports[0].id });
  assert.equal((await call(admin, "admin_overview")).reports.length, 0);
});

test("seeds can run twice", async () => {
  const { readFile } = await import("node:fs/promises");
  const count = async () => (await db.query("select (select count(*) from listings)::int l, (select count(*) from categories)::int c")).rows[0];
  const first = await count();
  for (const f of ["seed.sql", "seed_places.sql"]) await db.exec(await readFile(new URL(`../supabase/${f}`, import.meta.url), "utf8"));
  assert.deepEqual(await count(), first);
});
