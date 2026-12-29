import harness from './py-harness.py?raw'
import type { PyCase, PythonTask } from './types.ts'
import type { Verdict } from './grade.ts'

export type PyState = 'idle' | 'loading' | 'ready' | 'failed'
interface Raw { stage: string; message: string; line: number | null; stdout: string; technique: { ok: boolean; used: string[]; why: string } | null; results: { input: string; expected: string; actual: string; ok: boolean; error: string | null; line: number | null }[] }
export interface PyVerdict extends Verdict { stdout?: string; technique?: Raw['technique']; infra?: boolean }

/** Python in a dedicated worker. A run that overruns its limit kills the worker, and a new one starts. */
class PythonRuntime {
  state: PyState = 'idle'
  error = ''
  private worker: Worker | null = null
  private booting: Promise<void> | null = null
  private seq = 0
  private live: ((why: string) => void) | null = null
  private subs = new Set<() => void>()
  subscribe(f: () => void) { this.subs.add(f); return () => { this.subs.delete(f) } }
  private set(s: PyState, error = '') { this.state = s; this.error = error; this.subs.forEach(f => f()) }

  load(): Promise<void> {
    if (this.booting) return this.booting
    this.set('loading')
    const w = (this.worker = new Worker(import.meta.env.BASE_URL + 'py-worker.js', { type: 'module' }))
    this.booting = new Promise<void>((res, rej) => {
      const fail = (m: string) => { w.terminate(); this.booting = null; this.worker = null; this.set('failed', m); rej(new Error(m)) }
      w.onerror = e => fail(e.message || 'The Python worker could not start.')
      w.onmessage = e => { if (e.data.type === 'ready') { this.set('ready'); res() } else if (e.data.type === 'error') fail(e.data.message) }
      w.postMessage({ type: 'boot', harness })
    })
    this.booting.catch(() => {})
    return this.booting
  }
  private kill() { this.worker?.terminate(); this.worker = null; this.booting = null; this.set('idle') }
  /** Stop the current run on request. */
  cancel() { this.live?.('Stopped.') }

  async run(payload: object, limit = 6000): Promise<Raw> {
    await this.load()
    const w = this.worker!, id = ++this.seq
    return new Promise<Raw>((res, rej) => {
      const end = (why: string) => { clearTimeout(timer); this.live = null; this.kill(); void this.load(); rej(new Error(why)) }
      const timer = setTimeout(() => end(`Stopped after ${limit / 1000} seconds. A loop probably never ends. Python has been restarted and your code is still here.`), limit)
      this.live = end
      w.onmessage = e => { if (e.data.id !== id) return; clearTimeout(timer); this.live = null; if (e.data.type === 'result') res(JSON.parse(e.data.out)); else rej(new Error(e.data.message)) }
      w.postMessage({ type: 'run', id, payload: JSON.stringify(payload) })
    })
  }
}
export const python = new PythonRuntime()

export function interpret(r: Raw): PyVerdict {
  const at = r.line ? `Line ${r.line}: ` : ''
  if (r.stage === 'syntax') return { ok: false, msg: `${at}Python could not parse this (${r.message}).`, line: r.line ?? undefined }
  if (r.stage !== 'ran') return { ok: false, msg: at + r.message, line: r.line ?? undefined, stdout: r.stdout }
  const bad = r.results.filter(x => !x.ok).sort((a, b) => a.input.length - b.input.length)
  const rows = [...bad, ...r.results.filter(x => x.ok)]
  const base = { rows, stdout: r.stdout, technique: r.technique }
  if (bad.length) {
    const e = bad.find(x => x.error)
    return { ok: false, ...base, line: e?.line ?? undefined, msg: e ? `${e.line ? `Line ${e.line}: ` : ''}${e.error}` : `${bad.length} of ${rows.length} cases gave a different result.` }
  }
  if (r.technique && !r.technique.ok) return { ok: false, ...base, msg: `The results are correct. This exercise also asks you not to use ${r.technique.used.join(' or ')}: ${r.technique.why}` }
  return { ok: true, ...base, msg: `All ${rows.length} cases passed in real Python.` }
}
export async function gradePython(t: PythonTask, code: string, cases: PyCase[]): Promise<PyVerdict> {
  try {
    return interpret(await python.run({ code, fn: t.fn, cases, tol: t.tol, pure: t.pure, forbid: t.forbid }))
  } catch (e) { return { ok: false, msg: (e as Error).message, infra: !/^Stopped/.test((e as Error).message) } }
}
