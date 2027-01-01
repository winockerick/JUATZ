# Implementation and verification report

1 January 2027, version 0.1.0, commit `31394bd23bd7a7049c87766c1b62e65f108cfcdd`. Nothing has been deployed or bought.

Words used: **implemented** = the code is written. **Tested** = an automated test ran and passed on a computer, with a
throwaway database. **Verified live** = seen working on the real service. Nothing is verified live yet.

## 1. The six fixes

| # | Cause | How it was corrected | Main files |
| --- | --- | --- | --- |
| 1. Jobs without a closing date or source | Only the Publish button checked. Editing a live business into a job went around it | A rule on the `listings` table refuses it on create, edit and publish, by any route. Rejecting and archiving always work | `migrations/20270101000001_opportunity_rule.sql`, `app/routes/admin-listing.tsx` (message) |
| 2. Verified mark kept after a change of identity | Only phone and WhatsApp were compared | A change of name, phone, WhatsApp, website or email removes the mark and its note. Other edits keep it | `migrations/20270101000002_verified_identity.sql` |
| 3. One abuser could block everybody | One count of 200 an hour for the whole country | Each connection gets 20 an hour and 60 a day, and the same separately for problem reports. Headers a visitor can fake are ignored. The form is sealed and refuses robots that answer within 3 seconds. Addresses are kept only as fingerprints that change daily | `migrations/20270101000003_visitor_limits.sql`, `server.mjs`, `server/app.mjs`, `server/visitor.mjs`, `app/lib/form-seal.server.ts`, `app/lib/db.server.ts`, `app/routes/add.tsx`, `app/routes/listing.tsx`, `app/context.d.ts` |
| 4. New database objects open to visitors | Supabase's and PostgreSQL's own defaults, and a README that said the opposite | New tables, views, sequences and functions start closed. Supabase's service role keeps its rights | `migrations/20270101000004_closed_by_default.sql`, `README.md` |
| 5. Security headers only on Vercel | They were in `vercel.json` | The app sends them with every page, file and error: a content security policy with no `unsafe` exception, HSTS when the site has https, and five more | `server/security.mjs`, `server/app.mjs`, `app/entry.server.tsx`, `app/poster.css`, `app/routes/poster.tsx`, `home.tsx`, `listing.tsx` |
| 6. No health check, backup or monitoring | Never built | `/health`, `/health/database`, a site checker, and backup and restore tools. The nightly job and alerts are **instructions only** | `migrations/20270101000005_health.sql`, `app/routes/health.ts`, `health-database.ts`, `app/lib/health.server.ts`, `scripts/backup.mjs`, `restore.mjs`, `postgres.mjs`, `check-site.mjs`, `docs/BACKUP_AND_MONITORING.md` |

Every file, with the support and test files, is in [SECURITY_CORRECTIONS.md](SECURITY_CORRECTIONS.md). The commit changed 48 files.

## 2. Regression tests

There were 15 tests before. 40 were added.

| Fix | Tests | Seen failing without the fix? |
| --- | --- | --- |
| 1 | 5 in `tests/listing-rules.test.mjs`: editing a business into each of the 5 kinds of opportunity; a live job losing its date or source; creating by visitors and team; a direct table change; older bad rows | Yes, 4 of 5. The fifth checks that older rows are left alone |
| 2 | 3 in the same file: each of the 5 fields changed, removed or added; other edits; verifying again | Yes, 1 of 3. The other two guard what must not change |
| 3 | 12 in `tests/visitor-limits.test.mjs`, 1 in `tests/site/limits.test.mjs` on the built site, 1 in `tests/postgres/restore.test.mjs` with 30 simultaneous requests | Not run against the old code |
| 4 | 5 in `tests/permissions.test.mjs`, including a pretend careless future migration | Yes, 3 of 5 |
| 5 | 3 in `tests/security-headers.test.mjs`, 2 in `tests/site/security.test.mjs` on the built site | Not run against the old code |
| 6 | 3 in `tests/health.test.mjs`, 2 in `tests/site/health.test.mjs`, 3 in `tests/postgres/restore.test.mjs` | Not run: the parts did not exist |

## 3. Results

Run on 1 January 2027 on Windows 11, Node 26.15.1, PostgreSQL 18.4. "GitHub copy" is a new download of commit `31394bd`, installed with
`npm ci`. "Working folder" is that commit plus the home page photo, which is not on GitHub yet.

| Check | Command | GitHub copy | Working folder |
| --- | --- | --- | --- |
| Main tests | `npm test` | 46 passed, 0 failed, 0 skipped | 46 passed, 0 failed, 0 skipped |
| Types | `npm run typecheck` | No errors | No errors |
| Production build | `npm run build` | Succeeded, with `NODE_ENV=production` as a host may set it | Succeeded |
| Built website | `npm run test:site` | 5 passed, 0 failed, 0 skipped | 5 passed, 0 failed, 0 skipped |
| Backup and restore | `npm run test:restore` | 4 passed, 0 failed, 0 skipped | 4 passed, 0 failed, 0 skipped |
| Known weaknesses | `npm audit` | Not run separately | 3 moderate, all from the Vercel build tool, which the running site does not use |

The main tests use PGlite, a PostgreSQL that runs inside Node, set up to resemble Supabase. It is not Supabase.

## 4. Git

| | |
| --- | --- |
| Commit on the computer | `31394bd23bd7a7049c87766c1b62e65f108cfcdd` |
| Commit on GitHub, branch `main` | `31394bd23bd7a7049c87766c1b62e65f108cfcdd`, the same |
| Does the working folder match? | **No.** The home page photo is waiting for approval: `app/app.css`, `app/routes/home.tsx`, `app/routes/about.tsx` and two pictures in `app/images/`. So are this report and the staging plan |

## 5. Not finished and not verified

**Never tried:** a real Supabase project (rights, sign-in, and whether a restore is allowed to pause triggers there), a real host, real https,
how the host passes on visitors' addresses, real phones, printed posters, many visitors at once, very large uploads.

**Only written down:** the nightly backup, the uptime monitor and its alerts.

**Known risks:**

1. People on one mobile network can share an address, so an abuser can use up their share for up to an hour.
2. A wrong `CLIENT_IP_HEADER` would break the limits. It must be proved on staging.
3. No limit on sign-in attempts in the app, no two-step sign-in, and a login cookie that can last 400 days.
4. Somebody who steals `SUPABASE_ANON_KEY` could go around the limits for each connection. Only the server has it.
5. View and search numbers can be inflated. Some malformed requests give a 500 error.
6. Admin lists stop at 200 listings and 50 reports. There is no record of which admin did what.
7. No privacy policy, terms, or tool to delete a person's data. The data would be kept outside Tanzania, so get advice on the Personal Data Protection Act.
8. No automatic checks on GitHub.
9. The repository is in a personal account, not a company one.
