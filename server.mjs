// Starts the built website: npm run build, then npm start.
process.env.NODE_ENV ??= "production"; // must come before React loads
const { createRequestHandler } = await import("@react-router/express");
const { createApp } = await import("./server/app.mjs");
const build = await import("./build/server/index.js");

const { PORT = "3000", HOST, SITE_URL = "", CLIENT_IP_HEADER, STAGING_PASSWORD } = process.env;
const live = SITE_URL.startsWith("https://");
if (live && !CLIENT_IP_HEADER) console.warn("CLIENT_IP_HEADER is not set. Behind a hosting company's proxy, visitors then share one sending limit.");
if (!live) console.warn("SITE_URL is not an https address. That is right only on your own computer.");
if (STAGING_PASSWORD) console.warn("STAGING_PASSWORD is set: this is a private test site.");

const app = createApp({
  handler: (getLoadContext) => createRequestHandler({ build, getLoadContext, mode: process.env.NODE_ENV }),
  clientDir: "build/client",
  clientIpHeader: CLIENT_IP_HEADER,
  https: live,
  stagingPassword: STAGING_PASSWORD,
});
const server = app.listen(Number(PORT), HOST, () => console.log(`Juatz is running on port ${PORT}`));
for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => server.close());
