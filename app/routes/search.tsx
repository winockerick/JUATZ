import { isbot } from "isbot";
import { Link } from "react-router";
import type { Route } from "./+types/search";
import { ListingRow, SearchBox } from "~/components/ui";
import { call, getTaxonomy } from "~/lib/db.server";
import { pageMeta } from "~/lib/format";
import type { SearchResult } from "~/lib/types";

const PER_PAGE = 20;

export async function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams;
  const taxonomy = await getTaxonomy();
  const pick = (name: string, options: { slug: string }[]) => options.find((o) => o.slug === params.get(name))?.slug ?? null;
  const q = (params.get("q") ?? "").trim().slice(0, 200);
  const category = pick("category", taxonomy.categories);
  const section = category ? taxonomy.categories.find((c) => c.slug === category)!.section : pick("section", taxonomy.sections);
  const region = pick("region", taxonomy.regions);
  const page = Math.min(Math.max(Math.trunc(Number(params.get("page"))) || 1, 1), 500);
  const found = await call<SearchResult>("search_listings", {
    p_q: q, p_section: section, p_category: category, p_region: region, p_limit: PER_PAGE, p_offset: (page - 1) * PER_PAGE,
  });
  if (q && page === 1 && !isbot(request.headers.get("user-agent")))
    await call("log_search", { p_q: q, p_found: found.exact ? found.total : 0 }).catch(() => undefined);
  return { ...found, taxonomy, q, section, category, region, page };
}

export const meta: Route.MetaFunction = ({ loaderData: d }) => {
  if (!d) return [{ title: "Search | Juatz" }];
  const what = d.q || d.taxonomy.categories.find((c) => c.slug === d.category)?.name || d.taxonomy.sections.find((s) => s.slug === d.section)?.name || "Everything";
  const where = d.taxonomy.regions.find((r) => r.slug === d.region)?.name;
  return [
    ...pageMeta(`${what}${where ? ` in ${where}` : ""} | Juatz`, `${what}${where ? ` in ${where}` : " in Tanzania"}, with contacts and location.`),
    ...(d.q || d.total === 0 ? [{ name: "robots", content: "noindex" }] : []), // endless search words must not fill Google
  ];
};

export default function Search({ loaderData: d }: Route.ComponentProps) {
  const { taxonomy, q, section, category, region, page, total } = d;
  const link = (change: Record<string, string | number | null>) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, section, category, region, ...change })) if (v) next.set(k, String(v));
    return `/search?${next}`;
  };
  const sectionName = taxonomy.sections.find((s) => s.slug === section)?.name;
  const filtered = Boolean(section || category || region);
  return (
    <div className="wrap py-6">
      <SearchBox q={q}>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:max-w-xl">
          <select key={`c${category}${section}`} name="category" defaultValue={category ?? ""} aria-label="Category" className="field" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
            <option value="">{sectionName ? `All ${sectionName.toLowerCase()}` : "All categories"}</option>
            {taxonomy.sections.filter((s) => !section || s.slug === section).map((s) => (
              <optgroup key={s.slug} label={s.name}>{taxonomy.categories.filter((c) => c.section === s.slug).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</optgroup>
            ))}
          </select>
          <select key={`r${region}`} name="region" defaultValue={region ?? ""} aria-label="Region" className="field" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
            <option value="">All regions</option>
            {taxonomy.regions.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
          </select>
          {section && <input type="hidden" name="section" value={section} />}
        </div>
      </SearchBox>
      <div className="mt-8 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl sm:text-3xl">
          {total === 0 ? "Nothing here yet" : d.exact ? `${total} ${total === 1 ? "result" : "results"}${q ? ` for “${q}”` : sectionName ? ` in ${sectionName}` : ""}` : "No exact match"}
        </h1>
        {filtered && <Link to={q ? `/search?q=${encodeURIComponent(q)}` : "/search"} className="link">Clear filters</Link>}
      </div>
      {!d.exact && total > 0 && <p className="mt-2 text-quiet">We found nothing for “{q}”. These are the closest listings.</p>}
      {total === 0 && (
        <div className="mt-4 max-w-prose">
          <p>{q ? <>We have no listing for “{q}”{d.place ? ` in ${d.place}` : ""} yet. We keep a count of searches like this so we know what to add next.</> : "No listing matches these filters yet."}</p>
          <p className="mt-3">Know one? <Link to="/add" className="link">Add it to Juatz</Link>, or browse:</p>
          <ul className="mt-3 flex flex-wrap gap-2">{taxonomy.sections.map((s) => <li key={s.slug}><Link className="btn btn-line" to={`/search?section=${s.slug}`}>{s.name}</Link></li>)}</ul>
        </div>
      )}
      <ul className="mt-2 max-w-3xl">{d.results.map((c) => <ListingRow key={c.slug} card={c} />)}</ul>
      {total > PER_PAGE && (
        <nav className="mt-6 flex items-center gap-3" aria-label="Pages">
          {page > 1 && <Link className="btn btn-line" to={link({ page: page - 1 })}>Previous</Link>}
          <span className="text-quiet">Page {page} of {Math.ceil(total / PER_PAGE)}</span>
          {page * PER_PAGE < total && <Link className="btn btn-line" to={link({ page: page + 1 })}>Next</Link>}
        </nav>
      )}
    </div>
  );
}
