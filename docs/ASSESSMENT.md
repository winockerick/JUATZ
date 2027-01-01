# Juatz: assessment and plan (27 December 2026)

Juatz starts from an empty folder. This covers the first version, what was borrowed from the Sabri prompt, and the next 30 days.

## 1. Product

**Strong:** one clear promise, and WhatsApp as the way to make contact.

**Weak assumptions to challenge**

- *Five sections for all of Tanzania is too wide.* An empty directory loses people on the first visit. Launch with one city and two or three categories that are really full, for example repair people, food and places to stay in Dar es Salaam. The other sections can wait.
- *Businesses will add themselves.* Not at the start. The team must add the first 100 by hand, with permission.
- *AI search matters early.* It does not. Listings do. The "looked for, but we have none" list in Admin tells you what to add.

## 2. Technical choices

| Choice | Why |
| --- | --- |
| React + Vite with server rendering | A plain Vite app sends Google and WhatsApp previews an empty page. |
| No separate backend | The same app handles the server work. One less thing to host. `server.mjs` only starts it, adds security headers and reads the visitor's address. |
| Supabase, functions only | Tables are closed to browsers, so moderation cannot be bypassed with the public key. |
| No visitor accounts yet | Saving works on the device. Accounts belong to stage 2. |

## 3. What was taken from the Sabri prompt

| Taken | How Juatz uses it |
| --- | --- |
| QR codes and print sheets | An A5 poster for each listing, to put on a shop counter |
| Booking reference ID | Every submission gets a `JTZ-` reference |
| Shared Zod checks | One set of rules for forms, checked again in the database |
| Roles enforced on the server | The database refuses admin work from anybody else |
| Atomic, repeat-safe saving | A double tap on slow internet creates one listing |
| Activity reports with a status | "Report wrong information" with an open and done state |

**Left out:** POS, stock, commission, payroll, attendance, chat, financial reports, subdomains, a VPS and Nginx. They run one company's internal work and would cost Juatz money and time.
**Maybe later:** appointment booking and commission tracking, once businesses pay for leads.

## 4. Stage 1 status

Done: home, search in English and Kiswahili, categories, listing pages, location and map link, WhatsApp and calls, submission form, admin, saving, sharing, reporting, duplicate warnings, expiry of opportunities, sitemap.

Missing:

- Picture upload. Admin can only paste a picture link.
- "Near me" uses no GPS. The words are ignored.
- Kiswahili screens. Only search understands Kiswahili.
- An alert when a listing arrives. Check Admin daily.

## 5. Risks

| Risk | Answer |
| --- | --- |
| Job scams | A closing date and an official link are required. Check each link yourself. |
| Old phone numbers | Changing the name, a number, the website or the email removes the Verified mark. Re-check listings every six months. |
| Spam | Limits for each phone number and each internet connection, a sealed form that stops simple robots, and nothing appears without approval. Add a CAPTCHA if robots still get through. |
| Personal data | You hold people's names and numbers. Check your duties under Tanzania's Personal Data Protection Act before launch. |
| Losing data | The free database plan has no automatic backups. Set up the nightly backup in BACKUP_AND_MONITORING.md. |

## 6. First 30 days

| Days | Work | Done when |
| --- | --- | --- |
| 1–3 | Put it online, choose the city and categories | A friend can open it on their phone |
| 4–14 | Visit and call businesses, add 100 real listings, leave QR posters | 100 live, 50 verified |
| 15–21 | Share in WhatsApp groups, Instagram and one university | 300 searches in a week |
| 22–30 | Fill the missing searches. Ask 10 businesses if anybody contacted them | You know if enquiries happen |

**Decide on day 30 by contacts per search.** These targets are starting guesses, not industry figures. If people search but do not contact anybody, fix the listings before building anything new. Do not charge until businesses tell you Juatz sent them customers.

## 7. Next to build, in order

1. Picture upload, made small for slow internet
2. New submission alerts
3. Kiswahili screens
4. Map and "near me"
5. Owner accounts, then reviews
