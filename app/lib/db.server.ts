import { createServerClient, parseCookieHeader, serializeCookieHeader } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "react-router";
import type { Taxonomy } from "./types";

function settings() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY are missing. Copy .env.example to .env, or use: npm run dev:local");
  return { url, key };
}

/** A database refusal with a short code, such as TOO_MANY. */
export class DbError extends Error {}

async function run<T>(client: SupabaseClient, fn: string, args?: object): Promise<T> {
  const { data, error } = await client.rpc(fn, args);
  if (error) throw new DbError(error.message);
  return data as T;
}

/** Seals the public form. Derived from a value that only the server has, so there is nothing more to set up. */
export const formSecret = () => settings().key;

let visitor: SupabaseClient | undefined;
/** Calls a public database function. Never carries anybody's login. */
export function call<T>(fn: string, args?: object): Promise<T> {
  const { url, key } = settings();
  visitor ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return run<T>(visitor, fn, args);
}

let saved: { at: number; value: Taxonomy } | undefined;
export async function getTaxonomy(): Promise<Taxonomy> {
  if (!saved || Date.now() - saved.at > 300_000) saved = { at: Date.now(), value: await call<Taxonomy>("taxonomy") };
  return saved.value;
}

/** The person's login, read from cookies. Send `headers` back with the response. */
export function login(request: Request) {
  const { url, key } = settings();
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  const client = createServerClient(url, key, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: siteUrl(request).startsWith("https:"), path: "/" },
    cookies: {
      getAll: () => parseCookieHeader(request.headers.get("Cookie") ?? "").map((c) => ({ name: c.name, value: c.value ?? "" })),
      setAll: (list) => list.forEach((c) => headers.append("Set-Cookie", serializeCookieHeader(c.name, c.value, c.options))),
    },
  });
  return { client, headers };
}

/** Sends everybody but admins to the sign-in page. The database checks again on every call. */
export async function requireAdmin(request: Request) {
  const { client, headers } = login(request);
  const { data } = await client.auth.getUser();
  if (!data.user) throw redirect("/login", { headers });
  if (!(await run<boolean>(client, "is_admin"))) throw redirect("/login?denied=1", { headers });
  return { headers, call: <T,>(fn: string, args?: object) => run<T>(client, fn, args) };
}

export const siteUrl = (request: Request) => (process.env.SITE_URL || new URL(request.url).origin).replace(/\/$/, "");
