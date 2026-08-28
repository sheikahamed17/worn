#!/usr/bin/env node
// PreToolUse guard for Edit|Write.
// Enforces the Critical Rules in CLAUDE.md and the gotchas in .claude/MISTAKES.md.
// Exit 2 = block the edit; stderr is fed back to Claude so it can self-correct.
import { readFileSync } from 'node:fs'

const raw = readFileSync(0, 'utf8')
let payload
try {
  payload = JSON.parse(raw)
} catch {
  process.exit(0) // never block on a malformed payload
}

const input = payload.tool_input ?? {}
const filePath = (input.file_path ?? '').split('\\').join('/')
if (!filePath) process.exit(0)

// Only the text being introduced, never what is already on disk.
const added = [
  input.content,
  input.new_string,
  ...(input.edits ?? []).map((e) => e.new_string),
]
  .filter(Boolean)
  .join('\n')

const inSrc = filePath.includes('/src/')
const isComponent = /\/src\/(components|screens)\//.test(filePath)
const isTsx = filePath.endsWith('.tsx')

const violations = []
const check = (when, pattern, message) => {
  if (when && pattern.test(added)) violations.push(message)
}

// Secrets: .claudeignore stops indexing, not editing.
if (/\/\.env(\.|$)/.test(filePath) && !filePath.endsWith('.env.example')) {
  violations.push(
    `Refusing to modify ${filePath}. Secrets are edited by hand. Update .env.example instead if a new key is needed.`
  )
}

check(
  inSrc,
  /\bprocess\.env\b/,
  'MISTAKES.md #5: `process.env` is undefined in the browser. Vite only exposes `import.meta.env.VITE_*`.'
)

check(
  isComponent && isTsx,
  /style=\{\{/,
  'CLAUDE.md: Tailwind only — no inline `style={{}}`. Use utility classes, and `cn()` for conditionals.'
)

check(
  isComponent,
  /from ['"]groq-sdk['"]|api\.groq\.com/,
  'CLAUDE.md: all AI calls go through `src/lib/groq.ts`. Components must not reach Groq directly.'
)

// Type-only imports are fine; a runtime import or a hand-rolled client is not.
check(
  isComponent,
  /createClient\s*\(|^import (?!type )[^\n]*['"]@supabase\/supabase-js['"]/m,
  'CLAUDE.md: all Supabase access goes through `src/lib/supabase/`. Components must not build their own client.'
)

check(
  isTsx,
  /className=[^\n]*\[#[0-9a-fA-F]{3,8}\]/,
  'CONVENTIONS.md: no hardcoded hex in classNames. Add the colour as a design token in tailwind.config.ts.'
)

if (violations.length) {
  console.error(
    `Blocked edit to ${filePath}:\n\n` +
      violations.map((v) => `  - ${v}`).join('\n') +
      '\n\nFix the above and retry.'
  )
  process.exit(2)
}
