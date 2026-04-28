# Known Gotchas

<!-- Add bugs that cost you >30 min to debug. Max 10 items. -->
<!-- Format: **Issue** → what went wrong → fix -->

1. **`import.meta.env` TS error** → `tsconfig.app.json` missing `/// <reference types="vite/client" />` or `src/vite-env.d.ts`.
   Fix: add `src/vite-env.d.ts` with `/// <reference types="vite/client" />`.

2. **Path alias `@/` not resolving** → need both vite.config.ts `resolve.alias` AND tsconfig `paths` + `baseUrl`.
   Fix: set both; also install `@types/node` for the `path` import in vite.config.ts.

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
