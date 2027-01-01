import { useEffect, useState } from "react";
import { data, Form, Link } from "react-router";
import type { Route } from "./+types/listing";
import { ListingRow, SaveButton, Trust } from "~/components/ui";
import { track } from "~/lib/browser";
import { call, DbError, siteUrl } from "~/lib/db.server";
import { pageMeta, placeOf, safeJson, showDate, showPhone, whatsappLink } from "~/lib/format";
import type { Listing } from "~/lib/types";

const REASONS = { wrong_contact: "Phone or contact is wrong", closed: "It has closed or ended", wrong_location: "Location is wrong", scam: "It looks like a scam", duplicate: "It is listed twice", other: "Something else" };

export async function loader({ params, request }: Route.LoaderArgs) {
  const listing = await call<Listing | null>("get_listing", { p_slug: params.slug });
  if (!listing) throw data(null, { status: 404 });
  return { listing, url: `${siteUrl(request)}/listing/${listing.slug}` };
}
// Each page carries a one-time script password, so a shared cache must not keep it.
export const headers = () => ({ "Cache-Control": "private, no-cache" });

export async function action({ params, request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const reason = String(form.get("reason") ?? "");
  if (!(reason in REASONS)) return { error: "Choose what is wrong" };
  try {
    await call("report_listing", { p_slug: params.slug, p_reason: reason, p_details: String(form.get("details") ?? "").slice(0, 1000), p_visitor: context.visitorIp ?? null });
    return { sent: true };
  } catch (error) {
    if (error instanceof DbError) return { error: "We could not save your report. Please try again later." };
    throw error;
  }
}

export const meta: Route.MetaFunction = ({ loaderData }) => {
  if (!loaderData) return [{ title: "Not found | Juatz" }];
  const { listing: l, url } = loaderData;
  return [...pageMeta(`${l.name}, ${placeOf(l)} | Juatz`, l.summary, l.image_url), { property: "og:url", content: url }, { tagName: "link", rel: "canonical", href: url }];
};

function structured(l: Listing, url: string) {
  const type = { discover: "TouristAttraction", businesses: "LocalBusiness", services: "LocalBusiness" }[l.section];
  if (!type) return null;
  return {
    "@context": "https://schema.org", "@type": type, name: l.name, description: l.summary, url,
    ...(l.image_url && { image: l.image_url }), ...(l.phone && { telephone: `+${l.phone}` }),
    address: { "@type": "PostalAddress", addressCountry: "TZ", addressRegion: l.region ?? undefined, addressLocality: l.district ?? l.ward ?? undefined, streetAddress: l.address ?? undefined },
    ...(l.latitude !== null && { geo: { "@type": "GeoCoordinates", latitude: l.latitude, longitude: l.longitude } }),
  };
}

export default function ListingPage({ loaderData: { listing: l, url }, actionData }: Route.ComponentProps) {
  const [shared, setShared] = useState(false);
  useEffect(() => track(l.slug, "view"), [l.slug]);
  const tap = (event: string) => () => track(l.slug, event);
  const schema = structured(l, url);
  const placeText = [l.address, l.ward, l.district, l.region].filter(Boolean).join(", ");
  const map = l.latitude !== null ? `${l.latitude},${l.longitude}` : placeText && l.region ? `${l.name}, ${placeText}, Tanzania` : null;
  const share = async () => {
    track(l.slug, "share");
    if (navigator.share) return navigator.share({ title: l.name, url }).catch(() => undefined);
    await navigator.clipboard?.writeText(url);
    setShared(true);
  };
  return (
    <article className="wrap py-6 sm:py-10">
      {schema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(schema) }} />}
      <p className="text-quiet"><Link className="link" to={`/search?category=${l.category_slug}`}>{l.category}</Link> · {placeOf(l)}</p>
      <h1 className="mt-2 max-w-3xl text-3xl sm:text-5xl">{l.name}</h1>
      {l.organisation && <p className="mt-2 text-lg font-semibold">{l.organisation}</p>}
      <p className="mt-3 flex flex-wrap items-center gap-2">
        <Trust verified={l.verified} />
        {l.expires_on && <span className="rounded bg-goldsoft px-2 py-0.5 text-sm">Closes {showDate(l.expires_on)}</span>}
      </p>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          {l.image_url && (
            <figure className="mb-6">
              <img src={l.image_url} alt={l.name} width="800" height="450" className="aspect-video w-full rounded-xl object-cover" />
              {l.image_credit && <figcaption className="mt-1 text-sm text-quiet">Photo: {l.image_credit}</figcaption>}
            </figure>
          )}
          <p className="max-w-prose whitespace-pre-line break-words text-lg leading-relaxed">{l.description}</p>
          {l.section === "opportunities" && <p className="mt-5 max-w-prose rounded-lg bg-goldsoft p-4"><strong>Stay safe:</strong> never pay money to apply for a job, or to get an interview. Apply only through the official link.</p>}
          <p className="mt-6 text-sm text-quiet">
            {l.verified ? `Checked by Juatz on ${showDate(l.verified_at!)}. ` : "Juatz has not checked these details yet, so confirm before you pay or travel. "}
            Added by {{ owner: "the owner", community: "a community member", team: "the Juatz team" }[l.source]}. Updated {showDate(l.updated_at)}.
            {l.source_url && <> <a className="link" href={l.source_url} rel="noopener nofollow" target="_blank">See the source</a>.</>}
          </p>
        </div>
        <aside className="order-first space-y-3 self-start lg:order-none">
          {l.whatsapp && <a className="btn btn-main w-full" href={whatsappLink(l.whatsapp, `Habari, nimeona "${l.name}" kwenye Juatz: ${url}`)} onClick={tap("whatsapp")} target="_blank" rel="noopener">Message on WhatsApp</a>}
          {l.phone && <a className="btn btn-blue w-full" href={`tel:+${l.phone}`} onClick={tap("call")}>Call {showPhone(l.phone)}</a>}
          {l.website && <a className={`btn w-full ${l.section === "opportunities" ? "btn-main" : "btn-line"}`} href={l.website} onClick={tap("website")} target="_blank" rel="noopener nofollow ugc">{l.section === "opportunities" ? "Apply on the official page" : "Visit website"}</a>}
          {l.email && <a className="btn btn-line w-full" href={`mailto:${l.email}`} onClick={tap("email")}><span className="truncate">{l.email}</span></a>}
          {map && <a className="btn btn-line w-full" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(map)}`} onClick={tap("directions")} target="_blank" rel="noopener">Open in maps</a>}
          <div className="flex gap-3"><SaveButton card={l} className="flex-1" /><button type="button" className="btn btn-line flex-1" onClick={share}>{shared ? "Link copied" : "Share"}</button></div>
          {(l.address || l.opening_hours) && (
            <dl className="space-y-2 border-t border-line pt-3">
              {l.address && <div><dt className="text-sm text-quiet">Address</dt><dd>{placeText}</dd></div>}
              {l.opening_hours && <div><dt className="text-sm text-quiet">Open</dt><dd>{l.opening_hours}</dd></div>}
            </dl>
          )}
          <p className="text-sm"><Link className="link" to={`/listing/${l.slug}/poster`} reloadDocument>Print a QR poster</Link></p>
        </aside>
      </div>
      <details className="mt-10 max-w-xl border-t border-line pt-4" open={Boolean(actionData)}>
        <summary className="link py-2">Report wrong information</summary>
        {actionData && "sent" in actionData
          ? <p role="status" className="mt-2 font-semibold text-ok">Thank you. We will check this listing.</p>
          : (
            <Form method="post" preventScrollReset className="mt-3 space-y-3">
              <label className="block"><span className="mb-1 block font-semibold">What is wrong?</span>
                <select name="reason" required className="field"><option value="">Choose…</option>{Object.entries(REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              </label>
              <label className="block"><span className="mb-1 block font-semibold">Details <span className="font-normal text-quiet">(optional)</span></span><textarea name="details" rows={3} maxLength={1000} className="field" /></label>
              {actionData?.error && <p role="alert" className="font-semibold text-bad">{actionData.error}</p>}
              <button className="btn btn-blue">Send report</button>
            </Form>
          )}
      </details>
      {l.related.length > 0 && <section className="mt-10 max-w-3xl"><h2 className="text-2xl">More in {l.category}</h2><ul>{l.related.map((c) => <ListingRow key={c.slug} card={c} />)}</ul></section>}
    </article>
  );
}
