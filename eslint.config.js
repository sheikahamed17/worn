import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'node_modules', 'public'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],

      // CONVENTIONS.md: no `any` — use `unknown` then narrow.
      '@typescript-eslint/no-explicit-any': 'error',

      // MISTAKES.md #5: process.env is undefined in the browser; Vite exposes import.meta.env.
      'no-restricted-globals': [
        'error',
        { name: 'process', message: 'Use import.meta.env.VITE_* — Vite does not expose process.env.' },
      ],

      // CONVENTIONS.md: `const { items: _, ...rest }` is a deliberate omit, not dead code.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],

      // CLAUDE.md: components must not reach Groq or Supabase directly.
      // Type-only imports are exempt — importing `type { User }` pulls in no runtime code.
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'groq-sdk', message: 'All AI calls go through @/lib/groq.', allowTypeImports: true },
            {
              name: '@supabase/supabase-js',
              message: 'All Supabase access goes through @/lib/supabase.',
              allowTypeImports: true,
            },
          ],
        },
      ],
    },
  },
  // The lib layer is the one place allowed to import those SDKs at runtime.
  {
    files: ['src/lib/**/*.ts', 'api/**/*.ts', 'vite.config.ts'],
    rules: { '@typescript-eslint/no-restricted-imports': 'off' },
  },
  {
    files: ['api/**/*.ts', 'vite.config.ts', '*.config.ts', '*.config.js'],
    languageOptions: { globals: globals.node },
    rules: { 'no-restricted-globals': 'off' },
  },
  // Claude Code hook scripts: plain Node, not app code — but still worth parsing.
  {
    files: ['.claude/**/*.mjs', 'scripts/**/*.mjs'],
    languageOptions: { globals: globals.node },
    rules: { 'no-restricted-globals': 'off' },
  }
)
