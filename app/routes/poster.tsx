import QRCode from "qrcode";
import { data } from "react-router";
import type { Route } from "./+types/poster";
import styles from "~/poster.css?url&no-inline";
import { Logo } from "~/components/ui";
import { call, siteUrl } from "~/lib/db.server";
import { placeOf } from "~/lib/format";
import type { Listing } from "~/lib/types";

export const links: Route.LinksFunction = () => [{ rel: "stylesheet", href: styles }];
export const meta: Route.MetaFunction = ({ loaderData }) => [{ title: `${loaderData?.name ?? "Poster"} QR poster | Juatz` }, { name: "robots", content: "noindex" }];

export async function loader({ params, request }: Route.LoaderArgs) {
  const l = await call<Listing | null>("get_listing", { p_slug: params.slug });
  if (!l) throw data(null, { status: 404 });
  const { modules } = QRCode.create(`${siteUrl(request)}/listing/${l.slug}`, { errorCorrectionLevel: "Q" });
  let dots = "";
  for (let y = 0; y < modules.size; y++) for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) dots += `M${x + 4} ${y + 4}h1v1h-1z`;
  return { name: l.name, slug: l.slug, place: placeOf(l), dots, side: modules.size + 8 };
}

export default function Poster({ loaderData: d }: Route.ComponentProps) {
  return (
    <main className="mx-auto max-w-[148mm] p-4 print:p-0">
      <div className="no-print mb-4 flex items-center justify-between gap-3">
        <a className="link" href={`/listing/${d.slug}`}>Back to listing</a>
        <button type="button" className="btn btn-blue" onClick={() => window.print()}>Print</button>
      </div>
      <section className="flex aspect-[148/209] flex-col overflow-hidden bg-deep text-center text-white">
        <div className="kanga" />
        <div className="flex flex-1 flex-col items-center justify-between gap-4 p-6">
          <div><h1 className="break-words text-3xl sm:text-4xl">{d.name}</h1><p className="mt-2 text-lg text-[#d5e0f7]">{d.place}</p></div>
          <svg viewBox={`0 0 ${d.side} ${d.side}`} shapeRendering="crispEdges" className="w-3/5 rounded-xl bg-white" role="img" aria-label="QR code for this listing"><path d={d.dots} fill="#0c1c3f" /></svg>
          <div className="flex flex-col items-center gap-2"><p className="font-display text-xl font-bold">Skani utupate Juatz</p><p>Scan to find us, save us and share us</p><Logo /></div>
        </div>
        <div className="kanga" />
      </section>
    </main>
  );
}
