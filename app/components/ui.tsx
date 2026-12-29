import { Form, Link } from "react-router";
import { toggleSaved, useSaved } from "~/lib/browser";
import { placeOf, showDate } from "~/lib/format";
import type { Card } from "~/lib/types";

/** Jua means both "know" and "sun". */
export function Logo() {
  return (
    <span className="flex items-center gap-2 font-display text-2xl font-extrabold tracking-tight">
      <svg viewBox="4 3 24 24" className="size-8" aria-hidden="true">
        <path d="M7 21a9 9 0 0 1 18 0z" fill="var(--color-gold)" />
        <path d="M5 24.500h22" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" />
        <path d="M16 5v4M6.500 9.500l2.600 2.800M25.500 9.500l-2.600 2.800" stroke="var(--color-gold)" strokeWidth="2.400" strokeLinecap="round" />
      </svg>
      Juatz
    </span>
  );
}

export function SearchBox({ q = "", children }: { q?: string; children?: React.ReactNode }) {
  return (
    <Form action="/search" role="search">
      <div className="flex gap-2">
        <input key={q} name="q" type="search" defaultValue={q} maxLength={200} aria-label="Search Juatz" placeholder="Hotels in Paje, fundi magari Sinza…" enterKeyHint="search" className="field min-w-0 flex-1 text-ink" />
        <button className="btn btn-main">Search</button>
      </div>
      {children}
    </Form>
  );
}

export function Trust({ verified }: { verified: boolean }) {
  return verified
    ? <span className="rounded bg-[#e2f3eb] px-2 py-0.5 text-sm font-semibold text-ok">✓ Verified</span>
    : <span className="rounded bg-sky px-2 py-0.5 text-sm text-quiet">Not verified</span>;
}

export function SaveButton({ card, className = "" }: { card: Card; className?: string }) {
  const on = useSaved().some((c) => c.slug === card.slug);
  return (
    <button type="button" aria-pressed={on} onClick={() => toggleSaved(card)} className={`btn btn-line ${className}`}>
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true"><path d="M6 3h12v18l-6-4.500L6 21z" fill={on ? "var(--color-gold)" : "none"} stroke="currentColor" strokeWidth="1.800" strokeLinejoin="round" /></svg>
      {on ? "Saved" : "Save"}
    </button>
  );
}

export function ListingRow({ card }: { card: Card }) {
  return (
    <li className="relative flex gap-4 border-b border-line py-5">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-quiet">{card.category} · {placeOf(card)}</p>
        <h3 className="mt-1 text-xl"><Link to={`/listing/${card.slug}`} className="after:absolute after:inset-0 hover:text-blue">{card.name}</Link></h3>
        {card.organisation && <p className="text-sm font-semibold">{card.organisation}</p>}
        <p className="mt-1 line-clamp-2 text-quiet">{card.summary}</p>
        <p className="mt-2 flex flex-wrap items-center gap-2">
          <Trust verified={card.verified} />
          {card.expires_on && <span className="rounded bg-goldsoft px-2 py-0.5 text-sm">Closes {showDate(card.expires_on)}</span>}
        </p>
      </div>
      {card.image_url && <img src={card.image_url} alt="" loading="lazy" width="112" height="112" className="size-24 shrink-0 rounded-lg object-cover sm:size-28" />}
    </li>
  );
}
