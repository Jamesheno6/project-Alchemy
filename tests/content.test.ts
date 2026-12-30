import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { DIAGNOSTIC, LESSONS, REVIEW_BANK, TASKS, tasksFor } from '../src/content/index.ts'
import { CHAPTERS, PLANNED, SKILLS } from '../src/content/skills.ts'
import { MISCONCEPTIONS } from '../src/content/diagnostic.ts'
import { LABS } from '../src/content/labs.ts'
import { ROSETTA } from '../src/content/rosetta.ts'
import { Rng } from '../src/engine/rng.ts'
import { gradeArm, gradeBytes, gradeChoice, gradeOrder, gradePredict } from '../src/engine/grade.ts'
import { assemble, traceAsks } from '../src/engine/arm.ts'
import { callWasm, combos, comboKey, hash, type Recorded } from '../src/engine/rust.ts'
import { interpret } from '../src/engine/python.ts'
import { BUILD_MODES, type BreakerTask, type PythonTask, type RustTask, type Task } from '../src/engine/types.ts'
import recorded from '../src/content/rust-results.json'

const all = [...LESSONS.flatMap(l => l.tasks), ...REVIEW_BANK, ...DIAGNOSTIC]
const of = <K extends Task['kind']>(k: K) => all.filter(t => t.kind === k) as Extract<Task, { kind: K }>[]
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 104729 + 1)
const wasm = await WebAssembly.instantiate(readFileSync('public/candidates.wasm')).then(r => r.instance)

describe('structure', () => {
  test('IDs are unique and every chapter has eight distinct lessons', () => {
    expect(TASKS.size).toBe(all.length)
    const ids = [...LESSONS, ...PLANNED].map(l => l.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const c of CHAPTERS) expect([...LESSONS, ...PLANNED].filter(l => l.chapter === c.n).length, c.title).toBe(8)
    const titles = [...LESSONS, ...PLANNED].map(l => l.title)
    expect(new Set(titles).size).toBe(titles.length)
  })
  test('skills exist, and the prerequisite graph has no cycles', () => {
    const ids = new Set(SKILLS.map(s => s.id))
    for (const x of [...LESSONS.flatMap(l => [...l.skills, ...l.needs]), ...all.flatMap(t => t.skills), ...SKILLS.flatMap(s => s.needs)]) expect(ids.has(x), x).toBe(true)
    const seen = new Map<string, number>()
    const visit = (id: string) => { if (seen.get(id) === 1) throw new Error('cycle at ' + id); if (seen.get(id)) return; seen.set(id, 1); SKILLS.find(s => s.id === id)!.needs.forEach(visit); seen.set(id, 2) }
    SKILLS.forEach(s => visit(s.id))
  })
  test('every lesson is reachable: its needs are taught by an earlier lesson', () => {
    const taught = new Set<string>()
    for (const l of LESSONS) { for (const n of l.needs) expect(taught.has(n), `${l.id} needs ${n}`).toBe(true); l.skills.forEach(s => taught.add(s)) }
  })
  test('every lesson teaches, asks something, and bridges at a language change', () => {
    LESSONS.forEach((l, i) => {
      expect(l.teach.length, l.id).toBeGreaterThan(200)
      expect(l.tasks.length, l.id).toBeGreaterThan(0)
      expect(l.tasks.some(t => l.skills.some(s => t.skills.includes(s))), l.id).toBe(true)
      if (BUILD_MODES.includes(l.mode)) expect(l.tasks.some(t => BUILD_MODES.includes(t.mode)), l.id).toBe(true)
      const prev = LESSONS[i - 1]
      if (prev && prev.chapter === l.chapter && prev.lang !== l.lang && (l.lang === 'rust' || l.lang === 'arm')) expect(l.bridge, l.id).toBeTruthy()
      for (const t of l.tasks) expect(t.hints.length, t.id).toBeGreaterThan(0)
    })
  })
  test('every skill has three or more challenge forms, including construction and transfer', () => {
    for (const s of SKILLS.filter(s => s.concept !== 'prompt' && s.lang !== 'concept')) {
      const t = tasksFor(s.id)
      expect(new Set(t.map(x => `${x.kind}/${x.mode}`)).size, s.id).toBeGreaterThanOrEqual(3)
      expect(t.some(x => BUILD_MODES.includes(x.mode)), s.id).toBe(true)
      expect(t.some(x => x.transfer), s.id).toBe(true)
    }
    for (const s of SKILLS) expect(new Set(tasksFor(s.id).map(x => `${x.kind}/${x.mode}`)).size, s.id).toBeGreaterThanOrEqual(3)
  })
})

const tagOk = (s: string, id: string) => { const m = /^#([\w-]+)\|/.exec(s); if (m) expect(MISCONCEPTIONS[m[1]], `${id} ${m[1]}`).toBeTruthy() }
describe('generated items', () => {
  test('predict: the key passes, listed wrong answers fail, and output is reproducible', () => {
    for (const t of of('predict')) for (const s of SEEDS) {
      const i = t.gen(new Rng(s))
      expect(gradePredict(i, i.answer).ok, t.id).toBe(true)
      expect(JSON.stringify(t.gen(new Rng(s)))).toBe(JSON.stringify(i))
      expect(i.prompt ?? t.prompt, t.id).toBeTruthy()
      for (const [k, v] of Object.entries(i.wrong ?? {})) tagOk(v, t.id + k)
    }
  })
  test('choice: at least one right option, no duplicates, and feedback on every wrong one', () => {
    for (const t of of('choice')) for (const s of SEEDS) {
      const i = t.gen(new Rng(s)), ok = i.options.flatMap((o, k) => (o.ok ? [k] : []))
      expect(ok.length, t.id).toBeGreaterThan(0)
      if (!t.multi) expect(ok.length, t.id).toBe(1)
      expect(new Set(i.options.map(o => o.t)).size, t.id).toBe(i.options.length)
      expect(gradeChoice(i, ok).ok).toBe(true)
      i.options.forEach((o, k) => { if (!o.ok) { expect(o.why, t.id).toBeTruthy(); tagOk(o.why, t.id); expect(gradeChoice(i, [k]).ok).toBe(false) } })
    }
  })
  test('bytes: the key passes and cells are in range', () => {
    for (const t of of('bytes')) for (const s of SEEDS) { const i = t.gen(new Rng(s)); expect(gradeBytes(i, i.answer).ok, t.id).toBe(true); expect(Math.max(...i.answer)).toBeLessThan(i.size) }
  })
  test('order: accepted orders pass and distractors fail', () => {
    for (const t of of('order')) { for (const o of t.orders) { expect(gradeOrder(t, o).ok, t.id).toBe(true); expect(new Set(o).size).toBe(o.length); expect(gradeOrder(t, [...o].reverse()).ok).toBe(false) }; for (const d of t.distractors ?? []) expect(gradeOrder(t, [...t.orders[0], d]).ok).toBe(false) }
  })
})

/** Python predictions are checked by running the shown code. */
test('Python answer keys match what Python prints', () => {
  const items = of('predict').flatMap(t => SEEDS.slice(0, 12).map(s => ({ id: t.id, ...t.gen(new Rng(s)) }))).filter(i => i.code?.lang === 'python')
  const prog = 'import json,sys,io,contextlib\nout=[]\nfor src in json.load(sys.stdin):\n    b=io.StringIO()\n    with contextlib.redirect_stdout(b):\n        exec(src,{})\n    out.append(b.getvalue().strip().split("\\n"))\nprint(json.dumps(out))'
  const r = spawnSync('python3', ['-c', prog], { input: JSON.stringify(items.map(i => i.code!.src)), encoding: 'utf8' })
  const out: string[][] = JSON.parse(r.stdout)
  items.forEach((i, k) => { const line = i.id === 'c03.l01.t1' ? out[k][1] : out[k].at(-1)!; expect(line, i.id).toBe(i.answer) })
})
test('AArch64 answer keys match the simulator', async () => {
  const { Machine } = await import('../src/engine/arm.ts')
  for (const [id, reg] of [['c01.l06.t2', 'x0'], ['rv.value.1', 'w0'], ['dx.as1', 'w2'], ['c03.l06.t2', 'w1']] as const) for (const s of SEEDS) {
    const i = (TASKS.get(id) as any).gen(new Rng(s))
    expect(String(new Machine(assemble(i.code.src + (i.code.src.includes('ret') ? '' : '\nret')), { regs: {} }).run().read(reg)), id).toBe(i.answer)
  }
})

describe('AArch64 exercises', () => {
  test('solutions pass, faulty versions and starters fail', () => {
    for (const t of of('arm')) for (const s of SEEDS.slice(0, 15)) {
      const c = t.cases(new Rng(s)), v = gradeArm(t, t.solution, c)
      expect(v.ok, `${t.id} ${v.msg}`).toBe(true)
      for (const f of [t.starter, ...t.faulty]) expect(gradeArm(t, f, t.cases(new Rng(s))).ok, `${t.id} accepted\n${f}`).toBe(false)
    }
  })
  test('traces ask at least two questions', () => { for (const t of of('trace')) for (const s of SEEDS.slice(0, 15)) expect(traceAsks(t.src, t.gen(new Rng(s)), t.maxAsks).length, t.id).toBeGreaterThanOrEqual(2) })
  test('reference versions assemble', () => { for (const r of Object.values(ROSETTA)) assemble(r.arm) })
})

test('Python exercises: solutions pass, and faulty versions and starters fail, for ten seeds', () => {
  const jobs: { id: string; want: boolean; req: object }[] = []
  for (const t of of('python') as PythonTask[]) for (const s of SEEDS.slice(0, 10)) {
    const req = (code: string) => ({ code, fn: t.fn, cases: t.cases(new Rng(s)), tol: t.tol, pure: t.pure, forbid: t.forbid })
    jobs.push({ id: t.id, want: true, req: req(t.solution) })
    for (const f of [t.starter, ...t.faulty]) jobs.push({ id: `${t.id}\n${f}`, want: false, req: req(f) })
  }
  for (const t of of('breaker') as BreakerTask[]) if (t.runner.type === 'python') {
    jobs.push({ id: t.id + ' reference', want: true, req: { code: t.runner.reference, fn: t.runner.fn, cases: [] } })
  }
  const r = spawnSync('python3', ['-c', readFileSync('src/engine/py-harness.py', 'utf8') + '\nimport json,sys\nprint(json.dumps([json.loads(_alchemy_run(json.dumps(p))) for p in json.load(sys.stdin)]))'], { input: JSON.stringify(jobs.map(j => j.req)), encoding: 'utf8', maxBuffer: 1e9 })
  expect(r.stderr).toBe('')
  const out = JSON.parse(r.stdout)
  const wrong = jobs.filter((j, i) => interpret(out[i]).ok !== j.want).map(j => `${j.want ? 'rejected' : 'accepted'}: ${j.id}`)
  expect([...new Set(wrong)]).toEqual([])
})

describe('Rust', () => {
  const rec = recorded as unknown as Recorded
  test('recorded results are current, solvable, and fail at the starting edits', () => {
    for (const t of of('rust') as RustTask[]) {
      expect(rec.tasks[t.id]?.hash, `${t.id}: run npm run rust:record`).toBe(hash(t))
      const ok = combos(t).filter(c => { const o = rec.tasks[t.id].runs[comboKey(t, c)]; return o.k === 'ran' && !o.panic && o.rows.length === t.harness.split('check(').length - 1 && o.rows.every(r => r[1] === r[2]) })
      expect(ok.length, t.id).toBeGreaterThan(0)
      expect(ok.length, t.id).toBeLessThan(combos(t).length / 3)
      const start = Object.fromEntries(Object.entries(t.slots).map(([k, v]) => [k, v.start]))
      expect(ok.some(c => comboKey(t, c) === comboKey(t, start)), t.id).toBe(false)
    }
  })
  test('Prompt Lab candidates behave as their verdicts say', () => {
    const tries: Record<string, any[][]> = {
      lab1: [[[2, -1, 3], [4, 5, 2]], [[], []], [[1, 2], [3]], [[1], [3, 4]], [[50000], [50000]]],
      lab2: [[[100, 200], 10], [[5, 9], -10], [[250], 300], [[0], 0], [[], 5]],
      lab3: [[[1, 2, 3, 4, 5, 6], 3], [[1, 2, 3, 4, 5], 5], [[1, 2, 3, 4, 5], 3], [[], 5]],
    }
    for (const lab of LABS) for (const c of lab.candidates) {
      const diff = tries[lab.id].filter(a => !lab.contract(a) && callWasm(wasm, c.fn, a) !== callWasm(wasm, lab.reference, a))
      expect(diff.length > 0, `${lab.id} ${c.id}`).toBe(!c.behaves)
      expect(callWasm(wasm, c.fn, lab.example), `${lab.id} ${c.id}: the example must not give the fault away`).toBe(callWasm(wasm, lab.reference, lab.example))
      expect(c.predict.filter(p => p.ok).length).toBe(1)
    }
    expect(callWasm(wasm, 'lab_dot_good', [[50000], [50000]])).toBe('Ok(2500000000)')
    expect(callWasm(wasm, 'lab_dot_truncate', [[1, 2], [3]])).toBe('Ok(3)')
  })
  test('labs have one right answer per field, and the right files fit the budget', () => {
    for (const l of LABS) {
      for (const f of l.fields) expect(f.options.filter(o => o.ok).length, f.label).toBe(1)
      expect(l.revise.filter(o => o.ok).length).toBe(1)
      if (l.files) expect(l.files.items.filter(f => f.ok).reduce((n, f) => n + f.tokens, 0)).toBeLessThanOrEqual(l.files.budget)
    }
  })
})
