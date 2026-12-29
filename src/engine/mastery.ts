import { BUILD_MODES, type Lang, type Lesson, type Mode, type Skill } from './types.ts'

export type Help = 'none' | 'hint' | 'revealed'
export type Source = 'diagnostic' | 'lesson' | 'review' | 'challenge'
/** One graded attempt. ok = null means "I don't know": recorded, never counted against the learner. */
export interface Evidence {
  id: string; t: number; task: string; skills: string[]; lang: Lang; mode: Mode
  ok: boolean | null; help: Help; source: Source; seed: number; transfer?: boolean; misc?: string
}
export type Status = 'unknown' | 'gap' | 'developing' | 'provisional' | 'confirmed'
export const DAY = 86_400_000

export interface Standing { status: Status; indep: number; assisted: number; fails: number; built: boolean; best: Mode | null }
const RANK: Mode[] = ['read', 'trace', 'test', 'debug', 'write']

/**
 * provisional = two unaided successes on different tasks, at least one of them construction or repair.
 * confirmed   = provisional, plus an unaided review or transfer success on another day.
 */
export function standing(skill: string, ev: Evidence[]): Standing {
  const mine = ev.filter(e => e.skills.includes(skill) && e.ok !== null).sort((a, b) => a.t - b.t)
  const good = mine.filter(e => e.ok && e.help === 'none')
  const tasks = new Set(good.map(e => e.task))
  const built = good.some(e => BUILD_MODES.includes(e.mode))
  const fails = mine.filter(e => !e.ok).length
  const base = {
    indep: tasks.size, assisted: mine.filter(e => e.ok && e.help !== 'none').length, fails, built,
    best: good.reduce<Mode | null>((m, e) => (m === null || RANK.indexOf(e.mode) > RANK.indexOf(m) ? e.mode : m), null),
  }
  if (!mine.length) return { ...base, status: 'unknown' }
  const tail = mine.slice(-2)
  if (tail.every(e => !e.ok)) return { ...base, status: 'gap' }
  if (!mine.at(-1)!.ok) return { ...base, status: 'developing' }
  if (tasks.size >= 2 && built) {
    const first = good[0].t
    const later = good.some(e => (e.source === 'review' || e.transfer) && e.t - first >= DAY * 0.8 && good.some(o => o.task !== e.task))
    return { ...base, status: later ? 'confirmed' : 'provisional' }
  }
  return { ...base, status: 'developing' }
}
const solid = (s: Status) => s === 'provisional' || s === 'confirmed'

export class Model {
  readonly map = new Map<string, Standing>()
  readonly skills: Skill[]
  readonly done: Set<string>
  readonly lessons: Lesson[]
  constructor(skills: Skill[], lessons: Lesson[], ev: Evidence[], done: Iterable<string>) {
    this.skills = skills; this.lessons = lessons; this.done = new Set(done)
    for (const s of skills) this.map.set(s.id, standing(s.id, ev))
  }
  get(id: string): Standing { return this.map.get(id)! }
  /** An untested skill counts as covered when a skill built directly or indirectly on it is solid. */
  implied(id: string): boolean {
    if (this.get(id).status !== 'unknown') return false
    return this.skills.some(s => s.needs.includes(id) && (solid(this.get(s.id).status) || this.implied(s.id)))
  }
  /** Reading evidence on this skill, or on one built on it. Enough to skip reading lessons, never construction. */
  readable(id: string): boolean {
    if (this.get(id).status === 'gap') return false
    return this.get(id).indep >= 2 || this.skills.some(s => s.needs.includes(id) && this.readable(s.id))
  }
  solid(id: string): boolean { return solid(this.get(id).status) || this.implied(id) }
  taught(id: string): boolean { return this.lessons.some(l => this.done.has(l.id) && l.skills.includes(id)) }
  ready(l: Lesson): boolean { return !this.missing(l).length }
  missing(l: Lesson): string[] { return l.needs.filter(s => !(this.solid(s) || this.readable(s) || this.taught(s))) }
  /** Can the evidence replace this lesson? Reading evidence never skips a lesson that asks for construction. */
  covered(l: Lesson): boolean {
    if (this.done.has(l.id)) return true
    return l.skills.every(s => {
      const st = this.get(s)
      if (st.status === 'gap') return false
      return this.solid(s) || (!BUILD_MODES.includes(l.mode) && this.readable(s))
    })
  }
}

export interface Pick { lesson: Lesson; why: string }
const LANG: Record<Lang, string> = { python: 'Python', rust: 'Rust', arm: 'AArch64', concept: 'the underlying idea', prompt: 'directing a model' }

/** Next ready lesson, with reasons, then alternatives that differ in language or domain. */
export function recommend(m: Model, names: (id: string) => string, prefer: 'ml' | 'gfx' | 'both', from?: string): Pick[] {
  const open = m.lessons.filter(l => !m.done.has(l.id) && !m.covered(l) && m.ready(l))
  const last = m.lessons.find(l => l.id === from)
  const score = (l: Lesson) => {
    let s = m.lessons.indexOf(l)
    if (l.lang === 'concept' && l.skills.some(k => m.get(k).status === 'gap')) s -= 100 // fix an idea before its syntax
    if (last && l.chapter === last.chapter && l.lang === last.lang) s -= 4 // finish the language block first
    if (prefer !== 'both' && l.domain === prefer) s -= 1.5
    return s
  }
  open.sort((a, b) => score(a) - score(b))
  const why = (l: Lesson): string => {
    const gap = l.skills.find(k => m.get(k).status === 'gap')
    if (gap) return `Your recent answers show a gap in ${names(gap)}. This lesson works on it directly.`
    const read = l.skills.find(k => m.get(k).indep > 0 && !m.get(k).built)
    if (read && BUILD_MODES.includes(l.mode)) return `You can follow ${names(read)}, but you have not built or repaired it unaided yet. This lesson asks you to.`
    const dev = l.skills.find(k => m.get(k).status === 'developing')
    if (dev) return `You have some evidence for ${names(dev)}. One more unaided result will settle it.`
    if (last && last.lang === l.lang && last.chapter === l.chapter) return `It continues the ${LANG[l.lang]} block you started.`
    const base = l.needs.find(k => m.solid(k) || m.taught(k))
    return base ? `It builds on ${names(base)}, which you have covered, and opens ${names(l.skills[0])}.` : `It is the first step into ${names(l.skills[0])}.`
  }
  const out: Pick[] = []
  for (const l of open) if (!out.length || !out.some(p => p.lesson.lang === l.lang)) { out.push({ lesson: l, why: why(l) }); if (out.length === 3) break }
  return out
}

export const INTERVALS = [1, 3, 7, 14, 30]
export interface Review { skill: string; step: number; due: number; lastTask?: string }
/** A success moves one step out. A lapse returns the skill to the shortest interval. */
export function reschedule(r: Review | undefined, skill: string, ok: boolean, now: number, intervals = INTERVALS, task?: string): Review {
  const step = !r ? 0 : ok ? Math.min(r.step + 1, intervals.length - 1) : 0
  return { skill, step, due: now + intervals[step] * DAY, lastTask: task }
}
