import assert from "node:assert/strict";
import { before, test } from "node:test";
import { addUser, createLocalDb } from "../scripts/local-db.mjs";
import { caller, sample } from "./helpers.mjs";

let db, admin, call;
const job = { category_slug: "jobs", expires_on: "2999-01-01", website: "https://example.test/job" };
const save = (p_id, over) => call(admin, "admin_save_listing", { p_id, p: sample(over) });
const status = (p_id, p_status) => call(admin, "admin_set_status", { p_id, p_status });
const row = (id) => call(admin, "admin_listing", { p_id: id });
async function publish(over) {
  const id = await save(null, over);
  await status(id, "published");
  return id;
}

before(async () => {
  db = await createLocalDb();
  admin = await addUser(db, "admin@example.test", { admin: true });
  call = caller(db);
});

// Problem 1: jobs without a closing date or a source
test("a live business cannot be edited into an opportunity with details missing", async () => {
  const id = await publish({ name: "Plain Shop" });
  for (const category_slug of ["jobs", "internships", "scholarships", "tenders", "funding"]) {
    await assert.rejects(save(id, { ...job, category_slug, expires_on: null }), /NEEDS_SOURCE/);
    await assert.rejects(save(id, { ...job, category_slug, website: null }), /NEEDS_SOURCE/);
  }
  assert.equal((await row(id)).category_slug, "food-drink", "the refused edit changed nothing");
  await save(id, { ...job, name: "Plain Shop" });
  assert.equal((await row(id)).category_slug, "jobs");
});

test("a live job cannot lose its closing date or its source", async () => {
  const id = await publish({ ...job, name: "Good Job" });
  await assert.rejects(save(id, { ...job, name: "Good Job", expires_on: null }), /NEEDS_SOURCE/);
  await assert.rejects(save(id, { ...job, name: "Good Job", website: null }), /NEEDS_SOURCE/);
  await save(id, { ...job, name: "Good Job", website: null, source_url: "https://example.test/notice" });
});

test("incomplete opportunities are refused when created, by visitors and by the team", async () => {
  await assert.rejects(save(null, { ...job, expires_on: null }), /NEEDS_SOURCE/);
  await assert.rejects(call(null, "submit_listing", { p: sample({ ...job, website: null }) }), /NEEDS_SOURCE/);
  assert.match(await call(null, "submit_listing", { p: sample({ ...job, name: "Sent Job" }) }), /^JTZ-/);
});

test("even a direct table change cannot put an incomplete job live", async () => {
  await assert.rejects(db.query(`insert into listings (category_slug, name, description, source, status)
    values ('jobs', 'Direct Job', 'Written straight into the table.', 'team', 'published')`), /NEEDS_SOURCE/);
});

test("old incomplete jobs can still be rejected or archived, but not published", async () => {
  const old = await createLocalDb({ migrations: 2 });
  const { rows } = await old.query(`insert into listings (category_slug, name, description, source, status)
    values ('jobs', 'Old Bad Job', 'Saved before the rule existed.', 'team', 'published') returning id`);
  await old.migrate({ from: 2 });
  const boss = await addUser(old, "boss@example.test", { admin: true });
  const set = (p_status) => caller(old)(boss, "admin_set_status", { p_id: rows[0].id, p_status });
  assert.equal((await old.query("select status from listings where id = $1", [rows[0].id])).rows[0].status, "published", "the migration changed no data");
  await set("archived");
  await assert.rejects(set("published"), /NEEDS_SOURCE/);
  await set("rejected");
});

// Problem 2: the Verified mark after a change of identity
const identity = { name: "Checked Shop", phone: "255722000001", whatsapp: "255722000002", website: "https://shop.example.test", email: "shop@example.test" };
async function verified(over) {
  const id = await publish({ ...identity, ...over });
  await call(admin, "admin_set_verified", { p_id: id, p_how: "Called the owner" });
  assert.ok((await row(id)).verified_at);
  return id;
}

test("changing who a listing is removes the verified mark", async () => {
  const changes = { name: "Another Shop", phone: "255733000001", whatsapp: "255733000002", website: "https://other.example.test", email: "other@example.test" };
  for (const [field, value] of Object.entries(changes))
    for (const next of field === "name" ? [value] : [value, null]) {
      const id = await verified();
      await save(id, { ...identity, [field]: next });
      const after = await row(id);
      assert.equal(after.verified_at, null, `${field} changed to ${next}`);
      assert.equal(after.verified_how, null);
      assert.equal(after.status, "published", "it stays live, only the mark goes");
    }
  const id = await verified({ email: null });
  await save(id, identity);
  assert.equal((await row(id)).verified_at, null, "a contact added later was never checked");
});

test("other edits keep the verified mark", async () => {
  const id = await verified();
  const before = (await row(id)).verified_at;
  await save(id, { ...identity, description: "A new description that is long enough.", address: "New Road 1", ward: "Sinza", district: "Ubungo", opening_hours: "8 to 5",
    image_url: "https://example.test/a.jpg", latitude: -6.8, longitude: 39.2 });
  await status(id, "archived");
  await status(id, "published");
  const after = await row(id);
  assert.equal(after.verified_at, before);
  assert.equal(after.verified_how, "Called the owner");
});

test("a listing can be verified again after the change", async () => {
  const id = await verified();
  await save(id, { ...identity, name: "New Name Shop" });
  await call(admin, "admin_set_verified", { p_id: id, p_how: "Visited the shop" });
  assert.equal((await row(id)).verified_how, "Visited the shop");
});
