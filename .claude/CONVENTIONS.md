# Conventions

## Naming
- Components: PascalCase (`ItemCard`, `WashBadge`, `BottomNav`)
- Hooks: camelCase with `use` prefix (`useItems`, `useSuggestion`)
- Data lib functions: camelCase verb+noun (`createItem`, `updateWashState`, `logWear`)
- Types: PascalCase (`Item`, `WearLog`, `AdvisorAnalysis`)
- Zustand store: `useAppStore` — single store, sliced by feature
- Constants: SCREAMING_SNAKE (`GROQ_BASE`, `WEATHER_CACHE_KEY`)
- Files: PascalCase for components, camelCase for lib/hooks/utils

## Import Style
- Use path aliases: `@/components`, `@/lib`, `@/hooks`, `@/types`, `@/store`
- Configure in vite.config.ts + tsconfig.json
- No relative `../../` imports beyond 1 level

## Component Patterns
- Screens: fetch data via hooks, pass to components as props — no fetching inside UI components
- Hooks: own all data fetching + mutations (TanStack Query)
- `ui/` components: pure, no hooks, no data calls, accept typed props only
- `features/` components: may use hooks, contain business logic

## TypeScript
- Strict mode on
- No `any` — use `unknown` then narrow, or explicit interface
- All API responses typed with the interfaces in `src/types/index.ts`
- Props interfaces defined above component, not inline

## Tailwind
- No inline styles (`style={{}}`) — Tailwind only
- No CSS modules
- Custom design tokens in tailwind.config.ts (not hardcoded hex in classnames)
- Use `cn()` utility (clsx + tailwind-merge) for conditional classes

## Quotes + Formatting
- Single quotes in TypeScript/TSX
- Double quotes in JSX attributes
- Semicolons: no — the codebase omits them everywhere
- Indent: 2 spaces
- No Prettier in this project. `npm run lint` (ESLint 9 flat config) is the formatter check.

## Exports
- Named exports for all components, hooks, and lib functions
- Default export only for screen-level components (used by React Router)

## Error Handling
- All data calls handle failure — lists degrade to `[]`, single reads to `null`, writes throw for the caller to toast
- All Groq calls have fallback (null return → graceful degradation in UI)
- User-facing errors: toast via `react-hot-toast`
- Console.error for dev debugging — strip in production via Vite define
