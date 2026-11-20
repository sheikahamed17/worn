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
npx wrangler d1 migrations create worn {name}      # New file in migrations/
npx wrangler d1 migrations apply worn --local      # Local DB used by dev/preview
npx wrangler d1 migrations apply worn --remote     # Production — after the first deploy
npx wrangler d1 execute worn --local --command "select count(*) from items"
```
To wipe the local DB, delete `.wrangler/state` — not all of `.wrangler/`, which also
holds the pointer `vite preview` needs (rebuild to restore it).

## Deploy
```bash
npm run deploy        # build (client + Worker) → wrangler deploy
```

First deploy, once:
```bash
npx wrangler login
npm run deploy                                  # creates the D1 database + R2 bucket, writes their IDs into wrangler.jsonc — commit that
npx wrangler d1 migrations apply worn --remote
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put JINA_API_KEY            # free key from jina.ai - link import gets 429s without it
```
Then protect it with Cloudflare Access: dashboard → Workers & Pages → worn →
**Access** → Protect this Worker behind Access → All traffic → a policy allowing
your email. Copy the application's AUD tag (Zero Trust → Access → Applications →
the app → Additional settings) and your team domain (Zero Trust → Settings), then:
```bash
npx wrangler secret put ACCESS_TEAM_DOMAIN      # https://<team>.cloudflareaccess.com
npx wrangler secret put ACCESS_AUD
npx wrangler secret put ALLOWED_EMAILS          # your email; comma-separate to add more
```
Until all three are set the Worker refuses every /api call — it fails closed.
On a Worker that is already live, set `ALLOWED_EMAILS` before deploying code that
requires it, or the app answers 500 in between.

## Releasing
Versions follow semver: **major** when an existing install has to be set up again (hosting,
sign-in, a breaking migration), **minor** for new features, **patch** for fixes only.
1. Move the `## [Unreleased]` entries in `CHANGELOG.md` under `## [X.Y.Z] — YYYY-MM-DD`,
   with a short summary, and update the compare links at the bottom.
2. `npm version X.Y.Z --no-git-tag-version` (sets package.json and the lockfile).
3. `npm run build && npm run lint`, then commit as `Release vX.Y.Z` and push master.
4. `git tag -a vX.Y.Z -m "Worn vX.Y.Z" && git push origin vX.Y.Z`
5. `gh release create vX.Y.Z --title "Worn vX.Y.Z — <headline>" --notes-file <that version's changelog section>`
6. Deploy: `npm run deploy` (and `npm run deploy:demo` when the demo should follow).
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
npx wrangler d1 migrations apply worn-demo --local --env demo  # once, for the local demo DB
npm run deploy:demo                                            # build --mode demo (CLOUDFLARE_ENV=demo) → wrangler deploy
npx wrangler d1 migrations apply worn-demo --remote --env demo # after the first deploy, and when migrations/ change
```
`--mode demo` makes the Cloudflare plugin use `env.demo` in `wrangler.jsonc`: Worker `worn-demo`,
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
