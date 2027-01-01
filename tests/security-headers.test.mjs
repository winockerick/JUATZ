import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createApp } from "../server/app.mjs";

// Runs the app's own server with no hosting company involved.
const open = [];
async function start(https) {
  const handler = (context) => (req, res) => (req.path === "/crash" ? Promise.reject(new Error("x")).catch(() => res.status(500).send("x")) : res.send(context(req, res).nonce));
  const server = createApp({ handler, clientDir: "public", https, log: false }).listen(0);
  await new Promise((r) => server.once("listening", r));
  open.push(server);
  return (path) => fetch(`http://localhost:${server.address().port}${path}`);
}
let plain, live;
before(async () => { plain = await start(false); live = await start(true); });
after(() => open.forEach((s) => s.close()));

test("pages, files and errors all carry the security headers", async () => {
  for (const path of ["/", "/favicon.svg", "/crash"]) {
    const { headers } = await live(path);
    assert.match(headers.get("content-security-policy"), /default-src 'none'.*frame-ancestors 'none'/, path);
    assert.equal(headers.get("x-content-type-options"), "nosniff");
    assert.equal(headers.get("x-frame-options"), "DENY");
    assert.equal(headers.get("referrer-policy"), "strict-origin-when-cross-origin");
    assert.match(headers.get("permissions-policy"), /camera=\(\)/);
    assert.equal(headers.get("cross-origin-opener-policy"), "same-origin");
    assert.equal(headers.get("x-powered-by"), null);
  }
});

test("the policy has no unsafe exception, and a new nonce every time", async () => {
  const seen = new Set();
  for (let i = 0; i < 5; i++) {
    const res = await live("/");
    const policy = res.headers.get("content-security-policy"), nonce = await res.text();
    assert.ok(policy.includes(`'nonce-${nonce}'`));
    assert.doesNotMatch(policy, /unsafe|\*|script-src[^;]*(http|data:)/);
    seen.add(nonce);
  }
  assert.equal(seen.size, 5);
});

test("HSTS is sent only when the site has an https address", async () => {
  assert.match((await live("/")).headers.get("strict-transport-security"), /^max-age=31536000$/);
  const local = (await plain("/")).headers;
  assert.equal(local.get("strict-transport-security"), null);
  assert.doesNotMatch(local.get("content-security-policy"), /upgrade-insecure/);
});
