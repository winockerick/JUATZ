// Shared by backup.mjs and restore.mjs: runs PostgreSQL's own tools.
import { spawn } from "node:child_process";
import { join } from "node:path";

/** Turns a connection address into settings, so the password never shows in the list of running programs. */
export function connection(address, name) {
  if (!address) throw new Error(`${name} is missing. See docs/BACKUP_AND_MONITORING.md.`);
  const url = new URL(address);
  return {
    PGHOST: url.hostname, PGPORT: url.port || "5432", PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: url.pathname.slice(1) || "postgres", PGSSLMODE: url.searchParams.get("sslmode") ?? "require", PGCONNECT_TIMEOUT: "20",
  };
}

/** Runs a tool and returns what it printed. Stops with an error if the tool fails. */
export function tool(name, args, env, input = "") {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.PG_BIN ? join(process.env.PG_BIN, name) : name, args, { env: { ...process.env, ...env, PGCLIENTENCODING: "UTF8" } });
    const out = [];
    let problems = "";
    child.stdout.on("data", (d) => out.push(d));
    child.stderr.on("data", (d) => { problems += d; });
    child.stdin.on("error", () => undefined); // the exit code tells the story
    child.on("error", (e) => reject(e.code === "ENOENT" ? new Error(`${name} was not found. Install the PostgreSQL client tools, or set PG_BIN to their folder.`) : e));
    child.on("close", (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`${name} failed:\n${problems}`))));
    child.stdin.end(input);
  });
}

/** Rows per table inside a backup, counted from the backup itself. */
export function countRows(sql) {
  const rows = {};
  let table = null;
  for (const line of sql.split("\n")) {
    if (table) { if (line.replace("\r", "") === "\\.") table = null; else rows[table]++; continue; }
    const start = line.match(/^COPY (\S+) \(.*\) FROM stdin;\r?$/);
    if (start) rows[(table = start[1])] = 0;
  }
  return rows;
}
