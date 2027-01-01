import { randomUUID } from "node:crypto";
import { useEffect, useRef } from "react";
import { data, Form, Link, useNavigation } from "react-router";
import type { Route } from "./+types/add";
import { ListingFields, Text } from "~/components/fields";
import { call, DbError, formSecret, getTaxonomy } from "~/lib/db.server";
import { checkSeal, makeSeal, type Seal } from "~/lib/form-seal.server";
import { pageMeta } from "~/lib/format";
import { readForm, submissionSchema, type Errors } from "~/lib/listing-form";

export const meta: Route.MetaFunction = () => pageMeta("Add a listing | Juatz", "Put your business, service, job or favourite place on Juatz for free.");

export async function loader({ request }: Route.LoaderArgs) {
  return data({ taxonomy: await getTaxonomy(), section: new URL(request.url).searchParams.get("section"), seal: makeSeal(formSecret(), randomUUID()) }, { headers: { "Cache-Control": "no-store" } });
}

const LIMITS = {
  TOO_MANY_CONNECTION: "Many listings were sent from your internet connection. Please wait an hour and send again. Nothing you wrote is lost.",
  TOO_MANY_TOTAL: "We are receiving too many listings right now. Please wait an hour and send again. Nothing you wrote is lost.",
  TOO_MANY: "You have sent many listings today. Please continue tomorrow.",
};

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  if (form.get("nickname")) return { reference: "JTZ-RECEIVED" }; // only robots fill the hidden box
  const { data: input, errors } = readForm(submissionSchema, form);
  if (errors) return data({ errors }, { status: 400 });
  const sealed = checkSeal(formSecret(), input.request_key, String(form.get("stamp") ?? ""));
  if (sealed !== "ok") {
    const message = sealed === "fast" ? "That was very quick. Please check your answers and send again." : "This page was open during an update. Please wait a few seconds and send again. Nothing you wrote is lost.";
    return data({ errors: { form: message } as Record<string, string>, ...(sealed === "bad" && { seal: makeSeal(formSecret(), input.request_key) }) }, { status: 400 });
  }
  const taxonomy = await getTaxonomy();
  const section = taxonomy.categories.find((c) => c.slug === input.category_slug)?.section;
  if (!section) return data({ errors: { category_slug: "Choose a category" } }, { status: 400 });
  if (section === "opportunities" && (!input.expires_on || !input.website))
    return data({ errors: { ...(!input.expires_on && { expires_on: "Add the closing date" }), ...(!input.website && { website: "Add the official link" }) } as Record<string, string> }, { status: 400 });
  try {
    return { reference: await call<string>("submit_listing", { p: { ...input, visitor: context.visitorIp ?? null } }) };
  } catch (error) {
    if (!(error instanceof DbError)) throw error;
    const limit = LIMITS[error.message as keyof typeof LIMITS];
    return data({ errors: { form: limit ?? "We could not save this. Check your answers and try again." } as Record<string, string> }, { status: limit ? 429 : 400 });
  }
}

export default function Add({ loaderData, actionData }: Route.ComponentProps) {
  const busy = useNavigation().formMethod === "POST";
  const top = useRef<HTMLDivElement>(null);
  const errors: Errors | undefined = actionData && "errors" in actionData ? actionData.errors : undefined;
  const seal = (actionData as { seal?: Seal } | undefined)?.seal ?? loaderData.seal;
  useEffect(() => {
    if (!errors) return;
    const first = document.querySelector<HTMLElement>("[aria-invalid=true]");
    if (first) first.focus(); else top.current?.focus();
  }, [errors]);

  if (actionData && "reference" in actionData)
    return (
      <div className="wrap max-w-2xl py-12">
        <h1 className="text-3xl sm:text-4xl">Asante. We have your listing.</h1>
        <p className="mt-4 text-lg">Your reference is <strong className="whitespace-nowrap rounded bg-goldsoft px-2 py-1">{actionData.reference}</strong></p>
        <p className="mt-4">A person checks every listing before it appears. We may call or message you to confirm the details.</p>
        <div className="mt-6 flex flex-wrap gap-3"><a className="btn btn-main" href="/add">Add another</a><Link className="btn btn-line" to="/">Go to the home page</Link></div>
      </div>
    );
  return (
    <div className="wrap max-w-2xl py-8">
      <h1 className="text-3xl sm:text-4xl">Add a listing</h1>
      <p className="mt-3 text-quiet">Free. We check every listing before it goes live. Only add things that are real.</p>
      <Form method="post" className="mt-6 space-y-5" noValidate={Boolean(errors)}>
        <div ref={top} tabIndex={-1} role="alert" className="outline-none">
          {errors && <p className="rounded-lg border-2 border-bad p-3 font-semibold text-bad">{errors.form ?? "Please fix the marked answers. Nothing you wrote is lost."}</p>}
        </div>
        <input type="hidden" name="request_key" value={seal.key} />
        <input type="hidden" name="stamp" value={seal.stamp} />
        <div hidden><label>Leave this empty<input name="nickname" tabIndex={-1} autoComplete="off" /></label></div>
        <ListingFields taxonomy={loaderData.taxonomy} errors={errors} section={loaderData.section} />
        <fieldset className="space-y-5 rounded-xl bg-sky p-5">
          <legend className="contents"><span className="font-display text-xl font-bold">About you</span></legend>
          <p className="text-quiet">Not shown to the public. We use it only to check this listing.</p>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {([["owner", "I own or manage it"], ["community", "I am sharing it"]] as const).map(([v, label]) => (
              <label key={v} className="flex min-h-11 items-center gap-2"><input type="radio" name="source" value={v} required className="size-5 accent-blue" />{label}</label>
            ))}
          </div>
          {errors?.source && <p className="text-sm font-semibold text-bad">{errors.source}</p>}
          <Text name="submitter_name" label="Your name" autoComplete="name" required maxLength={100} errors={errors} />
          <Text name="submitter_phone" label="Your phone or WhatsApp" type="tel" inputMode="tel" autoComplete="tel" placeholder="0712 345 678" required errors={errors} />
        </fieldset>
        <button className="btn btn-main w-full sm:w-auto" disabled={busy}>{busy ? "Sending…" : "Send for checking"}</button>
      </Form>
    </div>
  );
}
