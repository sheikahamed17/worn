# Worn security report

Test date: 2026-11-26 · Code under test: `master` @ `b95c4f7` (v2.2.1) · Plan: `SECURITY_TEST_PLAN.md`

**Result: 68 tests run. 58 pass, 6 fail, 4 not testable here.**

**After fixes (2026-11-26, section 7): all 6 failures fixed and re-tested; the A and C sets pass again. Now 64 pass, 0 fail, 4 not testable here.**

**Shipped and closed (2026-11-28, section 8):** the fixes are released as v2.2.2 and deployed. The two dashboard checks, A9 and E5, now pass, and E5 needed one setting (SameSite Lax). **Final: 66 pass, 0 fail, 2 not testable** (E4 and X2, which aren't app code).

- Every failure is **Low**. Nothing reached another user's data, a key, or the sign-in check.
- No app code was changed. All test data was deleted afterwards (see section 5).
- Fixes were proposed in section 6, approved, and shipped in v2.2.2.

## How the tests ran

- **Targets:** localhost only.
  - Dev server: `vite`, normal mode.
  - Demo mode: `vite --mode demo` on port 5174.
  - Production build: `vite build` + `vite preview` on port 4173.
  - The production app and the hosted demo were not touched.
- **Two accounts:** `alice@worn.test` (attacker) and `bob@worn.test` (victim).
  - The two servers could not run at once: they lock the same local database file. So Bob created his data first, then Alice attacked it.
  - `.dev.vars` overrides the per-process identity, so it was moved aside during the run. It was then restored, byte-identical (checked with `cmp`).
- **Harnesses:** the real worker code, bundled with esbuild.
  - Access's key endpoint (JWKS) was replaced by a local stand-in, and forged tokens were minted with `jose`.
  - Groq and Jina were replaced by stubs. No real call went to Groq, Jina or Cloudflare.
  - Scripts and logs are in the session scratchpad: the test session's scratch folder (not kept in the repo) (`harness\*.mjs`, `A.log`, `C.log`, `D.log`, `D7F2.log`, `E.log`, `H1.log`, `demo.log`, `X1.log`, `F.log`).
- **Browser tests:** Chromium via Playwright, against the production build.

## 1. Summary table: failures first, by severity

| ID | Attack | Result | Sev | Evidence | Fix |
|---|---|---|---|---|---|
| D4 | Third-party HTML served from Worn's own address | **FAIL** | Low | `worker/scrape.ts:50` and `worker/groq.ts:57` copy the upstream `Content-Type`. Stubbed upstream returning `text/html` → `GET /api/scrape` answers `200 ct=text/html; charset=utf-8` (same for 502). Worker responses don't get the `_headers` CSP (`index.ts:87-95`). If Jina or Groq ever returned HTML, it would run on Worn's origin with the user's session | Always answer `application/json`; add `Content-Security-Policy: default-src 'none'; sandbox` to every API response in `harden()` |
| H4 | AI and link-reader cost abuse | **FAIL** | Low | 30 rapid `POST /api/groq` all reached the proxy (`500 GROQ_API_KEY is not set` locally, so no upstream call). No per-user limit exists outside the demo (`index.ts:38-43`). Only allowlisted users can reach it, but a stolen session or a runaway client loop could burn the Groq/Jina quota | Workers Rate Limiting binding in production for `/api/groq` and `/api/scrape`, keyed by user email (e.g. 30/min) |
| C5 | Double "I bought it" | **FAIL** | Low | Two concurrent runs of the convert sequence (`PATCH status:"bought"` + `POST /api/items`) → `patch:200 patch:200 post:201 post:201`; 2 items created from 1 wish. The convert is two separate client calls (`src/lib/data/wishlist.ts:20-23`), guarded only by the button | Move the convert into one Worker route: a single D1 batch `INSERT INTO items … SELECT … FROM wishlist WHERE id=? AND user_id=? AND status<>'bought'`, then `UPDATE wishlist SET status='bought'` |
| C3 | Impossible dates accepted | **FAIL** | Low | `POST /api/wear_logs {"worn_at":"2026-02-30T00:00:00Z"}` → `201`, stored as written. `isoTime` (`worker/validate.ts:62-65`) checks the format and `Date.parse`, which rolls Feb 30 over to Mar 2. Data quality only | Also require `new Date(v).toISOString().slice(0,19) === v.slice(0,19)` |
| B7 | Env files for Vite modes not git-ignored (added) | **FAIL** | Low | `.gitignore:2-3` covers only `.env` and `.env.local`. `git check-ignore` reports `.env.prod`, `.env.production`, `.env.prod.local` and `.env.demo` as **NOT ignored**, yet the `prod`, `prod-demo` and `demo` build modes read them. None exist today | Use `.env.*` and `!.env.example` |
| G3 | Unused dependencies | **FAIL** | Low | `groq-sdk` (`package.json:56`) and `lucide-react` (`package.json:58`) have 0 imports in `src/` and `worker/`. Both are genuine packages (`npm view` repo URLs: groq/groq-typescript, lucide-icons/lucide), but they add supply-chain surface for nothing | `npm uninstall groq-sdk lucide-react` |
| A9 | R2 public access | PASS (2026-11-28, section 8) | — | Static: no `r2.dev`, custom domain or public flag in `wrangler.jsonc` / `wrangler.prod.jsonc`. The dashboard setting cannot be read from here | *User check:* R2 → `worn-images` → Settings → Public access = Disabled |
| E4 | Login, OTP and reset rate limits | NOT TESTABLE | — | Worn has no login, signup or reset routes (route list, `index.ts:34-54`). The OTP flow is Cloudflare Access's | None in app code |
| E5 | Session cookie flags | PASS after a setting change (2026-11-28, section 8) | — | `CF_Authorization` is set by Cloudflare Access, which isn't present locally | *User check:* Access app → Settings → cookies: HttpOnly on, SameSite **Lax** |
| X2 | Demo rate-limit key spoofing | NOT TESTABLE | — | Locally, `CF-Connecting-IP` is client-controlled (C6 rotated it freely); a request without it shares the key `unknown` (`demo.ts:211`). In production Cloudflare sets this header itself | Assumption recorded |
| A1 | Hidden admin/debug routes | PASS | — | `GET`/`POST` on `/api/admin`, `/api/admin/users`, `/api/users`, `/api/debug`, `/api/env`, `/api/config`, `/api/sqlite_master` and `/api/me/x/y/z` → `404 {"error":{"message":"not found"}}`. `/admin` and `/dashboard/admin` → the static SPA shell (no data). `/api/me/x` answers like `/api/me` with the caller's own identity (Info) | — |
| A2 | Every route with no, garbage or expired token | PASS | — | Harness, Access configured: all 16 route/method pairs × {none, garbage, expired} → `401`, `/api/me` included. `/api/login` → `302` with no data | — |
| A3 | Local stand-in identity via Host spoofing | PASS | — | Harness with `DEV_USER_EMAIL` set: `http://localhost` and `127.0.0.1` → 200; `https://worn.example.workers.dev`, `+X-Forwarded-Host: localhost`, `+Forwarded: host=localhost`, `localhost.evil.com` and `[::1]` → `503 setup`. Live: Vite refuses a foreign `Host` (`403 Blocked request`); `X-Forwarded-Host` doesn't change identity (`auth.ts:58` uses the real URL) | — |
| A4 | IDOR read | PASS | — | As Alice, using Bob's ids: `GET /api/{items,outfits,wear_logs,wishlist}/<B>` → `404`; `?ids=["<B-item>"]` → `[]`; `?outfit_id=<B-outfit>` → `[]`; `GET /api/images/<B-file>` → `404`. Bob reading his own photo → `200`. Every query binds `user_id` (`data.ts:184`, `:163`) | — |
| A5 | IDOR write | PASS | — | `PATCH` on Bob's 4 rows → `404`; `POST …/wear` on both → `404`; `DELETE` → `204` no-op. Bob's 4 tables before and after: md5 `d8271a34398a7da9b6d3e310b9b4e95e` both times (`diff`: IDENTICAL); his photo is still `200` | — |
| A6 | Cross-user references | PASS | — | `POST /api/wear_logs {"outfit_id":"<B-outfit>"}` → `400 outfit_id is not one of yours` (`data.ts:126-133`). Alice's outfit wear with `item_ids:["<B-item>"]` → `204`, yet Bob's item stayed at `wear_count=3`, `wash_state=clean` (`data.ts:261` binds `user_id`). Info: `outfits.item_ids` may hold ids you don't own; this has no effect | — |
| A7 | Mass assignment of `id`, `user_id` or timestamps | PASS | — | `POST /api/items` with `id:"chosen-id-123"`, `user_id:"bob@worn.test"`, `created_at:2000-…`, `evil:1` → `201` with a server UUID, `user_id:"alice@worn.test"`, `created_at:"2026-11-26T13:56:53.237Z"`, no `evil`. PATCH with only those fields → `400 nothing to update` (`data.ts:112-123`) | — |
| A8 | Photo path traversal | PASS | — | Seven variants (`..%2F`, `%2e%2e%2f`, double-encoded, `%5C`, Bob's exact name, a 37-character name, `bob@…%2F`) plus a `--path-as-is` `../../` → all `404`. Regex at `images.ts:4`; the prefix is always the caller's | — |
| A10 | Demo isolation | PASS | — | `env.demo` has its own D1 and R2 (`wrangler.jsonc:47-59`); bindings aren't inherited. Marker row: `GET`/`PATCH` → `404`, `DELETE` → `204` no-op, and the next `/api/me` didn't reset (40 items kept), so the marker survived | — |
| A11 | Access Bypass paths | PASS | — | Only `public/icons/*` (3 icons) and the manifest exist under the bypassed paths | — |
| B1 | Secrets in tracked source | PASS | — | `git grep` for `gsk_`, `jina_`, `sk-`, `AKIA`, JWTs, private keys, `service_role`, `password=`, `token=` → no hits | — |
| B2 | Secrets in built bundles | PASS | — | Normal and demo `dist/client` grepped for those patterns plus secret names, `DEV_USER_EMAIL` and the owner's and test emails. Only hit: `ACCESS_AUD`/`ALLOWED_EMAILS` in the setup screen's help text | — |
| B3 | `.env` / `.dev.vars` in history | PASS | — | Every file ever added across 62 commits: only `.dev.vars.example` and `.env.example`. A full `git log -p` scan for key patterns → no hits. Examples hold empty values or map coordinates | — |
| B4 | CI and deploy config | PASS | — | No `.github`, `.gitlab-ci.yml` or `.circleci`. No literal secrets in `wrangler*.jsonc` or `package.json` (bindings are descriptions only). D1 ids in `wrangler.prod.jsonc` are identifiers, not credentials (Info) | — |
| B5 | Third-party calls from the browser | PASS | — | Only `src/lib/api.ts:33` (own `/api`), Microlink (`scraper.ts:62`, gets the pasted product URL), BigDataCloud and Open-Meteo (`weather.ts:47,100`, get the coordinates). All are keyless | — |
| B6 | Source maps | PASS | — | 0 `.map` files in `dist/client`; no `sourcemap` setting. `dist/worker/index.js.map` is the server bundle's and isn't served as an asset | — |
| B7 | see failures | | | | |
| C1 | Price and currency tampering | PASS | — | `price` -1, `"9"` and `1e12` → `400 price must be a number from 0 to 1000000000`; `null`, 0 and 1999.5 → 201. `currency` `"inr"` and `"FAKE"` → `400`. Nothing is charged | — |
| C2 | Numeric fields | PASS | — | `wear_count` -1, 1e9, 1.5, `"abc"`, `[1]`, `{}`, `1e400` and `true` → `400`; `null` → `400 wear_count is required`. `outfits.rating` -1, 5.5 and `"5"` → 400. `wear_logs.rating` 0, 6, 2.5 and `"3"` → 400. `weather_temp` -91, 71, `1e400` and `"hot"` → 400. `?limit=1` → 1 row, `2` → 2; `-1`, `0`, `abc`, `1e400` and `1;DROP` → capped (`data.ts:174-175`) | — |
| C3 | see failures | | | Other C3 cases passed: bad `wash_state`, `status`, `category` and `skipped` (`"yes"`, `2`), lists as string or nested or numeric, and `yesterday` or month 13 dates → `400` | |
| C4 | Wear-counter race | PASS | — | 25 concurrent `POST /api/items/<A>/wear` → 25×`204`, `wear_count` 0 → 25. A single-statement increment (`data.ts:223`) | — |
| C5 | see failures | | | | |
| C6 | Demo row-cap race | PASS | — | Filled to 39/40, then 30 concurrent POSTs from 30 IPs → one `201`, 29 `403`; final count 40. Local D1 serializes writes; in production the check-then-insert (`demo.ts:219`) could overshoot by a few. Bounded | — |
| C7 | Demo write rate limit | PASS | — | 25 writes from one IP → 20×`200`, then 5×`429`. 25 GETs → all `200` (reads are not limited, by design) | — |
| C8 | Body size | PASS | — | 63 KB body → parsed (`400 notes must be at most 2000 characters`); 65 KB → `413`; 65 KB with a false `Content-Length: 10` → `400` (body cut, never parsed); chunked 65 KB → `413` (`validate.ts:85-92`) | — |
| C9 | Payments and webhooks | PASS (N/A) | — | `git grep stripe|razorpay|paypal|webhook|checkout|/success` → only design copy and the "stripes" pattern list | — |
| C10 | Demo cost abuse | PASS | — | Demo: `POST /api/groq`, `GET /api/scrape` and `POST /api/images` → `403 This is off in the demo` (`index.ts:39,42,45`) | — |
| D1 | SQL injection | PASS | — | Path tables (`items;DROP…`, `__proto__`, `constructor`, `hasOwnProperty`, `toString`, `sqlite_schema`, `items WHERE 1=1--`) → `404`. `?since=' OR 1=1--` → only Alice's rows. `?outfit_id=x' OR '1'='1` and `?ids=["x') OR 1=1--"]` → `[]`. A body key `"name = 'x', user_id"` is ignored. The value `'); DROP TABLE items;--` is stored literally and `items` still works | — |
| D2 | Stored XSS in text | PASS | — | `<img onerror>`, `<script>` and `"><svg onload>` saved in 20+ fields across all four tables. Visited 9 screens on the production build and hovered every link: `window.__xss` stayed `null`, 0 injected elements, payloads shown as text. `grep dangerouslySetInnerHTML|innerHTML|eval(|new Function` in `src/` → none | — |
| D3 | `javascript:` and other URL schemes | PASS | — | `javascript:`, `JaVaScRiPt:`, tab or space prefixes, `java\nscript:`, `data:text/html` and `vbscript:` → `400 must be an http(s) link`; 3 KB URL → `400`. Legacy `javascript:` rows inserted directly in D1: 0 `javascript:` hrefs on any screen (`safeHref`). The `<img src="javascript:…">` was blocked by CSP and never runs (Info) | — |
| D4 | see failures | | | Other D4 cases passed: `/api/<svg onload=1>` and `?limit=<script>` → JSON with `nosniff`; error text never echoes input as HTML | |
| D5 | Open redirect via `/api/login?next=` | PASS | — | `//evil.com`, `/\evil.com`, `https://evil.com`, `/%2F%2Fevil.com`, `/%5Cevil.com`, `/api/me`, `/API/me`, `/%61pi/me`, `javascript:`, empty, `/\t/evil.com` and `/.//evil.com` → `Location: http://localhost:5173/`. `/wardrobe?x=1#h` → kept. In the harness, a spoofed `Host` and `X-Forwarded-Host` still gave this origin (`index.ts:62-70`) | — |
| D6 | SSRF via `/api/scrape` | PASS | — | `file:`, `gopher:`, `ftp:`, `javascript:`, empty, missing, CRLF and non-URL → `400` (`scrape.ts:65-69`). The stubbed harness showed the Worker only ever fetches `https://r.jina.ai/<url>`, even for `169.254.169.254` and `localhost`; Jina fetches the target, not Worn's network | — |
| D7 | Malicious uploads | PASS | — | SVG, `text/html` and GIF types → `415`; JPEG bytes labelled PNG → `415`; 0 bytes → `415`; 5 MB+1 → `413`. Stored photo served with `content-type: image/png`, `nosniff`, `CSP: default-src 'none'; sandbox` and a random name. Info: a PNG signature followed by HTML (polyglot) is accepted, but these headers keep it from running. `IMAGE/PNG` (uppercase) is refused: harmless | — |
| D8 | Prototype pollution and JSON edge cases | PASS | — | `__proto__` and `constructor.prototype` bodies → `201`, extra keys ignored; `/api/me` normal afterwards. Duplicate keys → last wins. 10,000-deep nested array → `400` with no crash. `[1,2]`, `null`, `"str"` and malformed → `400 expected a JSON object` | — |
| D9 | ReDoS | PASS | — | 100 KB adversarial inputs: cookie regex 0.1–0.2 ms, `isoTime` 0.6 ms, constraint regexes 0.3 ms, URL ~0 ms, currency 0.3 ms, shop host regex 0.5 ms. Info: `issuerOf`'s `/\/+$/` takes 8.9 s on 100 KB of slashes, but it only ever reads the `ACCESS_TEAM_DOMAIN` secret, never request data | — |
| E1 | JWT verification | PASS | — | Harness: valid header or cookie → `200`. Rejected with `401`: expired, future `nbf`, wrong `aud`, wrong `iss`, `alg:none`, HS256 key confusion, unknown key (same or new kid), tampered payload, garbage, truncated, empty. Missing or non-string email → `401 token has no email`. Non-allowlisted → `403`; `BOB@WORN.TEST` → `200` as `bob@worn.test`; the email with a leading space → `403` (fails closed). Garbage header with a valid cookie → `401` (header wins) | — |
| E2 | Fails closed when not configured | PASS | — | Access vars missing, or set to `pending`, `"PENDING "`, `todo` or `changeme` → `503 setup`. `ALLOWED_EMAILS` missing, `""`, `","` or `"  "` → `503 setup`. All with a valid token (`auth.ts:54-66`) | — |
| E3 | Host spoofing on the login redirect | PASS | — | Covered in A3 and D5 | — |
| E6 | CSRF | PASS | — | `Sec-Fetch-Site: cross-site` or `same-site`, `Origin: https://evil.example` and `Origin: null` on POST, PATCH and DELETE → `403`, including `/api/groq` and `/api/images`. `text/plain`, `multipart` and `urlencoded` → `415`. Same-origin → `201` (`index.ts:78-84`) | — |
| E7 | Sign-out and service worker | PASS | — | Production build, page controlled by the SW: `/api/login?next=/wardrobe` came back as a real 302 to `/wardrobe` (the SW can't produce one); `/cdn-cgi/access/logout` `fromServiceWorker:false` | — |
| F1 | Static security headers | PASS | — | `/`, `/wardrobe`, a JS asset, `/sw.js`, the manifest and an icon each carry CSP (`script-src 'self'`, `frame-ancestors 'none'`, …), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` and `Permissions-Policy`. No HSTS header, but `workers.dev` is under the HSTS-preloaded `.dev` TLD | — |
| F2 | API response headers | PASS | — | 200, 302, 403, 404, 413, 415 and 500 all carry `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` and `Cache-Control: no-store`; photos carry `private, max-age=31536000, immutable` | — |
| F3 | CORS | PASS | — | Production build: preflight from `Origin: https://evil.example` → `403`, no `Access-Control-*`; credentialed GET → `200` with no `Access-Control-Allow-Origin`; the browser can't read it | — |
| F4 | Verbose errors | PASS | — | Malformed JSON, missing NOT NULL, `?ids=garbage`, unknown table, `PUT`, `POST` on an id → short messages naming the field only; no SQL, stack or D1 text (`data.ts:139-151`) | — |
| F5 | CSP enforcement | PASS | — | Production build: injected inline `<script>` → blocked; CDN script → blocked; `fetch('https://evil.example')` → blocked; framed by another origin → blocked (`frame-ancestors`); `eval` and `new Function` from a same-origin script → `EvalError` | — |
| F6 | Debug output in production | PASS | — | The stand-in identity is localhost-only (A3). The Worker logs only method, path and error (`index.ts:115`) and Jina's error body (`scrape.ts:46`); no tokens, request bodies or keys | — |
| G1 | Known vulnerabilities | PASS | — | `npm audit` and `npm audit --omit=dev` → 0 info, low, moderate, high or critical | — |
| G2 | Lockfile integrity | PASS | — | 602 packages: 0 from outside `registry.npmjs.org`, 0 without an `integrity` hash; `npm ls` consistent | — |
| G3 | see failures | | | All 32 direct deps resolve to their genuine repositories (no typosquats) | |
| G4 | Install scripts | PASS | — | Only `esbuild` (×2), `workerd` and `fsevents`, all dev tooling | — |
| G5 | Third-party code at runtime | PASS | — | `index.html` loads only `/assets/*` scripts; Google Fonts CSS is the only third-party stylesheet; CSP blocks any other script (F5) | — |
| G6 | Deploy scripts | PASS | — | All `package.json` scripts are local `tsc`, `vite` and `wrangler`; no `curl | sh` or remote downloads | — |
| H1 | Groq proxy controls | PASS | — | Stubbed upstream: model not allowlisted or missing → `400`. `max_tokens` 999999, -5, `"x"` or 0.5 → forwarded as `2048`. `max_completion_tokens`, `n`, `tools`, `stream`, `logprobs`, `seed` and `user` → dropped. Temperature 50 → 2, -3 → 0. `json_schema` → dropped, `json_object` kept. Bad or empty messages → `400`; `text/plain` → `415`; 13 MB → `413`; upstream 401 → `502` | — |
| H2 | Prompt injection through a hostile AI result | PASS | — | Client helpers fed a hostile result: `javascript:` image or source URL → dropped; 5,000-character `care` → 1,000; array `material` → dropped; `size:32` → `"32"`; `color:"navy"` → `["navy"]`; 100-character tag → 40; 50 seasons → 20; `<script>` name kept as text (no run, D2); unknown category blocks save (`ItemIngestion.tsx:128-132`) or becomes `tops` (`wishlist.ts`). The server re-checks every field (C2, C3, D3) | — |
| H3 | Prompt injection through your own data | PASS | — | Only the caller's rows reach their prompts (A4). Output is parsed as JSON and checked, e.g. `pairedItemIds` limited to known ids (`src/lib/groq.ts:312`); it can't trigger actions | — |
| H5 | Tool and agent permissions | PASS (N/A) | — | No `tools`, `tool_choice` or `function_call` in `src/lib/groq.ts` or `worker/groq.ts`; the proxy drops `tools` (H1) | — |
| H6 | Data sent to the LLM | PASS | — | Photos go as data URLs (`src/lib/groq.ts:210`, `utils.ts` `fileToDataUrl`); private `/api/images` URLs are never sent | — |
| P1 | Service-worker caching | PASS | — | After visiting 6 screens: one cache, `workbox-precache-v2`, 7 static entries, 0 `/api/*` | — |
| P2 | Data stored in the browser | PASS | — | `localStorage`: only `worn_weather_<date>` (temperature, description, city); `sessionStorage`, IndexedDB and `document.cookie`: empty | — |
| X1 | Demo reset safety | PASS | — | Harness: `DEMO_MODE` unset, `"false"`, or fresh marker → 0 deletes. Stale marker → 4 deletes, each bound to `demo@worn.app`; the batch touches only `demo@worn.app` and the marker (`demo.ts:172,180`). Live: the reset restored 14/6/7/2 | — |
| T1 | Fresh Deploy-button install | PASS | — | The Deploy-button defaults (`pending`/`pending`/`""`) → `503 setup` (E2) | — |
| T2 | `.dev.vars.example` | PASS | — | Every value is empty | — |

## 2. Failures in detail

### D4: third-party content type relayed (Low)

`proxyScrape` and `proxyGroq` copy Jina's and Groq's `Content-Type` onto Worn's response (`worker/scrape.ts:50`, `worker/groq.ts:57`).

The CSP in `public/_headers` covers static files only. The Worker's `harden()` (`worker/index.ts:87-95`) adds `nosniff` and `X-Frame-Options` but no CSP.

So if either service answered with `text/html` (an error page, a proxy page, or Jina passing a page through), a signed-in user opening `/api/scrape?url=…` would run that HTML as Worn itself. It could call `/api/*` with their session.

This wasn't observed from the real services: Worn asks Jina for JSON. Hence Low.

### H4: no per-user cost limit in production (Low)

The demo has `DEMO_WRITES`, but production `/api/groq` and `/api/scrape` have no limit. The Groq proxy caps each request at 2048 tokens and allowlisted models only (H1), but not how many requests are sent.

The risk is a stolen session or a client bug in a retry loop spending the Groq or Jina quota.

### C5: double "I bought it" (Low)

`convertToBought` makes two separate requests. Two quick taps, or two tabs, create two items. The test reproduced it: 2 items from 1 wish.

### C3: impossible calendar dates (Low)

`2026-02-30T00:00:00Z` is stored as written. Ordering still works (it's text), but stats and day labels would show a date that doesn't exist.

### B7: Vite mode env files not ignored (Low)

The build modes `prod`, `prod-demo` and `demo` read `.env.prod`, `.env.demo` and their `.local` versions. `.gitignore` covers only `.env` and `.env.local`. Only `VITE_*` coordinates belong in these files, but a secret pasted into one would be committed.

### G3: unused dependencies (Low)

`groq-sdk` and `lucide-react` are never imported. Each unused package is supply-chain surface for no benefit.

## 3. What is secure, and why

- **Other users' data is unreachable.**
  - Every D1 query binds the verified `user_id`.
  - Table and column names come only from the `TABLES` map, and values are bound parameters.
  - References are checked to be the caller's own.
  - Photos always get the caller's prefix.
  - Alice couldn't read, change, delete or wear any of Bob's rows or photos, and Bob's data is byte-identical after the attacks.
- **Sign-in can't be forged or bypassed.**
  - `jose` pins the issuer, the audience and RS256 keys from Access's JWKS.
  - Every forged-token variant failed.
  - The allowlist is a second lock.
  - Missing or placeholder config fails closed with the setup screen, never open.
  - The localhost stand-in follows the real request URL, so header tricks can't reach it.
- **Writes are type-checked on the server.**
  - Each column has a check: text lengths, enums, number ranges, http(s)-only links, list shapes.
  - Bodies are JSON-only and capped at 64 KB.
  - Counters are single-statement increments, so concurrent taps don't lose counts.
- **Browser attacks are blocked twice.**
  - React renders stored text as text, with no raw-HTML sinks.
  - The CSP blocks inline and CDN scripts, eval, requests to other sites and framing.
  - Cross-site writes get `403`, and non-JSON bodies get `415`.
  - `/api/login` only redirects within Worn's own pages.
- **No secrets leak.**
  - Keys exist only as Worker secrets.
  - Nothing secret is in the source, the 62 commits of history, the built bundles or the source maps.
  - The browser stores only a weather cache.
- **The AI proxy can't be widened.** Model allowlist, token cap, field allowlist and body cap. There are no tools.
- **The demo is walled off.**
  - Separate database and bucket.
  - Groq, Jina and photo uploads are off.
  - Per-IP write limit and per-table caps.
  - The reset deletes only the demo user's rows.
- **Supply chain is clean.**
  - `npm audit` reports 0.
  - Every package comes from the npm registry with an integrity hash.
  - Only expected install scripts run.

## 4. Re-test after changes

After the fixes, re-run the failed tests plus all of A and C:

- [ ] **D4:** stubbed upstream `text/html` on `/api/scrape` and `/api/groq` → `content-type: application/json` (or the request refused), plus `Content-Security-Policy: default-src 'none'; sandbox` on every `/api/*` response. The link import and AI flows still work in the app.
- [ ] **H4:** 31+ rapid `/api/groq` calls in a minute from one user → `429` after the limit. Normal use is never limited. The demo is unaffected.
- [ ] **C5:** two concurrent converts of one wish → exactly 1 new item, and the wish shows `bought`. A single convert still works from the Wishlist screen.
- [ ] **C3:** `2026-02-30T00:00:00Z` → `400`. Today's `toISOString()` → `201`. Existing rows still load.
- [ ] **B7:** `git check-ignore` reports `.env.prod`, `.env.demo` and `.env.production.local` as ignored, and `.env.example` as tracked.
- [ ] **G3:** both packages gone from `package.json` and the lockfile. `npm run build` and `npm run lint` pass. `npm audit` still reports 0.
- [ ] **A1–A11:** the full access-control set, with Bob's md5 before and after.
- [ ] **C1–C10:** the full business-logic set, including the demo rate limit (20 then `429`) and the row cap (40).

## 5. Test data cleanup

| Store | What was removed | After |
|---|---|---|
| Local D1 (`worn`) | All rows of `alice@worn.test` and `bob@worn.test`, including the two rows inserted directly with legacy `javascript:` links | items 0, outfits 0, wear_logs 0, wishlist 0 |
| Local R2 (`worn-images`) | 1 Bob photo and 3 Alice uploads (valid, charset variant, polyglot) | 0 keys under either prefix |
| Local D1 (`worn-demo`) | Marker deleted, so the next visit reseeded the demo | items 14, outfits 6, wear_logs 7, wishlist 2 (the seed) |
| `.dev.vars` | Moved aside during the run | Restored; identical to the backup |
| `dist/client` | Two eval-test files added after the build | Deleted (`dist/` is git-ignored and was rebuilt by `npm run build`) |

Your own local identity's rows were not read or changed.

## 6. Proposed fixes, in priority order (approved, shipped in v2.2.2)

1. **D4:** in `worker/index.ts` `harden()`, add `Content-Security-Policy: default-src 'none'; sandbox` to every API response. In `worker/scrape.ts` `relay()` and `worker/groq.ts`, always answer `Content-Type: application/json`.
2. **H4:** add a `USER_AI` rate-limit binding to `wrangler.jsonc` (template) and `wrangler.prod.jsonc` (top level, not demo), e.g. 30 requests/60 s. In `route()`, call `limit({ key: userId })` before `proxyGroq` and `proxyScrape`, returning `429` with a `retry-after` (the app already handles Groq's 429).
3. **C5:** add `POST /api/wishlist/:id/bought` in `worker/data.ts`. It runs one D1 batch: `INSERT INTO items … SELECT … FROM wishlist WHERE id=? AND user_id=? AND status<>'bought'`, then `UPDATE wishlist SET status='bought' …`, and returns the new item or `409`. `convertToBought` then calls this route, keeping the client's category and list clean-up in the Worker's checks.
4. **C3:** in `worker/validate.ts` `isoTime`, also require that the value round-trips: `new Date(v).toISOString().slice(0, 19) === v.slice(0, 19)`.
5. **B7:** `.gitignore`: replace `.env` / `.env.local` with `.env` and `.env.*`, plus `!.env.example`.
6. **G3:** `npm uninstall groq-sdk lucide-react`.

After the fixes: the re-test in section 4, then a release as **v2.2.2** (all fixes are patch-level) if you want one.

## 7. Re-test after fixes (2026-11-26)

All six fixes were applied (uncommitted, listed under `[Unreleased]` in `CHANGELOG.md`). The failed tests and all of A and C were re-run with the same method: two accounts on localhost, Bob first, then Alice, then Bob again; a stubbed-upstream harness; and the demo on port 5174. The checks `tsc -b`, `eslint`, `npm run build`, `npm run build:demo` and `npm audit` (0 vulnerabilities) all pass.

| ID | Fix | Result | Evidence |
|---|---|---|---|
| D4 | `harden()` adds `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; sandbox` (`worker/index.ts`); `relayType()` (`worker/http.ts`) used by `scrape.ts` and `groq.ts` | **PASS** | Stubbed upstream `text/html` 200 or 502 on scrape → `ct=text/plain; charset=utf-8`; Groq `text/html` 200 or 500 → `text/plain`; JSON stays `application/json`, with `retry-after` kept. Live: `/api/me` (200), `/api/nope` (404) and `/api/scrape?url=ftp://x` (400) all carry the CSP; photos too |
| H4 | `AI_CALLS` rate limit (30 per 60 s, keyed by user) in `wrangler.jsonc` and `wrangler.prod.jsonc` top level; `aiLimited()` in `worker/index.ts` | **PASS** | 35 rapid `POST /api/groq` → 29 × `500` (no key locally, so no upstream call), then 6 × `429 Too many AI requests…` with `retry-after: 60`; `/api/scrape` shares the limit → `429`. The demo still gives `403` for both (C10) |
| C5 | New `POST /api/wishlist/:id/bought` (`buyWish` in `worker/data.ts`): one D1 batch, `INSERT … SELECT … WHERE EXISTS (unbought)` + `UPDATE … status <> 'bought'`; `convertToBought` calls it | **PASS** | 5 concurrent calls → `201 409 409 409 409`, exactly 1 item, wish `bought`. Hostile candidate fields were normalised: `javascript:` image dropped, `color:"navy"` → `["navy"]`, 46-character tag → 40. Bob's wish → `404`; cross-site → `403`; unknown id → `404`. Browser double-click on "I bought it": `201` + `409`, one item, one "Added to your wardrobe" toast, no error toast. Demo: the conversion counts toward the 40-item cap (`403 The demo is full` at the cap; the wish stays `considering`) |
| C3 | `isoTime` requires a round trip through `Date` (`worker/validate.ts`) | **PASS** | `2026-02-30T00:00:00Z`, `2026-02-31…`, `T24:00:00Z` and month 13 → `400`; `2028-02-29T10:00:00.000Z` (leap day) and `new Date().toISOString()` → `201` |
| B7 | `.gitignore`: `.env`, `.env.*`, `!.env.example` | **PASS** | `git check-ignore`: `.env`, `.env.local`, `.env.prod`, `.env.production`, `.env.prod.local` and `.env.demo` → ignored; `.env.example` still tracked |
| G3 | `npm uninstall groq-sdk lucide-react` | **PASS** | Gone from `package.json` and `package-lock.json`; build and lint pass; `npm audit` reports 0 |
| A1–A11 | — | **PASS** | Unchanged results: admin and debug paths → `404`; Bob's rows, filters and photo → `404` or `[]`; PATCH, wear and the new `/bought` on Bob's ids → `404`; `outfit_id is not one of yours`; mass assignment ignored; 6 traversal variants → `404`. Bob's tables md5 `e37121f0b6bdea55c48198e4c7aec42b` before and after (IDENTICAL); his photo `200`. Demo marker: GET, PATCH and `/bought` → `404` |
| C1–C10 | — | **PASS** | Price and currency → `400`; numeric fields → `400`, `?limit` capped; enums and types → `400`; 25 concurrent wears → +25; 65 KB plain or chunked → `413`; demo: 20 writes, then `429`; row-cap race 39 → 40 (one `201`, 29 `403`); Groq, scrape and images → `403` in the demo |

Cleanup after the re-test: test users' rows → 0 in all four tables, 0 R2 keys under their prefixes, demo reseeded to 14/6/7/2, `.dev.vars` restored (identical), no test servers running.

**Deploy note:** the `AI_CALLS` binding ships with the next `npm run deploy:prod`. Its `namespace_id` is `47102`; the demo's stays `47101`.

## 8. Release and dashboard checks (2026-11-28)

**Released:** v2.2.2 (`f4cfde6`, tag `v2.2.2`, GitHub release), deployed with `npm run deploy:prod` and `npm run deploy:prod-demo`. Production lists the `AI_CALLS (30 requests/60s)` binding; the demo keeps `DEMO_WRITES` and has AI switched off.

| ID | Check | Result | Evidence |
|---|---|---|---|
| A9 | R2 `worn-images` not public | **PASS** | `wrangler r2 bucket dev-url get worn-images` → "Public access via the r2.dev URL is disabled." `wrangler r2 bucket domain list worn-images` → "There are no custom domains connected to this bucket." |
| E5 | Access cookie flags | **PASS after fix** | Access app "worn - Cloudflare Workers" → Additional settings → Cookie settings: HTTP Only was on; Same Site Attribute was unset (browsers that don't default to Lax would send it cross-site). Set to **Lax** and saved. After signing in again: the app loads, `GET /api/items` → `200` with the list, and `CF_Authorization` is not in `document.cookie` (HttpOnly). |
| Smoke | Live API after deploy | **PASS** | Demo `GET /api/items` → `200` with `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; sandbox`; demo `POST /api/groq` → `403`; production without a session → `302` to Access. |

Still not testable, by design: **E4** (sign-in rate limits belong to Cloudflare Access; Worn has no login routes) and **X2** (in production Cloudflare sets `CF-Connecting-IP` itself).
