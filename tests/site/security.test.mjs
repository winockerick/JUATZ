import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { startSite } from "./start.mjs";

let site;
before(async () => { site = await startSite({ port: 5320, env: { SITE_URL: "https://juatz.test" } }); });
after(() => site?.stop());

const PAGES = ["/", "/search?q=zanzibar", "/listing/stone-town-of-zanzibar", "/listing/stone-town-of-zanzibar/poster", "/add", "/saved", "/about", "/login", "/nothing-here"];

test("every inline script on every real page is allowed, and no inline style is used", async () => {
  for (const path of PAGES) {
    const res = await site.get(path);
    const policy = res.headers.get("content-security-policy"), html = await res.text();
    const nonce = policy.match(/'nonce-([^']+)'/)[1];
    const scripts = [...html.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]).filter((a) => !a.includes("application/ld+json"));
    assert.ok(scripts.length >= 3, path);
    for (const attributes of scripts) assert.ok(attributes.includes(`nonce="${nonce}"`), `${path}: <script${attributes}>`);
    assert.doesNotMatch(html, /<style|\sstyle="|\son[a-z]+="/, path);
    assert.doesNotMatch(res.headers.get("cache-control") ?? "", /public|s-maxage/, path);
    assert.match(res.headers.get("strict-transport-security"), /max-age/);
  }
});

test("files, redirects, data and plain text carry the headers too", async () => {
  const css = (await (await site.get("/")).text()).match(/\/assets\/[^"]+\.css/)[0];
  for (const path of [css, "/favicon.svg", "/robots.txt", "/sitemap.xml", "/admin", "/about.data"]) {
    const res = await site.get(path);
    assert.ok(res.status < 400, `${path} ${res.status}`);
    assert.match(res.headers.get("content-security-policy") ?? "", /default-src 'none'/, path);
    assert.match(res.headers.get("strict-transport-security") ?? "", /max-age/, path);
  }
});
