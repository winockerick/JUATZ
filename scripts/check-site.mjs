// Is a running Juatz healthy? npm run check:site -- https://your-address
// Ends with an error when something is wrong, so any scheduler can raise an alert.
const base = (process.argv[2] ?? process.env.SITE_URL ?? "").replace(/\/$/, "");
if (!/^https?:\/\//.test(base)) { console.error("Give the address: npm run check:site -- https://your-address"); process.exit(2); }

// For the test site, set STAGING_PASSWORD first. It is sent only over https, or to this computer.
const password = process.env.STAGING_PASSWORD;
const safe = base.startsWith("https:") || ["localhost", "127.0.0.1"].includes(new URL(base).hostname);
const headers = password && safe ? { Authorization: `Basic ${Buffer.from(`juatz:${password}`).toString("base64")}` } : {};
const get = (path) => fetch(base + path, { headers, redirect: "manual", signal: AbortSignal.timeout(15_000) });
const checks = {
  "website answers": async () => (await get("/health")).status === 200,
  "database answers and can save": async () => (await get("/health/database")).status === 200,
  "home page shows": async () => { const r = await get("/"); return r.status === 200 && (await r.text()).includes("Juatz"); },
  "security headers are on": async () => { const { headers } = await get("/"); return Boolean(headers.get("content-security-policy") && headers.get("x-content-type-options")); },
  ...(base.startsWith("https:") && { "browsers are told to stay on https": async () => Boolean((await get("/")).headers.get("strict-transport-security")) }),
};
const results = await Promise.all(Object.entries(checks).map(async ([name, check]) => {
  try { return [name, await check()]; } catch (error) { return [`${name} (${error.cause?.code ?? error.name})`, false]; }
}));
for (const [name, ok] of results) console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
process.exitCode = results.every(([, ok]) => ok) ? 0 : 1;
