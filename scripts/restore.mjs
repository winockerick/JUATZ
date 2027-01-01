// Puts a backup into a NEW, EMPTY database: npm run restore -- file.sql.gz
// Needs RESTORE_DATABASE_URL. Run every file in supabase/migrations there first, and no seed file.
// It refuses a database that already holds data, so it cannot overwrite the live one.
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { connection, countRows, tool } from "./postgres.mjs";

const file = process.argv[2];
if (!file) throw new Error("Name the backup file: npm run restore -- file.sql.gz");
const target = connection(process.env.RESTORE_DATABASE_URL, "RESTORE_DATABASE_URL");
const sql = gunzipSync(await readFile(file)).toString("utf8");
const expected = countRows(sql);
const tables = Object.keys(expected);
if (!tables.includes("public.listings")) throw new Error("This is not a Juatz backup.");
if (!tables.every((t) => /^(public|auth)\.[a-z_]+$/.test(t))) throw new Error("This backup names an unexpected table.");

const psql = (input) => tool("psql", ["--no-psqlrc", "--quiet", "--tuples-only", "--no-align", "--set=ON_ERROR_STOP=1", "--single-transaction", "--file=-"], target, input);
const count = async () => JSON.parse(String(await psql(`select json_object_agg(t, n) from (${tables.map((t) => `select '${t}' t, count(*) n from ${t}`).join(" union all ")}) c;`)));

const full = Object.entries(await count()).filter(([, n]) => n > 0).map(([t]) => t);
if (full.length) throw new Error(`Nothing was changed. This database already has rows in: ${full.join(", ")}`);

// "replica" stops the triggers, which would otherwise give listings new addresses and dates.
// Everything happens in one transaction: it all arrives, or nothing does.
await psql(`set session_replication_role = replica;\n${sql}`);

const found = await count();
const wrong = tables.filter((t) => found[t] !== expected[t]);
if (wrong.length) throw new Error(`Row counts differ in: ${wrong.join(", ")}`);
console.log(`Restored and counted ${tables.length} tables.`);
console.log(tables.map((t) => `  ${t}: ${found[t]}`).join("\n"));
