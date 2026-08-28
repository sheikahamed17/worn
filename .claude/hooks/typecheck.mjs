#!/usr/bin/env node
// PostToolUse type check for Edit|Write on TypeScript files under src/.
// This repo has no test suite and `strict` is on, so tsc is the only safety net —
// running it here surfaces errors immediately instead of at `npm run build`.
// Exit 2 = report errors back to Claude.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const raw = readFileSync(0, 'utf8')
let payload
try {
  payload = JSON.parse(raw)
} catch {
  process.exit(0)
}

const filePath = (payload.tool_input?.file_path ?? '').split('\\').join('/')
if (!/\/src\/.*\.tsx?$/.test(filePath)) process.exit(0)

const cwd = process.env.CLAUDE_PROJECT_DIR ?? payload.cwd ?? process.cwd()
const result = spawnSync('npx', ['tsc', '--noEmit', '-p', 'tsconfig.app.json'], {
  cwd,
  shell: true,
  encoding: 'utf8',
})

if (result.status === 0) process.exit(0)

const errors = `${result.stdout ?? ''}${result.stderr ?? ''}`
  .split('\n')
  .filter((l) => l.trim())
  .slice(0, 30)
  .join('\n')

console.error(
  `TypeScript errors after editing ${filePath}:\n\n${errors}\n\nFix these before continuing.`
)
process.exit(2)
