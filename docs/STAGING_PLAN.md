# Staging deployment plan

**Approval A was given on 1 January 2027, and section 3 is done. Nothing has been deployed.** Prepared on 1 January 2027 for the code as it is: one Node.js program
(React Router, `server.mjs`) and one Supabase database.

## 1. What staging must prove

The things a computer cannot show: real Supabase rights and sign-in, real https, the visitor's address behind the host, a backup and restore
with Supabase, real phones, and an alert that arrives.

## 2. Two separate worlds

| | Staging | Production, later |
| --- | --- | --- |
| Supabase project | `juatz-staging` | `juatz-production`, a new empty project |
| Render project and web service | `juatz-staging` | `juatz-production` |
| Git branch | `staging` | `main` |
| Address | The `onrender.com` address Render gives | The company's domain |
| Settings and keys | Its own | Its own, never copied from staging |
| Admin login | Its own password | Its own password and two-step sign-in |
| Data | The six UNESCO places and invented test entries | Real listings only |
| Automatic publishing | Off | Off |

Rules: no real person's data in staging, no production key on a computer used for staging tests, and no copying of a database from one to the
other. Production starts from the migrations, not from staging. Production is not created in this plan.

## 3. One small change first (done)

Render can block visitors by IP address only on its Scale and Enterprise plans, so anybody with the address could open the test site, and Google
could list it. Added before staging:

- a `STAGING_PASSWORD` setting: when it is set, the whole site asks for a shared password, except `/health` and `/health/database`, and tells
  search engines to stay away. When it is not set, nothing changes. The code is in `server/staging.mjs`;
- 7 tests for both cases, in `tests/staging.test.mjs` and `tests/site/staging.test.mjs`;
- a GitHub check, `.github/workflows/check.yml`, that runs every test and the build on every upload.

When the browser asks, type any user name and the shared password.

## 4. Hosting

| Render setting | Value |
| --- | --- |
| Type, region | Web service, Node, Frankfurt. Supabase in Frankfurt (`eu-central-1`) too, so the two are close together |
| Build command | `npm ci --include=dev && npm run build` (tested on the GitHub copy) |
| Start command | `npm start` |
| Health check path | `/health`, not `/health/database`: Render restarts a service that fails for 60 seconds, and that cannot repair a database |
| Plan | Free to start. Starter for the last tests, because Free sleeps after 15 minutes and takes about a minute to wake |
| Automatic deploys | Off |

Not Vercel: it does not run `server.mjs`, so the new limits and most security headers would be missing.

## 5. Settings

You type these into Render yourself. Never paste them in a chat, an email or a file in the project.

| Name | Secret? | Staging value | Where it comes from |
| --- | --- | --- | --- |
| `SUPABASE_URL` | No | `https://….supabase.co` | Supabase staging, Project Settings > API |
| `SUPABASE_ANON_KEY` | Keep private | The **publishable** key. Never the secret or `service_role` key | The same page |
| `SITE_URL` | No | `https://` and the staging address, no `/` at the end | Render |
| `CLIENT_IP_HEADER` | No | `cf-connecting-ip`, until test 6 proves it | This plan |
| `NODE_VERSION` | No | `26.15.1`, the version that was tested. Without it, our `>=22.12` would bring in a newer one by surprise | This plan |
| `STAGING_PASSWORD` | Yes | A random one of 16 characters or more, in a password manager | You |
| `PORT` | No | Leave it out. Render sets it | |

Only on the computer that makes backups: `BACKUP_DATABASE_URL` (secret), `BACKUP_DIR`, `RESTORE_DATABASE_URL` (secret), and `PG_BIN` if needed.

## 6. Database

A new, empty staging project. In the SQL Editor, one file at a time, in this order. Stop at the first error.

1. `20261227000001_schema.sql`
2. `20261227000002_functions.sql`
3. `20270101000001_opportunity_rule.sql`
4. `20270101000002_verified_identity.sql`
5. `20270101000003_visitor_limits.sql`
6. `20270101000004_closed_by_default.sql`
7. `20270101000005_health.sql`
8. `seed.sql`, then `seed_places.sql`

File 5 drops and recreates one function. None deletes data. Supabase may warn about "destructive" commands in files 5 and 6 for that reason.

Then: turn off new sign-ups, add one staging admin, and run the admin line from the README. There is no automatic way back for a migration. On staging
you start again with an empty project; in production you would restore a backup into a new one.

## 7. Order of work

| Step | What | Who | Stop if |
| --- | --- | --- | --- |
| 1 | Save the waiting work. Make and test the change in section 3 | Done | |
| 2 | Create company accounts for email, Supabase and Render, with two-step sign-in. Accept their terms | **You** | |
| 3 | Create the Supabase project, run the files, turn off sign-ups, create the admin | You, with guidance | Any error |
| 4 | Create the Render service and type in the settings | You, with guidance | |
| 5 | Create the `staging` branch and start the first deployment | Claude, after approval B | The build or `/health` fails |
| 6 | Run the tests in section 8 | Claude and you | See section 8 |
| 7 | Report the results, good and bad | Claude | |
| 8 | Decide about production | **You** | |

## 8. Tests on staging

| # | Test | Passes when |
| --- | --- | --- |
| 1 | `npm run check:site -- https://staging-address`, with `STAGING_PASSWORD` set in that window | All five lines say ok |
| 1b | Open the address in a private window, without the password | Only "This is a private test site" |
| 2 | Open every page on a computer, an Android phone and an iPhone | Nothing is broken or blocked by the security policy |
| 3 | Call the database directly with the publishable key: read each table, and call each admin function | All refused. Only the ten public functions answer |
| 4 | Sign in, wrong password, sign out, an account that is not an admin | Only the admin gets in. The cookie is `Secure` and `HttpOnly` |
| 5 | Fixes 1 and 2 by hand in Admin | The job is refused. The mark disappears |
| 6 | 21 listings from one connection, 1 from mobile data, then a forged `CF-Connecting-IP` and a forged `X-Forwarded-For` | The 21st is refused, the phone gets through, and forging changes nothing |
| 7 | Supabase > Advisors > Security | No unexplained warning. "RLS enabled, no policy" is expected: the tables are closed on purpose |
| 8 | Wrong `SUPABASE_URL` for some minutes, then put it back | `/health` stays 200, `/health/database` says 503, and the alert arrives |
| 9 | Backup and restore, section 9 | Every table has the same number of rows |
| 10 | Roll back to the previous deployment | The old version is back within minutes |
| 11 | Light load: 20 visitors at once for one minute, on Starter | No errors. Most pages in under 2 seconds |

**No production if any of 1 to 9 fails.** Before production, also check that `STAGING_PASSWORD` is not set there, or visitors would be locked out.

## 9. Backup and restore practice

1. On your computer, type the staging session pooler address into `.env.backup`. Git ignores that file.
2. `npm run backup`. PostgreSQL 18 tools are installed here, which is new enough.
3. Create a third, empty Supabase project, `juatz-restore-test`. Run the seven migrations and no seed file.
4. Type its address into `.env.restore`, and run `npm run restore -- file`.
5. Compare by eye, write the result into BACKUP_AND_MONITORING.md, then you delete the third project.
6. Run the nightly job once by hand and open its encrypted file.

Supabase Free allows two active projects, so do this before production exists. Going back otherwise: in Render, Deploys > Rollback. On the
Hobby workspace it keeps the last 5 builds, a Free service's old builds expire after 7 days, and a rollback switches automatic deploys off.

## 10. Costs

From the companies' own price pages on 1 January 2027, before tax. Check them again before paying.

| | Staging | Production, smallest | Production, recommended |
| --- | --- | --- | --- |
| Render service | $0 (Free), or $7 a month (Starter) during the last tests | $7 | $7 |
| Render workspace | $0 (Hobby) | $0 | $0, or $25 (Pro) |
| Supabase | $0 (Free) | $0: no backups of its own, and paused after a quiet week | $25 (Pro): daily backups kept 7 days |
| **Each month** | **$0 to $7** | **$7** | **$32, or $57 with Render Pro** |

- Render charges Starter by the time used, so a test week costs about $2.
- Render describes Hobby as for "individuals building personal projects" and Pro for production teams. I found no sentence that forbids business use
  on Hobby, and none that allows it. Ask Render before launch.
- Hobby has one seat and includes 5 GB of traffic a month, then $0.15 for each GB. At about 0.4 MB for a first visit, 5 GB is roughly 12,000 first visits. This is an estimate.
- Supabase charges from $10 a month for each extra project in a paid organisation. Keep staging in a separate free organisation.
- Not priced: the domain, the email account and the uptime monitor.

## 11. Approvals

| | Allows | Does not allow |
| --- | --- | --- |
| **A** | Saving the waiting work, the change in section 3, uploading to the private repository | Creating or deploying anything |
| **B** | The staging branch and the first staging deployment, when your accounts are ready | Production, or spending money |
| **C** | Each purchase, named with its price | Anything not named |
| **D** | Production, after the staging report | |

Sources: [Render prices](https://render.com/pricing), [Render Free](https://render.com/docs/free), [health checks](https://render.com/docs/health-checks),
[rollbacks](https://render.com/docs/rollbacks), [IP rules](https://render.com/docs/inbound-ip-rules), [Node versions](https://render.com/docs/node-version),
[Supabase prices](https://supabase.com/pricing), [pausing](https://supabase.com/docs/guides/platform/free-project-pausing), [backups](https://supabase.com/docs/guides/platform/backups).
