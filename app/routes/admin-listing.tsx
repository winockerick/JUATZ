import { data, Form, Link, redirect } from "react-router";
import type { Route } from "./+types/admin-listing";
import { ListingFields, Text } from "~/components/fields";
import { DbError, getTaxonomy, requireAdmin } from "~/lib/db.server";
import { showDate, showPhone, whatsappLink } from "~/lib/format";
import { adminSchema, readForm, type Errors } from "~/lib/listing-form";
import type { AdminListing } from "~/lib/types";

export const meta: Route.MetaFunction = () => [{ title: "Edit listing | Juatz" }, { name: "robots", content: "noindex" }];

const isId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

export async function loader({ params, request }: Route.LoaderArgs) {
  const { call, headers } = await requireAdmin(request);
  const listing = isId(params.id) ? await call<AdminListing | null>("admin_listing", { p_id: params.id }) : null;
  if (!listing && params.id !== "new") throw data(null, { status: 404 });
  return data({ listing, taxonomy: await getTaxonomy() }, { headers });
}

export async function action({ params, request }: Route.ActionArgs) {
  const { call, headers } = await requireAdmin(request);
  const form = await request.formData();
  const id = isId(params.id) ? params.id : null;
  const reply = (body: { errors?: Errors; done?: string }) => data(body, { headers, status: body.errors ? 400 : 200 });
  try {
    if (form.get("intent") === "save") {
      const { data: input, errors } = readForm(adminSchema, form);
      if (errors) return reply({ errors });
      const saved = await call<string>("admin_save_listing", { p_id: id, p: input });
      return id ? reply({ done: "Saved." }) : redirect(`/admin/listing/${saved}`, { headers });
    }
    if (!id) return reply({ errors: { form: "Save the listing first." } });
    if (form.get("intent") === "verify") {
      const how = String(form.get("how") ?? "").trim();
      if (how.length < 5) return reply({ errors: { how: "Write how you checked it" } });
      await call("admin_set_verified", { p_id: id, p_how: how });
      return reply({ done: "Marked as verified." });
    }
    if (form.get("intent") === "unverify") {
      await call("admin_set_verified", { p_id: id, p_how: "" });
      return reply({ done: "Verified mark removed." });
    }
    await call("admin_set_status", { p_id: id, p_status: String(form.get("status")) });
    return reply({ done: "Status changed." });
  } catch (error) {
    if (!(error instanceof DbError)) throw error;
    return reply({ errors: { form: error.message.includes("NEEDS_SOURCE") ? "Opportunities need a closing date and an official link or source. Nothing was changed." : "The database refused this change. Check the answers." } });
  }
}

export default function EditListing({ loaderData: { listing: l, taxonomy }, actionData }: Route.ComponentProps) {
  const errors = actionData?.errors;
  const s = l?.submission;
  const status = (value: string, label: string, style: string) =>
    l && l.status !== value && <Form method="post"><input type="hidden" name="intent" value="status" /><button name="status" value={value} className={`btn ${style}`}>{label}</button></Form>;
  return (
    <div className="wrap py-8">
      <Link to="/admin" className="link">All listings</Link>
      <h1 className="mt-2 text-3xl">{l ? l.name : "New listing"}</h1>
      {l && <p className="mt-1 text-quiet">Status: <strong>{l.status}</strong>{l.status === "published" && <> · <a className="link" href={`/listing/${l.slug}`}>See it live</a></>}</p>}
      <div role="status" className="mt-3">
        {actionData?.done && <p className="font-semibold text-ok">{actionData.done}</p>}
        {errors && <p className="font-semibold text-bad">{errors.form ?? "Please fix the marked answers."}</p>}
      </div>
      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_20rem]">
        <Form method="post" noValidate className="order-last space-y-5 lg:order-none" key={l?.id ?? "new"}>
          <ListingFields taxonomy={taxonomy} values={l ?? undefined} errors={errors} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Text name="latitude" label="Latitude" inputMode="text" placeholder="-6.1622" values={l ?? undefined} errors={errors} />
            <Text name="longitude" label="Longitude" inputMode="text" placeholder="39.1890" values={l ?? undefined} errors={errors} />
          </div>
          <Text name="image_url" label="Picture link" hint="Use only pictures you own or have permission for." values={l ?? undefined} errors={errors} />
          <Text name="image_credit" label="Picture credit" values={l ?? undefined} errors={errors} />
          <Text name="source_url" label="Where the information came from" hint="A link visitors can check." values={l ?? undefined} errors={errors} />
          <button name="intent" value="save" className="btn btn-blue">{l ? "Save changes" : "Create listing"}</button>
        </Form>
        {l && (
          <aside className="space-y-8">
            {s && (
              <section>
                <h2 className="text-xl">Sent in by</h2>
                <p className="mt-2">{s.submitter_name}, {showPhone(s.submitter_phone)}<br /><span className="text-quiet">{s.reference} · {showDate(s.created_at)}</span></p>
                <a className="btn btn-line mt-3" target="_blank" rel="noopener" href={whatsappLink(s.submitter_phone, `Habari ${s.submitter_name}, hapa ni Juatz. Tunahakiki "${l.name}" (${s.reference}).`)}>Message them</a>
                {s.duplicate_of && <p className="mt-3 rounded-lg bg-[#fbe5e3] p-3">May repeat <Link className="link" to={`/admin/listing/${s.duplicate_of}`}>{l.duplicate_name}</Link></p>}
              </section>
            )}
            <section><h2 className="text-xl">Decision</h2><p className="mt-1 text-sm text-quiet">Save your changes first.</p><div className="mt-3 flex flex-wrap gap-2">{status("published", "Publish", "btn-main")}{status("rejected", "Reject", "btn-line")}{status("archived", "Archive", "btn-line")}</div></section>
            <section>
              <h2 className="text-xl">Verification</h2>
              {l.verified_at
                ? <Form method="post" className="mt-2"><p>Verified {showDate(l.verified_at)}: {l.verified_how}</p><button name="intent" value="unverify" className="btn btn-line mt-3">Remove the mark</button></Form>
                : <Form method="post" className="mt-2 space-y-3"><Text name="how" label="How did you check it?" placeholder="Called the number, owner confirmed" required errors={errors} /><button name="intent" value="verify" className="btn btn-blue">Mark as verified</button></Form>}
            </section>
          </aside>
        )}
      </div>
    </div>
  );
}
