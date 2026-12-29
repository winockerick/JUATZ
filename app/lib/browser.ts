import { useSyncExternalStore } from "react";
import type { Card } from "./types";

/** Counts a tap without slowing the page down. No personal data is sent. */
export function track(slug: string, event: string) {
  const body = new FormData();
  body.set("slug", slug);
  body.set("event", event);
  navigator.sendBeacon?.("/event", body);
}

// Saved listings live on this phone only, so nobody needs an account.
const KEY = "juatz-saved";
const EMPTY: Card[] = [];
const listeners = new Set<() => void>();
let raw: string | null = null;
let list: Card[] = EMPTY;

function read(): Card[] {
  let now: string | null = null;
  try { now = localStorage.getItem(KEY); } catch { /* storage is blocked */ }
  if (now !== raw) {
    raw = now;
    try { list = now ? (JSON.parse(now) as Card[]) : EMPTY; } catch { list = EMPTY; }
  }
  return list;
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
}
export const useSaved = () => useSyncExternalStore(subscribe, read, () => EMPTY);

export function toggleSaved(card: Card) {
  const has = read().some((c) => c.slug === card.slug);
  const next = has ? read().filter((c) => c.slug !== card.slug) : [card, ...read()].slice(0, 200);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { return; }
  if (!has) track(card.slug, "save");
  listeners.forEach((l) => l());
}
