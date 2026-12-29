import type { Route } from "./+types/robots";
import { siteUrl } from "~/lib/db.server";

export const loader = ({ request }: Route.LoaderArgs) =>
  new Response(`User-agent: *\nDisallow: /admin\nDisallow: /login\n\nSitemap: ${siteUrl(request)}/sitemap.xml\n`, { headers: { "Content-Type": "text/plain" } });
