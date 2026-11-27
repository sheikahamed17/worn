import { jsonError, notFound } from './http'
import {
  BadRequest, HttpError, bool, integer, isoTime, list, matches, number, object, oneOf, readJsonBody, text, url,
  type Check,
} from './validate'

/**
 * What the generic routes may touch in each table. Table and column names only ever
 * come from here, so they are safe to put in SQL; every value is a bound parameter.
 */
interface Table {
  /** Columns a client may set, each with its check. id, user_id and the timestamps belong to the server. */
  columns: Record<string, Check>
  /** TEXT columns holding JSON. */
  json: readonly string[]
  /** INTEGER 0/1 columns, returned as booleans. */
  bool: readonly string[]
  /** Columns that point at another table's row, which must be the same user's. */
  refs?: Record<string, string>
  order: string
  updatedAt: boolean
  /** List filters: query param -> condition with one bound value. */
  filters: Record<string, string>
}

const CATEGORIES = ['tops', 'bottoms', 'footwear', 'outerwear', 'accessories']
const COUNT = integer(0, 1_000_000)
/** Tag lists come from the AI too, so they are bounded rather than held to an enum. */
const TAGS = list(20, 40)
const IDS = list(100, 64)

const TABLES: Record<string, Table> = {
  items: {
    columns: {
      name: text(200), brand: text(120), source_url: url, image_url: url, color: TAGS,
      pattern: text(120), material: text(200), fit: text(120), size: text(40),
      category: oneOf(...CATEGORIES), style_tags: TAGS, season: TAGS, occasion_tags: TAGS,
      care: text(1000), wash_state: oneOf('clean', 'worn', 'needs_wash'), wear_count: COUNT, last_worn_at: isoTime,
    },
    json: ['color', 'style_tags', 'season', 'occasion_tags'],
    bool: [],
    order: 'created_at DESC',
    updatedAt: true,
    // ?ids=["a","b"] - a JSON array, matched with json_each.
    filters: { ids: 'id IN (SELECT value FROM json_each(?))' },
  },
  outfits: {
    columns: {
      name: text(200), item_ids: IDS, occasion_tags: TAGS, notes: text(2000),
      rating: number(0, 5), wear_count: COUNT, last_worn_at: isoTime,
    },
    json: ['item_ids', 'occasion_tags'],
    bool: [],
    order: 'created_at DESC',
    updatedAt: true,
    filters: {},
  },
  wear_logs: {
    columns: {
      outfit_id: text(64), item_ids: IDS, worn_at: isoTime, occasion: text(40),
      weather_temp: number(-90, 70), weather_desc: text(120), rating: integer(1, 5), skipped: bool, notes: text(2000),
    },
    json: ['item_ids'],
    bool: ['skipped'],
    refs: { outfit_id: 'outfits' },
    order: 'worn_at DESC',
    updatedAt: false,
    filters: { outfit_id: 'outfit_id = ?', since: 'worn_at >= ?' },
  },
  wishlist: {
    columns: {
      name: text(200), brand: text(120), source_url: url, image_url: url, price: number(0, 1e9),
      currency: matches(/^[A-Z]{3}$/, 'a 3-letter currency code like INR'),
      candidate_item: object(32 * 1024), analysis: object(32 * 1024),
      status: oneOf('considering', 'bought', 'skipped'), skip_reason: text(500),
    },
    json: ['candidate_item', 'analysis'],
    bool: [],
    order: 'created_at DESC',
    updatedAt: true,
    filters: {},
  },
}

const MAX_LIMIT = 1000
const NOW_SQL = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"

type Row = Record<string, unknown>

/** How many rows this user has in a table. The demo caps them (worker/demo.ts). */
export async function countRows(db: D1Database, table: string, userId: string): Promise<number> {
  if (!Object.hasOwn(TABLES, table)) return 0
  const row = await db.prepare(`SELECT count(*) AS n FROM ${table} WHERE user_id = ?`).bind(userId).first<{ n: number }>()
  return row?.n ?? 0
}

function isJsonList(text: string): boolean {
  try {
    return Array.isArray(JSON.parse(text))
  } catch {
    return false
  }
}

function decode(table: Table, row: Row): Row {
  for (const c of table.json) if (typeof row[c] === 'string') row[c] = JSON.parse(row[c])
  for (const c of table.bool) row[c] = row[c] === 1
  return row
}

/** The writable columns present in `body`, checked and converted for SQLite. */
function encode(table: Table, body: Row): { cols: string[]; vals: unknown[] } {
  const cols: string[] = []
  const vals: unknown[] = []
  for (const [c, check] of Object.entries(table.columns)) {
    const v = body[c]
    if (v === undefined) continue
    // null clears an optional column; a required one is caught by its NOT NULL.
    vals.push(v === null ? null : check(v, c))
    cols.push(c)
  }
  return { cols, vals }
}

/** A row may only point at the same user's rows: D1 has no RLS to stop it otherwise. */
async function checkRefs(db: D1Database, table: Table, cols: string[], vals: unknown[], userId: string): Promise<void> {
  for (const [col, target] of Object.entries(table.refs ?? {})) {
    const i = cols.indexOf(col)
    if (i < 0 || vals[i] === null) continue
    const owned = await db.prepare(`SELECT 1 FROM ${target} WHERE id = ? AND user_id = ?`).bind(vals[i], userId).first()
    if (!owned) throw new BadRequest(`${col} is not one of yours`)
  }
}

/**
 * Turns an expected failure into a 4xx. Constraint failures are the caller's fault, but
 * D1's own message names tables and SQLite internals, so only the column is passed on.
 */
async function guard(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run()
  } catch (err) {
    if (err instanceof HttpError) return jsonError(err.status, err.message)
    const message = err instanceof Error ? err.message : ''
    if (/constraint/i.test(message)) {
      const column = /NOT NULL constraint failed: \w+\.(\w+)/.exec(message)?.[1]
      return jsonError(400, column ? `${column} is required` : 'that change breaks a rule of the data')
    }
    throw err
  }
}

/** GET/POST /api/:table and GET/PATCH/DELETE /api/:table/:id */
export function handleTable(
  request: Request, db: D1Database, userId: string, name: string, id: string | undefined,
): Promise<Response> {
  const table = Object.hasOwn(TABLES, name) ? TABLES[name] : undefined
  if (!table) return Promise.resolve(notFound())

  return guard(async () => {
    if (request.method === 'GET' && !id) {
      const params = new URL(request.url).searchParams
      const where = ['user_id = ?']
      const binds: unknown[] = [userId]
      for (const [param, condition] of Object.entries(table.filters)) {
        const value = params.get(param)
        if (value === null) continue
        // json_each throws on malformed JSON, which would surface as a 500.
        if (param === 'ids' && !isJsonList(value)) throw new BadRequest('ids must be a JSON list')
        where.push(condition)
        binds.push(value)
      }
      // SQLite reads a negative LIMIT as "no limit", so anything not positive gets the cap.
      const requested = Math.floor(Number(params.get('limit')))
      const limit = requested > 0 ? Math.min(requested, MAX_LIMIT) : MAX_LIMIT
      const { results } = await db
        .prepare(`SELECT * FROM ${name} WHERE ${where.join(' AND ')} ORDER BY ${table.order} LIMIT ${limit}`)
        .bind(...binds)
        .all<Row>()
      return Response.json(results.map((r) => decode(table, r)))
    }

    if (request.method === 'GET' && id) {
      const row = await db.prepare(`SELECT * FROM ${name} WHERE id = ? AND user_id = ?`).bind(id, userId).first<Row>()
      return row ? Response.json(decode(table, row)) : notFound()
    }

    if (request.method === 'POST' && !id) {
      const { cols, vals } = encode(table, await readJsonBody(request))
      await checkRefs(db, table, cols, vals, userId)
      const all = ['id', 'user_id', ...cols]
      const row = await db
        .prepare(`INSERT INTO ${name} (${all.join(', ')}) VALUES (${all.map(() => '?').join(', ')}) RETURNING *`)
        .bind(crypto.randomUUID(), userId, ...vals)
        .first<Row>()
      return Response.json(decode(table, row ?? {}), { status: 201 })
    }

    if (request.method === 'PATCH' && id) {
      const { cols, vals } = encode(table, await readJsonBody(request))
      if (!cols.length) throw new BadRequest('nothing to update')
      await checkRefs(db, table, cols, vals, userId)
      const sets = cols.map((c) => `${c} = ?`)
      if (table.updatedAt) sets.push(`updated_at = ${NOW_SQL}`)
      const row = await db
        .prepare(`UPDATE ${name} SET ${sets.join(', ')} WHERE id = ? AND user_id = ? RETURNING *`)
        .bind(...vals, id, userId)
        .first<Row>()
      return row ? Response.json(decode(table, row)) : notFound()
    }

    if (request.method === 'DELETE' && id) {
      await db.prepare(`DELETE FROM ${name} WHERE id = ? AND user_id = ?`).bind(id, userId).run()
      return new Response(null, { status: 204 })
    }

    return notFound()
  })
}

// A wear bumps the counter and dirties a clean item, in one statement - no
// read-then-write window for two quick taps to lose a count in. ?1 = now.
const WEAR_ITEMS_SQL = `UPDATE items SET wear_count = wear_count + 1, last_worn_at = ?1, updated_at = ?1,
  wash_state = CASE wash_state WHEN 'clean' THEN 'worn' ELSE wash_state END`

/** A wear log's optional field, held to the same check as a direct write to wear_logs. */
function logField(body: Row, column: string): unknown {
  const v = body[column]
  return v === undefined || v === null ? null : TABLES.wear_logs.columns[column](v, column)
}

/** POST /api/items/:id/wear */
export async function wearItem(db: D1Database, userId: string, id: string): Promise<Response> {
  const { meta } = await db
    .prepare(`${WEAR_ITEMS_SQL} WHERE id = ?2 AND user_id = ?3`)
    .bind(new Date().toISOString(), id, userId)
    .run()
  return meta.changes ? new Response(null, { status: 204 }) : notFound()
}

/** POST /api/outfits/:id/wear - logs the wear and bumps the outfit and every item in it. */
export function wearOutfit(request: Request, db: D1Database, userId: string, outfitId: string): Promise<Response> {
  return guard(async () => {
    const body = await readJsonBody(request)
    const owned = await db.prepare('SELECT 1 FROM outfits WHERE id = ? AND user_id = ?').bind(outfitId, userId).first()
    if (!owned) return notFound()

    const itemIds = logField(body, 'item_ids') ?? '[]'
    const now = new Date().toISOString()
    // A batch is one transaction: the log and every counter land together or not at all.
    await db.batch([
      db.prepare(`INSERT INTO wear_logs
          (id, user_id, outfit_id, item_ids, worn_at, occasion, weather_temp, weather_desc, skipped)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`)
        .bind(
          crypto.randomUUID(), userId, outfitId, itemIds, now,
          logField(body, 'occasion'), logField(body, 'weather_temp'), logField(body, 'weather_desc'),
        ),
      db.prepare('UPDATE outfits SET wear_count = wear_count + 1, last_worn_at = ?1, updated_at = ?1 WHERE id = ?2 AND user_id = ?3')
        .bind(now, outfitId, userId),
      db.prepare(`${WEAR_ITEMS_SQL} WHERE user_id = ?2 AND id IN (SELECT value FROM json_each(?3))`)
        .bind(now, userId, itemIds),
    ])
    return new Response(null, { status: 204 })
  })
}

/** A value the item's column check accepts, or null: the wish's AI reading is only a hint. */
function fit(column: string, value: unknown): unknown {
  if (value === undefined || value === null) return null
  try {
    return TABLES.items.columns[column](value, column)
  } catch {
    return null
  }
}

/** The AI's list as one items will take: short strings, at most 20, or [] (as the client's textList). */
function tidyList(value: unknown): string {
  const all = Array.isArray(value) ? value : typeof value === 'string' ? [value] : []
  const clean = all.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim().slice(0, 40))
  return JSON.stringify(clean.slice(0, 20))
}

const ITEM_FROM_WISH = ['name', 'brand', 'source_url', 'image_url', 'category', 'color', 'style_tags', 'season', 'occasion_tags'] as const

/**
 * POST /api/wishlist/:id/bought - "I bought it": the wish becomes an item, once.
 *
 * One batch is one transaction: the item is inserted only while the wish is not yet
 * bought, and the same transaction marks it bought. A double tap or a second tab finds
 * it bought and gets 409, so it can never add the item twice.
 */
export function buyWish(db: D1Database, userId: string, wishId: string): Promise<Response> {
  return guard(async () => {
    const wish = await db.prepare('SELECT * FROM wishlist WHERE id = ? AND user_id = ?').bind(wishId, userId).first<Row>()
    if (!wish) return notFound()
    if (wish.status === 'bought') return jsonError(409, 'already bought')

    let candidate: Row = {}
    try {
      const parsed = typeof wish.candidate_item === 'string' ? JSON.parse(wish.candidate_item) : null
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) candidate = parsed
    } catch {
      // An unreadable candidate leaves only the wish's own fields.
    }
    const name = typeof (wish.name ?? candidate.name) === 'string' ? String(wish.name ?? candidate.name).trim().slice(0, 200) : ''
    const values: unknown[] = [
      name || 'Unknown item',
      fit('brand', typeof (wish.brand ?? candidate.brand) === 'string' ? String(wish.brand ?? candidate.brand).trim().slice(0, 120) : null),
      fit('source_url', wish.source_url),
      fit('image_url', wish.image_url ?? candidate.image_url),
      CATEGORIES.includes(candidate.category as string) ? candidate.category : 'tops',
      tidyList(candidate.color), tidyList(candidate.style_tags), tidyList(candidate.season), tidyList(candidate.occasion_tags),
    ]

    const itemId = crypto.randomUUID()
    const unbought = 'SELECT 1 FROM wishlist WHERE id = ? AND user_id = ? AND status <> \'bought\''
    const [inserted] = await db.batch([
      db.prepare(`INSERT INTO items (id, user_id, ${ITEM_FROM_WISH.join(', ')})
          SELECT ?, ?, ${ITEM_FROM_WISH.map(() => '?').join(', ')} WHERE EXISTS (${unbought}) RETURNING *`)
        .bind(itemId, userId, ...values, wishId, userId),
      db.prepare(`UPDATE wishlist SET status = 'bought', updated_at = ${NOW_SQL} WHERE id = ? AND user_id = ? AND status <> 'bought'`)
        .bind(wishId, userId),
    ])
    const item = (inserted.results as Row[])[0]
    return item ? Response.json(decode(TABLES.items, item), { status: 201 }) : jsonError(409, 'already bought')
  })
}
