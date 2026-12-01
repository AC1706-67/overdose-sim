---
inclusion: always
---

# Privacy rules

These rules are the point of the product. Any change that breaks one needs a
written reason in the spec, and `npm run test:db` must still pass.

## Never collect on a report

- Names, phone numbers, emails, or accounts.
- GPS coordinates, street addresses, cross streets, or landmarks.
- Free text of any kind. Every answer is a pick list or a toggle.
- IP addresses, device IDs, user agents, or fingerprints in our own tables.
- Exact times. The database rounds the report time to the hour.

## How the database enforces it

- The public (`anon` role) can insert a report and nothing else. It cannot
  read, update, or delete reports, and cannot set `id` or `reported_hour`.
- Because the public cannot read reports, never chain `.select()` onto the
  report insert. The insert will fail.
- Location is `zip` (required) plus `area_id` (optional, from the `areas`
  table). The database rejects an area that does not belong to the ZIP.
- Public trends come only from the `public_trends()` function, which drops any
  group with fewer than 3 reports. Do not add public queries that return
  smaller groups, per-area counts, or per-hour counts.
- Only signed-in users listed in the `staff` table can read reports and alerts.
- The `service_role` key never goes in the browser app.

## In the browser

- No analytics, ad, or session-replay scripts. No third-party fonts or CDNs.
- No cookies or local storage for public visitors. A report leaves nothing
  behind on the phone. (Signed-in staff sessions use sessionStorage and end
  when the tab closes.)
- Do not ask for location permission.

## Outreach and naloxone layer (phase 2, not in the hackathon build)

Goal: show where outreach and naloxone are reaching, without ever pointing to
a person or a place where people stay. Designed around 42 CFR Part 2 and
HIPAA de-identification principles. RAEP compliance must confirm before any
real data goes in. Never describe it as "Part 2 compliant" in public materials.

- **Counts only.** Store totals per ZIP per week or month (for example,
  "79901, week of Dec 1: 7 outreach contacts, 12 naloxone kits"). Never a row
  per person or per contact.
- **No exact times.** Week or month buckets only. No dates or hours.
- **ZIP only.** No pins, encampment locations, streets, landmarks, or
  neighborhoods finer than ZIP.
- **Small counts hidden.** Any count under 3 is hidden, even from staff. This
  applies to every combination (ZIP + week + demographic group).
- **Demographics stay broad.** Only wide bands (for example, age 18–24,
  25–34, 35–54, 55+). Show demographics at county level, not split by ZIP,
  unless every cell still has 3 or more.
- **Pick lists only.** No free-text notes.
- **Separate role.** Only RAEP outreach staff can read this layer. Police,
  fire, hospitals and other partner logins never see it.
- **No names, no IDs, no client record links.** Nothing connects to Salesforce,
  RDP, or Compassionate Log client records.

## Known limits (be honest about these in the demo)

- Supabase and Vercel keep their own request logs, which include IP addresses
  for a limited time. The app never stores them, but the hosts see them.
- A staff member who is signed in while filing a report is still not linked to
  it. Reports have no user column.
- Anonymous reporting can be spammed. Abuse protection that does not identify
  people (for example a zero-knowledge proof) is a stretch goal.
