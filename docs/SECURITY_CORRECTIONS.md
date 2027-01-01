# Pre-launch corrections, version 0.1.0 (1 January 2027)

Six confirmed problems were corrected. The screens, the frameworks and the working functions were kept. Nothing was deployed,
and no live database was touched: none exists yet.

- **Implemented**: the code is written.
- **Tested**: automated tests pass on a computer with a throwaway database.
- **Verified**: seen working on the real service. **Nothing here is verified yet**, because there is no Supabase project or host.

| # | Problem | Implemented | Tested | Verified live |
| --- | --- | --- | --- | --- |
| 1 | Job without closing date or source | Yes | Yes, and in a browser | No |
| 2 | Verified mark kept after a change of identity | Yes | Yes, and in a browser | No |
| 3 | One abuser could block every sender | Yes | Yes, and with 30 simultaneous requests on PostgreSQL 18 | No: the host's address header must be proved |
| 4 | New database objects open to visitors | Yes | Yes | No |
| 5 | Security headers depended on Vercel | Yes | Yes, and in a browser | No: HSTS needs real https |
| 6 | Health check | Yes | Yes | No |
| 6 | Backup and restore tools | Yes | Yes, a real restore on PostgreSQL 18 | No: never run with Supabase |
| 6 | Nightly schedule, uptime monitor, alerts | **Documented only** | No | No |

## Cause and correction

**1. Jobs.** Only the Publish button checked the rule, so editing went around it. The rule is now on the table and covers creating,
editing and publishing by any route. Rejecting and archiving always work. The migration warns about older bad rows and changes none.

**2. Verified mark.** Only phone and WhatsApp were compared. Now a change of name, phone, WhatsApp, website or email removes the mark
and its note. Other edits keep it. The listing stays live.

**3. Sending limit.** There was one count for the whole country. Now each internet connection may send 20 listings an hour and 60 a day.
Problem reports had the same fault and have the same separate limit. The limit of 10 listings a day for each sender's phone stays.
Mistakes and double taps are not counted. Headers that visitors can fake are ignored unless the one that the host controls is named in
`CLIENT_IP_HEADER`. Addresses are stored only as fingerprints that cannot be read back after a day. Against robots, the form is
sealed by the server and refuses an answer within 3 seconds of opening, besides the hidden box that existed already.

**4. Default rights.** Supabase opens new tables and functions to visitors, and PostgreSQL opens functions to everybody. New objects
now start closed. Supabase's own service role keeps its rights. The README said the opposite of the truth and is corrected.

**5. Headers.** `server.mjs` replaces the `react-router-serve` command, using the same parts that were inside it, and sends the headers with
every page, file and error. The content security policy has no `unsafe` exception. Pictures may come from any https site, because
admins paste picture links. Pages are no longer kept by shared caches, since each has a one-time script password.

**6. Health, backups, monitoring.** See [BACKUP_AND_MONITORING.md](BACKUP_AND_MONITORING.md).

## Database migrations

Run in this order, after the two from December. None changes or deletes a row.

| File | What it does |
| --- | --- |
| `20270101000001_opportunity_rule.sql` | Adds the rule for jobs and other opportunities |
| `20270101000002_verified_identity.sql` | Adds the rule for the Verified mark |
| `20270101000003_visitor_limits.sql` | Adds the `private` schema and limits, updates `submit_listing`, and drops and recreates `report_listing` in one transaction to give it one more parameter |
| `20270101000004_closed_by_default.sql` | Closes new objects. Rights only |
| `20270101000005_health.sql` | Adds `health()` |

## Files

| | |
| --- | --- |
| New, server | `server.mjs`, `server/app.mjs`, `server/security.mjs`, `server/visitor.mjs` |
| New, app | `app/entry.server.tsx`, `app/context.d.ts`, `app/poster.css`, `app/lib/form-seal.server.ts`, `app/lib/health.server.ts`, `app/routes/health.ts`, `app/routes/health-database.ts` |
| New, scripts | `backup.mjs`, `restore.mjs`, `postgres.mjs`, `check-site.mjs` |
| New, tests | `helpers`, `listing-rules`, `visitor-limits`, `permissions`, `security-headers`, `health`, `site/` (4 files), `postgres/restore` |
| New, documents | this file, `BACKUP_AND_MONITORING.md` |
| Changed, app | `lib/db.server.ts`, `routes.ts`, and the routes `add`, `admin-listing`, `home`, `listing`, `poster` |
| Changed, other | `package.json`, `package-lock.json`, `scripts/dev-local.mjs`, `scripts/local-db.mjs`, `tests/database.test.mjs` (one name added), `.env.example`, `README.md`, `docs/ASSESSMENT.md` |

Packages: `@react-router/serve` was removed. `express`, `compression`, `morgan` and `@react-router/express`, which it had brought along, are now named directly.

## Results, 1 January 2027

Run on a clean copy installed with `npm ci`, Node 26.15.1, Windows 11.

| Check | Result |
| --- | --- |
| `npm test` | 46 of 46 passed (15 before this work) |
| `npm run typecheck` | No errors |
| `npm run build` | Succeeded |
| `npm run test:site` | 5 of 5 passed |
| `npm run test:restore` | 4 of 4 passed, PostgreSQL 18.4 |
| `npm audit` | 3 moderate warnings, all from the Vercel build tool, which the running site does not use |

Each new rule's tests were run first without the correction for problems 1, 2 and 4, and failed as expected.

## What remains

Limits of these corrections:

- People on one mobile network can share an address. An abuser there can still use up the share of those others for up to an hour.
- Above 2,000 listings (or reports) an hour in total, everybody must wait. One connection cannot reach that.
- Somebody who steals `SUPABASE_ANON_KEY` can call the database directly and invent visitor addresses. Only the server has the key.
- A robot that drives a real browser slowly passes the form. Add a CAPTCHA such as Turnstile if it happens. Nothing appears without approval.
- Changing a listing's category, organisation or source keeps the Verified mark.
- On Vercel the new headers and limits would not work. See the README.

Found earlier and not part of this work:

- No limit on sign-in attempts in the app and no two-step sign-in. The login cookie lasts up to 400 days.
- View and search numbers can be inflated by anybody.
- Some malformed requests give a 500 error, and very large uploads are untested.
- Admin lists stop at 200 listings and 50 reports. There is no record of which admin did what.
- No privacy policy, terms, or tool to delete a person's data. Check the Personal Data Protection Act.
- Automatic checks on GitHub were added later: `.github/workflows/check.yml`.

## Needed before deployment

1. Accounts owned by Juatz for GitHub, Supabase, hosting, domain and monitoring, with two-step sign-in.
2. A staging Supabase project and website. Run all seven migrations, then the three commands above and `npm run check:site`.
3. `SITE_URL` with https, and `CLIENT_IP_HEADER` proved with the steps in BACKUP_AND_MONITORING.md.
4. Sign-ups turned off in Supabase, and sign-in limits checked there.
5. The nightly backup running, and one restore practised with its real file.
6. The uptime monitor running, and one alert received.
7. Privacy policy and terms.

## Going back

The complete project from before this work is in `D:\JUATZ-backups\2027-01-01-before-security-fixes`, and is commit `3e30a8d` in git.
The older code also works with the new database, so a live website could go back without touching the data.
