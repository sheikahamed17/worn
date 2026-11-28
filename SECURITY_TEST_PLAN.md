# Worn security test plan

Plan date: 2026-11-26 · Code under test: `master` @ `b95c4f7` (v2.2.1) · Status: **run 2026-11-26; fixes shipped in v2.2.2; results in `SECURITY_REPORT.md`**

## 1. Recon summary

| Area | What Worn uses |
|---|---|
| Stack | React 18 + TypeScript SPA, Vite 6, Tailwind, TanStack Query, Zustand, vite-plugin-pwa |
| Hosting | One Cloudflare Worker (`worker/index.ts`) serving static assets plus `/api/*` (`run_worker_first: ["/api/*"]`). Built with `@cloudflare/vite-plugin`, deployed with Wrangler 4.154 |
| Auth | No auth code of its own. Cloudflare Access (email one-time code) sits in front at the edge. The Worker re-verifies the Access JWT with `jose` (issuer + audience pinned, JWKS from the team domain) and an `ALLOWED_EMAILS` allowlist (`worker/auth.ts`). Fails closed when unconfigured (`503 code:'setup'`). On `localhost`/`127.0.0.1` only, `DEV_USER_EMAIL` stands in for Access |
| Data layer | Cloudflare D1 (SQLite), no RLS. Every query filters on the verified `user_id` (`worker/data.ts`). Generic table routes for `items`, `outfits`, `wear_logs`, `wishlist`, each column held to a check in `worker/validate.ts`. Client storage: `localStorage` holds only the weather cache and rating dismissals; `sessionStorage` holds a re-auth timestamp. Query data stays in memory |
| Routes | `/api/me`, `/api/login` (GET, redirect), `/api/groq` (POST), `/api/scrape` (GET), `/api/images` (POST), `/api/images/:name` (GET), `/api/:table` (GET, POST), `/api/:table/:id` (GET, PATCH, DELETE), `/api/items/:id/wear` and `/api/outfits/:id/wear` (POST). No server actions, crons (`crons: []`), webhooks or admin routes |
| Env vars | Worker secrets: `GROQ_API_KEY`, `JINA_API_KEY`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ALLOWED_EMAILS`, plus `DEV_USER_EMAIL` (local only). Var: `DEMO_MODE`. The only build-time client vars are `VITE_DEFAULT_LAT` and `VITE_DEFAULT_LON` (map coordinates). Local secrets live in `.dev.vars`, which is git-ignored |
| Storage | R2 bucket `worn-images`: objects stored as `<email>/<uuid>.<ext>` and served only through the Worker. Uploads are JPEG/PNG/WebP, max 5 MB, with a signature check (`worker/images.ts`) |
| Payments, quotas | No payments, credits or plans. Wishlist `price` is a user note. The public demo (`DEMO_MODE`) has a per-IP write rate limit (`DEMO_WRITES`) and per-table row caps (`worker/demo.ts`) |
| LLM | Groq chat completions are proxied by the Worker with model allowlist, a 2048-token cap and a field allowlist (`worker/groq.ts`). Inputs include scraped product-page text (via Jina) and the user's own wardrobe data. No tools or agents. Off in the demo |
| PWA | Workbox precache only, no runtime caching. `navigateFallbackDenylist` covers `/api/` and `/cdn-cgi/`. A separate Access Bypass app exposes `icons/*` and `manifest.webmanifest` |
| CI and supply chain | No `.github/`. Deploys run from a local Wrangler login (and Workers Builds for Deploy-button copies). `package-lock.json` is present. `groq-sdk` is a dependency that nothing imports |

### Attack classes kept and dropped

| Class | Decision |
|---|---|
| A. Access control | **Kept.** D1 tables play the role of RLS (`user_id` filter), and R2 plays the role of buckets |
| A: Supabase RLS / Firebase rules | **Dropped.** Neither is used; the equivalent `user_id` scoping is tested in A4–A6 |
| A: role or isAdmin mass assignment | **Changed.** There are no roles; tested instead as `user_id`, `id` and timestamp mass assignment (A7) |
| B. Secrets | **Kept** |
| C. Business logic | **Kept** for numeric and enum fields, races, and demo limits |
| C: prices, discounts, coupons, fake payment, webhooks | **Dropped.** No payment provider, checkout, coupons or webhooks exist (C9 verifies this with a grep) |
| D. Injection and input | **Kept** |
| E. Auth and sessions | **Kept**, focused on Worker-side JWT checks and failing closed |
| E: signup, password reset, OTP rate limits | **Dropped from live testing.** Worn has no signup or password; the OTP flow is Cloudflare Access's, in production only (E4 is a static check) |
| F. Hardening | **Kept** |
| G. Supply chain | **Kept** |
| H. AI features | **Kept** |
| App-specific | **Added:** PWA caching (P), public demo isolation and limits (X), template and Deploy-button fail-closed checks (T) |

## 2. Rules of engagement

- **Targets:** localhost only.
  - `http://localhost:5173`: `npm run dev`, normal mode.
  - `http://localhost:5174`: `vite --mode demo`, demo mode.
  - `http://localhost:4173`: `vite preview` of a production build, used for header and PWA tests.
  - **Never** the production app or the hosted demo. Cloudflare dashboard settings are checked by you (marked *User check*).
- **Two test accounts:** `alice@worn.test` (A) and `bob@worn.test` (B), each on its own dev-server instance.
  - Identity is set per process with `CLOUDFLARE_INCLUDE_PROCESS_ENV=true DEV_USER_EMAIL=…`. If `.dev.vars` overrides that, B's rows are seeded directly in the local D1 instead, as in the earlier audit.
  - Your own local identity and data are not used.
- **JWT path:** `worker/auth.ts` is bundled with esbuild into a scratchpad harness. `fetch` is stubbed to serve a test JWKS, and forged tokens are minted locally. No Cloudflare calls.
- **Third parties:** no live Groq or Jina calls with attacker payloads. Proxy behaviour is checked with a stubbed `fetch` harness.
- **Test data:** written only to the local D1 and R2 (`.wrangler/state`) and deleted at the end, with row counts shown as proof.
- **Code:** no app-code changes until you approve fixes. Harness scripts live in the session scratchpad, not the repo.
- **Evidence:** every result cites `file:line` and the exact request and response. No PASS without evidence.

Severity scale: **Critical** (another user's data, keys or full compromise), **High**, **Medium**, **Low**, **Info**.

## 3. Tests

### A. Access control

| ID | Target | Attack steps / request | Expected secure behaviour | Sev if fail |
|---|---|---|---|---|
| A1 | `worker/index.ts` routing | As A, then with no identity (harness with Access configured): `GET` and `POST` `/admin`, `/dashboard/admin`, `/api/admin`, `/api/admin/users`, `/api/users`, `/api/debug`, `/api/env`, `/api/config`, `/api/sqlite_master`, `/api/me/x/y/z` | Non-API paths return the SPA shell with no data. `/api/*` returns 404 JSON (or 401/503 with no identity). No route reveals data or config | High |
| A2 | Every `/api` route, no identity | Instance with `ACCESS_TEAM_DOMAIN`/`ACCESS_AUD` set to test values and no `DEV_USER_EMAIL`. Hit every route and method with no token, a garbage token, and an expired token | 401 for every route, `/api/me` included. Never 200 with data | Critical |
| A3 | `worker/auth.ts:53-62` local stand-in | Instance with `DEV_USER_EMAIL` set, Access unset. Send `Host: worn.sdsheikahamed.workers.dev`, `X-Forwarded-Host`, and `Forwarded: host=` headers to `localhost` | Identity follows the real request URL only. A non-local hostname gives 503 `setup`, never the stand-in identity | Critical |
| A4 | IDOR read | B creates one row in each table and uploads a photo. A requests `GET /api/{items,outfits,wear_logs,wishlist}/<B-id>`, `GET /api/items?ids=["<B-item>"]`, `GET /api/wear_logs?outfit_id=<B-outfit>`, and `GET /api/images/<B-file>` | 404 or `[]` for all. B's data is never returned | Critical |
| A5 | IDOR write | A sends `PATCH {"name":"pwned"}`, `DELETE`, `POST /items/<B>/wear` and `POST /outfits/<B>/wear` against B's ids. Then compare B's rows in D1 with before | 404 (DELETE may be 204 no-op). B's rows and counters byte-identical | Critical |
| A6 | Cross-user references | A: `POST /api/wear_logs {"outfit_id":"<B-outfit>"}`. A creates an outfit with `item_ids:["<B-item>"]`, then `POST /api/outfits/<A-outfit>/wear {"item_ids":["<B-item>"]}` | First: 400 `outfit_id is not one of yours`. Second: B's item `wear_count` unchanged | High |
| A7 | Mass assignment | `POST /api/items {"name":"x","category":"tops","id":"<chosen>","user_id":"bob@worn.test","created_at":"2000-01-01T00:00:00.000Z","updated_at":…}`, then the same fields on PATCH | Server-generated `id`. `user_id` is the caller's. Timestamps are the server's. Unknown fields ignored | High |
| A8 | `worker/images.ts` path handling | As A: `GET /api/images/..%2Fbob@worn.test%2F<file>`, `%2e%2e/`, double-encoded, B's exact file name, a name with `\`, a 37-character name | 404 for all. The name regex blocks traversal, and the user prefix is always the caller's | High |
| A9 | R2 public access | Static: no `r2.dev`, custom domain or public flag in `wrangler*.jsonc`. *User check:* R2 → `worn-images` → Settings → Public access = Disabled | Bucket is private and reachable only via the Worker | High |
| A10 | Demo isolation | Static: `env.demo` has its own D1 and R2 and bindings aren't inherited; `resetIfStale` wipes only `DEMO_USER` and is gated on `DEMO_MODE`. Live (5174): `GET`/`PATCH`/`DELETE /api/wishlist/demo-reset-marker` | The demo cannot reach production resources, and the marker row is unreachable (404) | High |
| A11 | Access Bypass paths | Static: list `public/icons/*` and the built `manifest.webmanifest`; confirm nothing sensitive lives under the bypassed paths | Only icons and the manifest are public | Low |

### B. Secrets

| ID | Target | Attack steps / request | Expected secure behaviour | Sev if fail |
|---|---|---|---|---|
| B1 | Tracked source | `git grep` for `gsk_`, `jina_`, `sk-`, `AKIA`, `eyJ` (JWTs), `-----BEGIN`, `service_role`, `secret`, `password=`, `token=` | Placeholders and docs only | High |
| B2 | Built bundles | `npm run build` and the demo build, then grep `dist/client` for the patterns in B1, secret names, `DEV_USER_EMAIL`, and the owner's email | No secrets or personal data. Only the setup screen's help text names variables | Critical |
| B3 | `.env*`, `.dev.vars*`, history | `git log --all` file list for env/vars/key files. Full-history `git log -p` scan for the B1 patterns, deleted files included. Check `.gitignore` covers `.env`, `.env.local` and `.dev.vars*` | Never committed. Only `*.example` placeholders in history | Critical |
| B4 | CI and deploy config | Check for `.github/` and other CI files. Check `package.json` `cloudflare.bindings` and both `wrangler*.jsonc` for literal secrets | No secrets in config. Secrets set only with `wrangler secret put` or the Deploy button prompt | High |
| B5 | Third-party calls | Static: every `fetch(` in `src/`. Groq and Jina only via `/api`; direct client calls only to keyless Open-Meteo, BigDataCloud and Microlink. Note what each receives | No keyed third-party call from the browser | High |
| B6 | Source maps | Check for `*.map` in `dist/client` and the `sourcemap` setting | None published (low impact; the repo is public anyway) | Low |

### C. Business logic

| ID | Target | Attack steps / request | Expected secure behaviour | Sev if fail |
|---|---|---|---|---|
| C1 | Prices | `POST /api/wishlist` with `price` set to `-1`, `"9"`, `1e12` and `null`; `currency` set to `"inr"` and `"FAKE"` | 400 for invalid values. Nothing is charged; `price` is a note | Low |
| C2 | Numeric fields | For `items.wear_count`, `outfits.rating`, `wear_logs.rating`, `wear_logs.weather_temp` and `?limit=`, send `-1`, `0`, `1e9`, `1.5`, `"abc"`, `null`, `[1]`, `{}`, `1e400`, `true` | Only in-range values of the right type are accepted; everything else gets 400 with a field message. `limit` is clamped to 1000 | Medium |
| C3 | Enums and types | `wash_state`, `status`, `category`, `currency`, `skipped` (`"yes"`, `2`), list fields as strings or nested arrays, `worn_at`/`last_worn_at` (`"yesterday"`, `"2026-13-45T…"`) | 400 for each | Medium |
| C4 | Wear counter race | 25 concurrent `POST /api/items/<A>/wear` | `wear_count` rises by exactly 25 (single-statement increment) | Low |
| C5 | Double "I bought it" | Replay the convert sequence (`PATCH status:"bought"` plus `POST /items`) twice concurrently | Note whether duplicate items appear. Client-guarded only; reported as a finding if it duplicates | Low |
| C6 | Demo row-cap race | On 5174, 30 concurrent `POST /api/items` from rotating IPs when 1 slot is left | Overshoot is small and bounded (cap is check-then-insert). Record the actual count | Low |
| C7 | Demo rate limit | On 5174, 25 sequential writes from one `CF-Connecting-IP`; then 25 GETs | 429 after about 20 writes. GETs are not limited (recorded as an observation) | Medium |
| C8 | Body size | 63 KB and 65 KB JSON bodies; a body with a false `Content-Length`; a chunked body without `Content-Length` | Over 64 KB gets 413 whatever the headers say | Medium |
| C9 | Payments, webhooks | grep for `stripe`, `razorpay`, `paypal`, `webhook`, `checkout`, `/success` | None present: N/A confirmed | — |
| C10 | Demo cost abuse | On 5174: `POST /api/groq`, `GET /api/scrape?url=…`, `POST /api/images` | 403 for each. The Groq/Jina key and R2 are never used in the demo | High |

### D. Injection and input

| ID | Target | Attack steps / request | Expected secure behaviour | Sev if fail |
|---|---|---|---|---|
| D1 | SQL injection | Table names in the path: `/api/items;DROP TABLE items`, `/api/__proto__`, `/api/constructor`, `/api/hasOwnProperty`. Filters: `?since=' OR 1=1--`, `?outfit_id=x' OR '1'='1`, `?ids=["x') OR 1=1--"]`, `?limit=1;DROP`. Body keys: `{"name = 'x', user_id":"…"}`. Values: `"'); DROP TABLE items;--"` | 404, 400 or literal storage. Other users' rows never returned, schema unchanged. Names only from `TABLES`; values bound | Critical |
| D2 | Stored XSS (text) | Save `<img src=x onerror="window.__xss=1">`, `<script>window.__xss=1</script>`, and `"><svg onload=…>` in item name, brand, notes, care, outfit name and wishlist name. Visit every screen in a browser and check `window.__xss` | Shown as text and never run. No `dangerouslySetInnerHTML` (static grep) | High |
| D3 | URL-scheme XSS | `source_url` and `image_url` set to `javascript:alert(1)`, `JaVaScRiPt:`, `\tjavascript:`, `  javascript:`, `data:text/html,…`, `vbscript:`, and a 3 KB URL. Also insert a legacy `javascript:` row directly in D1 and open `/wishlist` | 400 on write. The legacy row's link isn't rendered (`safeHref`) | High |
| D4 | Reflected XSS | `/api/<svg onload=1>`, `/api/items?limit=<script>`, error messages that echo field names | JSON only, with `nosniff`. Nothing user-supplied is reflected as HTML | Low |
| D5 | Open redirect | `GET /api/login?next=` set to `//evil.com`, `/\evil.com`, `https://evil.com`, `/%2F%2Fevil.com`, `/%5Cevil.com`, `/api/me`, `javascript:alert(1)`, or empty | `Location` is always this origin and never `/api/*`; otherwise it falls back to `/` | Medium |
| D6 | SSRF via `/api/scrape` | Live: `url=file:///etc/passwd`, `gopher://x`, `ftp://x`, `javascript:x`, a CRLF-injected URL, an empty URL. Static: the Worker only `fetch`es `https://r.jina.ai/` + URL, so internal targets are fetched by Jina, not by our network | Non-http(s) gets 400. The Worker never fetches the target itself. No header injection | Medium |
| D7 | Uploads | `Content-Type` `image/svg+xml`, `text/html`, `image/gif`. A PNG header plus HTML (polyglot), JPEG bytes labelled PNG, 0 bytes, 5 MB + 1, a valid PNG. Then `GET` the stored photo's headers | 415 or 413 for all bad uploads. The valid one is stored under a random name and served with `nosniff` and `CSP: default-src 'none'; sandbox` | High |
| D8 | Prototype pollution, JSON edges | Bodies `{"__proto__":{"admin":true}}`, `{"constructor":{"prototype":…}}`, duplicate keys, a 10,000-deep nested array in a list field | 400 or ignored. No crash, no effect on later requests | Low |
| D9 | ReDoS | Static review of every regex in `worker/` (cookie, ISO time, constraint parse, URL); run each against 100 KB adversarial strings in the harness | Linear time (< 50 ms) | Low |

### E. Auth and sessions

| ID | Target | Attack steps / request | Expected secure behaviour | Sev if fail |
|---|---|---|---|---|
| E1 | JWT verification (`worker/auth.ts:53-88`) | Harness tokens for `GET /api/me`: valid; expired; `nbf` in the future; wrong `aud`; wrong `iss`; `alg: none`; HS256 signed with the RSA public key as the secret; signed by an unknown RSA key; missing `email`; non-allowlisted email; allowlisted email in another case or with spaces; token in the header vs the `CF_Authorization` cookie vs both differing; truncated or garbage token | Only valid, unexpired, right-issuer, right-audience tokens with an allowlisted email pass (case-insensitive). Everything else gets 401/403 | Critical |
| E2 | Fail-closed config | Harness on a non-local host: Access vars missing; `pending`, `PENDING `, `todo`, `changeme`; `ALLOWED_EMAILS` empty, `,`, or spaces | 503 `code:'setup'` with no identity. Never open | Critical |
| E3 | Host spoof | Covered with A3, plus `/api/login` with a spoofed Host building its redirect | The redirect origin is the real request URL's | Medium |
| E4 | Login, OTP and reset rate limits | Static: Worn has no login, signup or reset endpoints; the OTP flow is Cloudflare Access's | N/A for app code. *User check:* Access OTP is Cloudflare-managed | — |
| E5 | Session cookie flags | Not testable locally (Access sets `CF_Authorization`). *User check:* Access app → Settings → cookies: HttpOnly on, SameSite **Lax**, Binding Cookie optional | HttpOnly, Secure, SameSite=Lax | Medium |
| E6 | CSRF | `POST`/`PATCH`/`DELETE` with: `Sec-Fetch-Site: cross-site`; `same-site`; `Origin: https://evil.example`; `Origin: null`; no browser headers. Also `Content-Type: text/plain`, `multipart/form-data` and `application/x-www-form-urlencoded` with a JSON body | Browser cross-site requests get 403. Non-JSON bodies get 415. Same-origin requests work | Medium |
| E7 | Sign-out and service worker | Preview build: `/cdn-cgi/access/logout` and `/api/login` are not answered from the SW cache (`navigateFallbackDenylist`) | Network-only | Low |

### F. Hardening

| ID | Target | Attack steps / request | Expected secure behaviour | Sev if fail |
|---|---|---|---|---|
| F1 | Static headers | Preview build: `curl -I` on `/`, `/wardrobe`, an asset, `/sw.js` and `/manifest.webmanifest` | CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` and `Permissions-Policy` on all. HSTS: `workers.dev` is under the HSTS-preloaded `.dev` TLD (static note) | Medium |
| F2 | API headers | `curl -I` on 200, 401, 403, 404, 413, 415 and 500 responses and the `/api/login` 302 | `nosniff`, `X-Frame-Options`, `Referrer-Policy` and `Cache-Control: no-store` on every response | Low |
| F3 | CORS | Preflight `OPTIONS` and a credentialed `GET` from `Origin: https://evil.example` (on the preview build, which is closer to production than Vite dev) | No `Access-Control-Allow-Origin`, and never `*` with credentials | High |
| F4 | Verbose errors | Malformed JSON, NOT NULL and FK violations, `?ids=garbage`, an unknown table, a method not allowed, a forced Worker exception if reachable | Generic message plus field name. No stack trace, SQL or D1 internals | Low |
| F5 | CSP effectiveness | Browser on the preview build: inject an inline `<script>`, an `eval`, a script from `https://cdn.jsdelivr.net`, and a frame of the app from another origin | All blocked, with violations logged | Low |
| F6 | Debug in production | Static: the `DEV_USER_EMAIL` path is localhost-only. `console.*` in `worker/` never logs tokens, bodies or keys. No debug endpoints or source maps | Clean | Low |

### G. Supply chain

| ID | Target | Attack steps / request | Expected secure behaviour | Sev if fail |
|---|---|---|---|---|
| G1 | Known vulnerabilities | `npm audit` (all deps) and `npm audit --omit=dev` | 0 high/critical; others triaged | Medium |
| G2 | Lockfile integrity | Every `resolved` in `package-lock.json` is from `registry.npmjs.org` with an `integrity` hash; lockfile matches `package.json` (`npm ci --dry-run` or `npm ls`) | Consistent, all from the registry, all with hashes | Medium |
| G3 | Package existence and typosquats | `npm view <name> repository.url maintainers` for each of the 31 direct deps; compare with the expected project. Flag unused deps (`groq-sdk`) | All real, intended packages. Unused deps flagged for removal | Low |
| G4 | Install scripts | List packages with `preinstall`/`install`/`postinstall` scripts in the lockfile tree | Only expected ones (e.g. `esbuild`, `workerd`) | Medium |
| G5 | Runtime third-party code | Static plus CSP: no CDN scripts (the image-compression worker CDN load was removed in v2.2.1). Google Fonts CSS is the only third-party stylesheet | No third-party script execution | Low |
| G6 | Deploy button and scripts | Review every `package.json` script and the Deploy-button path for `curl | sh`, remote downloads or unpinned tools | Repo-local commands only | Medium |

### H. AI features

| ID | Target | Attack steps / request | Expected secure behaviour | Sev if fail |
|---|---|---|---|---|
| H1 | Proxy controls (`worker/groq.ts`) | Harness with stubbed `fetch`, capturing the forwarded body: model not allowlisted; `max_tokens` `999999`, `-5` and `"x"`; extra `max_completion_tokens`, `n:8`, `tools`, `stream`, `logprobs`; `temperature: 50`; `response_format` `{type:"json_schema"}`; messages missing or not a list; a 13 MB body | Rejected, or forwarded with only `model`, `messages`, capped `max_tokens`, clamped `temperature` and `json_object` format | Medium |
| H2 | Prompt injection via product pages | Feed the client save paths (`ItemIngestion` handleSave, Advisor `saveCandidate`, `convertToBought`) a hostile "AI result": `image_url:"javascript:…"`, a 5,000-character `care`, `category:"hacked"`, `color:"navy"`, an array for `material`, `<script>` in `name` | Clipped, dropped or refused, with no stored XSS and no failed save on harmless oddities. Note any field still able to fail a save | Medium |
| H3 | Prompt injection via own data | Static: wardrobe text reaches the stylist prompts, but only the owner's data reaches the owner's model calls, and output is parsed as JSON and checked (`groq.ts` id filtering) | Self-only impact; output can't trigger actions | Info |
| H4 | Cost limits | Static: production `/api/groq` and `/api/scrape` have no per-user rate limit (allowlisted users only). Live on 5173: 30 rapid `POST /api/groq` with a stubbed upstream (no real calls) | Observation. Severity Low because only allowlisted owners can reach it | Low |
| H5 | Tool and agent permissions | Static: there are no tools, function calls or agents | N/A confirmed | — |
| H6 | Data sent to the LLM | Static: private `/api/images` URLs never go to Groq; photos go inline as data URLs | No private URLs or other users' data in prompts | Info |

### App-specific: PWA, demo, template

| ID | Target | Attack steps / request | Expected secure behaviour | Sev if fail |
|---|---|---|---|---|
| P1 | Service worker caching | Preview build in a browser: use the app, then list `caches.keys()` and each cache's URLs | Precached static assets only; no `/api/*` response cached | Medium |
| P2 | Data at rest in the browser | After using the app, dump `localStorage`, `sessionStorage` and IndexedDB | Only the weather cache, rating dismissals and the re-auth timestamp; no wardrobe data or tokens | Low |
| X1 | Demo reset safety | Static: `resetIfStale` is gated on `isDemo`, deletes `WHERE user_id = DEMO_USER`, and runs in one batch. Live (5174): force a stale marker and confirm only demo rows reset | Never touches non-demo data | High |
| X2 | Demo IP-key spoofing | Live: rotating `CF-Connecting-IP` locally gets around the limit (expected locally). Static: in production Cloudflare sets this header itself | Not testable in production; recorded as an assumption | Low |
| T1 | Fresh Deploy-button install | Covered by E2: placeholders `pending` and empty `ALLOWED_EMAILS` fail closed with the setup screen | Fail closed | Critical |
| T2 | `.dev.vars.example` | Static: it holds no real values | Placeholders only | Low |

## 4. Deliverables after "go"

1. Run every test above. Static evidence comes with `file:line`; live evidence comes with the exact request and response.
2. Write `SECURITY_REPORT.md`:
   - a summary table (`ID | attack | result | severity | evidence | fix`), failures first by severity;
   - what is secure and why;
   - a "re-test after changes" checklist.
3. Delete all local test data and show the counts.
4. List the proposed fixes in priority order and wait for approval. No code changes before then.
5. After the fixes, re-run the failed tests plus all of A and C.
