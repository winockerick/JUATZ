# Backups, restoring and monitoring

## Where this stands (1 January 2027)

| Part | State |
| --- | --- |
| `/health` and `/health/database` | Implemented and tested |
| `npm run check:site` | Implemented and tested |
| `npm run backup` and `npm run restore` | Implemented. A full restore succeeded between two temporary PostgreSQL 18 databases on 1 January 2027 |
| Backup and restore with a real Supabase project | **Not tested.** No project exists yet |
| Nightly schedule | **Not running.** The instructions are below |
| Uptime monitor and alerts | **Not running.** They need a live address and a Juatz account |

Do not say "we have backups" until the nightly job has run and the restore practice below has worked with a real file.

## Nightly backup

`npm run backup` only reads. It saves every Juatz table and the admin logins to one `.sql.gz` file, and reads the file back
before it reports success. The design of the tables is not in it: that is in `supabase/migrations`, so keep the code too.
Pictures are links, so there are no picture files to save.

**The file holds names, phone numbers and admin login records. Never put it in GitHub's code, email or chat, and always encrypt it.**

It needs:

| Setting | Value |
| --- | --- |
| `BACKUP_DATABASE_URL` | Supabase > Connect > **Session pooler** address (port 5432), with the database password |
| `BACKUP_DIR` | A private folder outside the project |
| `PG_BIN` | Only if `pg_dump` is not found: the folder holding it. Its version must be the same as the database's, or newer |

By hand, put the first two in `.env.backup` (git ignores it) and run `npm run backup`.

### Every night, without anybody's computer

This GitHub Actions job is an example and **has not been run yet**. Use it in a private repository owned by Juatz. Save it as
`.github/workflows/backup.yml`, and add two repository secrets: `BACKUP_DATABASE_URL`, and `BACKUP_PASSPHRASE` (long and
random, also kept in the company's password manager: without it the backups cannot be opened).

```yaml
name: Nightly backup
on:
  schedule: [{ cron: "0 23 * * *" }] # 02:00 in Dar es Salaam
  workflow_dispatch:
permissions: { contents: read }
jobs:
  backup:
    runs-on: ubuntu-24.04
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - run: |
          sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
          sudo apt-get install -y postgresql-client-17
      - env:
          BACKUP_DATABASE_URL: ${{ secrets.BACKUP_DATABASE_URL }}
          BACKUP_PASSPHRASE: ${{ secrets.BACKUP_PASSPHRASE }}
          BACKUP_DIR: ${{ runner.temp }}/plain
          PG_BIN: /usr/lib/postgresql/17/bin
        run: |
          set -euo pipefail
          node scripts/backup.mjs
          mkdir "$RUNNER_TEMP/safe"
          for f in "$BACKUP_DIR"/*.sql.gz; do
            gpg --batch --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 \
              --output "$RUNNER_TEMP/safe/$(basename "$f").gpg" "$f" 3<<<"$BACKUP_PASSPHRASE"
          done
      - uses: actions/upload-artifact@v4
        with: { name: juatz-backup, path: "${{ runner.temp }}/safe/*.gpg", retention-days: 30, if-no-files-found: error }
```

Change `17` if Supabase shows another major version. GitHub emails the person who set the schedule when a run fails. It
can also skip a run without saying so, so look once a week that last night's file is there. Download one file a month and keep
it with another company. Supabase Pro adds its own daily backups, kept for 7 days; keep this job as well, because those copies
live in the same account as the database.

## Restoring

You restore into a **new** database, check it, and only then point the website at it. The old one stays untouched, so you can go back.

1. Create a new Supabase project. Run every file in `supabase/migrations` in order. **Do not run the seed files.**
2. If the file ends in `.gpg`: `gpg --output juatz.sql.gz --decrypt FILE.sql.gz.gpg`
3. Put the new project's session pooler address in `.env.restore` as `RESTORE_DATABASE_URL`.
4. Run `npm run restore -- juatz.sql.gz`. It refuses a database that already has data, puts in everything or nothing,
   and compares the number of rows in every table with the file.
5. Look for yourself: sign in to `/admin`, open five listings, search, and send one test listing.
6. Change `SUPABASE_URL` and `SUPABASE_ANON_KEY` on the website, restart it, and run `npm run check:site -- https://your-address`.
7. Delete the unencrypted file.

If step 4 reports `permission denied to set parameter "session_replication_role"`, stop and ask Supabase support. Do not remove
that line: listings would get new web addresses and printed QR codes would stop working.

**Practice** before launch and every three months, with last night's real file and a spare project. Write it down here:

| Date | File | Into | Result | Minutes | By |
| --- | --- | --- | --- | --- | --- |
| 1 Jan 2027 | Sample data | Temporary PostgreSQL 18 on a computer | Every value in 12 tables matched | under 1 | `npm run test:restore` |

## Monitoring

| Address | Question | Healthy | Who asks |
| --- | --- | --- | --- |
| `/health` | Is the website running? | 200 | The hosting company's health check |
| `/health/database` | Can it read its data, and save? | 200, otherwise 503 | The uptime monitor |

The hosting company must use `/health`. With `/health/database` it would restart a healthy website each time the database had a problem.
The database answer is remembered for 10 seconds. The reason for a failure is written in the server log, never shown to visitors.

**Set up when the site has an address**, in an account that belongs to Juatz (UptimeRobot, Better Stack or similar):

1. Monitor `https://your-address/health/database`, every 5 minutes. Alert when the answer is not 200.
2. Monitor `https://your-address/` for the word `Juatz`.
3. Turn on the warning for an expiring https certificate.
4. Send alerts to two people, by email and phone.
5. Test the alert on the staging site: give it a wrong `SUPABASE_URL`, wait for the message, and put it back.

In Supabase, look once a week at disk use and at Advisors > Security.

| Alert | First steps |
| --- | --- |
| Database down, website up | Supabase status page. Is the project paused, or the disk full? Then the server log |
| Both down | Hosting status page, the last deployment, the server log. Go back to the previous deployment if it was new |
| Data lost or damaged | Stop new changes and restore into a new project, as above |

## Testing the visitor address before launch

The sending limit needs each visitor's real address. A wrong setting would either let an abuser through or make everybody share one limit.

Render does not clearly document this. People who tested it report that Render sits behind Cloudflare, that Cloudflare refuses a
forged `CF-Connecting-IP`, and that a forged `X-Forwarded-For` is passed on. So start with `CLIENT_IP_HEADER=cf-connecting-ip` and prove it on staging:

1. From one connection send 20 listings in an hour. The 21st must be refused. Use a different sender phone number after every 10.
2. From a phone on mobile data send one. It must be accepted.
3. From the first connection, try again with a forged header: `curl -i -H "CF-Connecting-IP: 8.8.8.8" https://staging-address/health`.
   It must be refused, or the limit must still hold.
4. If the host also gives a second address that goes around Cloudflare, turn that address off.
