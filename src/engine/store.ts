import { changeBackup, profile } from './profile.ts'
import { CONTENT_VERSION, SCHEMA_VERSION } from './types.ts'
import { INTERVALS, reschedule, type Evidence, type Review } from './mastery.ts'

export const STATE_VERSION = 1
export interface LessonProgress { step: number; done?: number; seeds: Record<string, number>; help: Record<string, number>; passed: string[] }
export interface Diagnostic { index: number; queue: string[]; seeds: Record<string, number>; done?: number; skipped?: boolean }
export interface State {
  version: number; content: number; schema: number
  prefs: { minutes: number; interest: 'ml' | 'gfx' | 'both'; theme: 'auto' | 'dark' | 'light'; intervals: number[]; goal: number; streaks: boolean }
  onboarded: boolean
  diagnostic: Diagnostic | null
  lessons: Record<string, LessonProgress>
  evidence: Evidence[]
  reviews: Record<string, Review>
  xp: number
  days: string[]
  last?: string
  labs: Record<string, { done?: number; score?: number }>
  local: Record<string, number>
}
export const blank = (): State => ({
  version: STATE_VERSION, content: CONTENT_VERSION, schema: SCHEMA_VERSION,
  prefs: { minutes: 10, interest: 'both', theme: 'light', intervals: INTERVALS, goal: 4, streaks: true },
  onboarded: false, diagnostic: null, lessons: {}, evidence: [], reviews: {}, xp: 0, days: [], labs: {}, local: {},
})
export type Drafts = Record<string, { code: string; t: number }>
export interface Backup { app: 'project-alchemy'; version: number; exported: string; state: State; drafts: Drafts }

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open('project-alchemy', 1)
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('drafts') }
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error)
  })
}
let db: Promise<IDBDatabase> | null = null
async function tx<T>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await (db ??= open())
  return new Promise((res, rej) => { const t = d.transaction(store, mode), r = f(t.objectStore(store)); t.oncomplete = () => res(r.result); t.onerror = t.onabort = () => rej(t.error) })
}
export async function loadState(): Promise<State> { return migrate(profile ? profile.backup.state : await tx<State | undefined>('kv', 'readonly', s => s.get('state'))) }
export const saveState = async (s: State) => profile ? changeBackup(b => { b.state = s }) : tx('kv', 'readwrite', o => o.put(s, 'state'))
export async function saveDraft(id: string, code: string, t = Date.now()) {
  if (profile) return changeBackup(b => { b.drafts[id] = { code, t } })
  await tx('drafts', 'readwrite', o => o.put({ code, t }, id))
}
export const loadDraft = async (id: string) => profile ? profile.backup.drafts[id]?.code :
  (await tx<{ code: string } | undefined>('drafts', 'readonly', o => o.get(id)))?.code
export async function dropDraft(id: string) {
  if (profile) return changeBackup(b => { delete b.drafts[id] })
  await tx('drafts', 'readwrite', o => o.delete(id))
}
export async function allDrafts(): Promise<Drafts> {
  if (profile) return { ...profile.backup.drafts }
  const d = await (db ??= open())
  return new Promise((resolve, reject) => {
    const transaction = d.transaction('drafts'), store = transaction.objectStore('drafts')
    const keys = store.getAllKeys(), values = store.getAll()
    transaction.oncomplete = () => resolve(Object.fromEntries(keys.result.map((k, i) => [String(k), values.result[i]])))
    transaction.onabort = () => reject(transaction.error)
  })
}
/** Older saves gain new fields here. A save from a newer app is refused, never truncated. */
export function migrate(s: State | undefined): State {
  if (!s) return blank()
  if (s.version > STATE_VERSION) throw new Error('This progress was saved by a newer version of the app. Update the app before opening it.')
  const b = blank()
  return { ...b, ...s, version: STATE_VERSION, prefs: { ...b.prefs, ...s.prefs } }
}

export const localDay = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** Record one graded attempt: evidence, XP, activity day, review dates. XP never feeds the mastery model. */
export function record(s: State, e: Evidence, first: boolean): State {
  const reviews = { ...s.reviews }
  if (e.ok !== null && e.source !== 'diagnostic') for (const k of e.skills) {
    const r = reviews[k]
    if (!e.ok) { if (r) reviews[k] = reschedule(r, k, false, e.t, s.prefs.intervals, e.task) }
    else if (!r) reviews[k] = reschedule(undefined, k, true, e.t, s.prefs.intervals, e.task)
    else if (e.source === 'review' && e.help === 'none') reviews[k] = reschedule(r, k, true, e.t, s.prefs.intervals, e.task)
    else if (e.source === 'review') reviews[k] = { ...r, due: e.t + s.prefs.intervals[0] * 86_400_000, lastTask: e.task }
  }
  const gain = e.ok && first ? (e.help === 'none' ? 10 : 5) : 0
  const day = localDay(e.t)
  return { ...s, evidence: [...s.evidence, e], reviews, xp: s.xp + gain, days: s.days.includes(day) ? s.days : [...s.days, day] }
}

const isObj = (x: unknown): x is Record<string, any> => typeof x === 'object' && x !== null && !Array.isArray(x)
export function parseBackup(text: string): Backup {
  let b: any
  try { b = JSON.parse(text) } catch { throw new Error('This file is not valid JSON.') }
  if (!isObj(b) || b.app !== 'project-alchemy' || !isObj(b.state)) throw new Error('This is not a Project Alchemy export.')
  const s = b.state
  if (typeof s.version !== 'number' || s.version > STATE_VERSION) throw new Error('This export comes from a newer version of the app.')
  if (!Array.isArray(s.evidence) || !s.evidence.every((e: any) => isObj(e) && typeof e.id === 'string' && typeof e.t === 'number' && typeof e.task === 'string' && Array.isArray(e.skills) && e.skills.every((k: any) => typeof k === 'string') && (e.ok === null || typeof e.ok === 'boolean'))) throw new Error('The attempt history in this export is damaged.')
  if (!isObj(s.lessons) || !Object.values(s.lessons).every((l: any) => isObj(l) && typeof l.step === 'number' && Array.isArray(l.passed) && isObj(l.seeds) && isObj(l.help))) throw new Error('The lesson progress in this export is damaged.')
  if (!isObj(s.reviews) || !Object.values(s.reviews).every((r: any) => isObj(r) && Number.isFinite(r.due) && Number.isInteger(r.step))) throw new Error('The review dates in this export are damaged.')
  if (!Number.isFinite(s.xp) || !Array.isArray(s.days) || (s.prefs !== undefined && !isObj(s.prefs))) throw new Error('Some progress totals in this export are damaged.')
  if (s.prefs?.intervals !== undefined && (!Array.isArray(s.prefs.intervals) || !s.prefs.intervals.length ||
    !s.prefs.intervals.every((v: number) => Number.isInteger(v) && v > 0 && v <= 365))) throw Error('The review intervals are damaged.')
  if (s.diagnostic && (!Array.isArray(s.diagnostic.queue) || !Number.isInteger(s.diagnostic.index) ||
    s.diagnostic.index < 0 || s.diagnostic.index > s.diagnostic.queue.length || !isObj(s.diagnostic.seeds))) throw Error('The skills check is damaged.')
  const drafts = b.drafts ?? {}
  if (!isObj(drafts) || !Object.values(drafts).every((d: any) => isObj(d) && typeof d.code === 'string' && typeof d.t === 'number')) throw new Error('The code drafts in this export are damaged.')
  return { app: 'project-alchemy', version: b.version, exported: String(b.exported ?? ''), state: migrate(s as State), drafts }
}
export interface Conflict { id: string; what: 'draft' | 'lesson'; here: string; there: string }
/** Shows what differs before anything is written. */
export function conflicts(here: { state: State; drafts: Drafts }, b: Backup): Conflict[] {
  const out: Conflict[] = []
  for (const [id, d] of Object.entries(b.drafts)) { const mine = here.drafts[id]; if (mine && mine.code !== d.code) out.push({ id, what: 'draft', here: new Date(mine.t).toLocaleString(), there: new Date(d.t).toLocaleString() }) }
  for (const [id, l] of Object.entries(b.state.lessons)) {
    const mine = here.state.lessons[id]
    const say = (p: LessonProgress) => (p.done ? 'complete' : `step ${p.step + 1}`)
    if (mine && say(mine) !== say(l)) out.push({ id, what: 'lesson', here: say(mine), there: say(l) })
  }
  return out
}
/** Attempts are united, the furthest lesson progress wins, and the newer review date and draft win unless told otherwise. */
export function merge(here: { state: State; drafts: Drafts }, b: Backup, keep: 'newer' | 'here' | 'there' = 'newer'): { state: State; drafts: Drafts } {
  const a = here.state, c = b.state
  const seen = new Set(a.evidence.map(e => e.id))
  const evidence = [...a.evidence, ...c.evidence.filter(e => !seen.has(e.id))].sort((x, y) => x.t - y.t)
  const lessons = { ...c.lessons, ...a.lessons }
  for (const [id, l] of Object.entries(c.lessons)) { const m = a.lessons[id]; if (m && !m.done && (l.done || l.step > m.step)) lessons[id] = l }
  const reviews = { ...c.reviews, ...a.reviews }
  for (const [id, r] of Object.entries(c.reviews)) if (a.reviews[id] && r.due > a.reviews[id].due) reviews[id] = r
  const drafts = { ...b.drafts, ...here.drafts }
  for (const [id, d] of Object.entries(b.drafts)) { const m = here.drafts[id]; if (m && (keep === 'there' || (keep === 'newer' && d.t > m.t))) drafts[id] = d }
  return {
    drafts,
    state: { ...a, evidence, lessons, reviews, xp: Math.max(a.xp, c.xp), days: [...new Set([...a.days, ...c.days])].sort(), labs: { ...c.labs, ...a.labs }, local: { ...c.local, ...a.local }, onboarded: a.onboarded || c.onboarded, diagnostic: a.diagnostic?.done ? a.diagnostic : c.diagnostic ?? a.diagnostic },
  }
}
