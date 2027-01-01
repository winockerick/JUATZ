import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { addUser, as, createLocalDb } from "../scripts/local-db.mjs";
import { visitorIp } from "../server/visitor.mjs";
import { makeSeal, checkSeal } from "../app/lib/form-seal.server.ts";
import { caller, sample } from "./helpers.mjs";

let db, call, admin, phone = 255_710_000_000;
const send = (visitor, over) => call(null, "submit_listing", { p: sample({ visitor, phone: null, submitter_phone: String(phone++), ...over }) });
const report = (p_visitor, p_slug = "stone-town-of-zanzibar") => call(null, "report_listing", { p_slug, p_reason: "other", p_visitor });
async function fill(n, visitor) { for (let i = 0; i < n; i++) await send(typeof visitor === "function" ? visitor(i) : visitor); }

before(async () => {
  db = await createLocalDb();
  admin = await addUser(db, "admin@example.test", { admin: true });
  call = caller(db);
});
beforeEach(() => db.exec("delete from private.visitor_counts; delete from reports"));

test("one abusive connection is stopped and everybody else carries on", async () => {
  await fill(20, "41.59.0.1");
  await assert.rejects(send("41.59.0.1"), /TOO_MANY_CONNECTION/);
  for (let i = 0; i < 100; i++) await assert.rejects(send("41.59.0.1"), /TOO_MANY_CONNECTION/);
  assert.match(await send("41.59.0.2"), /^JTZ-/, "100 refused attempts do not use up anybody's share");
});

test("more than 200 real people an hour can send listings", async () => {
  await fill(230, (i) => `41.60.${i}.1`);
});

test("the share comes back the next hour, up to 60 a day", async () => {
  const nextHour = () => db.exec("delete from private.visitor_counts where visitor not like '% day'") // only the day's total is left;
  for (let h = 0; h < 3; h++) { await fill(20, "41.59.0.3"); await nextHour(); }
  await assert.rejects(send("41.59.0.3"), /TOO_MANY_CONNECTION/);
});

test("mistakes and double taps do not use up the share", async () => {
  for (let i = 0; i < 25; i++) await assert.rejects(send("41.59.0.4", { description: "short" }), /check constraint/);
  const again = { request_key: crypto.randomUUID(), submitter_phone: "255711111111" };
  const ref = await send("41.59.0.4", again);
  for (let i = 0; i < 25; i++) assert.equal(await send("41.59.0.4", again), ref);
  await fill(19, "41.59.0.4");
});

test("IPv6 visitors cannot hop between addresses they own", async () => {
  await fill(20, (i) => `2001:db8:1:1::${i + 1}`);
  await assert.rejects(send("2001:db8:1:1::ffff"), /TOO_MANY_CONNECTION/);
  await fill(20, (i) => `2001:db8:1:2::${i + 1}`);
  await fill(60, (i) => `2001:db8:1:${i + 10}::1`);
  await assert.rejects(send("2001:db8:1:fff::1"), /TOO_MANY_CONNECTION/, "the /48 has a limit too");
  await send("2001:db8:2:1::1");
});

test("visitors without a known address share the old limit, and block nobody else", async () => {
  await fill(200, null);
  await assert.rejects(send(null), /TOO_MANY_TOTAL/);
  await send("41.59.0.5");
});

test("reports have their own limit for each connection", async () => {
  for (let i = 0; i < 19; i++) await report("41.59.0.6");
  await report("41.59.0.6", "serengeti-national-park");
  await assert.rejects(report("41.59.0.6", "serengeti-national-park"), /TOO_MANY_CONNECTION/);
  await report("41.59.0.7");
  await send("41.59.0.6");
});

test("no address is stored, and yesterday is forgotten", async () => {
  await send("41.59.77.88");
  const all = async () => JSON.stringify((await db.query("select * from private.visitor_counts")).rows) + JSON.stringify((await db.query("select to_jsonb(l) from listings l")).rows);
  assert.ok(!(await all()).includes("41.59.77.88"));
  await db.exec("update private.visitor_secrets set day = day - 1; update private.visitor_counts set since = since - interval '1 day'");
  await send("41.59.77.88");
  assert.equal((await db.query("select count(*)::int n from private.visitor_secrets")).rows[0].n, 1);
  assert.equal((await db.query("select count(*)::int n from private.visitor_counts where since < now() - interval '1 day'")).rows[0].n, 0);
});

test("visitors and members cannot reach or reset the counters", async () => {
  for (const who of [null, admin])
    for (const sql of ["select * from private.visitor_counts", "delete from private.visitor_counts", "select private.hit('submit', 'x', now())"])
      await assert.rejects(as(db, who, (tx) => tx.query(sql)), /permission denied/);
});

test("the address comes from the connection, never from a header a visitor can fake", () => {
  const req = (remoteAddress, headers = {}) => ({ socket: { remoteAddress }, headers });
  const fake = { "x-forwarded-for": "1.1.1.1", "x-real-ip": "1.1.1.1", "cf-connecting-ip": "1.1.1.1", "true-client-ip": "1.1.1.1", forwarded: "for=1.1.1.1" };
  assert.equal(visitorIp(req("41.59.0.1", fake)), "41.59.0.1");
  assert.equal(visitorIp(req("::ffff:41.59.0.1")), "41.59.0.1");
  // Behind a proxy that was not set up, everybody would look the same. Say "unknown" instead.
  for (const inside of ["10.0.0.5", "127.0.0.1", "::1", "192.168.1.4", "172.20.0.1", "100.64.0.1", "fd00::1", undefined]) assert.equal(visitorIp(req(inside, fake)), null);
});

test("one header is trusted only when the host is known to set it", () => {
  const read = (value) => visitorIp({ socket: { remoteAddress: "10.0.0.5" }, headers: { "cf-connecting-ip": value, "x-forwarded-for": "1.1.1.1" } }, "CF-Connecting-IP");
  assert.equal(read("41.59.0.9"), "41.59.0.9");
  assert.equal(read("2c0f:fe38::1"), "2c0f:fe38::1");
  for (const bad of [undefined, "", "1.1.1.1, 41.59.0.9", "not-an-ip", "10.0.0.1", "2c0f::1%x", "41.59.0.9'; --"]) assert.equal(read(bad), null);
});

test("the form must have been opened by somebody, and not a moment ago", () => {
  const now = Date.now();
  const { key, stamp } = makeSeal("server-only", crypto.randomUUID(), now);
  assert.equal(checkSeal("server-only", key, stamp, now + 500), "fast");
  assert.equal(checkSeal("server-only", key, stamp, now + 4000), "ok");
  assert.equal(checkSeal("server-only", key, stamp, now + 3 * 86_400_000), "ok", "a slow writer is never punished");
  assert.equal(checkSeal("server-only", crypto.randomUUID(), stamp, now + 4000), "bad", "one opening, one listing");
  for (const s of ["", "x", "1.2", `${now - 9000}.${stamp.split(".")[1]}`]) assert.equal(checkSeal("server-only", key, s, now + 4000), "bad");
  assert.equal(checkSeal("another", key, stamp, now + 4000), "bad");
});
