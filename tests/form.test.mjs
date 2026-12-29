import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { adminSchema, cleanPhone, readForm, submissionSchema } from "../app/lib/listing-form.ts";

const form = (over = {}) => {
  const f = new FormData();
  const all = { category_slug: "jobs", name: "Test", description: "A sample used only inside the tests.", phone: "0712 345 678", source: "owner", submitter_name: "Tester", submitter_phone: "+255 712 345 678", request_key: randomUUID(), website: "", ...over };
  for (const [k, v] of Object.entries(all)) f.set(k, v);
  return f;
};

test("Tanzanian numbers are written one way", () => {
  for (const n of ["0712 345 678", "+255 712 345 678", "255712345678", "00255712345678"]) assert.equal(cleanPhone(n), "255712345678");
});
test("a good form passes and empty answers become null", () => {
  const { data } = readForm(submissionSchema, form({ website: "example.com" }));
  assert.equal(data.phone, "255712345678");
  assert.equal(data.website, "https://example.com");
  assert.equal(data.email, null);
  assert.equal(data.district, null);
});
test("bad answers get a message on the right field", () => {
  assert.ok(readForm(submissionSchema, form({ phone: "" })).errors.phone);
  assert.ok(readForm(submissionSchema, form({ website: "javascript:alert(1)" })).errors.website);
  assert.ok(readForm(submissionSchema, form({ submitter_phone: "12" })).errors.submitter_phone);
  assert.ok(readForm(adminSchema, form({ latitude: "-6.1" })).errors.longitude);
  assert.ok(readForm(adminSchema, form({ latitude: "51", longitude: "0" })).errors.latitude);
});
