import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { after, before, test } from "node:test";
import { startSite } from "./start.mjs";

let well, broken;
const check = (url) => spawnSync(process.execPath, ["scripts/check-site.mjs", url], { encoding: "utf8" });
before(async () => {
  [well, broken] = await Promise.all([
    startSite({ port: 5330 }),
    startSite({ port: 5331, script: ["server.mjs"], env: { SUPABASE_URL: "http://127.0.0.1:9", SUPABASE_ANON_KEY: "nothing-there", SITE_URL: "http://localhost:5331" } }),
  ]);
});
after(() => Promise.all([well?.stop(), broken?.stop()]));

test("a healthy site says so, to GET and HEAD", async () => {
  for (const path of ["/health", "/health/database"])
    for (const method of ["GET", "HEAD"]) {
      const res = await well.get(path, { method });
      assert.equal(res.status, 200, `${method} ${path}`);
      assert.equal(res.headers.get("cache-control"), "no-store");
    }
  const result = check(well.url);
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test("with the database gone the website stays up, and the monitor raises the alarm", async () => {
  assert.equal((await broken.get("/health")).status, 200);
  const res = await broken.get("/health/database");
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { status: "down" }, "no internal detail is shown");
  const result = check(broken.url);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /FAIL database/);
});
