# Known Gotchas

<!-- Add bugs that cost you >30 min to debug. Max 10 items. -->
<!-- Format: **Issue** → what went wrong → fix -->

1. **Groq handed a photo URL it cannot fetch** → `enrichFromPhoto` used to pass Groq a public Supabase Storage URL and Groq downloaded it. Photos now live in R2 behind Cloudflare Access, so an `/api/images/…` URL gets Groq a login page and vision fails as `bad-image`. (Caught during the Nov 2026 move to Cloudflare, before it shipped.)
   Fix: send photos to Groq inline — `fileToDataUrl(compressed)` gives a `data:` URL. Store with `uploadImage`; never pass its result to Groq.

2. **Groq model decommissioned** → calls start returning `404` and the AI features that use that model die. If only *photo* upload breaks it is the vision model; if everything breaks it is the text one.
   Fix: run `npm run check:models` — it names the dead id in seconds — then edit **`src/lib/models.json`**, which every call site reads. Watch the split: `enrichFromPhoto` sends `image_url` and needs a **vision** model; the other four `groqChat` calls are text/JSON-mode only and `openai/gpt-oss-*` rejects image parts outright. Groq also renames rather than deprecates — `qwen3.6-27b` simply became `qwen3.8-27b` with no notice. (Hit three times: Aug 2026 ×2, Sep 2026 commit `ebe029e`.)

---

## Pre-filled: Common pitfalls for this stack

3. **No RLS in D1** → nothing in the database stops one user reading another's rows. A Worker query that forgets `user_id = ?` returns everyone's data, silently.
   Fix: every SQL statement in `worker/` filters on the verified `userId` — writes too (`WHERE id = ? AND user_id = ?`). The generic routes in `worker/data.ts` already do; hand-written queries must copy that.

4. **Groq JSON mode hallucinating schema** → model ignores schema and returns extra fields or wrong types.
   Fix: add `Return ONLY the JSON. No markdown. No explanation. No extra fields.` to every system prompt.

5. **Vite env vars not available** → using `process.env` instead of `import.meta.env`.
   Fix: always use `import.meta.env.VITE_*` — Vite does not expose `process.env`.

6. **PWA serving a stale bundle after deploy** → `registerType: 'autoUpdate'` updates on the *next* visit, not the current one, so a just-shipped fix can look like it did not work at all. Verify the deployed bundle before assuming the fix failed: fetch the live `/assets/index-*.js` and grep it for the change.
   Fix: hard refresh (Ctrl+Shift+R), or fully close and reopen the installed PWA.

7. **Tailwind classes not applied** → custom colors in tailwind.config.ts not picked up.
   Fix: use full hex values in config, not CSS variables. Tailwind cannot read var(--x) at build time.

8. **Framer Motion layout animations breaking on mobile** → `layoutId` on list items causes jank.
   Fix: wrap list container in `<LayoutGroup>` and ensure each item has stable unique `key` + `layoutId`.

9. **New column comes back as a string or 0/1** → D1 stores JSON as text and booleans as integers. The Worker converts using the `TABLES` spec in `worker/data.ts`; a column missing from its `columns` map is silently dropped on write, and one missing from `json`/`bool` comes back unparsed.
   Fix: when a migration adds a column, add it to that table's `columns` map with a check from `worker/validate.ts`, and to `json` or `bool` if it holds one.

10. **Groq rate limit mistaken for a hard failure** → the free tier allows ~7-8k input tokens per minute. A photo enrichment sends the whole `ENRICH_SYSTEM` prompt plus the image, about 2,843 tokens, so roughly **two photos a minute** exhausts it. Several uploads at once, or a retry after any failure, hits it immediately and the UI reports a permanent-sounding error for something transient.
    Fix: on `429`, honour Groq's `retry-after` header rather than guessing — it usually asks for 4-11s, so the old hardcoded 2s retry always failed too. Already handled in `groqChat`; if AI calls fail in bursts, check the console for `[groq] rate limited` before suspecting anything else. (Sep 2026, commit `2cd5d42`.)

11. **App reloads and asks for the email code every few minutes** → not a Worker bug. Access's *application* session (the token in the `CF_Authorization` cookie) has run out; a page load renews it silently from the *global* session, but a fetch cannot, so `apiFetch` reloads through `/api/login`. When the global session is gone too, Access asks for the email code. `npx wrangler tail worn --format json` shows the tell: requests that succeed, then silence — Access stopped the rest before they reached the Worker.
    Fix: in Zero Trust, set the worn application's session duration and Settings → Authentication → Global session timeout to something long (24h is the default; a personal app can use a week or a month). Never "No duration, expires immediately". (Nov 2026.)

12. **Link import says "Couldn't read that page" for a page that loads fine** → check the `/api/scrape` status before blaming the shop. **429**: no `JINA_API_KEY` — keyless Jina limits by IP and every Worker shares Cloudflare's egress IPs, so the allowance is gone before ours counts. **422**: Jina loaded nothing — it was `X-Proxy: auto` (Jina's proxy pool, which Amazon turns away), or a target selector that no longer matches, which `worker/scrape.ts` now retries as a whole-page read. `wrangler tail` logs Jina's reason as `[scrape] Jina <status> …`.
    Also: Jina bills every token it returns (~60k for a whole Amazon page). Per-shop `X-Target-Selector`s in `worker/scrape.ts` keep it to ~3-5k. Before adding a selector, test it alone *and* in the full list — Jina can return just one match from a list (it did for `#productFactsDesktopExpander`). (Nov 2026.)
