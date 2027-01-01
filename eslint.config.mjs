import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

// Same base as the admin panel: Next.js core-web-vitals + TypeScript rules, no blanket rule suppression.
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Placeholder functions keep their documented parameters as `_name` until their API exists.
    rules: { '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }] },
  },
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'public/**']),
])
