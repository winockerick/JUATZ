import { useState } from "react";
import type { Errors } from "~/lib/listing-form";
import type { Taxonomy } from "~/lib/types";

type Values = Record<string, unknown>;
type Common = { name: string; label: string; hint?: string; errors?: Errors; values?: Values; required?: boolean };

const ids = (name: string, error?: string, hint?: string) => ({
  id: name, name, "aria-invalid": error ? true : undefined, "aria-describedby": error || hint ? `${name}-note` : undefined,
});
function Wrap({ name, label, hint, error, required, children }: { name: string; label: string; hint?: string; error?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block font-semibold">{label}{!required && <span className="font-normal text-quiet"> (optional)</span>}</label>
      {children}
      {(error || hint) && <p id={`${name}-note`} className={`mt-1 text-sm ${error ? "font-semibold text-bad" : "text-quiet"}`}>{error ?? hint}</p>}
    </div>
  );
}
const start = (values: Values | undefined, name: string) => (values?.[name] ?? "") as string | number;

export function Text({ name, label, hint, errors, values, required, ...rest }: Common & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">) {
  return (
    <Wrap {...{ name, label, hint, required }} error={errors?.[name]}>
      <input {...ids(name, errors?.[name], hint)} defaultValue={start(values, name)} required={required} className="field" {...rest} />
    </Wrap>
  );
}

/** The questions shared by the public form and the admin form. */
export function ListingFields({ taxonomy, values, errors, section }: { taxonomy: Taxonomy; values?: Values; errors?: Errors; section?: string | null }) {
  const [category, setCategory] = useState(String(values?.category_slug ?? ""));
  const kind = taxonomy.categories.find((c) => c.slug === category)?.section ?? section;
  const common = { errors, values };
  const opportunity = kind === "opportunities";
  const groups = [...taxonomy.sections].sort((a, b) => Number(b.slug === section) - Number(a.slug === section));
  return (
    <>
      <Wrap name="category_slug" label="Category" error={errors?.category_slug} required>
        <select {...ids("category_slug", errors?.category_slug)} value={category} onChange={(e) => setCategory(e.target.value)} required className="field">
          <option value="">Choose…</option>
          {groups.map((s) => (
            <optgroup key={s.slug} label={s.name}>
              {taxonomy.categories.filter((c) => c.section === s.slug).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </optgroup>
          ))}
        </select>
      </Wrap>
      <Text name="name" label={opportunity ? "Title" : "Name"} required maxLength={120} {...common} />
      {(opportunity || kind === "community" || Boolean(values?.organisation)) && <Text name="organisation" label="Organisation" maxLength={120} {...common} />}
      <Wrap name="description" label="Description" hint="What is it, who is it for, and what should people know before they go or call?" error={errors?.description} required>
        <textarea {...ids("description", errors?.description, "hint")} rows={5} defaultValue={start(values, "description")} required minLength={20} maxLength={5000} className="field" />
      </Wrap>
      {(opportunity || kind === "community" || Boolean(values?.expires_on)) &&
        <Text name="expires_on" type="date" label={opportunity ? "Closing date" : "Last day"} required={opportunity} hint="It leaves Juatz after this day." {...common} />}
      <div className="grid gap-5 sm:grid-cols-2">
        <Wrap name="region_slug" label="Region" error={errors?.region_slug}>
          <select {...ids("region_slug", errors?.region_slug)} defaultValue={start(values, "region_slug")} className="field">
            <option value="">All Tanzania, or online</option>
            {taxonomy.regions.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
          </select>
        </Wrap>
        <Text name="district" label="District or town" maxLength={80} {...common} />
        <Text name="ward" label="Ward or neighbourhood" maxLength={80} {...common} />
        <Text name="address" label="Street or landmark" maxLength={200} {...common} />
        <Text name="phone" label="Phone" type="tel" inputMode="tel" placeholder="0712 345 678" {...common} />
        <Text name="whatsapp" label="WhatsApp" type="tel" inputMode="tel" placeholder="0712 345 678" {...common} />
        <Text name="email" label="Email" type="email" {...common} />
        <Text name="website" label={opportunity ? "Official link to apply" : "Website or social page"} inputMode="url" required={opportunity} {...common} />
      </div>
      {!opportunity && <Text name="opening_hours" label="Opening hours" placeholder="Mon to Sat, 8:00 to 18:00" maxLength={200} {...common} />}
    </>
  );
}
