import 'fake-indexeddb/auto'
import { describe, expect, test } from 'vitest'
import { DAY, Model, recommend, reschedule, standing, type Evidence, type Help, type Source } from '../src/engine/mastery.ts'
import { FIRST, followups, langOf, report, resultsOf } from '../src/engine/placement.ts'
import { LESSONS, TASKS, lessonById } from '../src/content/index.ts'
import { SKILLS, skillName } from '../src/content/skills.ts'
import { blank, conflicts, loadState, merge, migrate, parseBackup, record, saveState } from '../src/engine/store.ts'
import { FixtureProvider, describeRequest, disabledProviders } from '../src/ai/provider.ts'
import { zip } from '../src/engine/zip.ts'
import type { Mode } from '../src/engine/types.ts'

let n = 0
const ev = (task: string, ok: boolean | null, o: Partial<Evidence> & { help?: Help; source?: Source; mode?: Mode } = {}): Evidence => { const t = TASKS.get(task)!; return { transfer: t.transfer, id: `e${n++}`, t: 1e12 + n * 1000, task, skills: t.skills, lang: langOf(t.skills), mode: t.mode, ok, help: 'none', source: 'diagnostic', seed: 1, ...o } }
/** Plays the diagnostic. `knows` decides each answer from the task. */
function place(knows: (id: string) => boolean | null) {
  const e = FIRST.map(id => ev(id, knows(id)))
  const f = followups(resultsOf(e))
  expect(f.length).toBeLessThanOrEqual(6)
  e.push(...f.map(id => ev(id, knows(id))))
  return { e, f, r: report(e, [], 'both') }
}
const isBuild = (id: string) => ['write', 'debug'].includes(TASKS.get(id)!.mode)

describe('placement', () => {
  test('the diagnostic has three probes per language', () => {
    for (const l of ['python', 'rust', 'arm']) expect(FIRST.filter(id => langOf(TASKS.get(id)!.skills) === l).length).toBe(3)
  })
  const beginner = place(() => false), unsure = place(() => null)
  const python = place(id => langOf(TASKS.get(id)!.skills) === 'python' || (langOf(TASKS.get(id)!.skills) === 'concept' ? true : null))
  const systems = place(id => id !== 'dx.f1' && id !== 'dx.rs2' && id !== 'dx.f2' && id !== 'dx.f4')
  const reader = place(id => !isBuild(id))
  test('a beginner starts at the first lesson', () => { expect(beginner.r.picks[0].lesson.id).toBe('c01.l01'); expect(unsure.r.picks[0].lesson.id).toBe('c01.l01') })
  test('a strong Python user is not sent back to Python', () => {
    expect(python.r.picks[0].lesson.lang).not.toBe('python')
    const m = new Model(SKILLS, LESSONS, python.e, [])
    expect(m.covered(lessonById('c03.l03')!)).toBe(true)
    expect(m.covered(lessonById('c03.l07')!)).toBe(false)
  })
  test('strong systems, weak maths: the next lesson is the idea, not the syntax', () => expect(systems.r.picks[0].lesson.id).toBe('c06.l01'))
  test('reads all three but cannot write yet: the next lesson asks for code', () => {
    expect(reader.r.picks[0].lesson.id).not.toBe('c01.l01')
    expect(['write', 'debug']).toContain(reader.r.picks[0].lesson.mode)
  })
  test('the four routes differ', () => expect(new Set([beginner, python, systems, reader].map(p => p.r.picks[0].lesson.id)).size).toBe(4))
  test('"I don\'t know" is recorded as unknown, not as a failure', () => expect(standing('value.arm', unsure.e).status).toBe('unknown'))
  test('named slips are counted', () => { const e = [ev('dx.as2', false, { misc: 'index-as-offset' }), ev('dx.f6', false, { misc: 'index-as-offset' })]; expect(report(e, [], 'both').slips).toEqual(['You treated an array index as a byte offset twice.']) })
})

describe('mastery', () => {
  test('needs two different unaided tasks, one of them construction', () => {
    expect(standing('loop.python', [ev('c03.l01.t1', true), ev('c03.l01.t2', true)]).status).toBe('developing')
    expect(standing('loop.python', [ev('c03.l03.t1', true), ev('c03.l03.t1', true)]).status).toBe('developing')
    expect(standing('loop.python', [ev('c03.l01.t1', true), ev('c03.l03.t1', true, { help: 'revealed' })]).status).toBe('developing')
    expect(standing('loop.python', [ev('c03.l01.t1', true), ev('c03.l03.t1', true)]).status).toBe('provisional')
  })
  test('is confirmed only by later work', () => {
    const a = [ev('c03.l01.t1', true), ev('c03.l03.t1', true)]
    expect(standing('loop.python', [...a, ev('c03.l08.t1', true, { t: a[1].t + 1000 })]).status).toBe('provisional')
    expect(standing('loop.python', [...a, ev('c03.l08.t1', true, { t: a[1].t + 2 * DAY })]).status).toBe('confirmed')
  })
  test('two failures in a row reopen a skill', () => {
    const a = [ev('c03.l01.t1', true), ev('c03.l03.t1', true), ev('c03.l03.t2', false), ev('c03.l08.t1', false)]
    expect(standing('loop.python', a).status).toBe('gap')
  })
  test('review steps are 1, 3, 7, 14 and 30 days, and a lapse returns to 1', () => {
    let r = reschedule(undefined, 's', true, 0); const days = [r.due / DAY]
    for (let i = 0; i < 5; i++) { const t = r.due; r = reschedule(r, 's', true, t); days.push((r.due - t) / DAY) }
    expect(days).toEqual([1, 3, 7, 14, 30, 30])
    expect((reschedule(r, 's', false, 0).due) / DAY).toBe(1)
  })
  test('following every recommendation completes the course', () => {
    const done: string[] = []
    for (let i = 0; i < LESSONS.length; i++) { const p = recommend(new Model(SKILLS, LESSONS, [], done), skillName, 'both', done.at(-1)); expect(p.length, `stuck after ${done.length}`).toBeGreaterThan(0); done.push(p[0].lesson.id) }
    expect(new Set(done).size).toBe(LESSONS.length)
  })
})

describe('storage', () => {
  const withWork = () => { let s = blank(); s = record(s, ev('c03.l01.t1', true, { source: 'lesson' }), true); s.lessons['c03.l01'] = { step: 2, done: 5, seeds: {}, help: {}, passed: ['c03.l01.t1'] }; return s }
  test('state survives a round trip', async () => { const s = withWork(); await saveState(s); expect(await loadState()).toEqual(s) })
  test('XP does not depend on correctness alone and never sets mastery', () => {
    let s = blank(); for (let i = 0; i < 50; i++) s = record(s, ev('c03.l01.t1', true, { source: 'lesson' }), true)
    expect(s.xp).toBe(500); expect(standing('loop.python', s.evidence).status).toBe('developing')
  })
  test('a lapse reschedules that skill only', () => {
    let s = withWork(); s = record(s, ev('c04.l02.t2', true, { source: 'lesson' }), true)
    const before = s.reviews['address.python'].due
    s = record(s, ev('rv.loop.1', false, { source: 'review', t: 2e12 }), false)
    expect(s.reviews['loop.python'].due).toBe(2e12 + DAY); expect(s.reviews['address.python'].due).toBe(before)
  })
  test('export and import merge without losing or duplicating attempts', () => {
    const a = withWork(), b = withWork()
    const file = JSON.stringify({ app: 'project-alchemy', version: 1, exported: '', state: b, drafts: { x: { code: 'new', t: 9 } } })
    const parsed = parseBackup(file), here = { state: a, drafts: { x: { code: 'old', t: 1 } } }
    expect(conflicts(here, parsed)).toHaveLength(1)
    const m = merge(here, parsed)
    expect(m.state.evidence).toHaveLength(2); expect(m.drafts.x.code).toBe('new')
    expect(merge(here, parsed, 'here').drafts.x.code).toBe('old')
    expect(merge(m, parsed).state.evidence).toHaveLength(2)
  })
  test.each([['nope', /not valid JSON/], ['{}', /not a Project Alchemy export/], [JSON.stringify({ app: 'project-alchemy', state: { ...blank(), version: 99 } }), /newer version/], [JSON.stringify({ app: 'project-alchemy', state: { ...blank(), evidence: [{ id: 1 }] } }), /damaged/], [JSON.stringify({ app: 'project-alchemy', state: { ...blank(), reviews: { a: null } } }), /damaged/]])('refuses a bad import', (text, why) => expect(() => parseBackup(text)).toThrow(why))
  test('newer saves are refused and older ones gain defaults', () => { expect(() => migrate({ ...blank(), version: 9 })).toThrow(); const old: any = blank(); delete old.labs; expect(migrate(old).labs).toEqual({}) })
})

describe('AI provider contract', () => {
  const p = new FixtureProvider()
  test('the offline provider labels everything as pre-written', async () => {
    expect(p.live).toBe(false)
    for (const r of [await p.hint({ taskId: 'c06.l02.t1', code: '', level: 0 }), await p.review({ taskId: 'c06.l02.t1', code: 'x', verdict: 'failed' })]) { expect(r.origin).toBe('pre-written'); expect(r.text.length).toBeGreaterThan(5) }
    const c = await p.candidates({ labId: 'lab1', brief: '', files: [] }); expect(c.length).toBeGreaterThan(2); expect(c.every(x => x.origin === 'pre-written' && !x.trusted)).toBe(true)
  })
  test('live providers are off, and a request can be shown in full before it is sent', () => {
    expect(disabledProviders.every(d => !d.enabled)).toBe(true)
    expect(describeRequest('hint', { taskId: 't', code: 'secret()', level: 1 })).toContain('secret()')
  })
})
test('zip archives open with a standard tool', async () => {
  const { spawnSync } = await import('node:child_process'); const { writeFileSync, mkdtempSync } = await import('node:fs'); const { tmpdir } = await import('node:os')
  const f = mkdtempSync(tmpdir() + '/z') + '/a.zip'; writeFileSync(f, zip({ 'a/x.txt': 'héllo', 'b.txt': '' }))
  const r = spawnSync('python3', ['-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(z.read("a/x.txt").decode(),len(z.namelist()))', f], { encoding: 'utf8' })
  expect(r.stdout.trim()).toBe('héllo 2')
})

describe('storage regression checks', () => {
  test('import keeps draft timestamps for later conflict resolution', async () => {
    const { saveDraft, allDrafts, dropDraft } = await import('../src/engine/store.ts')
    await saveDraft('regression', 'before', 42)
    expect((await allDrafts()).regression).toEqual({ code: 'before', t: 42 })
    await dropDraft('regression')
    expect((await allDrafts()).regression).toBeUndefined()
  })
  test('damaged settings or a skills check cannot replace working progress', () => {
    for (const fields of [{ prefs: { intervals: [] } }, { diagnostic: { queue: [], index: 4 } }]) {
      const text = JSON.stringify({ app: 'project-alchemy', state: { ...blank(), ...fields } })
      expect(() => parseBackup(text)).toThrow(/damaged/)
    }
  })
})
