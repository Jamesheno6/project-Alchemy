import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { coverage } from '../src/engine/coverage.ts'
test('docs/coverage.json matches the content', () => {
  const now = JSON.stringify(coverage(), null, 2) + '\n'
  if (process.env.npm_lifecycle_event === 'coverage') writeFileSync('docs/coverage.json', now)
  expect(readFileSync('docs/coverage.json', 'utf8'), 'run npm run coverage').toBe(now)
})
