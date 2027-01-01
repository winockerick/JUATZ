import { index, layout, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  layout("routes/site.tsx", [
    index("routes/home.tsx"),
    route("search", "routes/search.tsx"),
    route("listing/:slug", "routes/listing.tsx"),
    route("add", "routes/add.tsx"),
    route("saved", "routes/saved.tsx"),
    route("about", "routes/about.tsx"),
    route("login", "routes/login.tsx"),
    route("admin", "routes/admin.tsx"),
    route("admin/listing/:id", "routes/admin-listing.tsx"),
    route("*", "routes/not-found.tsx"),
  ]),
  route("listing/:slug/poster", "routes/poster.tsx"),
  route("event", "routes/event.ts"),
  route("logout", "routes/logout.ts"),
  route("sitemap.xml", "routes/sitemap.ts"),
  route("robots.txt", "routes/robots.ts"),
  route("health", "routes/health.ts"),
  route("health/database", "routes/health-database.ts"),
] satisfies RouteConfig;
