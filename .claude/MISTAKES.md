# Known Gotchas

<!-- Add bugs that cost you >30 min to debug. Max 10 items. -->
<!-- Format: **Issue** → what went wrong → fix -->

1. **Supabase project paused** → free tier auto-pauses after a stretch of no activity. Auth, DB and storage all fail at once, so it reads as a total outage rather than a config problem.
   Fix: check the project's status in the Supabase dashboard *before* debugging any code. Restoring it needs no code change. (Hit Aug 2026 — project `worn`, id `oknbougartrczdjjmsnu`.)

2. **Groq model decommissioned** → `api.groq.com/openai/v1/chat/completions` starts returning `404` and every AI feature dies. Add Item breaks entirely, because its preview card needs a successful enrichment call.
   Fix: check Groq's model deprecation page and swap the IDs in `src/lib/groq.ts`. Watch the split — `enrichFromPhoto` sends `image_url` and needs a **vision** model; the other three `groqChat` calls are text/JSON-mode only. (Hit twice: Aug 2026, commit `31529de`.)

---

## Pre-filled: Common pitfalls for this stack

3. **Supabase RLS blocking reads** → forgetting to add RLS policy after enabling it.
   Fix: always run `create policy` immediately after `enable row level security`.

4. **Groq JSON mode hallucinating schema** → model ignores schema and returns extra fields or wrong types.
   Fix: add `Return ONLY the JSON. No markdown. No explanation. No extra fields.` to every system prompt.

5. **Vite env vars not available** → using `process.env` instead of `import.meta.env`.
   Fix: always use `import.meta.env.VITE_*` — Vite does not expose `process.env`.

6. **PWA not updating on deploy** → service worker caches old assets.
   Fix: vite-plugin-pwa auto-handles this with `registerType: 'autoUpdate'` — ensure this is set in vite.config.ts.

7. **Tailwind classes not applied** → custom colors in tailwind.config.ts not picked up.
   Fix: use full hex values in config, not CSS variables. Tailwind cannot read var(--x) at build time.

8. **Framer Motion layout animations breaking on mobile** → `layoutId` on list items causes jank.
   Fix: wrap list container in `<LayoutGroup>` and ensure each item has stable unique `key` + `layoutId`.

9. **Supabase storage URL expiring** → using signed URLs for public bucket.
   Fix: `item-images` bucket is public — use `getPublicUrl()` not `createSignedUrl()`.

10. **Open-Meteo CORS** → calling directly from browser works fine (no key, no CORS issue).
    Note: no API key needed. No proxy needed. Just fetch directly.
