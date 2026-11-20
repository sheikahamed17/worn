# Worn — Wardrobe Manager

## Response Rules
- No filler. No sycophancy. Code-only unless explanation requested.
- Diffs over full rewrites. Show only changed lines.
- No "Great question!" or "Sure!" or similar openers.
- When asked to fix: fix. Don't explain what was wrong unless asked.
- Max 1 sentence before code blocks.

## Context Files (read on demand)
- `.claude/ARCHITECTURE.md` — folder structure, data flow, key files
- `DESIGN.md` (repo root) — full design system: tokens, components, rules. `PRODUCT.md` (root) — users, purpose, principles
- `.claude/DATA_MODEL.md` — D1 tables, SQLite conventions, ownership, R2 photos
- `.claude/FEATURES.md` — all features, scope (must/should/later)
- `.claude/AI_INTEGRATION.md` — Groq API usage, prompts, pipelines
- `.claude/CONVENTIONS.md` — code style, naming, patterns
- `.claude/COMMANDS.md` — dev, build, deploy commands
- `.claude/MISTAKES.md` — known gotchas, never repeat these

## Stack
- React 18 + Vite
- TypeScript
- Tailwind CSS (custom config — see DESIGN.md)
- Framer Motion (animations)
- Cloudflare D1 (database), R2 (photos), Access (sign-in)
- Groq API (AI enrichment + recommendations)
- Open-Meteo API (weather, free, no key)
- Jina.ai reader (URL scraping, free, no key)
- Cloudflare Workers (hosting + `/api/*` routes in `worker/`, deployed with Wrangler)
- vite-plugin-pwa (PWA + service worker)

## Commands
- See `.claude/COMMANDS.md`
- Deploy this instance with `npm run deploy:prod` / `npm run deploy:prod-demo` (they read `wrangler.prod.jsonc`). `wrangler.jsonc` is the id-less template for the Deploy button and self-hosters; never add this instance's ids to it.

## Critical Rules
- Mobile-first: 390px base. Never break mobile layout for desktop.
- All AI calls go through `/src/lib/groq.ts` — never call Groq directly from components.
- All data access goes through `/src/lib/data/` (which uses `src/lib/api.ts`) — components never call `/api` directly.
- Every SQL query in `worker/` filters on the verified `user_id`. D1 has no RLS.
- Tailwind only — no inline styles, no CSS modules, no styled-components.
- Env vars (build-time, optional): VITE_DEFAULT_LAT, VITE_DEFAULT_LON.
- Worker secrets: ACCESS_TEAM_DOMAIN, ACCESS_AUD, ALLOWED_EMAILS, GROQ_API_KEY, JINA_API_KEY (`wrangler secret put` in prod; keyless Jina 429s from Workers). Locally, `.dev.vars` holds GROQ_API_KEY and DEV_USER_EMAIL instead of the Access secrets. Never give a secret a `VITE_` prefix — Vite inlines those into the public bundle.
