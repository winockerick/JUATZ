import { Link } from "react-router";
import type { Route } from "./+types/home";
import dhowLarge from "~/images/dhow-dar-es-salaam-1600.jpg";
import dhowSmall from "~/images/dhow-dar-es-salaam-800.jpg";
import { ListingRow, SearchBox } from "~/components/ui";
import { call, getTaxonomy } from "~/lib/db.server";
import { pageMeta, SITE } from "~/lib/format";
import type { Card } from "~/lib/types";

export const meta: Route.MetaFunction = () => pageMeta("Juatz: find places, businesses, jobs and services in Tanzania", SITE.promise);
// Each page carries a one-time script password, so a shared cache must not keep it.
export const headers = () => ({ "Cache-Control": "private, no-cache" });

export async function loader() {
  const [taxonomy, home] = await Promise.all([getTaxonomy(), call<{ counts: Record<string, number>; latest: Card[] }>("home")]);
  return { sections: taxonomy.sections, ...home };
}

export default function Home({ loaderData: { sections, counts, latest } }: Route.ComponentProps) {
  return (
    <>
      <section className="hero bg-deep text-white">
        {/* Decoration only, so screen readers skip it. The credit is required by its licence. */}
        <img className="hero-photo" src={dhowLarge} srcSet={`${dhowSmall} 800w, ${dhowLarge} 1600w`} sizes="(min-width: 64rem) 75vw, 100vw" alt="" width="1600" height="928" fetchPriority="high" />
        <div className="wrap relative pb-40 pt-8 sm:pt-14 lg:pb-16">
          <h1 className="max-w-[18ch] text-4xl sm:text-6xl">What do you want to find in Tanzania?</h1>
          <p className="mt-4 max-w-prose text-lg text-[#d5e0f7]">Places, businesses, jobs and skilled people. Search in English or Kiswahili.</p>
          <div className="mt-6 max-w-2xl"><SearchBox /></div>
          <p className="mt-6 text-sm text-[#d5e0f7]">Sunrise at Bahari Beach, Dar es Salaam. <Link className="underline" to="/about#photo">Photo: Andrew Moore</Link></p>
        </div>
        <div className="kanga relative" aria-hidden="true" />
      </section>
      <section className="wrap mt-10" aria-label="Browse">
        <ul className="grid border-t border-line sm:grid-cols-2 lg:grid-cols-5 lg:border-t-0">
          {sections.map((s) => (
            <li key={s.slug} className="border-b border-line lg:border-b-0 lg:border-l lg:first:border-l-0">
              <Link to={`/search?section=${s.slug}`} className="block py-4 hover:bg-sky sm:px-4 lg:h-full lg:py-2">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-xl font-bold">{s.name}</span>
                  {counts[s.slug] ? <span className="text-sm text-quiet">{counts[s.slug]}</span> : null}
                </span>
                <span className="block font-semibold text-blue">{s.name_sw}</span>
                <span className="block text-sm text-quiet">{s.blurb}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="wrap mt-12 grid gap-10 lg:grid-cols-[2fr_1fr]">
        <div>
          <h2 className="text-2xl sm:text-3xl">New on Juatz</h2>
          {latest.length > 0
            ? <ul className="mt-2">{latest.map((c) => <ListingRow key={c.slug} card={c} />)}</ul>
            : <p className="mt-3 text-quiet">Nothing is published yet. Be the first to add a place.</p>}
        </div>
        <aside className="self-start rounded-xl bg-goldsoft p-6">
          <h2 className="text-2xl">Do you run a business or offer a service?</h2>
          <p className="mt-3">Put it where people are looking. It is free, takes about three minutes, and customers reach you directly on WhatsApp.</p>
          <Link to="/add" className="btn btn-blue mt-5">Add your listing</Link>
        </aside>
      </section>
    </>
  );
}
