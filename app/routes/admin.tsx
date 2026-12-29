import { data, Form, Link } from "react-router";
import type { Route } from "./+types/admin";
import { Trust } from "~/components/ui";
import { requireAdmin } from "~/lib/db.server";
import { showDate } from "~/lib/format";
import type { AdminRow, Overview, Status } from "~/lib/types";

const TABS: Record<Status, string> = { pending: "Waiting", published: "Published", rejected: "Rejected", archived: "Archived" };

export const meta: Route.MetaFunction = () => [{ title: "Admin | Juatz" }, { name: "robots", content: "noindex" }];

export async function loader({ request }: Route.LoaderArgs) {
  const { call, headers } = await requireAdmin(request);
  const params = new URL(request.url).searchParams;
  const status = (params.get("status") ?? "") in TABS ? (params.get("status") as Status) : "pending";
  const q = params.get("q") ?? "";
  const [overview, rows] = await Promise.all([call<Overview>("admin_overview"), call<AdminRow[]>("admin_listings", { p_status: status, p_q: q })]);
  return data({ overview, rows, status, q }, { headers });
}

export async function action({ request }: Route.ActionArgs) {
  const { call, headers } = await requireAdmin(request);
  await call("admin_resolve_report", { p_id: String((await request.formData()).get("report")) });
  return data(null, { headers });
}

export default function Admin({ loaderData: { overview: o, rows, status, q } }: Route.ComponentProps) {
  const rate = o.searches_week > 0 ? `${Math.round((o.contacts_week / o.searches_week) * 100)}%` : "–";
  const stats: [string, string | number][] = [
    ["Waiting for you", o.pending], ["Live listings", o.live], ["Verified", o.verified], ["Sent in this week", o.submitted_week],
    ["Searches this week", o.searches_week], ["Found nothing", o.empty_week], ["Listing views", o.views_week], ["Contact taps", o.contacts_week], ["Contacts per search", rate],
  ];
  return (
    <div className="wrap py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Admin</h1>
        <div className="flex gap-2"><Link className="btn btn-main" to="/admin/listing/new">New listing</Link><Form method="post" action="/logout"><button className="btn btn-line">Sign out</button></Form></div>
      </div>
      <dl className="mt-6 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-9">
        {stats.map(([label, value]) => <div key={label} className="flex flex-col-reverse justify-end bg-white p-3"><dt className="text-sm text-quiet">{label}</dt><dd className="font-display text-2xl font-bold tabular-nums">{value}</dd></div>)}
      </dl>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_20rem]">
        <section className="min-w-0">
          <nav className="flex flex-wrap gap-1 border-b border-line" aria-label="Status">
            {(Object.keys(TABS) as Status[]).map((s) => <Link key={s} to={`/admin?status=${s}`} aria-current={s === status ? "page" : undefined} className="-mb-px border-b-4 border-transparent px-3 py-2 aria-[current]:border-gold aria-[current]:font-bold">{TABS[s]}</Link>)}
          </nav>
          <Form className="mt-4 flex gap-2"><input type="hidden" name="status" value={status} /><input key={status} name="q" type="search" defaultValue={q} aria-label="Find a listing" placeholder="Name or JTZ reference" className="field" /><button className="btn btn-line">Find</button></Form>
          {rows.length === 0 && <p className="mt-6 text-quiet">{status === "pending" && !q ? "Nothing is waiting. Good work." : "No listings here."}</p>}
          <ul>
            {rows.map((r) => (
              <li key={r.id} className="relative border-b border-line py-4 hover:bg-sky">
                <Link to={`/admin/listing/${r.id}`} className="font-display text-lg font-bold after:absolute after:inset-0">{r.name}</Link>
                <p className="text-sm text-quiet">{r.category} · {r.region ?? "All Tanzania"} · {showDate(r.created_at)}{r.reference && ` · ${r.reference}`}</p>
                <p className="mt-1 flex flex-wrap gap-2">
                  <Trust verified={Boolean(r.verified_at)} />
                  {r.expired && <span className="rounded bg-goldsoft px-2 py-0.5 text-sm">Expired, hidden</span>}
                  {r.duplicate_name && <span className="rounded bg-[#fbe5e3] px-2 py-0.5 text-sm text-bad">May repeat “{r.duplicate_name}”</span>}
                </p>
              </li>
            ))}
          </ul>
        </section>
        <aside className="space-y-8">
          <section>
            <h2 className="text-xl">Reports ({o.reports.length})</h2>
            {o.reports.length === 0 && <p className="mt-2 text-quiet">No open reports.</p>}
            <ul>{o.reports.map((r) => (
              <li key={r.id} className="border-b border-line py-3">
                <Link className="link font-semibold" to={`/admin/listing/${r.listing_id}`}>{r.name}</Link>
                <p className="break-words">{r.reason.replace("_", " ")}{r.details && `: ${r.details}`}</p>
                <Form method="post"><input type="hidden" name="report" value={r.id} /><button className="link py-1">Mark as done</button></Form>
              </li>))}</ul>
          </section>
          <section>
            <h2 className="text-xl">People looked for, but we have none</h2>
            <p className="mt-1 text-sm text-quiet">Last 30 days. Add these first.</p>
            {o.missing.length === 0 ? <p className="mt-2 text-quiet">Nothing yet.</p> : <ol className="mt-2">{o.missing.map((m) => <li key={m.query} className="flex justify-between gap-3 border-b border-line py-2"><span className="min-w-0 break-words">{m.query}</span><span className="tabular-nums">{m.times}</span></li>)}</ol>}
          </section>
        </aside>
      </div>
    </div>
  );
}
