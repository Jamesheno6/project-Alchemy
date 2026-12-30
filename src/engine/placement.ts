import { FOLLOWUPS, MAX_FOLLOWUPS, MISCONCEPTIONS, PROBES } from '../content/diagnostic.ts'
import { SKILLS, skillName } from '../content/skills.ts'
import { LESSONS } from '../content/index.ts'
import { standing, Model, recommend, type Evidence, type Pick } from './mastery.ts'
import type { Lang } from './types.ts'

export const FIRST = PROBES.map(p => p.task.id)
/** Chooses follow-ups once the nine shared probes are answered. */
export function followups(results: Record<string, boolean | null | undefined>): string[] {
  return FOLLOWUPS.filter(f => f.when!(results)).slice(0, MAX_FOLLOWUPS).map(f => f.task.id)
}
export const followupWhy = (id: string) => FOLLOWUPS.find(f => f.task.id === id)?.why
export const resultsOf = (ev: Evidence[]) => Object.fromEntries(ev.filter(e => e.source === 'diagnostic').map(e => [e.task, e.ok]))

export interface LangReport { lang: Lang; name: string; can: string[]; next: string; tested: boolean }
export interface Report { langs: LangReport[]; slips: string[]; picks: Pick[] }
const NAMES: [Lang, string][] = [['python', 'Python'], ['rust', 'Rust'], ['arm', 'AArch64']]
const TOPIC: Record<string, string> = { value: 'values', bounds: 'comparisons', loop: 'loops', address: 'indexing', func: 'functions', dot: 'dot products', float: 'floating point' }
const and = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} and ${x.at(-1)}`)

/** Says what was shown, not a score. Nine answers cannot support a percentage. */
export function report(ev: Evidence[], done: string[], interest: 'ml' | 'gfx' | 'both'): Report {
  const model = new Model(SKILLS, LESSONS, ev, done)
  const langs = NAMES.map(([lang, name]): LangReport => {
    const mine = SKILLS.filter(s => s.lang === lang).map(s => ({ s, st: standing(s.id, ev) }))
    const built = mine.filter(m => m.st.built).map(m => TOPIC[m.s.concept])
    const read = mine.filter(m => m.st.indep && !m.st.built).map(m => TOPIC[m.s.concept])
    const miss = mine.filter(m => m.st.fails && !m.st.indep).map(m => TOPIC[m.s.concept])
    const wrote = ev.some(e => e.lang === lang && e.ok && e.mode === 'write')
    const can: string[] = []
    if (built.length) can.push(`You can ${wrote ? 'write' : 'repair'} ${name} code that uses ${and(built)}.`)
    if (read.length) can.push(`You can follow ${name} ${and(read)}. Building that code yourself is not shown yet.`)
    const tested = ev.some(e => e.lang === lang && e.ok !== null)
    return { lang, name, can, tested, next: miss.length ? `To work on: ${and(miss)}.` : tested ? 'No clear gap in what was asked.' : 'Not tested, so nothing is assumed.' }
  })
  const count = new Map<string, number>()
  for (const e of ev) if (e.misc && !e.ok) count.set(e.misc, (count.get(e.misc) ?? 0) + 1)
  const slips = [...count].map(([k, n]) => `You ${MISCONCEPTIONS[k] ?? k}${n === 1 ? ' once' : n === 2 ? ' twice' : ` ${n} times`}.`)
  return { langs, slips, picks: recommend(model, skillName, interest) }
}
export const langOf = (skills: string[]): Lang => {
  const l = skills.map(s => SKILLS.find(k => k.id === s)!.lang)
  return l.find(x => x !== 'concept') ?? 'concept'
}
