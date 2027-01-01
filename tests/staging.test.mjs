import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createApp } from "../server/app.mjs";

const PASSWORD = "only-for-this-test-3f9a";
const open = [];
let closed, normal;
async function start(stagingPassword) {
  const server = createApp({ handler: () => (_req, res) => res.send("page"), clientDir: "public", stagingPassword, log: false }).listen(0);
  await new Promise((r) => server.once("listening", r));
  open.push(server);
  return (path, login, method = "GET") => fetch(`http://localhost:${server.address().port}${path}`, { method, headers: login === undefined ? {} : { Authorization: login } });
}
const basic = (text) => `Basic ${Buffer.from(text).toString("base64")}`;
before(async () => { [closed, normal] = await Promise.all([start(PASSWORD), start(undefined)]); });
after(() => open.forEach((s) => s.close()));

test("the test site shows nothing without the password: no page, file or form", async () => {
  for (const [path, method] of [["/"], ["/admin"], ["/favicon.svg"], ["/robots.txt"], ["/add", "POST"], ["/healthy"], ["/health/other"], ["//health"], ["/health/../admin"], ["/HEALTH/x"]]) {
    const res = await closed(path, undefined, method);
    assert.equal(res.status, 401, path);
    assert.match(res.headers.get("www-authenticate"), /^Basic /);
    assert.match(res.headers.get("content-security-policy"), /default-src 'none'/);
    assert.notEqual(await res.text(), "page");
  }
});

test("wrong and broken passwords are refused", async () => {
  for (const login of ["", "Basic", "Basic !!!", basic(""), basic("juatz"), basic("juatz:"), basic(`juatz:${PASSWORD}x`), basic(`${PASSWORD}:`), basic(`juatz:${PASSWORD.toUpperCase()}`), `Bearer ${PASSWORD}`])
    assert.equal((await closed("/", login)).status, 401, login);
});

test("the right password opens everything, and search engines are told to stay away", async () => {
  for (const path of ["/", "/favicon.svg"]) {
    const res = await closed(path, basic(`anything:${PASSWORD}`));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
  }
});

test("health checks answer without the password", async () => {
  for (const path of ["/health", "/health/database"]) assert.equal((await closed(path)).status, 200);
});

test("the live site is not affected", async () => {
  const res = await normal("/");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-robots-tag"), null);
  assert.equal(res.headers.get("www-authenticate"), null);
});

test("a short password is refused at the start", () => {
  const make = (stagingPassword) => () => createApp({ handler: () => () => undefined, clientDir: "public", stagingPassword });
  assert.throws(make("short"), /at least 16/);
  assert.throws(make("   "), /at least 16/);
  assert.doesNotThrow(make(""));
});
