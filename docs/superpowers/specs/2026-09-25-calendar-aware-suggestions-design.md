# Calendar-aware suggestions — design

**Date:** 2026-09-25
**Status:** approved, not yet implemented
**Feature:** `.claude/FEATURES.md` → Later (Phase 6+) → Calendar-Aware Suggestions

## Goal

Today the occasion filter on Home is set by hand. If your calendar already knows
you have three client meetings, Worn should pick "work" for you and suggest
accordingly — without you touching anything, and without being unable to
disagree.

## Decisions, and why

### 1. Read the calendar over a secret iCal feed, not Google OAuth

`FEATURES.md` specifies Google OAuth. That is the wrong trade for this app.

`calendar.readonly` is a Google **sensitive scope**. Using it in production
requires app verification: privacy policy, domain verification, a demo video and
a review measured in weeks. Without verification the OAuth client stays in
Testing mode, where **Google refresh tokens expire after 7 days** — so a personal
app would need re-authorising roughly every week, forever.

A calendar's "secret address in iCal format" has none of that: no Google Cloud
project, no consent screen, no verification, no token refresh, no expiry. It also
works identically for Apple and Outlook calendars.

Verified before choosing it: a Google ICS feed returns HTTP 200, `text/calendar`,
and parseable `VEVENT` blocks with `SUMMARY` and `DTSTART`.

**Cost accepted:** the feed URL is a bearer credential. Anyone holding it can read
the calendar. This drives decision 4.

### 2. Infer the occasion locally; never send event titles anywhere

Event titles are sensitive in a way clothing metadata is not — "Therapy",
"Interview at $COMPETITOR", a person's name. Sending them to Groq on every
suggestion is a privacy cost with little benefit, because the suggestion engine
only needs one word from the `Occasion` union.

So inference runs in the browser over keyword rules. The only thing that crosses
the network is the resulting occasion, which `generateSuggestion` already sends.

### 3. The calendar sets the pill; the user can override for the day

Fully automatic is wrong (you cannot say "actually I'm going out tonight" without
editing your calendar). Confirm-every-morning is wrong (a daily tap for something
you will almost always accept).

So: the calendar selects the pill on the first open of each local day, and shows
why. Tapping any pill records an override for that date, and the calendar stops
reasserting itself until tomorrow.

### 4. Store the feed URL in localStorage, not Supabase

The feed URL is a bearer credential: it grants read access to the calendar to
anyone who has it, with no expiry and no per-request auth. Putting it in Postgres
means it sits in a database backup, in any future export, and in the blast radius
of an RLS mistake — for a value that only ever needs to be read by the one
browser that uses it.

`localStorage` keeps it on the device that pasted it. The proxy receives it per
request and stores nothing.

**Cost accepted:** it must be pasted once per device, and clearing site data
disconnects the calendar. Both are acceptable for a single-user PWA, and both are
reversible by re-pasting. If Worn ever gains real multi-device use, moving this to
an RLS-protected row is a contained change — the URL is read in exactly one place.

## Architecture

```
Settings: paste secret .ics URL  ->  localStorage
                                        |
Home opens  ->  /api/calendar?url=...   (Vercel proxy; ICS sends no CORS header)
                                        |
                unfold lines -> parse VEVENTs -> expand RRULE -> filter to today
                                        |
                keyword rules -> occasion, weighted by event duration
                                        |
                sets activeOccasion -> existing pool filter -> generateSuggestion
```

Nothing downstream of `activeOccasion` changes. The calendar is a new *source*
for a value the engine already consumes, which is what keeps this small.

## Components

### `api/calendar.ts` — ICS proxy

Google's ICS endpoints send no `access-control-allow-origin`, so the browser
cannot fetch them directly. This mirrors the existing `api/scrape.ts` pattern.

**Security:** an open URL proxy is an SSRF vector. Unlike the scraper — which
legitimately fetches arbitrary product pages — calendar feeds come from a known
set, so this one:

- requires `https:`
- allowlists `calendar.google.com`, `outlook.office365.com`, `outlook.live.com`,
  and hosts ending `.icloud.com`
- rejects everything else with 400, before making any outbound request

Returns the raw ICS body as `text/plain`. No parsing server-side: parsing belongs
next to the inference, and keeping the function dumb keeps it cheap.

### `src/lib/ics.ts` — parsing

Pure. Exports:

```ts
interface CalEvent { summary: string; start: Date; end: Date; allDay: boolean }
function parseIcs(text: string, now?: Date): CalEvent[]   // today's events only
```

Handles:

- **Line unfolding** (RFC 5545 §3.1) — continuation lines begin with a space or
  tab. Non-negotiable: the sample Google feed had 382 folded lines.
- `DTSTART` / `DTEND` in both `VALUE=DATE` and `DATE-TIME` forms
- `TZID` parameters, and `Z`-suffixed UTC times
- All-day events (`VALUE=DATE`, exclusive `DTEND`)
- `SUMMARY`, including escaped `\,` `\;` `\n`

**Recurrence is deliberately partial.** Supported: `FREQ=DAILY` and
`FREQ=WEEKLY` with `BYDAY`, honouring `UNTIL`, `COUNT` and `EXDATE`. That covers
standups and weekly classes, which are precisely the recurring events that carry
occasion signal.

Out of scope, and documented in the module: `FREQ=MONTHLY`/`YEARLY`, `BYSETPOS`,
`BYMONTHDAY`, and `RECURRENCE-ID` single-instance overrides. A complete RFC 5545
recurrence engine is a project in its own right; a partial one that is honest
about its limits is the right size here.

### `src/lib/occasionFromEvents.ts` — inference

Pure. Exports:

```ts
interface OccasionGuess { occasion: Occasion; reason: string; eventCount: number }
function occasionFromEvents(events: CalEvent[]): OccasionGuess | null
```

Keyword rules over the existing `Occasion` union
(`work | casual | formal | gym | party | date | travel`), **weighted by event
duration** so a three-hour workshop outranks a fifteen-minute call. Ties break
toward the longest single event.

Returns `null` when nothing matches, and the caller then leaves the current pill
alone. Guessing "casual" on no evidence would be worse than staying quiet.

All-day events are weighted as a fixed 4 hours rather than 24, so a background
"Leave" entry does not swamp three real meetings.

### `src/hooks/useCalendar.ts`

Wraps the fetch in TanStack Query keyed by the local date, with a long
`staleTime` — a calendar does not need re-reading every render. Returns
`{ guess, events, isLoading, error }`. A missing or failing feed is not an error
state for the user: it returns `null` and Home behaves exactly as it does today.

### `src/components/features/CalendarSettingsSheet.tsx`

Reached from the profile sheet on Home. A `BottomSheet` with the URL field,
a Connect action that validates by actually fetching once, live status
("Connected · 4 events today"), and Disconnect. Includes the literal path through
Google's UI, because "secret address in iCal format" is buried.

### Changes to existing files

- `src/screens/Home.tsx` — on mount, if there is no override for today and a
  guess exists, set `activeOccasion`. Renders the provenance line above the
  occasion pills.
- `src/store/useAppStore.ts` — add `occasionOverrideDate: string | null`. Set to
  the local date key when the user taps a pill; compared on mount to decide
  whether the calendar may set the value.

## Error handling

Every failure degrades to today's behaviour — a manually chosen pill — rather
than blocking the suggestion:

| Failure | Behaviour |
|---|---|
| No URL configured | No calendar line; pills work as now |
| Proxy rejects host | Settings sheet shows why; nothing on Home |
| Feed 404 / revoked | Settings shows "couldn't read that calendar"; Home silent |
| Feed parses to zero events today | No line; pills unchanged |
| No keyword match | No line; pills unchanged |

The calendar never blocks or delays the suggestion: `useSuggestion` does not wait
on it. If the guess lands after the suggestion has generated, it applies from the
next generation.

## Testing

`ics.ts` and `occasionFromEvents.ts` are pure, so they are tested directly with
the esbuild harness already used for `wardrobeHealth` and `composeOutfit`:

- folded lines reassemble correctly
- all-day vs timed events, and exclusive `DTEND`
- `FREQ=DAILY` and `FREQ=WEEKLY;BYDAY=MO,WE` both produce today's instance
- `EXDATE` removes a cancelled instance
- `UNTIL` in the past yields nothing
- an event at 23:30 local is today, not tomorrow, under a non-UTC `TZID`
- duration weighting: one 3h work event beats two 15m gym events
- no keyword match returns `null`, not a default

The proxy is tested against a real Google feed (accepted, 200) and a
non-allowlisted host (rejected, 400, no outbound request made).

Then `tsc`, `eslint`, and a production build, as with every change in this repo.

## Explicitly out of scope

- Google OAuth (see decision 1)
- Writing to the calendar
- Multiple calendar feeds
- Monthly/yearly recurrence and `RECURRENCE-ID` overrides
- Sending event titles to any model
- Syncing the feed URL across devices (see decision 4)

## Open risk

The keyword rules are a guess about vocabulary. They will be wrong for some
calendars — "1:1" may or may not be work, "Standup" is unambiguous, "Coffee with
Ravi" could be casual or date. The rules are a single exported table so they are
cheap to tune once used against a real calendar, and the override path means a
wrong guess costs one tap.
