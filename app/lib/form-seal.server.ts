import { createHmac, timingSafeEqual } from "node:crypto";

// Proves that our own page made the form, and when. Simple robots post without
// opening the page, or within a moment. Nothing extra is asked of real people.
const FASTEST = 3000;
const sign = (secret: string, key: string, at: string) => createHmac("sha256", `juatz-form ${secret}`).update(`${at} ${key}`).digest("hex");

export type Seal = { key: string; stamp: string };

export function makeSeal(secret: string, key: string, now = Date.now()): Seal {
  return { key, stamp: `${now}.${sign(secret, key, String(now))}` };
}

export function checkSeal(secret: string, key: string, stamp: string, now = Date.now()): "ok" | "fast" | "bad" {
  const [at = "", mark = ""] = stamp.split(".");
  const given = Buffer.from(mark), real = Buffer.from(sign(secret, key, at));
  if (given.length !== real.length || !timingSafeEqual(given, real)) return "bad";
  return now - Number(at) < FASTEST ? "fast" : "ok";
}
