// Runs every migration and the seed against an in-memory Postgres (PGlite),
// then checks the privacy rules. Usage: npm run test:db
//
// Supabase pieces (auth schema, anon/authenticated roles, auth.uid()) are
// stubbed so the migrations run unchanged.

import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const migrationsDir = join(root, 'supabase', 'migrations')

const db = new PGlite()

await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
`)

for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
  await db.exec(readFileSync(join(migrationsDir, file), 'utf8'))
}
await db.exec(readFileSync(join(root, 'supabase', 'seed.sql'), 'utf8'))

// ---------------------------------------------------------------------------

const STAFF = '11111111-1111-1111-1111-111111111111'
const OTHER = '22222222-2222-2222-2222-222222222222'
await db.exec(`
  insert into auth.users (id) values ('${STAFF}'), ('${OTHER}');
  insert into public.staff (user_id) values ('${STAFF}');
`)

async function as(role, userId, fn) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${userId ?? ''}', false); set role ${role};`)
  try {
    return await fn()
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`)
  }
}
const anon = (fn) => as('anon', null, fn)
const staff = (fn) => as('authenticated', STAFF, fn)
const other = (fn) => as('authenticated', OTHER, fn)

async function fails(fn) {
  try {
    await fn()
    return false
  } catch {
    return true
  }
}

let passed = 0
let failed = 0
async function check(name, fn) {
  try {
    const ok = await fn()
    if (ok) {
      passed++
      console.log(`  ok   ${name}`)
    } else {
      failed++
      console.log(`  FAIL ${name}`)
    }
  } catch (err) {
    failed++
    console.log(`  FAIL ${name} (${err.message})`)
  }
}

const insertReport = (zip, areaId = null) =>
  db.query('insert into public.reports (zip, area_id) values ($1, $2)', [zip, areaId])

console.log('Pick lists')
await check('public can read ZIP codes', () =>
  anon(async () => (await db.query('select * from public.zip_codes')).rows.length === 31))
await check('public can read areas', () =>
  anon(async () => (await db.query('select * from public.areas')).rows.length > 0))
await check('inactive ZIPs are hidden from the public', async () => {
  await db.exec(`update public.zip_codes set active = false where zip = '79853'`)
  const n = await anon(async () => (await db.query(`select * from public.zip_codes where zip = '79853'`)).rows.length)
  await db.exec(`update public.zip_codes set active = true where zip = '79853'`)
  return n === 0
})
await check('public cannot change pick lists', () =>
  anon(() => fails(() => db.exec(`insert into public.zip_codes (zip, label) values ('99999', 'x')`))))

console.log('Submitting reports')
await check('public can submit a report', () => anon(async () => (await insertReport('79901'), true)))
await check('public cannot read reports back', () =>
  anon(() => fails(() => db.query('select * from public.reports'))))
await check('public cannot update reports', () =>
  anon(() => fails(() => db.exec(`update public.reports set outcome = 'died'`))))
await check('public cannot delete reports', () =>
  anon(() => fails(() => db.exec('delete from public.reports'))))
await check('public cannot set the report time', () =>
  anon(() => fails(() => db.exec(`insert into public.reports (zip, reported_hour) values ('79901', now())`))))
await check('public cannot set the report id', () =>
  anon(() => fails(() => db.exec(`insert into public.reports (zip, id) values ('79901', gen_random_uuid())`))))
await check('ZIP outside the service area is rejected', () =>
  anon(() => fails(() => insertReport('90210'))))
await check('area from a different ZIP is rejected', async () => {
  const { rows } = await db.query(`select id from public.areas where zip = '79902' limit 1`)
  return anon(() => fails(() => insertReport('79901', rows[0].id)))
})
await check('area from the same ZIP is accepted', async () => {
  const { rows } = await db.query(`select id from public.areas where zip = '79901' limit 1`)
  return anon(async () => (await insertReport('79901', rows[0].id), true))
})
await check('report time is rounded to the hour', async () => {
  const { rows } = await db.query(
    `select count(*)::int as n from public.reports where reported_hour <> date_trunc('hour', reported_hour)`)
  return rows[0].n === 0
})
await check('reports have no free-text columns', async () => {
  const { rows } = await db.query(`
    select column_name from information_schema.columns
    where table_schema = 'public' and table_name = 'reports'
      and data_type in ('text', 'character varying', 'character', 'json', 'jsonb')
      and column_name <> 'zip'`)
  return rows.length === 0
})

console.log('Alerts')
await check('3 reports in a ZIP open an alert', async () => {
  await anon(async () => {
    for (let i = 0; i < 3; i++) await insertReport('79905')
  })
  const { rows } = await db.query(`select * from public.alerts where zip = '79905' and area_id is null`)
  return rows.length === 1 && rows[0].report_count === 3 && rows[0].status === 'open'
})
await check('a 4th report bumps the same alert', async () => {
  await anon(() => insertReport('79905'))
  const { rows } = await db.query(`select * from public.alerts where zip = '79905' and area_id is null`)
  return rows.length === 1 && rows[0].report_count === 4
})
await check('2 reports do not open an alert', async () => {
  await anon(async () => {
    await insertReport('79907')
    await insertReport('79907')
  })
  return (await db.query(`select * from public.alerts where zip = '79907'`)).rows.length === 0
})
await check('staff can read alerts', () =>
  staff(async () => (await db.query('select * from public.alerts')).rows.length > 0))
await check('non-staff signed-in user sees no alerts', () =>
  other(async () => (await db.query('select * from public.alerts')).rows.length === 0))
await check('public cannot read alerts', () =>
  anon(() => fails(() => db.query('select * from public.alerts'))))
await check('staff can acknowledge an alert and it records who', async () => {
  await staff(() => db.exec(`update public.alerts set status = 'acknowledged' where zip = '79905'`))
  const { rows } = await db.query(`select * from public.alerts where zip = '79905'`)
  return rows[0].status === 'acknowledged' && rows[0].acknowledged_by === STAFF
})
await check('staff cannot change an alert count', () =>
  staff(() => fails(() => db.exec(`update public.alerts set report_count = 99 where zip = '79905'`))))
await check('non-staff cannot change alert status', async () => {
  await other(() => db.exec(`update public.alerts set status = 'resolved' where zip = '79905'`))
  const { rows } = await db.query(`select status from public.alerts where zip = '79905'`)
  return rows[0].status === 'acknowledged'
})

console.log('Staff access')
await check('staff can read reports', () =>
  staff(async () => (await db.query('select * from public.reports')).rows.length > 0))
await check('non-staff signed-in user sees no reports', () =>
  other(async () => (await db.query('select * from public.reports')).rows.length === 0))
await check('is_staff() is true for staff', () =>
  staff(async () => (await db.query('select public.is_staff() as s')).rows[0].s === true))
await check('is_staff() is false for others', () =>
  other(async () => (await db.query('select public.is_staff() as s')).rows[0].s === false))
await check('nobody can add themselves as staff', () =>
  other(() => fails(() => db.exec(`insert into public.staff (user_id) values ('${OTHER}')`))))
await check('public cannot call is_staff()', () =>
  anon(() => fails(() => db.query('select public.is_staff()'))))

console.log('Public trends')
await check('public can call public_trends()', () =>
  anon(async () => (await db.query('select * from public.public_trends()'), true)))
await check('ZIP-weeks with 3+ reports are shown', () =>
  anon(async () => (await db.query(`select * from public.public_trends() where zip = '79905'`)).rows.length === 1))
await check('ZIP-weeks under 3 are hidden', () =>
  anon(async () => (await db.query(`select * from public.public_trends() where zip = '79907'`)).rows.length === 0))
await check('no trend row is ever under 3', () =>
  anon(async () => (await db.query('select * from public.public_trends() where report_count < 3')).rows.length === 0))
await check('trends return only zip, week and count', async () => {
  const { fields } = await anon(() => db.query('select * from public.public_trends()'))
  return fields.map((f) => f.name).join(',') === 'zip,week_start,report_count'
})

console.log('New report columns')
await check('naloxone_doses defaults to unknown', async () => {
  await anon(() => insertReport('79901'))
  const { rows } = await staff(() => db.query(
    `select naloxone_doses from public.reports order by reported_hour desc limit 1`
  ))
  return rows[0].naloxone_doses === 'unknown'
})
await check('naloxone_source defaults to unknown', async () => {
  await anon(() => insertReport('79901'))
  const { rows } = await staff(() => db.query(
    `select naloxone_source from public.reports order by reported_hour desc limit 1`
  ))
  return rows[0].naloxone_source === 'unknown'
})
await check('police_present defaults to unknown', async () => {
  await anon(() => insertReport('79901'))
  const { rows } = await staff(() => db.query(
    `select police_present from public.reports order by reported_hour desc limit 1`
  ))
  return rows[0].police_present === 'unknown'
})
await check('no_911_reason defaults to unknown', async () => {
  await anon(() => insertReport('79901'))
  const { rows } = await staff(() => db.query(
    `select no_911_reason from public.reports order by reported_hour desc limit 1`
  ))
  return rows[0].no_911_reason === 'unknown'
})
await check('recent_release defaults to unknown', async () => {
  await anon(() => insertReport('79901'))
  const { rows } = await staff(() => db.query(
    `select recent_release from public.reports order by reported_hour desc limit 1`
  ))
  return rows[0].recent_release === 'unknown'
})
await check('age_band defaults to unknown', async () => {
  await anon(() => insertReport('79901'))
  const { rows } = await staff(() => db.query(
    `select age_band from public.reports order by reported_hour desc limit 1`
  ))
  return rows[0].age_band === 'unknown'
})
await check('knows_good_samaritan defaults to unknown', async () => {
  await anon(() => insertReport('79901'))
  const { rows } = await staff(() => db.query(
    `select knows_good_samaritan from public.reports order by reported_hour desc limit 1`
  ))
  return rows[0].knows_good_samaritan === 'unknown'
})
await check('public_trends() does not expose age_band or recent_release', async () => {
  const { fields } = await anon(() => db.query('select * from public.public_trends()'))
  const names = fields.map((f) => f.name)
  return !names.includes('age_band') && !names.includes('recent_release')
})
await check('anon can insert a report with all new columns set', () =>
  anon(() => db.query(
    `insert into public.reports (zip, naloxone_doses, naloxone_source, police_present,
      no_911_reason, recent_release, age_band, knows_good_samaritan)
     values ('79901', 'one', 'raep', 'yes', 'fear_of_police', 'detox', '25_34', 'yes')`
  )).then(() => true)
)
await check('anon can insert a report with reporter prefer_not_to_say', () =>
  anon(() => db.query(
    `insert into public.reports (zip, reporter) values ('79901', 'prefer_not_to_say')`
  )).then(() => true)
)

console.log('Spam protection')
const setLimits = (perZip, perHour) =>
  db.query('update public.alert_config set max_reports_per_zip_hour = $1, max_reports_per_hour = $2', [perZip, perHour])
const resetLimits = () => setLimits(20, 200)
const isRateLimited = async (fn) => {
  try {
    await fn()
    return false
  } catch (err) {
    return err.message === 'rate_limited' && err.code === 'P0001'
  }
}
const hourCount = async (zip) =>
  (await db.query(
    `select count(*)::int as n from public.reports
     where reported_hour = date_trunc('hour', now()) and ($1::text is null or zip = $1)`, [zip])).rows[0].n

await check('limits default to 20 per ZIP and 200 overall', async () => {
  const { rows } = await db.query('select * from public.alert_config')
  return rows[0].max_reports_per_zip_hour === 20 && rows[0].max_reports_per_hour === 200
})
await check('limits cannot be set below 1', async () => {
  const a = await fails(() => setLimits(0, 200))
  const b = await fails(() => setLimits(20, 0))
  return a && b
})
await check('under the ZIP limit, reports go through', async () => {
  await setLimits(3, 200)
  const ok = await anon(async () => {
    for (let i = 0; i < 3; i++) await insertReport('79911')
    return true
  })
  return ok && (await hourCount('79911')) === 3
})
await check('at the ZIP limit, the next report is rejected as rate_limited', async () => {
  const rejected = await anon(() => isRateLimited(() => insertReport('79911')))
  return rejected && (await hourCount('79911')) === 3
})
await check('a different ZIP still works when another ZIP is at its limit', () =>
  anon(async () => (await insertReport('79912'), true)))
await check('limits are read from alert_config on every insert', async () => {
  await setLimits(4, 200)
  const allowed = await anon(async () => (await insertReport('79911'), true))
  const blocked = await anon(() => isRateLimited(() => insertReport('79911')))
  await setLimits(3, 200)
  await setLimits(3, 200)
  const loweredAgain = await anon(() => isRateLimited(() => insertReport('79911')))
  await resetLimits()
  return allowed && blocked && loweredAgain
})
await check('the overall hourly limit blocks every ZIP', async () => {
  const total = await hourCount(null)
  await setLimits(20, total)
  const blocked = await anon(() => isRateLimited(() => insertReport('79924')))
  await setLimits(20, total + 1)
  const allowed = await anon(async () => (await insertReport('79924'), true))
  const blockedAgain = await anon(() => isRateLimited(() => insertReport('79925')))
  return blocked && allowed && blockedAgain
})
await check('a rejected report is not stored', async () => {
  const before = await hourCount(null)
  await setLimits(1, 200)
  await anon(() => isRateLimited(() => insertReport('79924')))
  await resetLimits()
  return (await hourCount(null)) === before
})
await check('bad ZIPs are still rejected for their own reason, not rate_limited', async () => {
  await setLimits(1, 1)
  const notRateLimited = await anon(async () => {
    try {
      await insertReport('90210')
      return false
    } catch (err) {
      return err.message !== 'rate_limited'
    }
  })
  await resetLimits()
  return notRateLimited
})
await check('the rate limit function is not callable by the public', () =>
  anon(() => fails(() => db.query('select public.reports_rate_limit()'))))
await check('the public still cannot read reports', () =>
  anon(() => fails(() => db.query('select * from public.reports'))))
await check('the public still cannot read alert_config', () =>
  anon(() => fails(() => db.query('select * from public.alert_config'))))
await check('reports still have no column about the reporter', async () => {
  const { rows } = await db.query(`
    select column_name from information_schema.columns
    where table_schema = 'public' and table_name = 'reports'
      and column_name ~* '(^ip|_ip|ip_|device|agent|fingerprint|user|session)'`)
  return rows.length === 0
})
await resetLimits()

console.log(`\n${passed} passed, ${failed} failed`)
await db.close()
process.exit(failed ? 1 : 0)
