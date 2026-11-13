---
name: new-screen
description: Scaffold a new route-level screen in Worn with its data hook, wired into the router and following CONVENTIONS.md.
disable-model-invocation: true
---

# New Screen

Scaffolds a screen that matches the existing ones rather than generic React.

## Before writing anything

Read `.claude/CONVENTIONS.md`, `DESIGN.md` (repo root), and one existing screen
(`src/screens/Catalog.tsx` is the closest to a canonical example). Match what the
code actually does, not what a default React generator would emit.

## Non-obvious house style

- **No semicolons.** Single quotes in TS, double quotes in JSX attributes, 2-space indent.
- **Default export for screens only.** Everything else is a named export.
- Every screen opens with a `PAGE` motion constant and wraps its root in `motion.main`.
- Bottom padding must clear `BottomNav`: `className="pb-[72px] lg:pb-10"`.
- Screens fetch through hooks and pass props down. **No data-layer or Groq call ever
  appears in a screen or component** — those live in `src/lib/`.
- `ui/` components stay pure: no hooks, no fetching, typed props only.
  Anything with logic belongs in `components/features/`.
- Conditional classes go through `cn()`. No inline `style={{}}`. No hardcoded hex —
  add a token to `tailwind.config.ts`.
- 390px is the base viewport. Desktop is `lg:` on top, never at mobile's expense.

## Steps

1. Copy `templates/Screen.tsx.template` to `src/screens/<Name>.tsx` and fill it in.
2. If the screen needs data, copy `templates/useResource.ts.template` to
   `src/hooks/use<Resource>.ts`. Its query and mutation functions call into
   `src/lib/data/<resource>.ts` — create that file if the table is new.
3. Register the route in `src/App.tsx` alongside the existing ones.
4. If it is a top-level destination, add it to `src/components/ui/BottomNav.tsx`.
5. Add types to `src/types/index.ts` — no `any`, no inline prop types.

## Verify

```bash
npx tsc --noEmit -p tsconfig.app.json
npm run lint
```

Then run the `mobile-ui-reviewer` subagent before committing.
