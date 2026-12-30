import { useMemo, useState } from 'preact/hooks'
import { TASKS } from '../content/index.ts'
import { FIRST, followupWhy, followups, langOf, report, resultsOf } from '../engine/placement.ts'
import { freshSeed } from '../engine/rng.ts'
import { LangTag, Link, Panel, Radio, langName } from './bits.tsx'
import { get, go, update, useStore } from './state.ts'
import { TaskRunner } from './task.tsx'
const MIN = [5, 10, 20], INT = ['ml', 'gfx', 'both'] as const
export function Welcome() {
  const [m, setM] = useState(1), [i, setI] = useState(2)
  const start = (skip: boolean) => { update(s => ({ ...s, prefs: { ...s.prefs, minutes: MIN[m], interest: INT[i] }, onboarded: skip, diagnostic: skip ? { index: 0, queue: [], seeds: {}, skipped: true } : s.diagnostic ?? { index: 0, queue: FIRST, seeds: Object.fromEntries(FIRST.map(f => [f, freshSeed()])) } })); go(skip ? '' : 'diagnostic') }
  const s = useStore(), resume = s.diagnostic && !s.diagnostic.done && s.diagnostic.index > 0
  return <div class="welcome"><h1>Project Alchemy</h1><p class="tagline">The Journey to Mastery</p>
    <p class="lead">Learn to compute one thing three ways: in Python to say what it is, in Rust to control the data, and in AArch64 to see what the processor does. The work leads to machine learning and 3D graphics.</p>
    <div class="ledger" aria-hidden="true"><div><b>Python</b><code>total += x * y</code></div><div><b>Rust</b><code>total += i64::from(*x) * i64::from(*y);</code></div><div><b>AArch64</b><code>smaddl x3, w4, w5, x3</code></div></div>
    <fieldset><legend>How long is a usual session?</legend><Radio name="minutes" options={['5 minutes', '10 minutes', '20 minutes']} value={m} onPick={setM} /></fieldset>
    <fieldset><legend>Which examples do you prefer?</legend><Radio name="interest" options={['Machine learning', '3D graphics', 'Both']} value={i} onPick={setI} /></fieldset>
    <div class="row"><button class="primary big" onClick={() => start(false)}>{resume ? 'Resume the skills check' : 'Check my skills'}</button><button onClick={() => start(true)}>Start from foundations</button></div>
    <p class="fine">The check is nine short questions, three per language, then up to six more. It is not timed, and you can stop and come back. No account is needed. Everything stays on this device.</p></div>
}
export function Diagnostic() {
  const s = useStore(), d = s.diagnostic
  if (!d || d.skipped && !d.queue.length) return <div><h1>Skills check</h1><button class="primary" onClick={() => update(s => ({ ...s, diagnostic: { index: 0, queue: FIRST, seeds: Object.fromEntries(FIRST.map(f => [f, freshSeed()])) } }))}>Start</button></div>
  if (d.done) return <Placement />
  const id = d.queue[d.index], t = TASKS.get(id)!, why = followupWhy(id), lang = langOf(t.skills)
  const next = () => {
    const cur = get().diagnostic!
    let queue = cur.queue, seeds = cur.seeds; const index = cur.index + 1
    if (index === FIRST.length && queue.length === FIRST.length) { const f = followups(resultsOf(get().evidence)); queue = [...queue, ...f]; seeds = { ...seeds, ...Object.fromEntries(f.map(x => [x, freshSeed()])) } }
    const done = index >= queue.length
    update(s => ({ ...s, onboarded: s.onboarded || done, diagnostic: { ...cur, queue, seeds, index, ...(done ? { done: Date.now() } : {}) } }))
    scrollTo(0, 0); if (done) go('placement')
  }
  return <div class="diag"><p class="where"><LangTag lang={lang} /> {lang === 'concept' ? 'The idea behind the code' : langName(lang)}</p><h1>Question {d.index + 1}{d.index < FIRST.length ? ` of ${FIRST.length}` : `, follow-up ${d.index + 1 - FIRST.length} of ${d.queue.length - FIRST.length}`}</h1>
    <progress value={d.index} max={d.queue.length} aria-label="Progress" />{why && <p>{why}</p>}
    <TaskRunner key={id} task={t} source="diagnostic" seed={d.seeds[id]} quiet onAnswer={next} />
    <p class="fine">You will not see right or wrong until the end. Guessing makes the result less useful than saying you don't know.</p></div>
}
export function Placement() {
  const s = useStore(), done = Object.entries(s.lessons).filter(([, l]) => l.done).map(([k]) => k)
  const r = useMemo(() => report(s.evidence, done, s.prefs.interest), [s])
  const p = r.picks[0]
  return <div><h1>Where you stand</h1><p class="lead">This comes from a handful of answers, so treat it as a starting point. The app will keep adjusting it.</p>
    <div class="caps">{r.langs.map(l => <Panel key={l.lang} title={l.name}>{l.can.map(c => <p key={c}>{c}</p>)}{!l.can.length && l.tested && <p>Nothing shown without help yet.</p>}<p class="fine">{l.next}</p></Panel>)}</div>
    {r.slips.length > 0 && <Panel title="Worth watching"><ul>{r.slips.map(x => <li key={x}>{x}</li>)}</ul></Panel>}
    {p && <section class="continue"><p class="where"><LangTag lang={p.lesson.lang} /> Next</p><h2>{p.lesson.title}</h2><p>{p.why}</p><div class="row"><Link to={`lesson/${p.lesson.id}`} class="button primary big">Start</Link><Link to="map" class="button">See the whole map</Link></div></section>}
    {r.picks.length > 1 && <Panel title="Or start here"><ul class="plain">{r.picks.slice(1).map(x => <li key={x.lesson.id}><Link to={`lesson/${x.lesson.id}`}><LangTag lang={x.lesson.lang} /> {x.lesson.title}</Link><p class="fine">{x.why}</p></li>)}</ul></Panel>}</div>
}
