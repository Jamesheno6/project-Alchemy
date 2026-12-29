import type { RustTask } from './types.ts'
import type { Row, Verdict } from './grade.ts'
/** Outcome of one combination of edits, recorded by scripts/record-rust.mjs from a real rustc run. */
export type Outcome = { k: 'error'; code: string; msg: string } | { k: 'ran'; rows: [string, string, string][]; panic?: string }
export interface Recorded { rustc: string; tasks: Record<string, { hash: string; runs: Record<string, Outcome> }> }

export const fill = (t: RustTask, pick: Record<string, number>) => t.template.replace(/\[\[(\w+)\]\]/g, (_, s) => t.slots[s].options[pick[s]])
export const comboKey = (t: RustTask, pick: Record<string, number>) => Object.keys(t.slots).map(s => pick[s]).join(',')
export function combos(t: RustTask): Record<string, number>[] {
  let out: Record<string, number>[] = [{}]
  for (const [s, d] of Object.entries(t.slots)) out = out.flatMap(o => d.options.map((_, i) => ({ ...o, [s]: i })))
  return out
}
export function hash(t: RustTask): string {
  let h = 0x811c9dc5
  for (const c of JSON.stringify([t.template, Object.entries(t.slots).map(([k, v]) => [k, v.options]), t.harness])) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0
  return h.toString(16)
}
export function gradeRust(t: RustTask, pick: Record<string, number>, rec: Recorded): Verdict {
  const o = rec.tasks[t.id]?.runs[comboKey(t, pick)]
  if (!o) return { ok: false, msg: 'There is no recorded compiler result for this combination.' }
  const note = Object.entries(pick).map(([s, i]) => t.notes?.[`${s}:${i}`]).find(Boolean)
  if (o.k === 'error') return { ok: false, msg: `The compiler rejected this${o.code ? ` (${o.code})` : ''}: ${o.msg}.${note ? ' ' + note : ''}` }
  const rows: Row[] = o.rows.map(([input, expected, actual]) => ({ input, expected, actual, ok: expected === actual }))
  if (o.panic) rows.push({ ok: false, input: 'next case', expected: 'a value', actual: `panicked: ${o.panic}` })
  const bad = rows.filter(r => !r.ok)
  if (!bad.length) return { ok: true, msg: t.explain || 'Every recorded case gave the expected result.', rows }
  return { ok: false, msg: note ?? `${bad.length} case${bad.length > 1 ? 's' : ''} gave a different result.`, rows: [...bad, ...rows.filter(r => r.ok)] }
}

let mod: Promise<WebAssembly.Instance> | null = null
export async function instance(load: () => Promise<BufferSource>): Promise<WebAssembly.Instance> {
  return (mod ??= load().then(b => WebAssembly.instantiate(b)).then(r => r.instance).catch(e => { mod = null; throw e }))
}
/** Calls a compiled candidate. Array arguments become slices. Remaining integers are collected in the second slice. */
export function callWasm(inst: WebAssembly.Instance, fn: string, args: (number | number[])[]): string {
  const x = inst.exports as any
  const arrays = args.filter(Array.isArray) as number[][], ints = args.filter(a => typeof a === 'number') as number[]
  const [a, b] = [arrays[0] ?? [], arrays[1] ?? ints]
  const put = (v: number[]) => { const p = x.alloc(v.length); new Int32Array(x.memory.buffer, p, v.length).set(v); return p }
  const pa = put(a), pb = put(b)
  try { const n = x[fn](pa, a.length, pb, b.length); return new TextDecoder().decode(new Uint8Array(x.memory.buffer, x.out_ptr(), n)) } catch { return 'panicked' }
}
