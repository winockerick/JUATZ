// Saves all Juatz data to one file: npm run backup
// Needs BACKUP_DATABASE_URL and BACKUP_DIR. Only reads the database.
// The file holds senders' names and phone numbers: keep it private and encrypted.
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { connection, countRows, tool } from "./postgres.mjs";

const { BACKUP_DATABASE_URL, BACKUP_DIR } = process.env;
if (!BACKUP_DIR) throw new Error("BACKUP_DIR is missing. Use a folder outside the project.");

// The tables' design is in supabase/migrations, so only the rows are saved. Logins come
// along because admin rights belong to them. Sending limits are left out: they are temporary.
const dump = await tool("pg_dump", ["--data-only", "--no-owner", "--no-privileges", "--table=auth.users", "--table=auth.identities", "--table=public.*"],
  connection(BACKUP_DATABASE_URL, "BACKUP_DATABASE_URL"));
const packed = gzipSync(dump);

// Read it back before calling it a backup.
const sql = gunzipSync(packed).toString("utf8");
const rows = countRows(sql);
if (!sql.includes("PostgreSQL database dump complete")) throw new Error("The backup is cut short.");
for (const needed of ["auth.users", "public.profiles", "public.sections", "public.categories", "public.regions"]) if (!rows[needed]) throw new Error(`The backup has no rows from ${needed}.`);
if (!("public.listings" in rows) || !("public.submissions" in rows)) throw new Error("The backup has no listings table.");

await mkdir(BACKUP_DIR, { recursive: true });
const file = join(BACKUP_DIR, `juatz-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.sql.gz`);
await writeFile(`${file}.part`, packed, { flag: "wx" });
await rename(`${file}.part`, file); // a half-written file never looks finished
console.log(`Saved ${file} (${Math.ceil(packed.length / 1024)} KB)`);
console.log(Object.entries(rows).map(([t, n]) => `  ${t}: ${n}`).join("\n"));
