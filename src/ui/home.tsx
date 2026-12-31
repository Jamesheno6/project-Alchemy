import { Wave } from './welcome.tsx'
import { model } from './model.ts'
import { useMemo } from 'preact/hooks'
import { CHAPTERS, PLANNED, SKILLS, skillName } from '../content/skills.ts'
import { LESSONS, lessonById } from '../content/index.ts'
import { recommend } from '../engine/mastery.ts'
import { localDay, type State } from '../engine/store.ts'
import { LangTag, Link, Panel, StatusMark, langName } from './bits.tsx'
import { useStore } from './state.ts'
import { Workbook, workbooks } from './workbook.tsx'
export const dueSkills = (s: State, now = Date.now()) => Object.values(s.reviews).filter(r => r.due <= now && SKILLS.some(k => k.id === r.skill)).sort((a, b) => a.due - b.due)
export const nextPicks = (s: State) => recommend(model(s), skillName, s.prefs.interest, s.last)
const PROJECT = (ch: number) => (ch === 7 ? 'both capstones, through numbers they can trust' : ch === 6 ? 'both capstones, through the kernel they share' : ch >= 4 ? 'the software renderer, through its vertex data' : 'both capstones, through the basics they share')
export function streak(days: string[]): number { let n = 0; const d = new Date(); if (!days.includes(localDay(+d))) d.setDate(d.getDate() - 1); while (days.includes(localDay(+d))) { n++; d.setDate(d.getDate() - 1) } return n }
function week(days: string[]) { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return { label: 'MTWTFSS'[i], name: x.toLocaleDateString('en-AU', { weekday: 'long' }), on: days.includes(localDay(+x)) } }) }

export function Home() {
  const s = useStore(), picks = useMemo(() => nextPicks(s), [s]), due = dueSkills(s), w = week(s.days), first = picks[0]
  const inFlight = s.last && s.lessons[s.last] && !s.lessons[s.last].done ? lessonById(s.last) : undefined
  const main = inFlight ?? first?.lesson
  return <div class="home">
    {main ? <section class="continue"><p class="where"><LangTag lang={main.lang} /> Chapter {main.chapter}: {CHAPTERS[main.chapter - 1].title}</p><h1>{main.title}</h1>
      <p class="lead">{main.objective}</p><p>{inFlight ? 'You are part-way through this lesson. Your place and code are saved.' : first.why}</p>
      <div class="row"><Link to={`lesson/${main.id}`} class="button primary big">Continue</Link><span class="fine">About {main.minutes} minutes</span></div>
      <p class="fine">Works towards {PROJECT(main.chapter)}.</p><Wave /></section>
      : <section class="continue"><h1>Every written lesson is covered</h1><p class="lead">Chapters 8 to 16 are planned and not written yet. Reviews will keep what you have fresh.</p><Link to="practice" class="button primary big">Practise</Link></section>}
    <div class="side">
      <section class="progress"><h2>Course progress</h2>
        <progress aria-label="Lessons complete" max={LESSONS.length} value={LESSONS.filter(l => s.lessons[l.id]?.done).length} />
        <small>{LESSONS.filter(l => s.lessons[l.id]?.done).length} of {LESSONS.length} lessons complete</small>
      </section>
      <Panel title="Review">{due.length ? <><p>{skillName(due[0].skill)} is due{due.length > 1 ? `, with ${due.length - 1} more after it` : ''}.</p><Link to="review" class="button">Start review</Link></> : <p>Nothing is due. A skill comes back {s.prefs.intervals[0]} day{s.prefs.intervals[0] > 1 ? 's' : ''} after you first show it.</p>}</Panel>
      <Panel title="This week"><ol class="week" aria-label="Days with practice">{w.map((d, i) => <li key={i} class={d.on ? 'on' : ''}><span aria-hidden="true">{d.label}</span><span class="sr">{d.name}: {d.on ? 'practised' : 'no practice'}</span></li>)}</ol><p>{w.filter(d => d.on).length} of {s.prefs.goal} days{s.prefs.streaks && streak(s.days) > 1 ? `. ${streak(s.days)} in a row` : ''}. {s.xp} XP.</p><p class="fine">XP counts effort. It never affects what you are shown to know.</p></Panel>
      {picks.length > 1 && <Panel title="Or choose"><ul class="plain">{picks.filter(p => p.lesson.id !== main?.id).map(p => <li key={p.lesson.id}><Link to={`lesson/${p.lesson.id}`}><LangTag lang={p.lesson.lang} /> {p.lesson.title}</Link><p class="fine">{p.why}</p></li>)}</ul></Panel>}
    </div></div>
}
export function MapView() {
  const s = useStore(), m = useMemo(() => model(s), [s]), next = nextPicks(s)[0]?.lesson.id
  return <div class="map"><h1>The journey</h1><p class="lead">{LESSONS.length} lessons are written and playable. {PLANNED.length} more are planned, and are marked that way.</p>
    <ol>{CHAPTERS.map(c => { const ls = LESSONS.filter(l => l.chapter === c.n), ps = PLANNED.filter(l => l.chapter === c.n), done = ls.filter(l => m.done.has(l.id)).length
      return <li key={c.n} class={ls.length ? '' : 'planned'}><details open={ls.some(l => l.id === next)}><summary><span class="num">{String(c.n).padStart(2, '0')}</span><span><strong>{c.title}</strong><small>{c.outcome}</small></span><span class="count">{ls.length ? `${done} of ${ls.length}` : 'Planned'}</span></summary>
        {c.needs.length > 0 && <p class="fine">Builds on chapter{c.needs.length > 1 ? 's' : ''} {c.needs.join(', ')}.</p>}
        <ul class="plain">{ls.map(l => { const d = m.done.has(l.id), cov = !d && m.covered(l), ready = m.ready(l); return <li key={l.id}><Link to={`lesson/${l.id}`} class={l.id === next ? 'next' : ''}><LangTag lang={l.lang} /> <span>{l.title}</span> <small>{d ? '✓ done' : l.id === next ? 'next' : cov ? 'covered by your answers' : ready ? `${l.minutes} min` : 'earlier skills missing'}</small></Link></li> })}
          {ps.map(l => <li key={l.id} class="off"><LangTag lang={l.lang} /> <span>{l.title}</span> <small>planned</small></li>)}</ul></details></li> })}</ol></div>
}
export function Skills() {
  const s = useStore(), m = useMemo(() => model(s), [s]), rows = ['value', 'bounds', 'loop', 'address', 'func', 'dot', 'float'], cols = ['concept', 'python', 'rust', 'arm'] as const
  const names: Record<string, string> = { value: 'Values and types', bounds: 'Comparisons and bounds', loop: 'Loops and totals', address: 'Indexing and addresses', func: 'Functions and contracts', dot: 'Dot products', float: 'Floating point' }
  const mark = (id: string) => (m.implied(id) ? 'implied' : m.get(id).status) as any
  const detail = (id: string) => { const x = m.get(id); return [x.indep && `${x.indep} unaided`, x.assisted && `${x.assisted} with help`, x.fails && `${x.fails} missed`, x.indep && !x.built && 'reading only'].filter(Boolean).join(', ') }
  return <div><h1>What you have shown</h1><p class="lead">Each idea is tracked apart from your ability to use it in each language. Prompting is tracked separately again.</p>
    <div class="skillgrid" role="table" aria-label="Skills by language"><div role="row" class="hd"><span role="columnheader">Idea</span>{cols.map(c => <span role="columnheader" key={c}>{c === 'concept' ? 'The idea itself' : langName(c)}</span>)}</div>
      {rows.map(r => <div role="row" key={r}><span role="rowheader">{names[r]}</span>{cols.map(c => { const id = `${r}.${c}`; return <span role="cell" key={c}><small class="col">{c === 'concept' ? 'Idea' : langName(c)}</small><StatusMark s={mark(id)} /><small>{detail(id)}</small><Link to={`challenge/${id}`}>Challenge<span class="sr"> {skillName(id)}</span></Link></span> })}</div>)}</div>
    <Panel title="Working with a model"><ul class="plain">{SKILLS.filter(k => k.concept === 'prompt').map(k => <li key={k.id}>{k.name[0].toUpperCase() + k.name.slice(1)}: <StatusMark s={mark(k.id)} /> <small>{detail(k.id)}</small> <Link to={`challenge/${k.id}`}>Challenge</Link></li>)}</ul></Panel>
    <Panel title="How this is decided"><ul><li><strong>Shown twice</strong>: two different tasks solved without help, at least one of them written or repaired.</li><li><strong>Confirmed later</strong>: the above, plus an unaided review or new situation on another day.</li><li><strong>Needs work</strong>: the last two attempts missed.</li><li>Answers after a hint or a worked solution are kept apart and do not count towards either.</li><li>"I don't know" is recorded as not tested.</li></ul></Panel></div>
}
export function Projects() {
  const s = useStore()
  return <div><h1>Projects</h1><p class="lead">The chapters lead to two capstones. Neither is built yet. What you can do now is the Cargo workbook, which runs on your own computer.</p>
    <Panel title="Rust workbook"><p>Six small crates with real tests. Your compiler does the checking, so any correct solution passes.</p><div class="books">{workbooks.map(w => <Workbook key={w} id={w} />)}</div></Panel>
    <div class="caps">
      <Panel title="Capstone: a small classifier"><p class="flag">Planned, after chapter 10</p><p>Train on synthetic data in Python, export the weights, and reproduce the predictions in Rust. Then trace one AArch64 inner loop.</p><p>Ready now: the dot product in all three languages (chapter 6), and argmax (chapter 3).</p></Panel>
      <Panel title="Capstone: a software renderer"><p class="flag">Planned, after chapter 12</p><p>Go from a wireframe cube to a lit, depth-tested scene, with a deliberate bug to find.</p><p>Ready now: vertex strides (chapter 4), and clamped diffuse lighting (chapter 6).</p></Panel>
      <Panel title="Optional: a learned light"><p class="flag">Planned, after both capstones</p><p>Train a tiny model to imitate a shading formula, then decide with evidence whether it is worth it. Keeping the formula can be the right answer.</p></Panel>
    </div>{Object.keys(s.local).length > 0 && <p class="fine">Workbook results are self-reported. The app cannot see your computer.</p>}</div>
}
