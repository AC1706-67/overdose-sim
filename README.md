[![CI](https://github.com/AC1706-67/overdose-sim/actions/workflows/ci.yml/badge.svg)](https://github.com/AC1706-67/overdose-sim/actions/workflows/ci.yml)

# Overdose SIM: Street Impact Meter

Anonymous overdose reporting for El Paso County, Texas.
*Medidor de Impacto en la Calle.*

Anyone who witnesses or survives an overdose can report it in about 30
seconds: no account, no name, no GPS, no typing beyond a ZIP code. Outreach
teams get live hotspot alerts so they can bring naloxone where it is needed,
and the public sees weekly counts per ZIP with small numbers hidden.

> **This app does not replace 911.** If someone is not breathing, call 911 first.

Built for the Kiroween 2026 hackathon (Frankenstein category) with
[Kiro](https://kiro.dev). Specs, hooks and steering docs are in `/.kiro`.

## Privacy by design

The database enforces these rules, and `npm run test:db` checks them:

- The public can submit a report but can never read one back.
- Location is a ZIP code plus an optional neighborhood from a pick list.
- No free text anywhere on a report. Every answer is a tap.
- The report time is set by the database and rounded to the hour.
- Public trends hide any ZIP-week with fewer than 3 reports.
- Only signed-in staff can see reports and alerts.
- No analytics, trackers, third-party fonts, cookies, or local storage for
  public visitors.

Supabase and Vercel keep their own request logs (including IP addresses) for a
limited time. The app never stores them, but the hosts see them.

## Setup

You need Node.js 20+ and a Supabase project.

1. Install dependencies:
   ```
   npm install
   ```
2. In Supabase, open the SQL editor and run, in order:
   - `supabase/migrations/20261113000000_init.sql`
   - `supabase/seed.sql`
3. Copy `.env.example` to `.env.local` and fill in your project URL and
   publishable key (`sb_publishable_...`).
4. Start the app:
   ```
   npm run dev
   ```

### Give someone staff access

Create the user in Supabase (Authentication → Users), then in the SQL editor:

```sql
insert into public.staff (user_id) values ('<the user id>');
```

## Commands

| Command           | What it does                                |
| ----------------- | ------------------------------------------- |
| `npm run dev`     | Start the app locally                       |
| `npm run build`   | Type-check and build                        |
| `npm run lint`    | Lint with oxlint                            |
| `npm run test:db` | Run the migrations and privacy tests (PGlite) |

## Deploy

Import the repo in Vercel, add `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY` as environment variables, and deploy.
`vercel.json` routes every path to the app.

## Keep-alive

A GitHub Action (.github/workflows/keep-alive.yml) calls the public
public_trends function every Monday and Thursday so Supabase does not pause
the project. It only reads. In GitHub, go to Settings > Secrets and variables >
Actions and add two repository secrets:

- SUPABASE_URL: the project URL, for example https://<project-ref>.supabase.co
- SUPABASE_PUBLISHABLE_KEY: the sb_publishable_... key (never service_role)

You can also run it by hand from the Actions tab.

## Status

The neighborhood list in `supabase/seed.sql` is a first draft and needs a
local check.

## License

[MIT](LICENSE)
