import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { startSite } from "./start.mjs";

let site;
before(async () => { site = await startSite({ port: 5310, env: { CLIENT_IP_HEADER: "cf-connecting-ip" } }); });
after(() => site?.stop());

async function openForm() {
  const html = await (await site.get("/add")).text();
  return Object.fromEntries(["request_key", "stamp"].map((n) => [n, html.match(new RegExp(`name="${n}" value="([^"]+)"`))[1]]));
}
let phone = 712_000_000;
async function send(seal, ip, over = {}) {
  const body = new URLSearchParams({ category_slug: "food-drink", name: "Site Test Cafe", description: "Exists only inside the tests.", website: "example.com", source: "owner", submitter_name: "Tester", submitter_phone: `0${phone++}`, ...seal, ...over });
  const res = await site.get("/add", { method: "POST", body, headers: { "cf-connecting-ip": ip, "x-forwarded-for": `1.2.3.${phone % 250}` } });
  return { status: res.status, html: await res.text() };
}

test("the real form stops robots and one abusive connection, and nobody else", async () => {
  const seals = await Promise.all(Array.from({ length: 24 }, openForm));
  const quick = await send(seals[0], "41.59.1.1");
  assert.equal(quick.status, 400);
  assert.match(quick.html, /very quick/);
  const unopened = await send({ request_key: crypto.randomUUID(), stamp: "" }, "41.59.1.1");
  assert.equal(unopened.status, 400);
  await wait(3100);

  for (const seal of seals.slice(0, 20)) {
    const { status, html } = await send(seal, "41.59.1.1");
    assert.equal(status, 200);
    assert.match(html, /JTZ-[A-Z2-9]{8}/);
  }
  const over = await send(seals[20], "41.59.1.1");
  assert.equal(over.status, 429, "a new X-Forwarded-For every time did not help");
  assert.match(over.html, /internet connection/);
  assert.equal((await send(seals[21], "41.59.1.2")).status, 200);
  const robot = await send(seals[22], "41.59.1.3", { nickname: "x" });
  assert.match(robot.html, /JTZ-RECEIVED/);
});
