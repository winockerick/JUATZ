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

## Go live for free

1. **Supabase**: create a project. In the SQL Editor run these files in order:
   `supabase/migrations/20261227000001_schema.sql`, `supabase/migrations/20261227000002_functions.sql`,
   `supabase/seed.sql`, then `supabase/seed_places.sql` (optional, six UNESCO sites).
2. **Admin**: in Authentication > Users add yourself. In Authentication > Sign In turn off new sign-ups.
   Then run: `update public.profiles set is_admin = true where id = (select id from auth.users where email = 'YOUR EMAIL');`
3. **GitHub**: push this folder to a repository.
4. **Vercel**: import the repository and add `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SITE_URL` (see `.env.example`).

Vercel's free plan is for non-commercial use. Move to a paid plan, or another host, when Juatz earns money.
Supabase pauses free projects after a period without use, and the free plan has no automatic backups: export the data weekly.

## Commands

| Command | What it does |
| --- | --- |
| `npm test` | Database rules, search, and form checks |
| `npm run typecheck` | Finds type mistakes |
| `npm run build` | Production build |

## Rules worth keeping

- Browsers cannot read or write tables. They only call the functions granted at the end of `functions.sql`. A new function must be granted there.
- New sections, categories and place names are rows in `seed.sql`, not code.
- Never publish invented listings. "Verified" means a person confirmed the details.
- Do not edit a migration after it has run on the live database. Add a new file.
