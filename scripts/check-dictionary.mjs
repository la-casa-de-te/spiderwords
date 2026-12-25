import { existsSync } from 'node:fs'

if (!existsSync(new URL('../public/dictionary/oewn-2024/manifest.json', import.meta.url))) {
  console.error('Import Open English WordNet 2024 first. See Run locally in README.md, or use npm run dev:sample.')
  process.exitCode = 1
}
