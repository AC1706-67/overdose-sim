---
inclusion: always
---

# Structure

```
.kiro/
  steering/        Project guidance for Kiro (this folder)
  specs/           Kiro specs, one folder per feature
  hooks/           Kiro agent hooks
docs/
  kiro-specs.md    The planned specs, in build order
scripts/
  test-db.mjs      Migration + privacy tests (npm run test:db)
src/
  components/      Shared UI (Layout, EmergencyBanner)
  pages/           One file per route: Home, Report, Trends, Staff, NotFound
  lib/
    api.ts         Every database call
    supabase.ts    Supabase client
    types.ts       Types that mirror the database
  i18n.tsx         English and Spanish strings, useLanguage()
  App.tsx          Routes
  index.css        All styles
supabase/
  migrations/      SQL schema, applied in filename order
  seed.sql         El Paso ZIP codes and starter neighborhoods
```

## Routes

| Path      | Who         | What                                   |
| --------- | ----------- | -------------------------------------- |
| `/`       | Public      | What this is, what we do not collect   |
| `/report` | Public      | The anonymous report flow              |
| `/trends` | Public      | Weekly counts per ZIP                  |
| `/staff`  | Staff only  | Sign in, live alerts, recent reports   |

## Database tables

- `zip_codes`, `areas`: pick lists.
- `reports`: one row per anonymous report.
- `alerts`: opened by a trigger when a ZIP or area crosses the threshold.
- `alert_config`: one row holding the window (hours) and threshold.
- `staff`: which signed-in users may see reports and alerts.
