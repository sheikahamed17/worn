# Worn — Wardrobe Manager

## Response Rules
- No filler. No sycophancy. Code-only unless explanation requested.
- Diffs over full rewrites. Show only changed lines.
- No "Great question!" or "Sure!" or similar openers.
- When asked to fix: fix. Don't explain what was wrong unless asked.
- Max 1 sentence before code blocks.

## Context Files (read on demand)
- `.claude/ARCHITECTURE.md` — folder structure, data flow, key files
- `.claude/DESIGN.md` — full design system (colors, fonts, components)
- `.claude/DATA_MODEL.md` — Supabase schema, all tables and fields
- `.claude/FEATURES.md` — all features, scope (must/should/later)
- `.claude/AI_INTEGRATION.md` — Groq API usage, prompts, pipelines
- `.claude/CONVENTIONS.md` — code style, naming, patterns
- `.claude/COMMANDS.md` — dev, build, deploy commands
- `.claude/MISTAKES.md` — known gotchas, never repeat these

## Stack
- React 18 + Vite
- TypeScript
- Tailwind CSS (custom config — see .claude/DESIGN.md)
- Framer Motion (animations)
- Supabase (DB + Auth + Storage)
- Groq API (AI enrichment + recommendations)
- Open-Meteo API (weather, free, no key)
- Jina.ai reader (URL scraping, free, no key)
- Vercel (deploy)
- vite-plugin-pwa (PWA + service worker)

## Commands
- See `.claude/COMMANDS.md`

## Critical Rules
- Mobile-first: 390px base. Never break mobile layout for desktop.
- All AI calls go through `/src/lib/groq.ts` — never call Groq directly from components.
- All Supabase calls go through `/src/lib/supabase/` — never raw fetch to Supabase.
- Tailwind only — no inline styles, no CSS modules, no styled-components.
- Env vars: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_GROQ_API_KEY
