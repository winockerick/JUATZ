import type { Route } from "./+types/sitemap";
import { call, getTaxonomy, siteUrl } from "~/lib/db.server";

export async function loader({ request }: Route.LoaderArgs) {
  const base = siteUrl(request);
  const [taxonomy, listings] = await Promise.all([getTaxonomy(), call<{ slug: string; updated_at: string }[]>("sitemap")]);
  const pages = ["", "/about", "/add", ...taxonomy.sections.map((s) => `/search?section=${s.slug}`)];
  const xml = [
    ...pages.map((p) => `<url><loc>${base}${p}</loc></url>`),
    ...listings.map((l) => `<url><loc>${base}/listing/${encodeURIComponent(l.slug)}</loc><lastmod>${l.updated_at.slice(0, 10)}</lastmod></url>`),
  ].join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${xml}</urlset>`, {
    headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=0, s-maxage=3600" },
  });
}
