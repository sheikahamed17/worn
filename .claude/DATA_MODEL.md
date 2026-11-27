# Data Model — Cloudflare D1 + R2

Source of truth for the schema: `migrations/*.sql`, applied in order by
`wrangler d1 migrations apply`. TypeScript shapes: `src/types/index.ts`. This file is
the map, not a copy — read the migration for exact columns and defaults.

## Tables

| Table | One row per | Notes |
|---|---|---|
| `items` | clothing item | `color`, `style_tags`, `season`, `occasion_tags` are JSON arrays |
| `outfits` | saved combination | `item_ids` is a JSON array of item ids |
| `wear_logs` | wear, or skipped suggestion | `outfit_id` → `outfits`, set null when the outfit is deleted; `skipped` is 0/1 |
| `wishlist` | advisor candidate | `candidate_item` and `analysis` are JSON objects |

## SQLite conventions

D1 is SQLite: no arrays, jsonb, booleans or timestamptz.

- Arrays and objects → `TEXT` holding JSON. Booleans → `INTEGER` 0/1.
- Timestamps → ISO-8601 UTC text, `2026-11-02T10:00:00.000Z` — what `Date.toISOString()`
  produces, so text comparison is time order. Defaults use
  `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`; never `CURRENT_TIMESTAMP`, which has no `T`/`Z`.
- `id` is a UUID the Worker generates. Clients cannot choose ids.
- The Worker converts values in and out using the `TABLES` spec in `worker/data.ts`. A new
  JSON or boolean column must be listed there too (MISTAKES.md #9).
- Every writable column has a check there (`worker/validate.ts`): types, ranges, allowed
  values, length limits, http(s)-only links. Never trust the client: the demo has no sign-in.
  A column that points at another row (`refs`) must point at the same user's row.

## Ownership — there is no RLS

- `user_id` is the Cloudflare Access email of the signed-in user, set by the Worker. Any
  `user_id` a client sends is ignored.
- Every query in `worker/` filters `user_id = ?`. One without it leaks other users' rows
  (MISTAKES.md #3).

## API (worker/)

Generic, per table, from `worker/data.ts`:
- `GET /api/:table` — newest first; `?limit=`, plus per-table filters:
  `items?ids=["…"]` (JSON array), `wear_logs?outfit_id=…`, `wear_logs?since=<iso>`
- `POST /api/:table`, `GET | PATCH | DELETE /api/:table/:id`

Special:
- `POST /api/items/:id/wear` — `wear_count + 1`, `last_worn_at`, clean → worn, in one statement
- `POST /api/outfits/:id/wear` — inserts the wear log and bumps the outfit and every item in
  one batch (one transaction)
- `POST /api/wishlist/:id/bought` � "I bought it": inserts the item (only while the wish is not
  bought) and marks the wish bought in one batch; a second call gets 409 `already bought`
- `GET /api/me` — `{ id, email }`, both the Access email
- `POST /api/images`, `GET /api/images/:name` — see below

## Photos — R2

- Bucket bound as `IMAGES`. Objects live at `<user email>/<uuid>.<ext>`; URLs are
  `/api/images/<uuid>.<ext>` and the Worker adds the user prefix, so nobody can request
  someone else's photo.
- JPEG, PNG or WebP, at most 5MB (the client compresses to ~0.8MB first).
- Private: only the signed-in user can load them. Never hand one to Groq — send the photo
  inline with `fileToDataUrl()` (MISTAKES.md #1).
- Names are never reused, so responses are cached `immutable`.
