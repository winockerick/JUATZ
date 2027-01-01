# Juatz: Jua Tanzania

Find places, businesses, opportunities and services in Tanzania.
React + Vite (React Router with server rendering), Tailwind CSS and Supabase.

## See it on your computer

No accounts needed. The data is temporary and disappears when you stop it.

```
npm install
npm run dev:local
```

Open http://localhost:5173. Admin is at `/admin`; the local sign-in is written in `scripts/dev-local.mjs`.

## Going live

Juatz is one Node program plus a Supabase database. Nothing is online yet.

1. **Supabase**: create a project. In the SQL Editor run **every** file in `supabase/migrations`, in the order of
   their names, then `supabase/seed.sql`, then `supabase/seed_places.sql` (optional, six UNESCO sites).
2. **Admin**: in Authentication > Users add yourself. In Authentication > Sign In turn off new sign-ups.
   Then run: `update public.profiles set is_admin = true where id = (select id from auth.users where email = 'YOUR EMAIL');`
3. **Hosting**: any company that runs Node 22.12 or newer. Build with `npm ci && npm run build`, start with `npm start`,
   and set the health check to `/health`.
4. **Settings**: add the values from `.env.example` in the hosting company's own settings page, never in a file you share.
5. **Backups and alerts**: set them up before the first real listing. See [docs/BACKUP_AND_MONITORING.md](docs/BACKUP_AND_MONITORING.md).

When updating a live site, run new migrations first and publish the new code second.

`vercel.json` still builds on Vercel, but Vercel does not use `server.mjs`. There you would lose the content security
policy, HSTS and the sending limit for each visitor, so do not launch on it as it is.

## Commands

| Command | What it does |
| --- | --- |
| `npm test` | Database rules, permissions, limits, security headers, search and forms |
| `npm run test:site` | The built website from outside. Run `npm run build` first |
| `npm run test:restore` | A real backup and restore. Needs PostgreSQL on the computer, skipped without it |
| `npm run typecheck` | Finds type mistakes |
| `npm run build` | Production build |
| `npm start` | Runs the production build |
| `npm run check:site -- https://address` | Is a running site healthy? |
| `npm run backup`, `npm run restore -- file` | See [docs/BACKUP_AND_MONITORING.md](docs/BACKUP_AND_MONITORING.md) |

## Rules worth keeping

- Browsers cannot read or write tables. They only call functions that were granted to them by name.
- Everything new starts closed: a table, view, sequence or function added by a later migration is out of reach until that
  migration grants it. Write `grant execute on function public.name(types) to anon, authenticated;` under the new function,
  and add its name to the list in `tests/permissions.test.mjs`. This holds from `20270101000004_closed_by_default.sql` on;
  before it, Supabase opened new objects to visitors. It covers what the `postgres` role creates, which is how the SQL Editor
  and migrations work. In a new function that is `security definer`, always add `set search_path = public`.
- New sections, categories and place names are rows in `seed.sql`, not code.
- Never publish invented listings. "Verified" means a person confirmed the details.
- Do not edit a migration after it has run on the live database. Add a new file.
