import { model } from './model.ts'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { CHAPTERS, skillName } from '../content/skills.ts'
import { LESSONS, lessonById, tasksFor } from '../content/index.ts'
import { ROSETTA } from '../content/rosetta.ts'
import { freshSeed } from '../engine/rng.ts'
import type { LessonProgress } from '../engine/store.ts'
import type { Bridge, Lang, Lesson } from '../engine/types.ts'
import { CodeBlock, LangTag, Link, Md, Panel, StatusMark, langName } from './bits.tsx'
import { update, useStore } from './state.ts'
import { nextPicks } from './home.tsx'
import { SoloTask, TaskRunner } from './task.tsx'
import { Workbook } from './workbook.tsx'
const blankP = (): LessonProgress => ({ step: 0, seeds: {}, help: {}, passed: [] })
const patch = (id: string, f: (p: LessonProgress) => LessonProgress) => update(s => ({ ...s, last: id, lessons: { ...s.lessons, [id]: f(s.lessons[id] ?? blankP()) } }))

function BridgeCard({ b }: { b: Bridge }) {
  const [open, set] = useState(false)
  return <aside class="bridge"><h2>Switching language</h2><dl><dt>Already known</dt><dd><Md text={b.known} /></dd><dt>What changes</dt><dd><Md text={b.changes} /></dd><dt>Predict</dt><dd><Md text={b.predict} />{open ? <Md text={b.answer} class="answer-text" /> : <button onClick={() => set(true)}>I have an answer. Show me</button>}</dd></dl></aside>
}
function Versions({ ch, langs }: { ch: number; langs: ('python' | 'rust' | 'arm')[] }) { const r = ROSETTA[ch]; return <div class="versions"><h2>{r.title}</h2>{langs.map(l => <div key={l}><h3>{langName(l)}</h3><CodeBlock code={{ lang: l, src: r[l] }} /></div>)}{langs.includes('arm') && <p class="fine">The AArch64 is hand-written for teaching. It is not compiler output.</p>}</div> }

/** Drag or use the arrow keys to share the width between the two panes. */
function Split({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const lim = (n: number) => Math.min(65, Math.max(30, n))
  return <div class="split" role="separator" aria-orientation="vertical" aria-label="Resize panes" aria-valuenow={Math.round(value)} aria-valuemin={30} aria-valuemax={65} tabIndex={0}
    onKeyDown={e => { const d = e.key === 'ArrowLeft' ? -3 : e.key === 'ArrowRight' ? 3 : 0; if (d) { e.preventDefault(); onChange(lim(value + d)) } }}
    onPointerDown={e => { const el = e.currentTarget, box = el.parentElement!.getBoundingClientRect(); el.setPointerCapture(e.pointerId); const mv = (x: PointerEvent) => onChange(lim(((x.clientX - box.left) / box.width) * 100)); el.addEventListener('pointermove', mv); el.addEventListener('pointerup', () => el.removeEventListener('pointermove', mv), { once: true }) }} />
}
export function LessonView({ id }: { id: string }) {
  const s = useStore(), l = lessonById(id)
  const [tab, setTab] = useState<'learn' | 'work' | 'pin'>('learn'), [pin, setPin] = useState(false), [w, setW] = useState(44), scroll = useRef<Record<string, number>>({})
  useEffect(() => { if (l) patch(l.id, p => ({ ...p, seeds: { ...Object.fromEntries(l.tasks.map(t => [t.id, freshSeed()])), ...p.seeds } })) }, [id])
  const m = useMemo(() => model(s), [s])
  if (!l) return <div><h1>There is no such lesson</h1><Link to="map">Open the map</Link></div>
  const p = s.lessons[l.id] ?? blankP(), t = l.tasks[p.step], missing = m.missing(l)
  // Only languages met earlier in this chapter can be pinned, so a pinned version never gives the current answer away.
  const seen = [...new Set(LESSONS.filter(x => x.chapter === l.chapter && x.id < l.id).map(x => x.lang))].filter((x): x is 'python' | 'rust' | 'arm' => ['python', 'rust', 'arm'].includes(x) && x !== l.lang)
  const show = (x: typeof tab) => { scroll.current[tab] = scrollY; setTab(x); requestAnimationFrame(() => scrollTo(0, scroll.current[x] ?? 0)) }
  if (p.done && p.step >= l.tasks.length) return <Finish l={l} p={p} />
  const isPassed = t && p.passed.includes(t.id)
  const advance = () => { patch(l.id, p => ({ ...p, step: p.step + 1, ...(p.step + 1 >= l.tasks.length ? { done: p.done ?? Date.now() } : {}) })); scroll.current.work = 0; scrollTo(0, 0) }
  return <div class="lesson">
    <header><p class="where"><LangTag lang={l.lang} /> Chapter {l.chapter}: {CHAPTERS[l.chapter - 1].title}</p><h1>{l.title}</h1><p class="lead">{l.objective}</p>
      <ol class="steps" aria-label="Tasks in this lesson">{l.tasks.map((x, i) => <li key={x.id} class={p.passed.includes(x.id) ? 'ok' : i === p.step ? 'now' : ''}><span class="sr">Task {i + 1}: {p.passed.includes(x.id) ? 'done' : i === p.step ? 'current' : 'to do'}</span></li>)}</ol>
      {missing.length > 0 && <p class="note">This leans on skills you have not shown yet: {missing.map((x, i) => <>{i > 0 && ", "}<Link key={x} to={`challenge/${x}`}>{skillName(x)}</Link></>)}. You can still try it.</p>}</header>
    <div class="tabs" role="tablist" aria-label="Lesson panes">{([['learn', 'Learn'], ['work', 'Work'], ...(pin ? [['pin', 'Pinned']] : [])] as [typeof tab, string][]).map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => show(k)}>{n}</button>)}</div>
    <div class="panes" style={{ '--w': w + '%' }}>
      <div class={'pane learn' + (tab !== 'work' ? ' on' : '')}>
        <div class={'sub' + (tab !== 'pin' ? ' on' : '')}>{l.bridge && <BridgeCard b={l.bridge} />}<Md text={l.teach} />{l.more && <details><summary>Go deeper</summary><Md text={l.more} /></details>}</div>
        {seen.length > 0 && <button class="pinbtn" aria-pressed={pin} onClick={() => { setPin(!pin); if (tab === 'pin') show('learn') }}>{pin ? 'Unpin' : 'Pin'} the {seen.map(langName).join(' and ')} version</button>}
        {pin && <div class={'sub pinned' + (tab === 'pin' ? ' on' : '')}><Versions ch={l.chapter} langs={seen} /></div>}
        {tab === 'learn' && <button class="primary only-small" onClick={() => show('work')}>Go to the task</button>}
      </div>
      <Split value={w} onChange={setW} />
      <div class={'pane work' + (tab === 'work' ? ' on' : '')}><h2>Task {p.step + 1} of {l.tasks.length}</h2>
        {t && p.seeds[t.id] !== undefined && <TaskRunner key={t.id} task={t} source="lesson" seed={p.seeds[t.id]} help={p.help[t.id] ?? 0} passed={isPassed}
          onSeed={x => patch(l.id, p => ({ ...p, seeds: { ...p.seeds, [t.id]: x } }))} onHelp={x => patch(l.id, p => ({ ...p, help: { ...p.help, [t.id]: x } }))}
          onPass={() => patch(l.id, p => ({ ...p, passed: p.passed.includes(t.id) ? p.passed : [...p.passed, t.id] }))} />}
        {isPassed && <button class="primary big nextbtn" onClick={advance}>{p.step + 1 < l.tasks.length ? 'Next task' : 'Finish lesson'}</button>}</div>
    </div></div>
}
function Finish({ l, p }: { l: Lesson; p: LessonProgress }) {
  const s = useStore(), m = useMemo(() => model(s), [s]), next = nextPicks(s)[0], [all, setAll] = useState(false), [extra, setExtra] = useState<string | null>(null), [n, setN] = useState(0)
  const mine = s.evidence.filter(e => l.tasks.some(t => t.id === e.task) && e.ok), solo = new Set(mine.filter(e => e.help === 'none').map(e => e.task)).size
  const more = l.skills.flatMap(tasksFor).filter(t => !l.tasks.some(x => x.id === t.id))
  const again = () => { patch(l.id, () => ({ ...blankP(), done: p.done, passed: [], seeds: Object.fromEntries(l.tasks.map(t => [t.id, freshSeed()])) })); scrollTo(0, 0) }
  return <div class="finish"><p class="where"><LangTag lang={l.lang} /> Lesson complete</p><h1>{l.title}</h1><p class="lead">You now have: {l.evidence[0].toLowerCase() + l.evidence.slice(1)}</p>
    <p>{solo} of {l.tasks.length} tasks solved without help.</p>
    <Panel title="Skills touched"><ul class="plain">{l.skills.map(k => <li key={k}>{skillName(k)[0].toUpperCase() + skillName(k).slice(1)}: <StatusMark s={m.get(k).status} /></li>)}</ul></Panel>
    {next && <section class="continue"><h2>Next: {next.lesson.title}</h2><p>{next.why}</p><div class="row"><Link to={`lesson/${next.lesson.id}`} class="button primary big">Continue</Link>{more.length > 0 && <button onClick={() => { setExtra(more[n % more.length].id); setN(n + 1) }}>More {l.lang === 'concept' ? 'practice' : langName(l.lang as Lang) + ' practice'} first</button>}</div></section>}
    {extra && <Panel title="Extra practice"><SoloTask key={extra} task={more.find(t => t.id === extra)!} source="challenge" onPass={() => {}} />{more.length > 1 && <button onClick={() => { setExtra(more[n % more.length].id); setN(n + 1) }}>Another one</button>}</Panel>}
    <div class="row"><button onClick={() => setAll(!all)} aria-expanded={all}>{all ? 'Hide' : 'Show'} all three versions side by side</button><button onClick={again}>Redo with fresh data</button><Link to="map" class="button">Map</Link></div>
    {all && <Versions ch={l.chapter} langs={['python', 'rust', 'arm']} />}
    {l.workbook && <Panel title="On your computer (optional)"><Workbook id={l.workbook} /></Panel>}</div>
}
