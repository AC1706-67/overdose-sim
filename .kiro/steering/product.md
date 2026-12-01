---
inclusion: always
---

# Product

Overdose SIM (Street Impact Meter) is an anonymous overdose reporting app
for El Paso County, Texas. Formerly "Overdose Signal."

## The name

- **S**treet: reports come from where overdoses happen, filed by the people
  who are there.
- **I**mpact: each report is one overdose in a real neighborhood. Together
  they show where the harm is landing right now.
- **M**eter: a gauge, not a database. Hotspot alerts and weekly counts per
  ZIP, read at a glance.
- "SIM" also echoes the Sequential Intercept Model used in justice and
  behavioral health work. This app lives at Intercept 0: community services
  and crisis response. Explain this to partners and judges, not to the
  public; the public only needs the three words.
- Spanish: "Medidor de Impacto en la Calle."
- Show the meter in the UI. The trends page and the alert list should read
  like a gauge (bars or a simple dial per ZIP), so the name matches what
  people see.

## Who it serves

- **Community members** (people who use drugs, friends, family, bystanders) who
  witness or survive an overdose and will not report it if it means giving a
  name, a phone number, or a location that can be traced to them.
- **Outreach teams** who carry naloxone and need to know where overdoses are
  clustering right now.
- **Partners and the public** who need trend data over time.

## What it does

1. **Report.** Anyone can file a report in under 30 seconds. No account.
   Required: ZIP code. Optional: a neighborhood picked from a list, and a few
   tap-to-answer questions (naloxone used, 911 called, outcome, substance,
   setting, who is reporting).
2. **Hotspot alerts.** When a ZIP or neighborhood reaches 3 reports in 48
   hours, the database opens an alert. Staff see alerts live and mark them
   acknowledged or resolved.
3. **Trends.** A public page shows weekly counts per ZIP. Any ZIP-week with
   fewer than 3 reports is hidden.
4. **Stretch: ZIP map.** A map of El Paso County ZIPs shaded by weekly count,
   built from the same public trends function, embeddable on the Recovery
   Alliance El Paso website.

## Future work (say this in the write-up, don't build it)

- An aggregate feed (weekly counts per ZIP, never report-level data) that
  partners such as PHIX, the regional health information exchange, could
  consume. Report data never leaves the privacy rules.

## What it is not

- It is not an emergency service. Every public page tells people to call 911
  first. Reporting never delays or replaces that.
- It is not a case management tool. It holds no information about any person.

## Voice

- Plain language, about a 6th grade reading level.
- Person-first and non-judgmental. "Person who overdosed", never "addict" or
  "user". No stigma, no shame.
- Everything the public sees is in English and Spanish.
- Most people will use this on a phone, outdoors, under stress. Big tap
  targets, few words, no typing beyond the ZIP code.
