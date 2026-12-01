---
inclusion: always
---

# Tech

## Stack

- **Frontend:** React 19, TypeScript, Vite, React Router (`react-router`).
  Plain CSS in `src/index.css`.
- **Backend:** Supabase (Postgres, Row Level Security, Auth for staff only,
  Realtime for alerts). No custom server.
- **Hosting:** Vercel (`vercel.json` sends every route to `index.html`).
- **Database tests:** PGlite, an in-memory Postgres, run from
  `scripts/test-db.mjs`.

## Commands

- `npm run dev` starts the app locally.
- `npm run build` type-checks and builds.
- `npm run lint` runs oxlint.
- `npm run test:db` runs the migrations and the privacy tests.

## Conventions

- All database calls go through `src/lib/api.ts`. Components do not import the
  Supabase client directly.
- Types in `src/lib/types.ts` mirror the database enums and tables. Change them
  together.
- Schema changes are new files in `supabase/migrations/`, named
  `YYYYMMDDHHMMSS_description.sql`. Do not edit a migration that has been
  applied. Add a test to `scripts/test-db.mjs` for every new rule.
- Every string the public sees goes in `src/i18n.tsx` in English and Spanish.
- The TypeScript config has `erasableSyntaxOnly` on: use union types, not
  `enum`.
- Keep dependencies few. Ask before adding one, and never add one that phones
  home.

## Environment

`.env.local` (not committed) holds `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY`. See `.env.example`.

## Supabase project

- Name: `overdose-sim`, region us-east-1, created Nov 14, 2026.
- Project ref: `kwslrlrmqzjvzpbxltuv`
- URL: `https://kwslrlrmqzjvzpbxltuv.supabase.co`
- Migration `init` (`20261113000000_init.sql`) is applied, and
  `supabase/seed.sql` has been run.
- Use the `sb_publishable_...` key, not the legacy anon JWT. It is safe in the
  browser; the `service_role` key never is.
