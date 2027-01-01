import { randomUUID } from "node:crypto";
import { as } from "../scripts/local-db.mjs";

/** Calls a database function by name, as Supabase does. who = null is a visitor. */
export const caller = (db) => (who, fn, args = {}) =>
  as(db, who, async (tx) => {
    const names = Object.keys(args);
    const { rows } = await tx.query(`select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(", ")}) as out`, Object.values(args));
    return rows[0].out;
  });

export const sample = (over = {}) => ({
  category_slug: "food-drink", name: "Test Cafe", description: "A sample entry that exists only inside the tests.",
  region_slug: "arusha", phone: "255700000001", source: "owner", submitter_name: "Tester", submitter_phone: "255700000099", request_key: randomUUID(), ...over,
});
