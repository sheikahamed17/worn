import { jsonError, notFound } from './http'

/**
 * What the generic routes may touch in each table. Table and column names only ever
 * come from here, so they are safe to put in SQL; every value is a bound parameter.
 */
interface Table {
  /** Columns a client may set. id, user_id and the timestamps belong to the server. */
  writable: readonly string[]
  /** TEXT columns holding JSON. */
  json: readonly string[]
  /** INTEGER 0/1 columns, returned as booleans. */
  bool: readonly string[]
  order: string
  updatedAt: boolean
  /** List filters: query param -> condition with one bound value. */
  filters: Record<string, string>
}

const TABLES: Record<string, Table> = {
  items: {
    writable: [
      'name', 'brand', 'source_url', 'image_url', 'color', 'pattern', 'material', 'fit', 'size',
      'category', 'style_tags', 'season', 'occasion_tags', 'care', 'wash_state', 'wear_count', 'last_worn_at',
    ],
    json: ['color', 'style_tags', 'season', 'occasion_tags'],
    bool: [],
    order: 'created_at DESC',
    updatedAt: true,
    // ?ids=["a","b"] - a JSON array, matched with json_each.
    filters: { ids: 'id IN (SELECT value FROM json_each(?))' },
  },
  outfits: {
    writable: ['name', 'item_ids', 'occasion_tags', 'notes', 'rating', 'wear_count', 'last_worn_at'],
    json: ['item_ids', 'occasion_tags'],
    bool: [],
    order: 'created_at DESC',
    updatedAt: true,
    filters: {},
  },
  wear_logs: {
    writable: ['outfit_id', 'item_ids', 'worn_at', 'occasion', 'weather_temp', 'weather_desc', 'rating', 'skipped', 'notes'],
    json: ['item_ids'],
    bool: ['skipped'],
    order: 'worn_at DESC',
    updatedAt: false,
    filters: { outfit_id: 'outfit_id = ?', since: 'worn_at >= ?' },
  },
  wishlist: {
    writable: [
      'name', 'brand', 'source_url', 'image_url', 'price', 'currency',
      'candidate_item', 'analysis', 'status', 'skip_reason',
    ],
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

class BadRequest extends Error {}

function decode(table: Table, row: Row): Row {
  for (const c of table.json) if (typeof row[c] === 'string') row[c] = JSON.parse(row[c])
  for (const c of table.bool) row[c] = row[c] === 1
  return row
}

/** The writable columns present in `body`, with values converted for SQLite. */
function encode(table: Table, body: Row): { cols: string[]; vals: unknown[] } {
  const cols: string[] = []
  const vals: unknown[] = []
  for (const c of table.writable) {
    const v = body[c]
    if (v === undefined) continue
    if (table.json.includes(c)) vals.push(v === null ? null : JSON.stringify(v))
    else if (table.bool.includes(c)) vals.push(v ? 1 : 0)
    else if (v === null || typeof v === 'string' || typeof v === 'number') vals.push(v)
    else throw new BadRequest(`${c} must be a string or number`)
    cols.push(c)
  }
  return { cols, vals }
}

async function readBody(request: Request): Promise<Row> {
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequest('expected a JSON object')
  return body as Row
}

/** SQLite constraint failures (NOT NULL, foreign keys) are the caller's fault, not ours. */
async function guard(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run()
  } catch (err) {
    if (err instanceof BadRequest) return jsonError(400, err.message)
    if (err instanceof Error && /constraint/i.test(err.message)) return jsonError(400, err.message)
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
        if (value !== null) { where.push(condition); binds.push(value) }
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
      const { cols, vals } = encode(table, await readBody(request))
      const all = ['id', 'user_id', ...cols]
      const row = await db
        .prepare(`INSERT INTO ${name} (${all.join(', ')}) VALUES (${all.map(() => '?').join(', ')}) RETURNING *`)
        .bind(crypto.randomUUID(), userId, ...vals)
        .first<Row>()
      return Response.json(decode(table, row ?? {}), { status: 201 })
    }

    if (request.method === 'PATCH' && id) {
      const { cols, vals } = encode(table, await readBody(request))
      const sets = cols.map((c) => `${c} = ?`)
      if (table.updatedAt) sets.push(`updated_at = ${NOW_SQL}`)
      if (!cols.length) throw new BadRequest('nothing to update')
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

const orNull = (v: unknown, type: 'string' | 'number') => (typeof v === type ? v : null)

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
    const body = await readBody(request)
    const owned = await db.prepare('SELECT 1 FROM outfits WHERE id = ? AND user_id = ?').bind(outfitId, userId).first()
    if (!owned) return notFound()

    const itemIds = JSON.stringify(Array.isArray(body.item_ids) ? body.item_ids.filter((x) => typeof x === 'string') : [])
    const now = new Date().toISOString()
    // A batch is one transaction: the log and every counter land together or not at all.
    await db.batch([
      db.prepare(`INSERT INTO wear_logs
          (id, user_id, outfit_id, item_ids, worn_at, occasion, weather_temp, weather_desc, skipped)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`)
        .bind(
          crypto.randomUUID(), userId, outfitId, itemIds, now,
          orNull(body.occasion, 'string'), orNull(body.weather_temp, 'number'), orNull(body.weather_desc, 'string'),
        ),
      db.prepare('UPDATE outfits SET wear_count = wear_count + 1, last_worn_at = ?1, updated_at = ?1 WHERE id = ?2 AND user_id = ?3')
        .bind(now, outfitId, userId),
      db.prepare(`${WEAR_ITEMS_SQL} WHERE user_id = ?2 AND id IN (SELECT value FROM json_each(?3))`)
        .bind(now, userId, itemIds),
    ])
    return new Response(null, { status: 204 })
  })
}
