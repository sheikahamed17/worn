# Commands

## Dev
```bash
npm run dev           # Vite + the Worker (/api/*) at localhost:5173 — needs .dev.vars
```

## Build
```bash
npm run build         # TypeScript check + Vite build → dist/client (SPA) + dist/worker
npm run preview       # Run the production build locally, Worker included
```

## Type Check
```bash
npx tsc -b            # app, node and worker projects
```

## Lint
```bash
npm run lint          # ESLint
```

## Database (D1)
```bash
npx wrangler d1 migrations create DB {name}                        # New file in migrations/
npx wrangler d1 migrations apply DB --local                        # Local DB used by dev/preview
npx wrangler d1 migrations apply DB --remote -c wrangler.prod.jsonc # Production (deploy:prod does this)
npx wrangler d1 execute DB --local --command "select count(*) from items"
```
Address the database by its binding, `DB`, not its name: a self-hosted copy may name it
differently, and the Deploy button docs ask for the binding.
To wipe the local DB, delete `.wrangler/state` — not all of `.wrangler/`, which also
holds the pointer `vite preview` needs (rebuild to restore it).

## Deploy
**This instance (upstream) deploys with the `:prod` scripts**, which read `wrangler.prod.jsonc`
(the real D1 ids). Each builds, applies pending migrations, then deploys:
```bash
npm run deploy:prod        # worn      → worn.sdsheikahamed.workers.dev
npm run deploy:prod-demo   # worn-demo → worn-demo.sdsheikahamed.workers.dev
```
`wrangler.jsonc` is the **template** config, with no ids, for the Deploy to Cloudflare button
and self-hosters; `npm run deploy` and `npm run deploy:demo` use it. Keep the two configs the
same apart from the ids. Run in this account, the template config finds the existing `worn`
database by name, so a stray `npm run deploy` lands on production rather than a blank copy;
still, use `deploy:prod`.

`package.json` → `cloudflare.bindings` holds the text the Deploy button shows for each binding
and secret; `.dev.vars.example` is the list of secrets it asks for (empty values; a commented
line is not asked for). A new secret goes in both.

Setting up a **new** instance (resources, secrets, Cloudflare Access, the icon bypass) is in
`SELF-HOSTING.md`. Until `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` and `ALLOWED_EMAILS` are set (or
while either Access value is `pending`), `/api/me` answers 503 with code `setup` and the app
shows the setup steps (`SetupSteps.tsx`); every other route stays closed. On a Worker that is
already live, set `ALLOWED_EMAILS` before deploying code that requires it.

## Releasing
Versions follow semver: **major** when an existing install has to be set up again (hosting,
sign-in, a breaking migration), **minor** for new features, **patch** for fixes only.
1. Move the `## [Unreleased]` entries in `CHANGELOG.md` under `## [X.Y.Z] — YYYY-MM-DD`,
   with a short summary, and update the compare links at the bottom.
2. `npm version X.Y.Z --no-git-tag-version` (sets package.json and the lockfile).
3. `npm run build && npm run lint`, then commit as `Release vX.Y.Z` and push master.
4. `git tag -a vX.Y.Z -m "Worn vX.Y.Z" && git push origin vX.Y.Z`
5. `gh release create vX.Y.Z --title "Worn vX.Y.Z — <headline>" --notes-file <that version's changelog section>`
6. Deploy: `npm run deploy:prod` (and `npm run deploy:prod-demo` when the demo should follow).
Add to `## [Unreleased]` as you go, not at release time.

## Package Install
```bash
npm install

# Core deps:
npm install @tanstack/react-query zustand jose
npm install framer-motion react-hot-toast
npm install browser-image-compression
npm install react-router-dom

# Dev deps:
npm install -D tailwindcss @tailwindcss/vite
npm install -D vite-plugin-pwa @cloudflare/vite-plugin wrangler @cloudflare/workers-types
npm install -D typescript @types/react @types/react-dom
```

## Dependency updates
```bash
npm audit --omit=dev                         # what ships to the browser/Worker — keep this at 0
npm audit fix --before=YYYY-MM-DD            # a few days back: skips releases too new to have been vetted
npm run build && npm run lint && npm run preview
```
Keep `wrangler` and `@cloudflare/vite-plugin` a matched pair: each plugin release pins
an exact wrangler (`npm view @cloudflare/vite-plugin@X dependencies.wrangler`), and a
mismatch installs two wranglers and two miniflares.

`overrides.workbox-build` forces glob 14 and off-main-thread 4 (which brings ejs 7)
into the PWA build; workbox-build 7.4.1 still asks for the vulnerable glob 11 and ejs 3.
Check the service worker after touching it: the build should still report the same
precache entries, and `dist/client/sw.js` should still list them. Drop the override once
a workbox-build release depends on those versions itself.

`npm audit` reports 0 as of Nov 2026. The last one, `minimatch` (GHSA-g3hv-75wg-m249, a glob
denial of service, dev-only), went when typescript-eslint 8.73 moved onto minimatch 11.
eslint 9's own minimatch 3 is outside the advisory's range; don't force it onto 11, which
eslint 9 can't call.

## Demo
```bash
npm run dev:demo                                               # local demo at localhost:5173, no .dev.vars needed
npx wrangler d1 migrations apply DB --local --env demo         # once, for the local demo DB
npm run deploy:prod-demo                                       # this repo's demo: build → migrate → deploy
```
`--mode demo` / `--mode prod-demo` make the Cloudflare plugin use `env.demo` (in `wrangler.jsonc` /
`wrangler.prod.jsonc`): Worker `worn-demo`,
its own D1 and R2, `DEMO_MODE=true`. It resets itself on the first visit after 4 hours (no cron). Bindings are never inherited from
the top level, so the demo cannot reach production's database. It needs no secrets and no Access.

## PWA
```bash
# PWA assets generated by vite-plugin-pwa automatically on build
# Test PWA locally: npm run build && npm run preview
# Check manifest: localhost:4173/manifest.webmanifest
```
Access guards every path, including the manifest and icons. The browser fetches the manifest
with the session cookie (`useCredentials` in vite.config.ts), but Android builds the home-screen
icon on Google's servers, which have no session. So let those paths through Access, once:
Zero Trust → Access → Applications → Add an application → Self-hosted, domain
`worn.sdsheikahamed.workers.dev`, paths `manifest.webmanifest` and `icons/*`
→ a policy with Action **Bypass**, Include **Everyone**. A more specific path
wins over the app that covers the whole Worker. Check with
`curl -I https://worn.sdsheikahamed.workers.dev/icons/icon-192.png` (200, not 302), then
remove the app from the phone's home screen and add it again.

## Environment Setup
```bash
cp .dev.vars.example .dev.vars
# Fill in:
# DEV_USER_EMAIL=you@example.com
# GROQ_API_KEY=gsk_...
npx wrangler d1 migrations apply worn --local
```
