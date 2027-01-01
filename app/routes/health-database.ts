import { databaseHealthy } from "~/lib/health.server";

// Can the website reach its data and save to it? The uptime monitor asks this.
export async function loader() {
  const ok = await databaseHealthy();
  return Response.json({ status: ok ? "ok" : "down" }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
