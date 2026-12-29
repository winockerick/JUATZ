import { z } from "zod";

/** 0712 345 678, +255 712 345 678 and 255712345678 all become 255712345678. */
export function cleanPhone(value: string): string {
  const digits = value.replace(/\D/g, "").replace(/^00/, "");
  return digits.length === 10 && digits.startsWith("0") ? `255${digits.slice(1)}` : digits;
}

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const text = (max: number) => z.preprocess(blank, z.string().trim().max(max, `Keep this under ${max} characters`).nullish().transform((v) => v ?? null));
const phoneRule = z.string().transform(cleanPhone).pipe(z.string().regex(/^[1-9]\d{8,14}$/, "Check this number, for example 0712 345 678"));
const phone = z.preprocess(blank, phoneRule.nullish().transform((v) => v ?? null));
const link = z.preprocess((v) => {
  const s = blank(v);
  return typeof s === "string" && !/^[a-z]+:/i.test(s.trim()) ? `https://${s.trim()}` : s;
}, z.url({ protocol: /^https?$/, hostname: z.regexes.domain, error: "Check this link" }).max(500).nullish().transform((v) => v ?? null));
const number = (min: number, max: number) => z.preprocess(blank, z.coerce.number("Use a number").min(min, "This is outside Tanzania").max(max, "This is outside Tanzania").nullish().transform((v) => v ?? null));
const date = z.preprocess(blank, z.iso.date("Choose a date").nullish().transform((v) => v ?? null));

const shape = {
  category_slug: z.string("Choose a category").min(1, "Choose a category"),
  name: z.string().trim().min(2, "Write the name").max(120, "Keep the name under 120 characters"),
  description: z.string().trim().min(20, "Write at least one full sentence").max(5000, "Keep this under 5,000 characters"),
  organisation: text(120), region_slug: text(60), district: text(80), ward: text(80), address: text(200),
  phone, whatsapp: phone, email: z.preprocess(blank, z.email("Check this email").max(200).nullish().transform((v) => v ?? null)),
  website: link, opening_hours: text(200), expires_on: date,
};

export const submissionSchema = z.object({
  ...shape,
  source: z.enum(["owner", "community"], "Choose one"),
  submitter_name: z.string().trim().min(2, "Write your name").max(100),
  submitter_phone: phoneRule,
  request_key: z.uuid(),
}).superRefine((v, ctx) => {
  if (!v.phone && !v.whatsapp && !v.email && !v.website)
    ctx.addIssue({ code: "custom", path: ["phone"], message: "Add at least one way to reach them: phone, WhatsApp, email or website" });
});

export const adminSchema = z.object({
  ...shape, latitude: number(-12, 0), longitude: number(29, 41), image_credit: text(200), source_url: link,
  image_url: link.refine((v) => !v || v.startsWith("https://"), "Pictures need an https link"),
}).refine((v) => (v.latitude === null) === (v.longitude === null), { path: ["longitude"], message: "Fill in both, or neither" });

export type Errors = Record<string, string>;

export function readForm<S extends z.ZodType>(schema: S, form: FormData): { data: z.output<S>; errors?: undefined } | { data?: undefined; errors: Errors } {
  const result = schema.safeParse(Object.fromEntries(form));
  if (result.success) return { data: result.data };
  const errors: Errors = {};
  for (const issue of result.error.issues) errors[String(issue.path[0] ?? "form")] ??= issue.message;
  return { errors };
}
