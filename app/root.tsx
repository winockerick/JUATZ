import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";
import type { Route } from "./+types/root";
import styles from "./app.css?url";
import { SITE } from "./lib/format";

export const links: Route.LinksFunction = () => [
  { rel: "stylesheet", href: styles },
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
];
export const meta: Route.MetaFunction = () => [{ title: SITE.name }];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#0b2a6b" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="wrap py-20">
      <h1 className="text-3xl">{missing ? "We could not find that page" : "Something went wrong on our side"}</h1>
      <p className="mt-3 text-quiet">{missing ? "It may have been removed, or the link is wrong." : "Please try again in a minute."}</p>
      {import.meta.env.DEV && error instanceof Error && <pre className="mt-4 overflow-auto bg-sky p-4 text-sm">{error.message}</pre>}
      <a className="btn btn-blue mt-6" href="/">Go to the home page</a>
    </main>
  );
}
