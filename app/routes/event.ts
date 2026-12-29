import type { Route } from "./+types/event";
import { call } from "~/lib/db.server";

const EVENTS = ["view", "whatsapp", "call", "email", "website", "directions", "share", "save"];

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const event = String(form.get("event"));
  if (EVENTS.includes(event)) await call("track", { p_slug: String(form.get("slug")), p_event: event }).catch(() => undefined);
  return new Response(null, { status: 204 });
}
