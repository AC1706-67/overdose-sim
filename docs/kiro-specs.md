# Specs to build in Kiro

The foundation is in place: database, privacy rules, data layer, routes, and
steering docs. Build each feature below as a Kiro spec so the requirements,
design, and tasks land in `.kiro/specs/`. Paste the prompt into a new spec
session and adjust it to taste.

## 0. New report questions (migration, do first)

> Add a new migration in `supabase/migrations/` (do not edit the init
> migration). Add these pick-list columns to `public.reports`, all with safe
> defaults, and add them to the anon insert grant:
> - `naloxone_doses` enum: one, two, three_plus, unknown (default unknown)
> - `naloxone_source` enum: raep, pharmacy, vending_box, friend_family,
>   other, not_applicable, unknown (default unknown). Only asked when
>   naloxone was used.
> - `police_present` yes_no_unknown (default unknown)
> - `no_911_reason` enum: fear_of_police, handled_it, no_phone, other,
>   not_applicable, unknown (default unknown). Only asked when 911 was not
>   called.
> - `recent_release` enum: jail_prison, detox, treatment, none, unknown
>   (default unknown). "In the last 2 weeks, was the person recently out of
>   jail, detox, or treatment?"
> - `age_band` enum: under_18, 18_24, 25_34, 35_54, 55_plus, unknown
>   (default unknown). Age of the person who overdosed, best guess.
> - `knows_good_samaritan` yes_no_unknown (default unknown). "Before today,
>   did you know Texas law gives some protection to people who call 911 for
>   an overdose?"
> No free text. No question about arrests or charges. No exact age. Add
> database tests and property-based tests: every new column has a default,
> the public still cannot read reports, public trends still hide groups
> under 3, and `public_trends()` never returns age band or recent release.

## 1. Anonymous report flow (`/report`)

> Build the anonymous report flow on the Report page. Step 1: enter a 5-digit
> ZIP code, checked against getZipCodes(). Step 2: optionally pick a
> neighborhood from getAreas(zip), with a clear "skip" choice. Step 3, the
> core questions: when it happened, substance, setting, naloxone used (if
> yes: how many doses, and where the naloxone came from), 911 called (if
> yes, did police show up; if no, why not), outcome, and who is reporting.
> Step 4, a short optional section with a big "Skip and send" button: age
> band, recently out of jail/detox/treatment, and "Before today, did you
> know Texas law gives some protection to people who call 911 for an
> overdose?" Every question defaults to "not sure" and can be skipped. The
> whole report is one insert (the public cannot update a report later), so
> the optional questions come before submit. Submit with submitReport().
> Then show a thank-you screen with where to get free naloxone and a short
> plain-language card on the Texas Good Samaritan law (the Jessica Sosa
> Act): it can protect the first person who calls 911 and the person who
> overdosed from some drug possession charges, but it has limits and
> exceptions, so it is not a guarantee. Link to an official or legal-aid
> source. Do not give legal advice. One question per screen, large tap
> targets, works one-handed on a phone, English and Spanish. Follow the
> privacy steering doc: no free text, no storage on the device.

## 2. Staff alerts dashboard (`/staff`)

> Build the staff area. Email sign-in with Supabase Auth, then check isStaff();
> non-staff see a "not authorized" message. Staff see live alerts from
> getAlerts() and subscribeToAlerts(), newest first, showing ZIP, neighborhood
> if any, report count, and how long ago it opened. Staff can mark an alert
> acknowledged or resolved with setAlertStatus(). Below that, a simple table of
> reports from the last 7 days from getRecentReports(). Add a staff-only
> patterns section: reports by day of week, by time of day (morning,
> afternoon, evening, overnight), and by part of the month (1st–3rd, 4th–15th,
> 16th–end), plus the share of reports where 911 was called, police showed up,
> the reasons 911 was not called, where naloxone came from, recent release
> from jail/detox/treatment, age bands, and the share who knew about the
> Good Samaritan law (split by whether 911 was called). Show age band and
> recent release county-wide only, never split by ZIP or neighborhood, and
> hide any group under 3. Use only reports with occurred = within_hour or
> today for time patterns.

## 3. Public trends, the meter (`/trends`)

> Build the public trends page from getPublicTrends(). Show weekly report
> counts per ZIP for the last 12 weeks as a chart plus an accessible table.
> The product is called Street Impact Meter, so make the page read like a
> gauge: one horizontal bar per ZIP for the current week, longest on top,
> with the 12-week history below. No color alone to carry meaning. Explain in
> plain words that ZIPs with fewer than 3 reports in a week are hidden to
> protect privacy. English and Spanish.

## 4. Agent hooks

- When a file in `supabase/migrations/` is saved, run `npm run test:db`.
- When `src/i18n.tsx` is saved, check that English and Spanish have the same
  keys and nothing is left untranslated.
- When a file in `src/pages/` is saved, check it against the privacy steering
  doc (no free-text inputs, no storage, no third-party scripts).

## 5. Stretch: abuse protection without identity

> Add spam protection that does not identify the reporter. Explore a
> zero-knowledge proof (Midnight) that lets a device prove "I have not filed
> more than N reports today" without revealing who it is.

## Later (not in the hackathon build)

- Fentanyl test strips: illegal in Texas for now. Keep a per-state on/off
  switch for this resource type, off in Texas. Do not track handouts.
- Outreach and naloxone counts by ZIP: see privacy.md, phase 2.
- More optional questions to consider: using alone, how it was taken, first
  known overdose, housing, what happened after.

## Before you submit

- [ ] Public GitHub repo, MIT license showing in the About section
- [ ] `/.kiro` folder committed (never in `.gitignore`)
- [ ] Live URL on Vercel, plus a test staff login for judges
- [ ] Demo video under 3 minutes, public on YouTube
- [ ] Write-up on how Kiro was used (specs, hooks, steering)
- [ ] Category chosen
- [ ] Neighborhood list in `supabase/seed.sql` checked by someone local
- [ ] Good Samaritan card wording checked by someone with legal knowledge
