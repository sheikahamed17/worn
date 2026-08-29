#!/usr/bin/env node
/**
 * Asks Groq whether every model id in src/lib/models.json is still live.
 *
 * Groq retires models on short notice and a dead id fails at runtime with a 404,
 * never at build time — which is how this project lost AI features twice without
 * anything going red. Run before deploying, or any time AI calls start failing.
 *
 *   npm run check:models
 *
 * Exit codes are deliberately three-way:
 *   0  every declared model is available
 *   1  at least one is gone — go read the deprecations page
 *   2  could not check (no key, network, non-200). NOT the same as a pass.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const MODELS_FILE = join(ROOT, 'src', 'lib', 'models.json')
const GROQ_MODELS_URL = 'https://api.groq.com/openai/v1/models'
const DEPRECATIONS_URL = 'https://console.groq.com/docs/deprecations'

const apiKey = process.env.GROQ_API_KEY ?? process.env.VITE_GROQ_API_KEY
if (!apiKey) {
  console.error('GROQ_API_KEY (or VITE_GROQ_API_KEY) is not set, so nothing was verified.')
  console.error('Exiting 2 — "could not check" must never be mistaken for "passed".')
  process.exit(2)
}

const declared = JSON.parse(readFileSync(MODELS_FILE, 'utf8'))
const ids = Object.values(declared)

let live
try {
  const res = await fetch(GROQ_MODELS_URL, { headers: { Authorization: `Bearer ${apiKey}` } })
  if (!res.ok) {
    console.error(`Groq /models returned ${res.status} ${res.statusText}. Nothing verified.`)
    process.exit(2)
  }
  const body = await res.json()
  live = new Set((body.data ?? []).map((m) => m.id))
} catch (err) {
  console.error(`Could not reach Groq (${err.message}). Nothing verified.`)
  process.exit(2)
}

console.log('')
let missing = 0
for (const [role, id] of Object.entries(declared)) {
  const ok = live.has(id)
  if (!ok) missing += 1
  console.log(`  ${id.padEnd(26)}${ok ? 'LIVE' : 'GONE  <-- not in /models'}   (${role})`)
}
console.log('')

if (missing > 0) {
  console.error(`${missing} of ${ids.length} model(s) unavailable.`)
  console.error(`Find the replacement Groq recommends: ${DEPRECATIONS_URL}`)
  console.error('Then edit src/lib/models.json — every call site reads from there.')
  process.exit(1)
}

console.log(`all ${ids.length} models available`)
