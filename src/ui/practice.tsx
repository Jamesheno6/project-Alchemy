import { model } from './model.ts'
import { useMemo, useState } from 'preact/hooks'
import { SKILLS, skillName } from '../content/skills.ts'
import { TASKS, tasksFor } from '../content/index.ts'
import { BUILD_MODES, type Task } from '../engine/types.ts'
import type { Help } from '../engine/mastery.ts'
import type { State } from '../engine/store.ts'
import { Link, Panel, StatusMark } from './bits.tsx'
import { dueSkills } from './home.tsx'
import { get, useStore } from './state.ts'
import { SoloTask } from './task.tsx'

/** Prefers an unfamiliar setting, a different task from last time and a different form. */
export function reviewTask(s: State, skill: string): Task {
  const last = s.reviews[skill]?.lastTask, seen = new Set(s.evidence.map(e => e.task)), kind = last && TASKS.get(last)?.kind
  const score = (t: Task) => (t.id === last ? 100 : 0) + (seen.has(t.id) ? 5 : 0) + (t.transfer ? 0 : 3) + (t.kind === kind ? 2 : 0) + (BUILD_MODES.includes(t.mode) ? 0 : 1)
  return [...tasksFor(skill)].sort((a, b) => score(a) - score(b))[0]
}
function Session({ title, items, source, end }: { title: string; items: { skill: string; task: Task }[]; source: 'review' | 'challenge'; end: string }) {
  const [i, setI] = useState(0), [ok, setOk] = useState<Help | null>(null), [helps, setHelps] = useState<Help[]>([]), it = items[i]
  if (!it) return <div><h1>{title} complete</h1><p class="lead">{helps.filter(h => h === 'none').length} of {items.length} without help. {end}</p><div class="row"><Link to="" class="button primary">Back to the bench</Link><Link to="skills" class="button">See skills</Link></div></div>
  return <div class="diag"><h1>{title}</h1><progress value={i} max={items.length} aria-label="Progress" /><p class="where">{i + 1} of {items.length}: {skillName(it.skill)}</p>
    <SoloTask key={i} task={it.task} source={source} onPass={h => setOk(h)} />
    <div class="row">{ok !== null ? <button class="primary big" onClick={() => { setHelps([...helps, ok]); setOk(null); setI(i + 1); scrollTo(0, 0) }}>Next</button> : <button class="quiet" onClick={() => { setHelps([...helps, 'revealed']); setI(i + 1); scrollTo(0, 0) }}>Leave this for another time</button>}</div></div>
}
export function Review() {
  const items = useMemo(() => {
    const s = get(), cap = s.prefs.minutes <= 5 ? 2 : s.prefs.minutes <= 10 ? 4 : 7, out: { skill: string; task: Task }[] = []
    for (const r of dueSkills(s)) { if (out.length >= cap) break; if (out.some(o => o.task.skills.includes(r.skill))) continue; out.push({ skill: r.skill, task: reviewTask(s, r.skill) }) }
    return out
  }, [])
  if (!items.length) return <div><h1>Nothing is due</h1><Link to="practice" class="button">Practise anyway</Link></div>
  return <Session title="Review" items={items} source="review" end="Skills you recalled come back later. Missed ones return tomorrow." />
}
export function Challenge({ skill }: { skill: string }) {
  const items = useMemo(() => { const seen = new Set(get().evidence.map(e => e.task)), all = tasksFor(skill).sort((a, b) => +seen.has(a.id) - +seen.has(b.id)); const a = all.find(t => BUILD_MODES.includes(t.mode)), b = all.find(t => t !== a && (!a || t.kind !== a.kind)); return [a, b].filter((t): t is Task => !!t).map(task => ({ skill, task })) }, [skill])
  if (!items.length) return <div><h1>There is no such skill</h1><Link to="skills">See skills</Link></div>
  return <Session title="Challenge" items={items} source="challenge" end="Two unaided results on different tasks let the map skip lessons on this skill." />
}
export function Practice() {
  const s = useStore(), m = useMemo(() => model(s), [s]), due = dueSkills(s), now = Date.now()
  const weak = SKILLS.filter(k => ['gap', 'developing'].includes(m.get(k.id).status)), later = Object.values(s.reviews).filter(r => r.due > now).sort((a, b) => a.due - b.due)
  return <div><h1>Practice</h1>
    <Panel title="Due now">{due.length ? <><ul class="plain">{due.map(r => <li key={r.skill}>{skillName(r.skill)}</li>)}</ul><Link to="review" class="button primary">Start review</Link></> : <p>Nothing is due.</p>}</Panel>
    <Panel title="Needs another look">{weak.length ? <ul class="plain">{weak.map(k => <li key={k.id}><Link to={`challenge/${k.id}`}>{k.name}</Link> <StatusMark s={m.get(k.id).status} /></li>)}</ul> : <p>No open gaps. You can challenge any skill from the <Link to="skills">skills page</Link>.</p>}</Panel>
    {later.length > 0 && <Panel title="Coming up"><ul class="plain">{later.slice(0, 8).map(r => <li key={r.skill}>{skillName(r.skill)} <small>{new Date(r.due).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })}</small></li>)}</ul></Panel>}
    <Panel title="Skills check"><p>Retake it whenever you like. Older answers stay in your history.</p><Link to="settings" class="button">Open settings</Link></Panel></div>
}
