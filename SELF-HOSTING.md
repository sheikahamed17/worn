# Self-hosting Worn

Worn is a **single-user** wardrobe app. The way to use it is to run **your own copy** on your
own free Cloudflare account: your wardrobe, your photos, your API keys, nobody else's.

> **Just looking?** [Try the live demo](https://worn-demo.sdsheikahamed.workers.dev): a sample
> wardrobe, no sign-in, resets every 4 hours.

## What you need (all free)

- A **Cloudflare** account. Workers, D1 (database) and R2 (photo storage) on the free plan,
  plus **Zero Trust** (free for up to 50 users) for sign-in.
- A **Groq** API key from [console.groq.com](https://console.groq.com). Powers every AI step.
- A **Jina** API key from [jina.ai/reader](https://jina.ai/reader). Reads product pages for
  link import.

## Option A: one click

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/sheikahamed17/worn)

1. Click the button and sign in to Cloudflare and GitHub. It copies Worn into a new repo
   under your GitHub account and creates a fresh D1 database and R2 bucket in your
   Cloudflare account.
2. It asks for the secrets in `.dev.vars.example`:
   - `GROQ_API_KEY`, `JINA_API_KEY`: your keys.
   - `ALLOWED_EMAILS`: your email.
   - `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`: enter **`pending`** for both. The Access application
     can't exist until the Worker does; you set these in step 4.
3. It builds, applies the database migrations and deploys. Open the URL it prints
   (`https://worn.<your-subdomain>.workers.dev`).
4. Worn shows **Almost there** with the remaining steps. They're the same as
   [Set up sign-in](#set-up-sign-in-cloudflare-access) below.

Every push to your new repo redeploys it (Workers Builds), migrations included.

## Option B: by hand

Click **Use this template** at the top of the repo to make your own copy, then:

```bash
git clone https://github.com/<you>/worn.git && cd worn
npm install
npx wrangler login
npm run build && npx wrangler deploy     # first deploy: creates the D1 database and R2 bucket
npm run db:migrate                       # creates the tables
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put JINA_API_KEY
npx wrangler secret put ALLOWED_EMAILS   # your email
```

The first deploy writes your new database's id into `wrangler.jsonc`; commit that change.
After that, `npm run deploy` builds, migrates and deploys in one go. Then set up sign-in below.

Ignore `wrangler.prod.jsonc`: it holds the upstream instance's ids, not yours.

## Set up sign-in (Cloudflare Access)

Worn has no sign-in screen of its own. **Cloudflare Access** stands in front of the whole
Worker and emails you a one-time code. The Worker also checks Access's signed token and your
`ALLOWED_EMAILS`, and lets nobody in until both are set.

1. **Turn on Access for the Worker.** Cloudflare dashboard → Workers & Pages → `worn` →
   Settings → Domains & Routes → `workers.dev` → **Enable Cloudflare Access**. If you've never
   used Zero Trust, it asks you to pick a team name first.
2. **Allow your email.** Zero Trust → Access → Applications → the new `worn` application →
   its policy → Include → **Emails** → your address. (An *Email domain* rule with a full
   address in it matches nothing, and no code ever arrives.)
3. **Copy two values.** The application's **AUD tag** (the application → Additional settings)
   and your **team domain**, `https://<team>.cloudflareaccess.com` (Zero Trust → Settings).
   While you're in Additional settings → **Cookie settings**, keep **HTTP Only** on and set
   **Same Site Attribute** to **Lax** (not Strict, which can break the sign-in redirect), then Save.
4. **Set them on the Worker.** Workers & Pages → `worn` → Settings → Variables and Secrets,
   or from a terminal:
   ```bash
   npx wrangler secret put ACCESS_TEAM_DOMAIN
   npx wrangler secret put ACCESS_AUD
   ```
5. **Reload Worn.** Access asks for your email and a code, and your empty wardrobe opens.

In Zero Trust → Settings → Authentication, a **24-hour** session (or longer) saves you from
entering a code every visit.

## Give the installed app its icon

Access also guards the app's manifest and icons, and phones fetch those without your sign-in,
so an installed Worn would have no icon. Let just those paths through:

Zero Trust → Access controls → Applications → your Worn application → **Edit** →
**Destinations** → Public path overrides → **Manage public paths** → add `/icons/*` and
`/manifest.webmanifest` → **Apply**, then **Save** the application.

If you set Worn up earlier with a separate *Bypass / Everyone* application for these paths,
add the overrides first, then delete that application and its policy. Cloudflare's Security
Center reports it as a critical "Overprovisioned Access Policies" finding. Never delete the
main application: Worn's sign-in depends on its AUD tag.

Check: `https://worn.<your-subdomain>.workers.dev/icons/icon-192.png` opens in a private window,
and the rest of the app still asks you to sign in. Then add Worn to your home screen.

## Optional settings

- **Default weather location.** Worn uses your phone's location, falling back to Chennai.
  To change the fallback, set `VITE_DEFAULT_LAT` and `VITE_DEFAULT_LON` as **build**
  variables (Workers & Pages → `worn` → Settings → Build → Variables), or in `.env` for a
  local build.
- **Your own demo.** A second Worker, `worn-demo`, with its own database, a sample wardrobe,
  no sign-in and simulated AI. The first time, `npm run build:demo && npx wrangler deploy`
  creates it; after that, `npm run deploy:demo`. See the README's Demo section.

## Updating

Your copy doesn't follow this repo by itself. To take in new releases (listed in
[CHANGELOG.md](CHANGELOG.md)):

```bash
git remote add upstream https://github.com/sheikahamed17/worn.git   # once
git pull upstream master
npm install && npm run deploy                                       # or just push, with Workers Builds
```

## What it costs

Nothing on the free plans, for one person's wardrobe. Groq's free tier allows a few photo
reads a minute; if one fails with a rate limit, wait a minute and try again.

## Local development

```bash
cp .dev.vars.example .dev.vars   # set GROQ_API_KEY and uncomment DEV_USER_EMAIL
npx wrangler d1 migrations apply DB --local
npm run dev                      # http://localhost:5173
```
