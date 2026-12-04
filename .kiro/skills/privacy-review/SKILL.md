---
name: privacy-review
description: Review a page, component, migration, or spec against the Overdose SIM privacy rules and report a pass/fail checklist with file and line for each problem. Use when the user asks to review, audit, or check a file for privacy. Report only, never edits.
---

# Privacy review

Check one target against every rule in `.kiro/steering/privacy.md`. Report only. Do not edit any file, and do not propose edits to an applied migration (suggest a new migration instead).

## Steps

1. Read `.kiro/steering/privacy.md` fresh. It is the source of truth. If it has a rule that is not in the checklist below, add that rule to the report.
2. Identify the target type: page or component (`src/pages`, `src/components`), data layer (`src/lib`), migration (`supabase/migrations`), or spec (`.kiro/specs`).
3. Read the whole target. Also read what it depends on when a rule cannot be judged from the file alone (for example, `src/lib/api.ts` for a page that submits a report, or `index.html` for scripts and fonts).
4. Run each applicable check. Mark checks that do not apply to this target type as N/A with a short reason. Do not mark a check as pass unless you looked for it.
5. Output the report in the format below.

## Checks

**Data collected**
- **No identity data.** No fields for name, phone, email, or account.
- **No precise location.** No GPS, street address, cross street, or landmark. Nothing finer than ZIP plus an optional neighborhood (`area_id`). No geolocation API calls. No location permission prompts.
- **No free text.** No `<input type="text">`, `<textarea>`, or `contentEditable` other than the ZIP field. Every other answer is a pick list or toggle. Migrations must not add free-text columns to `reports`.
- **No device identifiers.** No IP address, device ID, user agent, or fingerprint stored in our own tables or sent as a report field.
- **No exact times.** The client must not send a timestamp, `reported_hour`, or `id`. The database rounds time to the hour. Migrations must not store minutes, seconds, or a precise time. Outreach data uses week or month buckets only.
- **No reporter link.** No user column or user id on reports.

**Database access**
- **Public cannot read reports.** `anon` may insert only. No `select`, `update`, or `delete` grant or RLS policy for `anon` on `reports`. Check grants as well as policies.
- **No `.select()` on the report insert.** The insert must not chain `.select()` or request `returning`.
- **Public cannot set `id` or `reported_hour`.**
- **Area belongs to ZIP.** `area_id` is validated against `zip` by the database.
- **Small counts hidden.** Public trend data comes only from `public_trends()`, which drops any group under 3. No public query, view, or function returns groups under 3, per-area counts, or per-hour counts. Applies to every combination (ZIP + week + demographic group).
- **Staff only.** Only signed-in users in the `staff` table can read reports and alerts.
- **No `service_role` key** in browser code, `.env` examples, or `VITE_*` variables.
- **Database calls go through `src/lib/api.ts`.** Components do not import the Supabase client.

**Browser**
- **No trackers.** No analytics, ad, or session-replay scripts. No third-party fonts, CDNs, or remote script/style/image URLs.
- **No cookies or local storage for the public.** No `document.cookie`, `localStorage`, `indexedDB`, or Cache API use on public routes. Staff sessions may use `sessionStorage` only.
- **No new dependency that phones home.**

**Outreach and naloxone layer** (phase 2; apply only if the target touches it)
- Counts only, never a row per person or contact.
- Week or month buckets, no dates or hours.
- ZIP only, nothing finer.
- Counts under 3 hidden, even from staff.
- Demographics in broad bands, at county level unless every cell has 3 or more.
- Pick lists only, no free text.
- Readable only by RAEP outreach staff.
- No names, IDs, or links to client records (Salesforce, RDP, Compassionate Log).
- No wording that calls it "Part 2 compliant".

**Public wording** (pages, components, specs)
- Every public page tells people to call 911 first.
- Public text is in English and Spanish in `src/i18n.tsx`.
- Specs and copy do not promise more than the rules deliver (for example, "fully anonymous" without the known limits: host request logs, spam risk).

## Output format

```
# Privacy review: <path>
Type: <page | component | data layer | migration | spec>
Result: PASS | FAIL (<n> problems)

## Checklist
- [PASS] <check name>
- [FAIL] <check name>
    - <path>:<line> <what the code or text does> -> <rule it breaks>
- [N/A]  <check name>: <reason>

## Problems
1. <path>:<line> <problem in one sentence>. Rule: <rule from privacy.md>. Suggested fix: <one sentence, not applied>.

## Could not verify
- <anything that depends on a file or system you did not inspect, such as live database grants>
```

Rules for the report:
- Every FAIL gets a file and a line number. Use the real line from the file, not an estimate.
- List each distinct problem once, in the Problems section, in order of severity (anything that identifies a person or lets the public read reports comes first).
- Keep fixes to one sentence and label them as suggestions.
- If there are no problems, say `Result: PASS` and leave the Problems section out.
- End by saying nothing was edited.
