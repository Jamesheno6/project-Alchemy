// Compiles and runs every combination of every structured Rust exercise, then builds the WebAssembly candidates.
// Usage: npm run rust:record   Needs rustc and the wasm32-unknown-unknown target.
import { execFile, execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from 'node:fs'
import { cpus, tmpdir } from 'node:os'
import { join } from 'node:path'
import { TASKS } from '../src/content/index.ts'
import { combos, comboKey, fill, hash } from '../src/engine/rust.ts'

const root = new URL('..', import.meta.url).pathname
const file = join(root, 'src/content/rust-results.json')
const rustc = execFileSync('rustc', ['-V']).toString().trim()
const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { tasks: {} }
const dir = mkdtempSync(join(tmpdir(), 'alchemy-'))
const run = (cmd, args) => new Promise(r => execFile(cmd, args, { timeout: 60000 }, (e, out, err) => r({ code: e ? e.code ?? 1 : 0, out, err })))
const PRELUDE = `#![allow(unused, overflowing_literals)]
use std::fmt::Debug;
fn check<T: Debug>(label: &str, want: T, got: T) { println!("{label}\\u{1}{want:?}\\u{1}{got:?}"); }
`
const out = { rustc, tasks: {} }, jobs = []
let n = 0
for (const t of TASKS.values()) {
  if (t.kind !== 'rust') continue
  const h = hash(t)
  if (old.rustc === rustc && old.tasks[t.id]?.hash === h) { out.tasks[t.id] = old.tasks[t.id]; continue }
  const runs = {}
  out.tasks[t.id] = { hash: h, runs }
  for (const pick of combos(t)) { runs[comboKey(t, pick)] = null; jobs.push(async () => { runs[comboKey(t, pick)] = await one(fill(t, pick), t.harness) }) }
}
async function one(code, harness) {
  const base = join(dir, `p${n++}`)
  writeFileSync(base + '.rs', PRELUDE + code + `\nfn main() {\n${harness}\n}\n`)
  const c = await run('rustc', ['--edition=2024', '--error-format=json', '-Cdebuginfo=0', '-Coverflow-checks=on', '-o', base, base + '.rs'])
  if (c.code) {
    const e = c.err.split('\n').filter(l => l.startsWith('{')).map(l => JSON.parse(l)).find(m => m.level === 'error' && !/^aborting/.test(m.message))
    return { k: 'error', code: e?.code?.code ?? '', msg: (e?.message ?? 'unknown error').replace(/\.$/, '') }
  }
  const r = await run(base, [])
  const rows = r.out.split('\n').filter(Boolean).map(l => l.split('\u0001'))
  const panic = r.code ? /panicked at [^\n]*\n([^\n]*)/.exec(r.err)?.[1] ?? 'unknown' : undefined
  return { k: 'ran', rows, ...(panic ? { panic } : {}) }
}
await Promise.all(Array.from({ length: cpus().length }, async () => { while (jobs.length) await jobs.shift()() }))
writeFileSync(file, JSON.stringify(out, null, 1) + '\n')
rmSync(dir, { recursive: true })
execFileSync('cargo', ['build', '--release', '--target', 'wasm32-unknown-unknown', '-q'], { cwd: join(root, 'rust/candidates'), stdio: 'inherit' })
copyFileSync(join(root, 'rust/candidates/target/wasm32-unknown-unknown/release/candidates.wasm'), join(root, 'public/candidates.wasm'))
console.log(`${rustc}: ${n} programs compiled, ${Object.keys(out.tasks).length} exercises recorded`)
