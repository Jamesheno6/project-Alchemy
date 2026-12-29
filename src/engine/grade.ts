import { ArmError, Machine, assemble, fmt } from './arm.ts'
import type { ArmCase, ArmTask, BytesInst, ChoiceInst, OrderTask, PredictInst } from './types.ts'

export interface Verdict { ok: boolean; msg: string; misc?: string; rows?: Row[]; line?: number }
export interface Row { ok: boolean; input: string; expected: string; actual: string }

const tidy = (s: string) => s.trim().replace(/−/g, '-').replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').replace(/^['"]|['"]$/g, '').toLowerCase()
const num = (s: string): number | null => {
  const t = tidy(s).replace(/_/g, '')
  if (/^-?0x[0-9a-f]+$/.test(t)) return t[0] === '-' ? -parseInt(t.slice(1), 16) : parseInt(t, 16)
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/.test(t) ? parseFloat(t) : null
}
export function same(given: string, want: string, tol = 0): boolean {
  if (tidy(given) === tidy(want)) return true
  const a = num(given), b = num(want)
  return a !== null && b !== null && Math.abs(a - b) <= tol
}
export function gradePredict(i: PredictInst, given: string): Verdict {
  if ([i.answer, ...(i.accept ?? [])].some(a => same(given, a, i.tol))) return { ok: true, msg: i.explain }
  for (const [k, v] of Object.entries(i.wrong ?? {})) if (same(given, k, i.tol)) return tagged(v)
  return { ok: false, msg: 'Not that value. Work through the state one line at a time and try again.' }
}
export function tagged(v: string): Verdict {
  const m = /^#([\w-]+)\|/.exec(v)
  return m ? { ok: false, msg: v.slice(m[0].length), misc: m[1] } : { ok: false, msg: v }
}
export function gradeChoice(i: ChoiceInst, picked: number[]): Verdict {
  const want = i.options.flatMap((o, k) => (o.ok ? [k] : []))
  if (want.length === picked.length && want.every(k => picked.includes(k))) return { ok: true, msg: i.explain }
  const wrong = picked.find(k => !i.options[k].ok)
  if (wrong !== undefined) return tagged(i.options[wrong].why)
  return { ok: false, msg: 'What you picked is right, but something is missing.' }
}
export function gradeOrder(t: OrderTask, lines: string[]): Verdict {
  if (t.orders.some(o => o.length === lines.length && o.every((l, i) => l === lines[i]))) return { ok: true, msg: 'That order works.' }
  const extra = lines.find(l => t.distractors?.includes(l) && !t.orders.some(o => o.includes(l)))
  if (extra) return { ok: false, msg: `\`${extra.trim()}\` does not belong in this solution.` }
  const best = Math.max(...t.orders.map(o => { let i = 0; while (i < lines.length && lines[i] === o[i]) i++; return i }))
  if (best === lines.length) return { ok: false, msg: 'Correct so far, but lines are missing.' }
  return { ok: false, msg: best ? `The first ${best} line${best > 1 ? 's are' : ' is'} in a workable order. Check line ${best + 1}.` : 'Check the first line. What has to exist before anything else can use it?' }
}
export function gradeBytes(i: BytesInst, cells: number[]): Verdict {
  const s = [...cells].sort((a, b) => a - b)
  if (s.join() === [...i.answer].sort((a, b) => a - b).join()) return { ok: true, msg: i.explain }
  const w = i.wrong?.[s.join()]
  if (w) return tagged(w)
  if (s.length !== i.answer.length) return { ok: false, msg: `You selected ${s.length} byte${s.length === 1 ? '' : 's'}. How many bytes does this access cover?` }
  return { ok: false, msg: 'Right size, wrong place. Multiply the index by the element size, then add any offset inside the element.' }
}

const show = (c: ArmCase): string => {
  const b = Object.entries(c.bufs ?? {}).map(([k, v]) => `${k} = [${v.data.join(', ')}]`)
  const r = Object.entries(c.regs).map(([k, v]) => `${k} = ${typeof v === 'object' ? '&' + v.buf : v}`)
  return [...b, ...r].join(', ')
}
const near = (a: number, b: number) => Object.is(a, b) || a === b || Math.abs(a - b) <= 1e-5 * Math.max(1, Math.abs(b))
/** Runs every case in the simulator. The smallest failing case is listed first. */
export function gradeArm(t: ArmTask, src: string, cases: ArmCase[]): Verdict {
  let prog
  try { prog = assemble(src) } catch (e) { const x = e as ArmError; return { ok: false, msg: `Line ${x.line}: ${x.message}`, line: x.line } }
  const rows: Row[] = []; let msg = '', line: number | undefined
  for (const c of cases) {
    const m = new Machine(prog, c)
    const saved = Array.from({ length: 10 }, (_, i) => BigInt(0x1900 + i))
    if (t.abi) saved.forEach((v, i) => { m.x[19 + i] = v })
    const sp = m.sp
    const want: string[] = [], got: string[] = []; let ok = true
    try {
      m.run()
      for (const [r, v] of Object.entries(c.expect.regs ?? {})) { const a = m.read(r); want.push(`${r} = ${v}`); got.push(`${r} = ${fmt(a)}`); ok &&= near(Number(a), v) }
      for (const [b, v] of Object.entries(c.expect.bufs ?? {})) { const a = m.buffer(b); want.push(`${b} = [${v.join(', ')}]`); got.push(`${b} = [${a.join(', ')}]`); ok &&= a.every((x, i) => near(x, v[i])) }
      if (t.abi) {
        const lost = saved.findIndex((v, i) => m.x[19 + i] !== v)
        if (ok && lost >= 0) { ok = false; msg ||= `The result is right, but x${19 + lost} changed. A function must restore x19 to x28 before it returns.`; want.push(`x${19 + lost} preserved`); got.push(`x${19 + lost} overwritten`) }
        if (ok && m.sp !== sp) { ok = false; msg ||= 'The result is right, but sp did not return to its starting value.'; want.push('sp restored'); got.push('sp moved') }
      }
    } catch (e) {
      const x = e as ArmError; ok = false
      want.push(...Object.entries(c.expect.regs ?? {}).map(([r, v]) => `${r} = ${v}`)); got.push('stopped early')
      if (!msg) { msg = `Line ${x.line}: ${x.message}`; line = x.line }
    }
    rows.push({ ok, input: show(c), expected: want.join(', '), actual: got.join(', ') })
  }
  const bad = rows.filter(r => !r.ok).sort((a, b) => a.input.length - b.input.length)
  if (!bad.length) return { ok: true, msg: `All ${rows.length} cases gave the expected result in the simulator.`, rows }
  return { ok: false, msg: msg || `${bad.length} of ${rows.length} cases gave a different result.`, rows: [...bad, ...rows.filter(r => r.ok)], line }
}
