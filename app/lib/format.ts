import type { Card } from "./types";

export const SITE = { name: "Juatz", promise: "Whatever you need to find in Tanzania, start with Juatz." } as const;

export const showPhone = (p: string) => (p.startsWith("255") && p.length === 12 ? `0${p.slice(3, 6)} ${p.slice(6, 9)} ${p.slice(9)}` : `+${p}`);
export const showDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Dar_es_Salaam" });
export const placeOf = (l: Pick<Card, "ward" | "district" | "region">) => [...new Set([l.ward, l.district, l.region].filter(Boolean))].join(", ") || "All Tanzania";
export const whatsappLink = (phone: string, message: string) => `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
/** Safe to place inside a <script type="application/ld+json">. */
export const safeJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");

export function pageMeta(title: string, description: string, image?: string | null) {
  return [
    { title }, { name: "description", content: description }, { property: "og:title", content: title },
    { property: "og:description", content: description }, { property: "og:site_name", content: SITE.name },
    ...(image ? [{ property: "og:image", content: image }] : []),
  ];
}
