export type Card = {
  slug: string; name: string; summary: string; organisation: string | null; category: string; category_slug: string; section: string;
  region: string | null; district: string | null; ward: string | null; image_url: string | null;
  whatsapp: string | null; phone: string | null; expires_on: string | null; verified: boolean;
};
export type Listing = Card & {
  description: string; address: string | null; latitude: number | null; longitude: number | null; email: string | null; website: string | null;
  image_credit: string | null; opening_hours: string | null; source: "owner" | "community" | "team"; source_url: string | null;
  verified_at: string | null; updated_at: string; related: Card[];
};
export type Taxonomy = {
  sections: { slug: string; name: string; name_sw: string; blurb: string }[];
  categories: { slug: string; name: string; section: string }[];
  regions: { slug: string; name: string }[];
};
export type SearchResult = { total: number; results: Card[]; exact: boolean; place: string | null };
export type Status = "pending" | "published" | "rejected" | "archived";
export type AdminRow = {
  id: string; slug: string; name: string; status: Status; source: string; verified_at: string | null; expired: boolean | null; created_at: string;
  category: string; region: string | null; reference: string | null; duplicate_name: string | null; duplicate_id: string | null;
};
export type Submission = { reference: string; submitter_name: string; submitter_phone: string; created_at: string; duplicate_of: string | null };
export type AdminListing = {
  id: string; slug: string; name: string; status: Status; verified_at: string | null; verified_how: string | null; duplicate_name: string | null;
  submission: Submission | null; [field: string]: string | number | null | Submission;
};
export type Overview = {
  pending: number; live: number; verified: number; submitted_week: number; views_week: number; contacts_week: number; searches_week: number; empty_week: number;
  missing: { query: string; times: number }[];
  reports: { id: string; reason: string; details: string | null; created_at: string; listing_id: string; name: string }[];
};
