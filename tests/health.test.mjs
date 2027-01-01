import assert from "node:assert/strict";
import { before, test } from "node:test";
import { as, createLocalDb } from "../scripts/local-db.mjs";
import { countRows } from "../scripts/postgres.mjs";
import { caller } from "./helpers.mjs";

let db;
before(async () => { db = await createLocalDb(); });

test("a visitor can ask if the database is healthy, and learns nothing else", async () => {
  assert.deepEqual(await caller(db)(null, "health"), { readable: true, writable: true });
});
test("a read-only or empty database is not healthy", async () => {
  const { rows } = await as(db, null, async (tx) => {
    await tx.query("select set_config('default_transaction_read_only', 'on', true)");
    return tx.query("select public.health() h");
  });
  assert.equal(rows[0].h.writable, false);
  const empty = await createLocalDb({ seeds: [] });
  assert.equal((await caller(empty)(null, "health")).readable, false);
});
test("rows in a backup are counted from the backup itself", () => {
  const sql = "COPY public.a (id, t) FROM stdin;\n1\tx\n2\tCOPY public.b (id) FROM stdin;\n\\.\n\nCOPY public.c (id) FROM stdin;\n\\.\n";
  assert.deepEqual(countRows(sql), { "public.a": 2, "public.c": 0 });
});
