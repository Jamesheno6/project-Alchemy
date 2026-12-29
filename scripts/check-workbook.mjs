// Proves every workbook exercise: the solution passes its tests and the unfinished starter fails them.
import { execFile } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const root = new URL('..', import.meta.url).pathname, dir = mkdtempSync(join(tmpdir(), 'alchemy-wb-'))
const test = cwd => new Promise(r => execFile('cargo', ['test', '-q', '--offline'], { cwd, timeout: 120000 }, (e, o, s) => r({ ok: !e, text: o + s })))
let bad = 0
await Promise.all(readdirSync(join(root, 'rust/workbook')).flatMap(id => [true, false].map(async solved => {
  const d = join(dir, id + (solved ? '-ok' : '-todo'))
  cpSync(join(root, 'rust/workbook', id), d, { recursive: true, filter: s => !s.includes('target') })
  if (solved) cpSync(join(root, 'rust/solutions', id + '.rs'), join(d, 'src/lib.rs'))
  const r = await test(d)
  if (r.ok !== solved) { bad++; console.error(`${id}: ${solved ? 'solution failed' : 'starter passed'}\n${r.text}`) }
})))
rmSync(dir, { recursive: true })
console.log(bad ? `${bad} problems` : 'All workbook solutions pass and all starters fail.')
process.exit(bad ? 1 : 0)
