import { call } from "./db.server";

const TIMEOUT = 5000;
const KEEP = 10_000; // asking often must not become work for the database
let last: { at: number; answer: Promise<boolean> } | undefined;

async function ask(): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  try {
    const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error(`no answer in ${TIMEOUT} ms`)), TIMEOUT); });
    const found = await Promise.race([call<{ readable: boolean; writable: boolean }>("health"), late]);
    if (!found.readable || !found.writable) console.error("Database unhealthy:", JSON.stringify(found));
    return found.readable && found.writable;
  } catch (error) {
    console.error("Database unhealthy:", error instanceof Error ? error.message : error);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function databaseHealthy(): Promise<boolean> {
  if (!last || Date.now() - last.at > KEEP) last = { at: Date.now(), answer: ask() };
  return last.answer;
}
