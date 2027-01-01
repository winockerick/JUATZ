import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { after, before, test } from "node:test";
import { startSite } from "./start.mjs";

const PASSWORD = "only-for-this-test-3f9a";
let site;
before(async () => { site = await startSite({ port: 5340, env: { STAGING_PASSWORD: PASSWORD } }); });
after(() => site?.stop());

test("the built test site is private, and works with the password", async () => {
  assert.equal((await site.get("/")).status, 401);
  assert.equal((await site.get("/health/database")).status, 200);
  const res = await site.get("/listing/serengeti-national-park", { headers: { Authorization: `Basic ${Buffer.from(`team:${PASSWORD}`).toString("base64")}` } });
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Serengeti/);
  const check = (password) => spawnSync(process.execPath, ["scripts/check-site.mjs", site.url], { encoding: "utf8", env: { ...process.env, STAGING_PASSWORD: password } });
  assert.equal(check(PASSWORD).status, 0);
  assert.equal(check("").status, 1);
  assert.ok(!site.log().includes(PASSWORD), "the password is never written in the log");
});
