# Calendar-aware Suggestions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Read today's events from a secret iCal feed, infer an occasion locally, and auto-select the occasion pill on Home so the daily outfit suggestion matches what the day actually holds.

**Architecture:** A Vercel function proxies the ICS feed (iCal endpoints send no CORS header). The browser parses it, infers an occasion from keyword rules weighted by event duration, and writes the result into the existing `activeOccasion` store value. Nothing downstream of `activeOccasion` changes — the calendar is a new *source* for a value the suggestion engine already consumes.

**Tech Stack:** TypeScript, React 18, Vite 6, TanStack Query 5, Zustand 5, Tailwind 3, Framer Motion, Vercel serverless functions.

**Spec:** `docs/superpowers/specs/2026-09-25-calendar-aware-suggestions-design.md`

## Global Constraints

- Mobile-first: 390px base. Never break mobile layout for desktop. (`CLAUDE.md`)
- Tailwind only — no inline styles, no CSS modules, no styled-components. (`CLAUDE.md`)
- No `any` — use `unknown` then narrow, or an explicit interface. (`.claude/CONVENTIONS.md`, enforced by `@typescript-eslint/no-explicit-any` as an **error**)
- Single quotes in TypeScript/TSX, double quotes in JSX attributes, 2-space indent, **no semicolons**. (`.claude/CONVENTIONS.md`)
- Named exports for components, hooks and lib functions; default export only for screen-level components. (`.claude/CONVENTIONS.md`)
- All Supabase access goes through `src/lib/supabase/`; all Groq calls through `src/lib/groq.ts`. ESLint enforces this with `@typescript-eslint/no-restricted-imports` — importing `@supabase/supabase-js` or `groq-sdk` outside those directories is an error.
- Use the `cn()` helper from `@/lib/utils` for conditional classes.
- Colour tokens only, from `tailwind.config.ts`: `bg surface surface2 border text1 text2 accent accent-bg accent-border danger danger-bg danger-border success success-bg success-border warning warning-bg warning-border`. Hardcoded hex in a `className` is blocked by a PreToolUse hook.
- `process.env` is unavailable in `src/` — Vite exposes only `import.meta.env.VITE_*`. It **is** available in `api/`. (`.claude/MISTAKES.md` #5, enforced by `no-restricted-globals`)
- Local dates must use `localDateKey()` from `@/lib/utils`, never `toISOString().slice(0,10)` — the latter is UTC and rolls over at the wrong hour. (`.claude/MISTAKES.md`)
- Event titles must never be sent to Groq or any other network service. (Spec decision 2)

## Review Focus

Five input classes the spec implies but that no task's happy path exercises. Each has a test pinned to the owning task.

1. **An occasion with no pill.** `Occasion` has seven values but `OccasionFilter` renders five. If inference returns `date`, `party` or `travel` the pill row shows nothing selected while the pool silently filters. → Task 5 adds the missing pills and asserts all seven render.
2. **A feed URL pointing somewhere else.** `/api/calendar?url=http://169.254.169.254/latest/meta-data/` is an SSRF probe. The proxy must reject before any outbound request. → Task 3 asserts rejection of a non-allowlisted host, a plain-HTTP URL, and a missing `url`.
3. **An event crossing local midnight.** A 23:30 event under a non-UTC `TZID` belongs to today; a 00:30 UTC timestamp may not. → Task 1 asserts both, using a fixed `now`.
4. **A calendar whose events all end before now.** Yesterday's standup must not set today's occasion. → Task 1 filters to today only, asserted with an expired `UNTIL` and a past-dated `VEVENT`.
5. **A feed that parses but matches no keyword.** "Dentist", "Call Mum" — inference must return `null` and leave the user's pill untouched, not default to `casual`. → Task 2 asserts `null`, and Task 7 asserts Home does not call `setActiveOccasion` when the guess is `null`.

---

## Testing approach — read this before Task 1

**This repo has no test runner.** The established pattern, used for `wardrobeHealth`, `composeOutfit`, `getOutfits` and `getPendingRating`, is to bundle the real module with esbuild and run it under Node with hand-written assertions.

This plan makes those harnesses **committed and re-runnable** rather than throwaway. Every test file lives in `scripts/tests/` and runs through one runner.

Create this runner once, in Task 1, and reuse it in Tasks 2 and 3.

`scripts/run-tests.mjs`:

```js
#!/usr/bin/env node
// Bundles each scripts/tests/*.test.ts with esbuild and runs it under Node.
// The repo has no test framework; this keeps the existing esbuild-harness
// pattern but makes the tests committed and repeatable instead of throwaway.
import { readdirSync, rmSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

const TESTS = 'scripts/tests'
const OUT = 'node_modules/.test-build'
const esbuild = process.platform === 'win32' ? 'node_modules/.bin/esbuild.cmd' : 'node_modules/.bin/esbuild'

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })

const files = readdirSync(TESTS).filter((f) => f.endsWith('.test.ts')).sort()
if (!files.length) { console.error('no tests found in ' + TESTS); process.exit(1) }

let failed = 0
for (const f of files) {
  const out = join(OUT, f.replace(/\.ts$/, '.mjs'))
  execFileSync(esbuild, [join(TESTS, f), '--bundle', '--format=esm', '--platform=node', '--packages=external', '--outfile=' + out, '--log-level=error'], { stdio: 'inherit' })
  console.log('\n=== ' + f + ' ===')
  try {
    execFileSync(process.execPath, [out], { stdio: 'inherit' })
  } catch {
    failed += 1
  }
}
console.log(failed === 0 ? '\nALL TEST FILES PASSED' : `\n${failed} TEST FILE(S) FAILED`)
process.exit(failed === 0 ? 0 : 1)
```

`scripts/tests/assert.ts` — the shared assertion helper every test file imports:

```ts
let failures = 0

export function check(label: string, actual: unknown, expected: unknown): void {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (ok) {
    console.log(`PASS  ${label}`)
  } else {
    failures += 1
    console.log(`FAIL  ${label}`)
    console.log(`        got=${JSON.stringify(actual)}`)
    console.log(`        want=${JSON.stringify(expected)}`)
  }
}

export function done(): void {
  if (failures > 0) {
    console.log(`\n${failures} check(s) failed`)
    process.exit(1)
  }
  console.log('\nall checks passed')
}
```

Register it in `package.json` scripts as `"test": "node scripts/run-tests.mjs"`.

Run everything with `npm test`. Run one file during development with:
`node_modules/.bin/esbuild scripts/tests/ics.test.ts --bundle --format=esm --platform=node --packages=external --outfile=node_modules/.test-build/one.mjs && node node_modules/.test-build/one.mjs`

**Verification after every task:** `npm test && npx tsc --noEmit -p tsconfig.app.json && npm run lint && npm run build`. All four must pass before committing.

---

## File structure

| File | Responsibility |
|---|---|
| `scripts/run-tests.mjs` | Bundles and runs every test file (new) |
| `scripts/tests/assert.ts` | Shared `check` / `done` assertions (new) |
| `scripts/tests/ics.test.ts` | Tests for the ICS parser (new) |
| `scripts/tests/occasion.test.ts` | Tests for occasion inference (new) |
| `scripts/tests/calendar-proxy.test.ts` | Tests the proxy's allowlist (new) |
| `eslint.config.js` | Allow Node globals in `scripts/tests/**/*.ts` (modify) |
| `src/lib/ics.ts` | Parse ICS text into today's events. Pure. (new) |
| `src/lib/occasionFromEvents.ts` | Map events to an `Occasion`. Pure. (new) |
| `src/lib/calendarSettings.ts` | Read/write the feed URL in localStorage. (new) |
| `api/calendar.ts` | Allowlisted ICS proxy. (new) |
| `src/hooks/useCalendar.ts` | Fetch + parse + infer, via TanStack Query. (new) |
| `src/components/features/CalendarSettingsSheet.tsx` | Connect/disconnect UI. (new) |
| `src/components/ui/OccasionFilter.tsx` | Add the three missing pills. (modify) |
| `src/store/useAppStore.ts` | Track which local date the user overrode. (modify) |
| `src/screens/Home.tsx` | Auto-select the pill, show provenance, open settings. (modify) |

---

### Task 1: ICS parser

**Files:**
- Create: `scripts/run-tests.mjs`
- Create: `scripts/tests/assert.ts`
- Create: `scripts/tests/ics.test.ts`
- Create: `src/lib/ics.ts`
- Modify: `package.json` (add the `test` script)

**Interfaces:**
- Consumes: nothing.
- Produces: `export interface CalEvent { summary: string; start: Date; end: Date; allDay: boolean }` and `export function parseIcs(text: string, now?: Date): CalEvent[]`, returning only events overlapping the local day of `now`, sorted by `start` ascending.

- [ ] **Step 1: Create the test runner and assertion helper**

Create `scripts/run-tests.mjs` and `scripts/tests/assert.ts` exactly as given in the "Testing approach" section above. Then add the script:

```bash
npm pkg set scripts.test="node scripts/run-tests.mjs"
```

Then extend `eslint.config.js` so the test files may use Node globals. Without
this `npm run lint` fails: `scripts/**/*.mjs` is already exempt from
`no-restricted-globals`, but `scripts/tests/*.ts` is matched by the app-wide
`**/*.{ts,tsx}` block, which bans `process`. Change the last override block from:

```js
  {
    files: ['.claude/**/*.mjs', 'scripts/**/*.mjs'],
    languageOptions: { globals: globals.node },
    rules: { 'no-restricted-globals': 'off' },
  }
```

to:

```js
  {
    files: ['.claude/**/*.mjs', 'scripts/**/*.mjs', 'scripts/tests/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: { 'no-restricted-globals': 'off' },
  }
```

Verify immediately with `npm run lint` — it must still exit 0 before you write
any test code.

- [ ] **Step 2: Write the failing test**

Create `scripts/tests/ics.test.ts`:

```ts
// Pin the zone BEFORE any Date work. parseIcs compares local calendar days, so
// without this these assertions pass in IST and fail in, say, US Pacific, where
// the same instant lands on the previous day. Must be the first statement.
process.env.TZ = 'Asia/Kolkata'

import { parseIcs } from '../../src/lib/ics'
import { check, done } from './assert'

// Fixed clock so every expectation is deterministic. Tuesday.
const NOW = new Date('2026-09-22T09:00:00+05:30')

const wrap = (body: string) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', body, 'END:VCALENDAR'].join('\r\n')

const vevent = (lines: string[]) =>
  wrap(['BEGIN:VEVENT', ...lines, 'END:VEVENT'].join('\r\n'))

// --- folding ---------------------------------------------------------------
// RFC 5545 wraps long lines; continuations start with a space.
const folded = vevent([
  'DTSTART:20260922T100000Z',
  'DTEND:20260922T110000Z',
  'SUMMARY:Quarterly planning wor',
  ' kshop with the platform team',
])
check('unfolds continuation lines', parseIcs(folded, NOW)[0]?.summary,
  'Quarterly planning workshop with the platform team')

// --- timed events ----------------------------------------------------------
const timed = vevent(['DTSTART:20260922T100000Z', 'DTEND:20260922T113000Z', 'SUMMARY:Standup'])
const one = parseIcs(timed, NOW)[0]
check('parses a timed event', [one?.summary, one?.allDay], ['Standup', false])
check('parses start as a real instant', one?.start.toISOString(), '2026-09-22T10:00:00.000Z')

// --- all-day events --------------------------------------------------------
// DTEND is exclusive for VALUE=DATE.
const allDay = vevent(['DTSTART;VALUE=DATE:20260922', 'DTEND;VALUE=DATE:20260923', 'SUMMARY:Conference'])
const ad = parseIcs(allDay, NOW)[0]
check('parses an all-day event', [ad?.summary, ad?.allDay], ['Conference', true])

// --- escaping --------------------------------------------------------------
const escaped = vevent(['DTSTART:20260922T100000Z', 'DTEND:20260922T110000Z', 'SUMMARY:Lunch\\, then review\\; notes'])
check('unescapes commas and semicolons', parseIcs(escaped, NOW)[0]?.summary, 'Lunch, then review; notes')

// --- day filtering ---------------------------------------------------------
const yesterday = vevent(['DTSTART:20260921T100000Z', 'DTEND:20260921T110000Z', 'SUMMARY:Old standup'])
check('drops events from other days', parseIcs(yesterday, NOW).map((e) => e.summary), [])

// Review Focus 3: an event at 23:30 local is today, not tomorrow.
const lateLocal = vevent(['DTSTART;TZID=Asia/Kolkata:20260922T233000', 'DTEND;TZID=Asia/Kolkata:20260922T234500', 'SUMMARY:Late call'])
check('23:30 local counts as today', parseIcs(lateLocal, NOW).map((e) => e.summary), ['Late call'])

// Same instant expressed in UTC is 18:00 local on the 22nd - still today.
const utcForm = vevent(['DTSTART:20260922T180000Z', 'DTEND:20260922T181500Z', 'SUMMARY:Utc call'])
check('UTC timestamps map to the local day', parseIcs(utcForm, NOW).map((e) => e.summary), ['Utc call'])

// --- recurrence: DAILY -----------------------------------------------------
const daily = vevent(['DTSTART:20260901T043000Z', 'DTEND:20260901T044500Z', 'RRULE:FREQ=DAILY', 'SUMMARY:Daily standup'])
check('expands FREQ=DAILY into today', parseIcs(daily, NOW).map((e) => e.summary), ['Daily standup'])

// --- recurrence: WEEKLY;BYDAY ---------------------------------------------
// 2026-09-22 is a Tuesday.
const weeklyHit = vevent(['DTSTART:20260901T043000Z', 'DTEND:20260901T044500Z', 'RRULE:FREQ=WEEKLY;BYDAY=TU,TH', 'SUMMARY:Gym class'])
check('expands FREQ=WEEKLY;BYDAY on a matching day', parseIcs(weeklyHit, NOW).map((e) => e.summary), ['Gym class'])

const weeklyMiss = vevent(['DTSTART:20260901T043000Z', 'DTEND:20260901T044500Z', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE', 'SUMMARY:Other class'])
check('skips FREQ=WEEKLY;BYDAY on a non-matching day', parseIcs(weeklyMiss, NOW).map((e) => e.summary), [])

// --- recurrence: UNTIL and COUNT ------------------------------------------
// Review Focus 4: an expired series must not leak into today.
const expired = vevent(['DTSTART:20260901T043000Z', 'DTEND:20260901T044500Z', 'RRULE:FREQ=DAILY;UNTIL=20260910T000000Z', 'SUMMARY:Ended series'])
check('respects UNTIL in the past', parseIcs(expired, NOW).map((e) => e.summary), [])

const counted = vevent(['DTSTART:20260901T043000Z', 'DTEND:20260901T044500Z', 'RRULE:FREQ=DAILY;COUNT=3', 'SUMMARY:Three only'])
check('respects COUNT', parseIcs(counted, NOW).map((e) => e.summary), [])

// --- recurrence: EXDATE ----------------------------------------------------
const excluded = vevent([
  'DTSTART:20260901T043000Z', 'DTEND:20260901T044500Z',
  'RRULE:FREQ=DAILY', 'EXDATE:20260922T043000Z', 'SUMMARY:Cancelled today',
])
check('respects EXDATE', parseIcs(excluded, NOW).map((e) => e.summary), [])

// --- unsupported recurrence is dropped, not crashed -----------------------
const monthly = vevent(['DTSTART:20260901T043000Z', 'DTEND:20260901T044500Z', 'RRULE:FREQ=MONTHLY;BYMONTHDAY=22', 'SUMMARY:Monthly review'])
check('ignores unsupported FREQ rather than throwing', parseIcs(monthly, NOW).map((e) => e.summary), [])

// --- robustness ------------------------------------------------------------
check('empty input returns []', parseIcs('', NOW), [])
check('garbage input returns []', parseIcs('not a calendar at all', NOW), [])
const noSummary = vevent(['DTSTART:20260922T100000Z', 'DTEND:20260922T110000Z'])
check('event with no SUMMARY is dropped', parseIcs(noSummary, NOW), [])

// --- ordering --------------------------------------------------------------
const two = wrap([
  'BEGIN:VEVENT', 'DTSTART:20260922T140000Z', 'DTEND:20260922T150000Z', 'SUMMARY:Later', 'END:VEVENT',
  'BEGIN:VEVENT', 'DTSTART:20260922T080000Z', 'DTEND:20260922T090000Z', 'SUMMARY:Earlier', 'END:VEVENT',
].join('\r\n'))
check('sorts by start ascending', parseIcs(two, NOW).map((e) => e.summary), ['Earlier', 'Later'])

done()
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npm test`
Expected: esbuild fails to resolve `../../src/lib/ics` — "Could not resolve".

**Note on the `process.env.TZ` line:** ES module imports are hoisted, so a bare
`process.env.TZ = ...` statement does *not* reliably run before the imported
module is evaluated. It works here because `src/lib/ics.ts` reads the clock only
when `parseIcs` is *called*, never at module scope. Keep it that way — if the
parser ever captures a date at import time, these tests become timezone-dependent
again. `scripts/run-tests.mjs` does not set `TZ` itself, so the pin has to live in
the test file.

- [ ] **Step 4: Write the parser**

Create `src/lib/ics.ts`:

```ts
/**
 * Minimal iCalendar (RFC 5545) reader, scoped to one question: what is on today?
 *
 * Recurrence support is deliberately partial - FREQ=DAILY and FREQ=WEEKLY with
 * BYDAY, honouring UNTIL, COUNT and EXDATE. That covers standups and weekly
 * classes, which are the recurring events that carry occasion signal. MONTHLY,
 * YEARLY, BYSETPOS, BYMONTHDAY and RECURRENCE-ID overrides are out of scope and
 * are dropped rather than approximated; a complete recurrence engine is a
 * project of its own.
 */

export interface CalEvent {
  summary: string
  start: Date
  end: Date
  allDay: boolean
}

const DAY_MS = 24 * 60 * 60 * 1000
const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

/** RFC 5545 folds long lines; a continuation begins with a space or tab. */
function unfold(text: string): string[] {
  const out: string[] = []
  for (const raw of text.split(/\r\n|\n|\r/)) {
    if ((raw.startsWith(' ') || raw.startsWith('\t')) && out.length) {
      out[out.length - 1] += raw.slice(1)
    } else {
      out.push(raw)
    }
  }
  return out
}

/** Splits `DTSTART;TZID=Asia/Kolkata:20260922T233000` into name, params, value. */
function splitLine(line: string): { name: string; params: Record<string, string>; value: string } | null {
  const colon = line.indexOf(':')
  if (colon === -1) return null
  const left = line.slice(0, colon)
  const value = line.slice(colon + 1)
  const [name, ...paramParts] = left.split(';')
  const params: Record<string, string> = {}
  for (const p of paramParts) {
    const eq = p.indexOf('=')
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1)
  }
  return { name: name.toUpperCase(), params, value }
}

/**
 * Parses an iCal date or date-time.
 *
 * A `Z` suffix is UTC. A bare local time is read in the viewer's own zone, which
 * is the pragmatic reading for a personal calendar: a TZID is honoured only to
 * the extent that Date already understands the wall time, since shipping a full
 * tz database for this is not worth it.
 */
function parseDate(value: string, params: Record<string, string>): { date: Date; allDay: boolean } | null {
  const v = value.trim()
  if (params['VALUE'] === 'DATE' || /^\d{8}$/.test(v)) {
    const y = Number(v.slice(0, 4))
    const m = Number(v.slice(4, 6))
    const d = Number(v.slice(6, 8))
    if (!y || !m || !d) return null
    return { date: new Date(y, m - 1, d, 0, 0, 0, 0), allDay: true }
  }
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/.exec(v)
  if (!m) return null
  const [, y, mo, d, h, mi, s, z] = m
  const nums = [y, mo, d, h, mi, s].map(Number)
  const date = z
    ? new Date(Date.UTC(nums[0], nums[1] - 1, nums[2], nums[3], nums[4], nums[5]))
    : new Date(nums[0], nums[1] - 1, nums[2], nums[3], nums[4], nums[5])
  return { date, allDay: false }
}

/** SUMMARY escapes commas, semicolons and newlines. */
function unescapeText(v: string): string {
  return v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1')
}

function sameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

interface RawEvent {
  summary: string
  start: Date
  end: Date
  allDay: boolean
  rrule: Record<string, string> | null
  exdates: Date[]
}

function parseRrule(value: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of value.split(';')) {
    const eq = part.indexOf('=')
    if (eq > 0) out[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1)
  }
  return out
}

/**
 * Returns the occurrence of `ev` falling on `target`'s local day, or null.
 * Only DAILY and WEEKLY+BYDAY are expanded; anything else yields null.
 */
function occurrenceOn(ev: RawEvent, target: Date): CalEvent | null {
  const rule = ev.rrule
  if (!rule) return null
  const freq = (rule['FREQ'] ?? '').toUpperCase()
  if (freq !== 'DAILY' && freq !== 'WEEKLY') return null
  if (target.getTime() < ev.start.getTime() - DAY_MS) return null

  if (rule['UNTIL']) {
    const until = parseDate(rule['UNTIL'], {})
    if (until && target.getTime() > until.date.getTime()) return null
  }

  const interval = Math.max(1, Number(rule['INTERVAL'] ?? '1') || 1)

  // Whole local days between the series start and the target.
  const startMid = new Date(ev.start.getFullYear(), ev.start.getMonth(), ev.start.getDate()).getTime()
  const targetMid = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime()
  const daysApart = Math.round((targetMid - startMid) / DAY_MS)
  if (daysApart < 0) return null

  let index: number
  if (freq === 'DAILY') {
    if (daysApart % interval !== 0) return null
    index = daysApart / interval
  } else {
    const byday = (rule['BYDAY'] ?? WEEKDAYS[ev.start.getDay()]).split(',').map((d) => d.trim().toUpperCase())
    if (!byday.includes(WEEKDAYS[target.getDay()])) return null
    const weeksApart = Math.floor(daysApart / 7)
    if (weeksApart % interval !== 0) return null
    index = weeksApart / interval
  }

  if (rule['COUNT']) {
    const count = Number(rule['COUNT'])
    // Approximate: for WEEKLY with multiple BYDAY values this under-counts, which
    // errs toward dropping an occurrence rather than inventing one.
    if (Number.isFinite(count) && index >= count) return null
  }

  const start = new Date(target.getFullYear(), target.getMonth(), target.getDate(),
    ev.start.getHours(), ev.start.getMinutes(), ev.start.getSeconds())
  if (ev.exdates.some((x) => Math.abs(x.getTime() - start.getTime()) < 60_000 || sameLocalDay(x, start))) return null

  return { summary: ev.summary, start, end: new Date(start.getTime() + (ev.end.getTime() - ev.start.getTime())), allDay: ev.allDay }
}

export function parseIcs(text: string, now: Date = new Date()): CalEvent[] {
  const lines = unfold(text)
  const events: CalEvent[] = []
  let cur: Partial<RawEvent> & { exdates: Date[] } = { exdates: [] }
  let inEvent = false

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { inEvent = true; cur = { exdates: [], rrule: null }; continue }
    if (line === 'END:VEVENT') {
      inEvent = false
      const { summary, start, end, allDay } = cur
      if (!summary || !start) continue
      const raw: RawEvent = {
        summary, start, allDay: allDay ?? false,
        end: end ?? new Date(start.getTime() + 60 * 60 * 1000),
        rrule: cur.rrule ?? null, exdates: cur.exdates,
      }
      if (raw.rrule) {
        const hit = occurrenceOn(raw, now)
        if (hit) events.push(hit)
      } else {
        // All-day DTEND is exclusive, so an event covering today starts on or
        // before today and ends after the start of today.
        const startsToday = sameLocalDay(raw.start, now)
        const spansToday = raw.allDay && raw.start.getTime() <= now.getTime() && raw.end.getTime() > new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
        if (startsToday || spansToday) events.push({ summary: raw.summary, start: raw.start, end: raw.end, allDay: raw.allDay })
      }
      continue
    }
    if (!inEvent) continue

    const parsed = splitLine(line)
    if (!parsed) continue
    const { name, params, value } = parsed
    if (name === 'SUMMARY') cur.summary = unescapeText(value)
    else if (name === 'DTSTART') {
      const d = parseDate(value, params)
      if (d) { cur.start = d.date; cur.allDay = d.allDay }
    } else if (name === 'DTEND') {
      const d = parseDate(value, params)
      if (d) cur.end = d.date
    } else if (name === 'RRULE') cur.rrule = parseRrule(value)
    else if (name === 'EXDATE') {
      for (const v of value.split(',')) {
        const d = parseDate(v, params)
        if (d) cur.exdates.push(d.date)
      }
    }
  }

  return events.sort((a, b) => a.start.getTime() - b.start.getTime())
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm test`
Expected: every check in `ics.test.ts` prints PASS, then "all checks passed".

If a recurrence check fails, print the parsed result for that fixture before changing the assertion — the assertion encodes the spec and is more likely to be right than a first-draft parser.

- [ ] **Step 6: Verify the whole project still builds**

Run: `npx tsc --noEmit -p tsconfig.app.json && npm run lint && npm run build`
Expected: all three succeed.

- [ ] **Step 7: Commit**

```bash
git add scripts/run-tests.mjs scripts/tests/assert.ts scripts/tests/ics.test.ts src/lib/ics.ts package.json eslint.config.js
git commit -m "Add ICS parser for today's calendar events"
```

---

### Task 2: Occasion inference

**Files:**
- Create: `scripts/tests/occasion.test.ts`
- Create: `src/lib/occasionFromEvents.ts`

**Interfaces:**
- Consumes: `CalEvent` from `src/lib/ics.ts`.
- Produces: `export interface OccasionGuess { occasion: Occasion; reason: string; eventCount: number }` and `export function occasionFromEvents(events: CalEvent[]): OccasionGuess | null`. Also `export const OCCASION_KEYWORDS: Record<Occasion, string[]>` so the vocabulary can be tuned in one place.

- [ ] **Step 1: Write the failing test**

Create `scripts/tests/occasion.test.ts`:

```ts
import { occasionFromEvents } from '../../src/lib/occasionFromEvents'
import type { CalEvent } from '../../src/lib/ics'
import { check, done } from './assert'

const at = (h: number, mins: number, summary: string, allDay = false): CalEvent => {
  const start = new Date(2026, 8, 22, h, 0, 0)
  return { summary, start, end: new Date(start.getTime() + mins * 60_000), allDay }
}

check('no events returns null', occasionFromEvents([]), null)

// Review Focus 5: nothing recognised must not default to casual.
check('no keyword match returns null',
  occasionFromEvents([at(10, 30, 'Dentist'), at(18, 30, 'Call Mum')]), null)

check('a standup is work', occasionFromEvents([at(9, 15, 'Daily standup')])?.occasion, 'work')
check('a gym class is gym', occasionFromEvents([at(7, 60, 'Yoga class')])?.occasion, 'gym')
check('a flight is travel', occasionFromEvents([at(6, 120, 'Flight to Delhi')])?.occasion, 'travel')
check('a wedding is formal', occasionFromEvents([at(17, 180, 'Cousin wedding')])?.occasion, 'formal')
check('drinks is party', occasionFromEvents([at(20, 120, 'Drinks with the team')])?.occasion, 'party')
check('dinner date is date', occasionFromEvents([at(19, 90, 'Dinner date')])?.occasion, 'date')

// Duration weighting: one long work event beats two short gym ones.
check('weights by duration',
  occasionFromEvents([at(10, 180, 'Client workshop'), at(7, 15, 'Gym'), at(18, 15, 'Gym')])?.occasion, 'work')

// All-day events are capped at 4h so a background entry cannot swamp real meetings.
check('all-day event does not swamp three meetings',
  occasionFromEvents([
    at(0, 1440, 'Team offsite week', true),
    at(9, 60, 'Standup'), at(11, 60, 'Sprint review'), at(14, 60, 'Client call'),
  ])?.occasion, 'work')

check('reports how many events matched',
  occasionFromEvents([at(9, 30, 'Standup'), at(11, 30, 'Sprint review')])?.eventCount, 2)

check('reason names the longest matching event',
  occasionFromEvents([at(9, 15, 'Standup'), at(11, 120, 'Quarterly review')])?.reason, 'Quarterly review')

check('matching is case-insensitive', occasionFromEvents([at(9, 30, 'STANDUP')])?.occasion, 'work')

// Whole-word matching: "Gymnasium tour" should not count as gym via substring.
check('does not match inside longer words', occasionFromEvents([at(9, 30, 'Gymnasium architecture tour')]), null)

done()
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test`
Expected: `ics.test.ts` passes; `occasion.test.ts` fails to resolve `../../src/lib/occasionFromEvents`.

- [ ] **Step 3: Write the inference module**

Create `src/lib/occasionFromEvents.ts`:

```ts
import type { CalEvent } from './ics'
import type { Occasion } from '@/types'

export interface OccasionGuess {
  occasion: Occasion
  /** The longest matching event's title, for the provenance line. Stays on-device. */
  reason: string
  eventCount: number
}

/**
 * Vocabulary is intentionally one exported table: these rules are a guess about
 * how a given calendar is worded and will need tuning against a real one.
 */
export const OCCASION_KEYWORDS: Record<Occasion, string[]> = {
  work: ['standup', 'stand-up', 'sprint', 'retro', 'retrospective', 'sync', 'sync-up', '1:1', 'one on one',
    'meeting', 'review', 'client', 'interview', 'demo', 'workshop', 'planning', 'kickoff', 'kick-off',
    'call', 'presentation', 'deadline', 'offsite', 'off-site', 'onsite', 'standup/retro', 'scrum'],
  gym: ['gym', 'workout', 'yoga', 'pilates', 'run', 'running', 'swim', 'swimming', 'training',
    'crossfit', 'cycle', 'cycling', 'badminton', 'football', 'cricket', 'tennis', 'climb', 'climbing'],
  formal: ['wedding', 'ceremony', 'funeral', 'graduation', 'gala', 'reception', 'court', 'award', 'awards'],
  party: ['party', 'drinks', 'birthday', 'celebration', 'housewarming', 'farewell', 'night out', 'club'],
  date: ['date', 'dinner', 'brunch', 'anniversary', 'movie', 'cinema'],
  travel: ['flight', 'train', 'airport', 'travel', 'trip', 'checkin', 'check-in', 'commute', 'drive to'],
  casual: ['coffee', 'lunch', 'catch up', 'catchup', 'hangout', 'walk', 'market', 'errand', 'errands'],
}

/** All-day entries are capped so a background "offsite week" cannot outweigh real meetings. */
const ALL_DAY_WEIGHT_MS = 4 * 60 * 60 * 1000
const MIN_WEIGHT_MS = 15 * 60 * 1000

/** Whole-word (or whole-phrase) match, so "Gymnasium" is not a gym session. */
function mentions(summary: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(summary)
}

function classify(summary: string): Occasion | null {
  for (const occasion of Object.keys(OCCASION_KEYWORDS) as Occasion[]) {
    if (OCCASION_KEYWORDS[occasion].some((k) => mentions(summary, k))) return occasion
  }
  return null
}

export function occasionFromEvents(events: CalEvent[]): OccasionGuess | null {
  const weights = new Map<Occasion, number>()
  const longest = new Map<Occasion, { summary: string; ms: number }>()
  let matched = 0

  for (const ev of events) {
    const occasion = classify(ev.summary)
    if (!occasion) continue
    matched += 1
    const ms = ev.allDay
      ? ALL_DAY_WEIGHT_MS
      : Math.max(MIN_WEIGHT_MS, ev.end.getTime() - ev.start.getTime())
    weights.set(occasion, (weights.get(occasion) ?? 0) + ms)
    const best = longest.get(occasion)
    if (!best || ms > best.ms) longest.set(occasion, { summary: ev.summary, ms })
  }

  if (!matched) return null

  let winner: Occasion | null = null
  let top = -1
  for (const [occasion, ms] of weights) {
    if (ms > top) { top = ms; winner = occasion }
  }
  if (!winner) return null

  return { occasion: winner, reason: longest.get(winner)?.summary ?? '', eventCount: matched }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test`
Expected: both test files pass.

Note: `classify` returns the first matching occasion in key order, so a title containing two vocabularies ("Dinner with client") resolves to `work`. That ordering is deliberate — work is the most common and most consequential to get right.

- [ ] **Step 5: Verify the whole project still builds**

Run: `npx tsc --noEmit -p tsconfig.app.json && npm run lint && npm run build`
Expected: all three succeed.

- [ ] **Step 6: Commit**

```bash
git add scripts/tests/occasion.test.ts src/lib/occasionFromEvents.ts
git commit -m "Infer an occasion from today's calendar events"
```

---

### Task 3: ICS proxy with an allowlist

**Files:**
- Create: `api/calendar.ts`
- Create: `scripts/tests/calendar-proxy.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `GET /api/calendar?url=<https ics url>` returning the raw ICS body as `text/plain`, or `{ error: string }` with status 400. Also `export function isAllowedFeedUrl(raw: string): boolean` from the same module so the allowlist is directly testable.

- [ ] **Step 1: Write the failing test**

Create `scripts/tests/calendar-proxy.test.ts`:

```ts
import { isAllowedFeedUrl } from '../../api/calendar'
import { check, done } from './assert'

// Accepted hosts
check('accepts a Google ICS feed',
  isAllowedFeedUrl('https://calendar.google.com/calendar/ical/abc%40group.calendar.google.com/private-xyz/basic.ics'), true)
check('accepts Outlook 365', isAllowedFeedUrl('https://outlook.office365.com/owa/calendar/x/reachcalendar.ics'), true)
check('accepts Outlook live', isAllowedFeedUrl('https://outlook.live.com/owa/calendar/x/calendar.ics'), true)
check('accepts iCloud subdomain', isAllowedFeedUrl('https://p52-caldav.icloud.com/published/2/abc'), true)

// Review Focus 2: SSRF and scheme probes must be refused.
check('rejects the cloud metadata endpoint', isAllowedFeedUrl('http://169.254.169.254/latest/meta-data/'), false)
check('rejects localhost', isAllowedFeedUrl('http://localhost:3000/secret'), false)
check('rejects plain http on an allowed host',
  isAllowedFeedUrl('http://calendar.google.com/calendar/ical/x/basic.ics'), false)
check('rejects an arbitrary host', isAllowedFeedUrl('https://evil.example.com/feed.ics'), false)
check('rejects a lookalike suffix', isAllowedFeedUrl('https://calendar.google.com.evil.example/feed.ics'), false)
check('rejects an icloud lookalike', isAllowedFeedUrl('https://noticloud.com/feed.ics'), false)
check('rejects file scheme', isAllowedFeedUrl('file:///etc/passwd'), false)
check('rejects empty input', isAllowedFeedUrl(''), false)
check('rejects unparseable input', isAllowedFeedUrl('not a url'), false)

done()
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test`
Expected: `calendar-proxy.test.ts` fails to resolve `../../api/calendar`.

- [ ] **Step 3: Write the proxy**

Create `api/calendar.ts`:

```ts
export const config = { maxDuration: 15 }

// Structural types for the bits of the Vercel request/response this handler
// touches, matching api/scrape.ts, so the file satisfies the no-`any` rule
// without pulling in @vercel/node.
interface CalendarRequest {
  query?: Record<string, string | string[] | undefined>
}

interface CalendarResponse {
  status(code: number): CalendarResponse
  setHeader(name: string, value: string): CalendarResponse
  send(body: string): void
  json(body: unknown): void
}

/**
 * A proxy that fetches a caller-supplied URL is an SSRF vector. The scraper has
 * to accept arbitrary product pages; calendars do not, so this one only ever
 * talks to known calendar providers and refuses everything else before making
 * any outbound request.
 */
const ALLOWED_HOSTS = ['calendar.google.com', 'outlook.office365.com', 'outlook.live.com']
const ALLOWED_SUFFIXES = ['.icloud.com']

export function isAllowedFeedUrl(raw: string): boolean {
  if (!raw) return false
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return false
  }
  if (url.protocol !== 'https:') return false
  const host = url.hostname.toLowerCase()
  return ALLOWED_HOSTS.includes(host) || ALLOWED_SUFFIXES.some((s) => host.endsWith(s))
}

export default async function handler(req: CalendarRequest, res: CalendarResponse) {
  const url = typeof req.query?.url === 'string' ? req.query.url : ''
  if (!url) return res.status(400).json({ error: 'url required' })
  if (!isAllowedFeedUrl(url)) {
    return res.status(400).json({ error: 'that host is not a supported calendar provider' })
  }

  try {
    const upstream = await fetch(url, {
      headers: { Accept: 'text/calendar, text/plain' },
      redirect: 'follow',
    })
    if (!upstream.ok) {
      return res.status(502).json({ error: `calendar responded ${upstream.status}` })
    }
    const body = await upstream.text()
    res.status(200).setHeader('Content-Type', 'text/plain; charset=utf-8').send(body)
  } catch {
    res.status(502).json({ error: 'could not reach that calendar' })
  }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test`
Expected: all three test files pass.

- [ ] **Step 5: Verify the proxy works against a real feed**

Run this exactly — it uses a public Google calendar, so no secret is involved:

```bash
node -e "
(async()=>{
  const r = await fetch('https://calendar.google.com/calendar/ical/en.indian%23holiday%40group.v.calendar.google.com/public/basic.ics');
  const b = await r.text();
  console.log('status', r.status, '| bytes', b.length, '| VEVENTs', (b.match(/BEGIN:VEVENT/g)||[]).length);
})()
"
```

Expected: `status 200 | bytes >100000 | VEVENTs >100`. This confirms the upstream shape the proxy passes through.

- [ ] **Step 6: Verify the whole project still builds**

Run: `npx tsc --noEmit -p tsconfig.app.json && npm run lint && npm run build`
Expected: all three succeed. `api/**` is exempt from the `no-restricted-globals` rule, so `fetch` and `process.env` are fine there.

- [ ] **Step 7: Commit**

```bash
git add api/calendar.ts scripts/tests/calendar-proxy.test.ts
git commit -m "Add allowlisted ICS proxy"
```

---

### Task 4: Feed URL storage and the calendar hook

**Files:**
- Create: `src/lib/calendarSettings.ts`
- Create: `src/hooks/useCalendar.ts`

**Interfaces:**
- Consumes: `parseIcs` and `CalEvent` from `src/lib/ics.ts`; `occasionFromEvents` and `OccasionGuess` from `src/lib/occasionFromEvents.ts`.
- Produces:
  - `export function getFeedUrl(): string | null`, `export function setFeedUrl(url: string | null): void` from `calendarSettings.ts`.
  - `export function useCalendar(): { guess: OccasionGuess | null; events: CalEvent[]; isLoading: boolean; isConfigured: boolean; error: string | null }` from `useCalendar.ts`.
  - `export async function fetchCalendarEvents(feedUrl: string): Promise<CalEvent[]>` from `useCalendar.ts`, used by the settings sheet to validate a pasted URL.

- [ ] **Step 1: Write the storage module**

There is no test file for this task: `localStorage` is a browser API the Node harness does not provide, and the logic is three lines of try/catch. It is exercised through the settings sheet in Task 6.

Create `src/lib/calendarSettings.ts`:

```ts
const FEED_URL_KEY = 'worn_calendar_feed_url'

/**
 * The feed URL is a bearer credential - anyone holding it can read the calendar,
 * with no expiry and no per-request auth. It deliberately lives in localStorage
 * rather than Postgres so it stays on the device that pasted it, out of database
 * backups and out of the blast radius of an RLS mistake. Cost: one paste per
 * device. See docs/superpowers/specs/2026-09-25-calendar-aware-suggestions-design.md
 */
export function getFeedUrl(): string | null {
  try {
    return localStorage.getItem(FEED_URL_KEY)
  } catch {
    return null
  }
}

export function setFeedUrl(url: string | null): void {
  try {
    if (url) localStorage.setItem(FEED_URL_KEY, url)
    else localStorage.removeItem(FEED_URL_KEY)
  } catch {
    // Private browsing can throw on write. Losing the setting is acceptable;
    // crashing the settings sheet is not.
  }
}
```

- [ ] **Step 2: Write the hook**

Create `src/hooks/useCalendar.ts`:

```ts
import { useQuery } from '@tanstack/react-query'
import { parseIcs, type CalEvent } from '@/lib/ics'
import { occasionFromEvents, type OccasionGuess } from '@/lib/occasionFromEvents'
import { getFeedUrl } from '@/lib/calendarSettings'
import { localDateKey } from '@/lib/utils'

/**
 * Fetches and parses a feed. Exported so the settings sheet can validate a
 * pasted URL by actually reading it, rather than only pattern-matching it.
 */
export async function fetchCalendarEvents(feedUrl: string): Promise<CalEvent[]> {
  const res = await fetch(`/api/calendar?url=${encodeURIComponent(feedUrl)}`)
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.error ?? `calendar request failed (${res.status})`)
  }
  return parseIcs(await res.text())
}

export function useCalendar() {
  const feedUrl = getFeedUrl()

  const query = useQuery({
    // Keyed by the local date so it refetches once a day rather than per render.
    queryKey: ['calendar', feedUrl, localDateKey()],
    queryFn: () => fetchCalendarEvents(feedUrl as string),
    enabled: !!feedUrl,
    staleTime: 1000 * 60 * 60,
    retry: false,
  })

  const events = query.data ?? []

  return {
    guess: events.length ? occasionFromEvents(events) : null,
    events,
    isLoading: query.isLoading,
    isConfigured: !!feedUrl,
    error: query.error instanceof Error ? query.error.message : null,
  }
}
```

- [ ] **Step 3: Verify the whole project still builds**

Run: `npm test && npx tsc --noEmit -p tsconfig.app.json && npm run lint && npm run build`
Expected: all four succeed. The three existing test files still pass; no new ones were added.

- [ ] **Step 4: Commit**

```bash
git add src/lib/calendarSettings.ts src/hooks/useCalendar.ts
git commit -m "Add calendar feed storage and fetch hook"
```

---

### Task 5: Complete the occasion pills and track overrides

**Files:**
- Modify: `src/components/ui/OccasionFilter.tsx`
- Modify: `src/store/useAppStore.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `useAppStore` gains `occasionOverrideDate: string | null` and `setActiveOccasionManually: (occasion: Occasion | 'all') => void`. `OccasionFilter` renders all seven occasions plus "All".

This task exists because `Occasion` has seven values but the filter renders five. Without it, an inferred `date`, `party` or `travel` would filter the pool while the pill row showed nothing selected.

- [ ] **Step 1: Add the missing pills**

In `src/components/ui/OccasionFilter.tsx`, replace the `pills` array:

```ts
const pills: { value: Value; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'work', label: 'Work' },
  { value: 'casual', label: 'Casual' },
  { value: 'formal', label: 'Formal' },
  { value: 'gym', label: 'Gym' },
  { value: 'party', label: 'Party' },
  { value: 'date', label: 'Date' },
  { value: 'travel', label: 'Travel' },
]
```

The container already has `overflow-x-auto` with hidden scrollbars, so eight pills scroll horizontally at 390px without breaking the layout. Do not add wrapping — it would push the suggestion card below the fold.

- [ ] **Step 2: Verify every occasion has a pill**

Run:

```bash
node -e "
const fs=require('fs');
const t=fs.readFileSync('src/types/index.ts','utf8');
const f=fs.readFileSync('src/components/ui/OccasionFilter.tsx','utf8');
const occ=(/export type Occasion = ([^\n]+)/.exec(t)[1].match(/'([a-z]+)'/g)||[]).map(s=>s.replace(/'/g,''));
const pills=(f.match(/value: '([a-z]+)'/g)||[]).map(s=>s.replace(/value: '|'/g,''));
const missing=occ.filter(o=>!pills.includes(o));
console.log('Occasion values:', occ.join(', '));
console.log('pills          :', pills.join(', '));
console.log(missing.length ? 'MISSING: '+missing.join(', ') : 'every occasion has a pill');
process.exit(missing.length?1:0);
"
```

Expected: "every occasion has a pill", exit 0.

- [ ] **Step 3: Add override tracking to the store**

In `src/store/useAppStore.ts`, add to the `AppState` interface, after `setActiveOccasion`:

```ts
  /** Local date key on which the user last chose an occasion by hand, or null. */
  occasionOverrideDate: string | null
  /** Use when the *user* picks a pill, so the calendar stops overriding for the day. */
  setActiveOccasionManually: (occasion: Occasion | 'all', today: string) => void
```

And to the store body, after `setActiveOccasion`:

```ts
  occasionOverrideDate: null,
  setActiveOccasionManually: (activeOccasion, today) =>
    set({ activeOccasion, occasionOverrideDate: today }),
```

`setActiveOccasion` stays as it is: the calendar uses it, and it must not mark an override.

- [ ] **Step 4: Verify the whole project still builds**

Run: `npm test && npx tsc --noEmit -p tsconfig.app.json && npm run lint && npm run build`
Expected: all four succeed.

- [ ] **Step 5: Commit**

```bash
git add src/components/ui/OccasionFilter.tsx src/store/useAppStore.ts
git commit -m "Add the three missing occasion pills and track manual overrides"
```

---

### Task 6: Calendar settings sheet

**Files:**
- Create: `src/components/features/CalendarSettingsSheet.tsx`

**Interfaces:**
- Consumes: `BottomSheet` from `@/components/ui/BottomSheet` (props: `isOpen: boolean`, `onClose: () => void`, `children: ReactNode`); `getFeedUrl`/`setFeedUrl` from `@/lib/calendarSettings`; `fetchCalendarEvents` from `@/hooks/useCalendar`; `cn` from `@/lib/utils`.
- Produces: `export default function CalendarSettingsSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void })`.

- [ ] **Step 1: Write the component**

Create `src/components/features/CalendarSettingsSheet.tsx`:

```tsx
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import BottomSheet from '@/components/ui/BottomSheet'
import { getFeedUrl, setFeedUrl } from '@/lib/calendarSettings'
import { fetchCalendarEvents } from '@/hooks/useCalendar'

interface Props {
  isOpen: boolean
  onClose: () => void
}

export default function CalendarSettingsSheet({ isOpen, onClose }: Props) {
  return (
    <BottomSheet isOpen={isOpen} onClose={onClose}>
      <CalendarForm onClose={onClose} />
    </BottomSheet>
  )
}

/**
 * Split out so it unmounts with the sheet: BottomSheet only renders children
 * while open, so useState re-initialises from storage on every open without an
 * effect that writes state (react-hooks/set-state-in-effect).
 */
function CalendarForm({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [url, setUrl] = useState(getFeedUrl() ?? '')
  const [isChecking, setIsChecking] = useState(false)
  const connected = !!getFeedUrl()

  async function handleConnect() {
    const trimmed = url.trim()
    if (!trimmed) { toast.error('Paste your calendar address first'); return }
    setIsChecking(true)
    try {
      // Validate by actually reading it - a URL that merely looks right but
      // returns 404 would otherwise fail silently every morning.
      const events = await fetchCalendarEvents(trimmed)
      setFeedUrl(trimmed)
      queryClient.invalidateQueries({ queryKey: ['calendar'] })
      toast.success(events.length ? `Connected · ${events.length} events today` : 'Connected · nothing on today')
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not read that calendar')
    } finally {
      setIsChecking(false)
    }
  }

  function handleDisconnect() {
    setFeedUrl(null)
    setUrl('')
    queryClient.invalidateQueries({ queryKey: ['calendar'] })
    toast.success('Calendar disconnected')
    onClose()
  }

  return (
    <>
      <p className="font-display font-light text-[20px] text-text1 mb-1">Calendar</p>
      <p className="font-body text-[13px] text-text2 mb-5 leading-relaxed">
        Worn can read today's events to pick your occasion automatically. Event titles stay on
        this device — only the occasion is used.
      </p>

      <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 mb-2.5">
        Secret iCal address
      </p>
      <input
        type="url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://calendar.google.com/calendar/ical/..."
        className="w-full bg-surface2 border border-border rounded-xl px-4 py-3 font-body text-[13px] text-text1 placeholder:text-text2 outline-none focus:border-accent transition-colors mb-3"
      />

      <p className="font-body text-[12px] text-text2 mb-5 leading-relaxed">
        In Google Calendar: Settings → pick your calendar → “Secret address in iCal format”.
        Treat it like a password.
      </p>

      <button
        onClick={handleConnect}
        disabled={isChecking}
        className="w-full h-12 bg-accent text-bg font-body font-medium text-[15px] rounded-xl mb-2.5 disabled:opacity-50 active:opacity-90"
      >
        {isChecking ? 'Checking...' : connected ? 'Update' : 'Connect'}
      </button>

      {connected && (
        <button
          onClick={handleDisconnect}
          className="w-full h-12 bg-surface2 border border-border text-text2 font-body font-medium text-[15px] rounded-xl"
        >
          Disconnect
        </button>
      )}
    </>
  )
}
```

- [ ] **Step 2: Verify the whole project still builds**

Run: `npm test && npx tsc --noEmit -p tsconfig.app.json && npm run lint && npm run build`
Expected: all four succeed. In particular `npm run lint` must not report `react-hooks/set-state-in-effect` — that is why the form is a child component rather than using an effect to sync from storage.

- [ ] **Step 3: Commit**

```bash
git add src/components/features/CalendarSettingsSheet.tsx
git commit -m "Add calendar settings sheet"
```

---

### Task 7: Wire the calendar into Home

**Files:**
- Modify: `src/screens/Home.tsx`

**Interfaces:**
- Consumes: `useCalendar` from `@/hooks/useCalendar`; `CalendarSettingsSheet` from `@/components/features/CalendarSettingsSheet`; `localDateKey` from `@/lib/utils`; `occasionOverrideDate` and `setActiveOccasionManually` from `useAppStore`.
- Produces: nothing consumed by later tasks.

- [ ] **Step 1: Add the imports**

In `src/screens/Home.tsx`, after the existing `WeatherOverrideSheet` import:

```tsx
import CalendarSettingsSheet from '@/components/features/CalendarSettingsSheet'
import { useCalendar } from '@/hooks/useCalendar'
```

And add `localDateKey` to the existing `@/lib/utils` import, which currently reads `import { daysAgo } from '@/lib/utils'`:

```tsx
import { daysAgo, localDateKey } from '@/lib/utils'
```

- [ ] **Step 2: Add state and the auto-select effect**

Inside `Home`, after the existing `const [isManualWeather, setIsManualWeather] = useState(...)` line:

```tsx
  const [showCalendar, setShowCalendar] = useState(false)
```

After the existing `const logWear = useLogWear()` line:

```tsx
  const { guess: calendarGuess } = useCalendar()
  const occasionOverrideDate = useAppStore((s) => s.occasionOverrideDate)
  const setActiveOccasionManually = useAppStore((s) => s.setActiveOccasionManually)
```

Then, immediately after the existing `useEffect(() => { generate() }, [generate])` line:

```tsx
  // The calendar picks the pill once a day. A pill the user tapped today wins,
  // so the calendar never argues with a deliberate choice.
  useEffect(() => {
    if (!calendarGuess) return
    if (occasionOverrideDate === localDateKey()) return
    if (activeOccasion === calendarGuess.occasion) return
    setActiveOccasion(calendarGuess.occasion)
  }, [calendarGuess, occasionOverrideDate, activeOccasion, setActiveOccasion])
```

- [ ] **Step 3: Show provenance and route pill taps through the override**

Replace the existing line:

```tsx
        <OccasionFilter value={activeOccasion} onChange={setActiveOccasion} />
```

with:

```tsx
        {calendarGuess && (
          <p className="font-body text-[12px] text-text2 px-5 pb-2">
            Today looks like <span className="text-accent">{calendarGuess.occasion}</span>
            {occasionOverrideDate === localDateKey() && activeOccasion !== calendarGuess.occasion
              ? ` · showing ${activeOccasion}`
              : ' · from your calendar'}
          </p>
        )}
        <OccasionFilter
          value={activeOccasion}
          onChange={(v) => setActiveOccasionManually(v, localDateKey())}
        />
```

- [ ] **Step 4: Add the settings entry point**

In the profile sheet, immediately before the existing Sign out button (the one with `bg-danger-bg`), add:

```tsx
              <button
                onClick={() => { setShowMenu(false); setShowCalendar(true) }}
                className="w-full h-12 bg-surface2 border border-border text-text1 font-body font-medium text-[15px] rounded-xl mb-2.5"
              >
                Calendar
              </button>
```

- [ ] **Step 5: Render the sheet**

Immediately before the existing `<WeatherOverrideSheet ... />` element:

```tsx
      <CalendarSettingsSheet isOpen={showCalendar} onClose={() => setShowCalendar(false)} />
```

- [ ] **Step 6: Verify the whole project still builds**

Run: `npm test && npx tsc --noEmit -p tsconfig.app.json && npm run lint && npm run build`
Expected: all four succeed.

- [ ] **Step 7: Verify the behaviour by hand**

There is no browser automation in this repo, so check these in `npm run dev`:

1. With no feed configured: Home looks exactly as before, no calendar line. (Review Focus 5 — a `null` guess must not call `setActiveOccasion`.)
2. Paste a feed with a meeting today → the Work pill is selected and the line reads "Today looks like work · from your calendar".
3. Tap Casual → the line reads "· showing casual" and stays that way on reload.
4. Disconnect → the line disappears and pills behave as before.

- [ ] **Step 8: Commit**

```bash
git add src/screens/Home.tsx
git commit -m "Auto-select the occasion pill from today's calendar"
```

---

### Task 8: Update project documentation

**Files:**
- Modify: `.claude/FEATURES.md`
- Modify: `.claude/ARCHITECTURE.md`

- [ ] **Step 1: Mark the feature built in FEATURES.md**

Replace the `### Calendar-Aware Suggestions` block under "Later (Phase 6+)" with:

```markdown
### Calendar-Aware Suggestions — built
Reads today's events from a secret iCal feed and auto-selects the occasion pill on
Home. See `docs/superpowers/specs/2026-09-25-calendar-aware-suggestions-design.md`.

- **Not Google OAuth.** `calendar.readonly` is a Google sensitive scope: production
  use needs app verification, and without it refresh tokens expire every 7 days.
  A secret iCal address has no expiry and works for Apple and Outlook too.
- **Event titles never leave the device.** Inference runs in the browser over
  `lib/occasionFromEvents.ts`; only the resulting occasion word is used, which
  `generateSuggestion` already sends.
- The calendar sets the pill on the first open of each local day. Tapping a pill
  records `occasionOverrideDate`, and the calendar stops reasserting until tomorrow.
- Feed URL lives in `localStorage`, not Postgres: it is a bearer credential with no
  expiry, so it stays on the device that pasted it. Costs one paste per device.
- Recurrence support is partial by design — `FREQ=DAILY` and `FREQ=WEEKLY;BYDAY`
  with `UNTIL`, `COUNT` and `EXDATE`. Monthly/yearly rules are dropped, not
  approximated.
- `OccasionFilter` now renders all seven occasions; it previously showed five, so
  an inferred `date`, `party` or `travel` had no pill to select.
```

- [ ] **Step 2: Add the new files to ARCHITECTURE.md**

In the `src/lib/` section of the folder tree, after the `weather.ts` line, add:

```
│   │   ├── ics.ts          # iCal parsing — today's events only
│   │   ├── occasionFromEvents.ts  # keyword inference, runs on-device
│   │   ├── calendarSettings.ts    # feed URL in localStorage
```

And after the `api/scrape.ts` line at the bottom of the tree:

```
api/calendar.ts          # Vercel serverless function — allowlisted ICS proxy
```

- [ ] **Step 3: Verify and commit**

Run: `npm test && npx tsc --noEmit -p tsconfig.app.json && npm run lint && npm run build`
Expected: all four succeed.

```bash
git add .claude/FEATURES.md .claude/ARCHITECTURE.md
git commit -m "Document calendar-aware suggestions"
```

---

## Done when

- `npm test` passes all three test files.
- `npx tsc --noEmit -p tsconfig.app.json`, `npm run lint` and `npm run build` all succeed.
- With no feed configured, Home behaves exactly as it did before.
- With a feed configured, the pill is auto-selected and the provenance line explains why.
- Tapping a pill holds for the rest of the local day.
- `/api/calendar` refuses any host outside the allowlist, and any non-HTTPS URL.
