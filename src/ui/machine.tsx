import { useMemo, useState } from 'preact/hooks'
import { ArmError, Machine, SIZE, assemble, decode, fmt, type Access, type Program } from '../engine/arm.ts'
import type { ArmSetup, BufType } from '../engine/types.ts'

export interface Shot { line: number; next: number; regs: Record<string, string>; flags: string; mem: { name: string; type: BufType; bytes: Uint8Array }[]; access: Access[]; taken?: boolean; halted: boolean }
export interface Film { shots: Shot[]; prog: Program; error?: ArmError }

/** Runs a program and keeps a snapshot after every step, so the learner can move both ways. */
export function film(src: string, setup: ArmSetup, limit = 400): Film {
  const prog = assemble(src), m = new Machine(prog, setup)
  const names = new Set<string>()
  for (const n of Object.keys(setup.regs)) names.add(n)
  const pointers = new Set(Object.entries(setup.regs).filter(([, v]) => typeof v === 'object').map(([k]) => k.slice(1)))
  const wide = new Map<string, string>()
  for (const x of src.replace(/\/\/(?!\?).*$/gm, '').matchAll(/\b([xwsd])(\d{1,2})\b/g)) { const f = x[1] === 's' || x[1] === 'd'; const k = f ? x[0] : 'g' + x[2]; if (!wide.has(k) || x[1] === 'x' || x[1] === 'd') wide.set(k, x[0]) }
  for (const n of names) { const k = 'g' + n.slice(1); if (!wide.has(k)) wide.set(k, n) }
  const list = [...wide.values()].sort((a, b) => a[0] === b[0] || 'xw'.includes(a[0]) && 'xw'.includes(b[0]) ? +a.slice(1) - +b.slice(1) : a < b ? 1 : -1)
  const show = (n: string) => {
    const v = m.read(n)
    if (n[0] === 'x' && typeof v === 'bigint' && (pointers.has(n.slice(1)) || v >= 0x7000n && v <= 0x8200n || n === 'x30')) {
      if (n === 'x30') return v === 0xfffffff0n ? 'caller' : `line ${prog.code[Number(v)]?.line ?? '?'}`
      const r = m.regions.find(r => v >= BigInt(r.base) && v <= BigInt(r.base + r.bytes.length))
      if (r) return `${r.name} + ${v - BigInt(r.base)}`
    }
    return fmt(v)
  }
  const usesStack = /\bsp\b/.test(src)
  const snap = (line: number): Shot => ({
    line, next: m.halted ? 0 : prog.code[m.pc]?.line ?? 0, regs: Object.fromEntries([...list.map(n => [n, show(n)]), ...(usesStack ? [['sp', `stack + ${m.sp - 0x8000n}`]] : [])]),
    flags: `${m.n ? 'N' : '–'}${m.z ? 'Z' : '–'}${m.c ? 'C' : '–'}${m.v ? 'V' : '–'}`, access: m.last.access, taken: m.last.taken, halted: m.halted,
    mem: m.regions.filter(r => r.name !== 'stack').map(r => ({ name: r.name, type: r.type, bytes: r.bytes.slice() })),
  })
  const shots = [snap(0)]
  try { while (!m.halted && shots.length < limit) { const at = prog.code[m.pc]?.line ?? 0; m.step(); shots.push(snap(at)) } } catch (e) { return { shots, prog, error: e as ArmError } }
  return { shots, prog }
}

export function MachineView({ src, film: f, at, mask }: { src: string; film: Film; at: number; mask?: string }) {
  const s = f.shots[at], prev = f.shots[at - 1]
  const lines = src.replace(/\n+$/, '').split('\n')
  return <div class="machine">
    <pre class="listing" tabIndex={0} aria-label="Program">{lines.map((l, i) => { const n = i + 1, now = n === s.line, next = n === s.next; return <div key={i} class={now ? 'now' : next ? 'next' : ''}><span class="ln">{now ? '▶' : next ? '›' : ''} {n}</span><code>{l.replace(/\s*\/\/\?.*$/, '')}</code></div> })}</pre>
    <div class="regs"><table><caption>Registers</caption><tbody>
      {Object.entries(s.regs).map(([k, v]) => { const hide = mask && mask.slice(1) === k.slice(1) && (mask[0] === k[0] || 'xw'.includes(mask[0]) && 'xw'.includes(k[0])); const ch = prev && prev.regs[k] !== v; return <tr key={k} class={ch && !hide ? 'changed' : ''}><th scope="row">{k}</th><td>{hide ? '?' : v}{ch && !hide ? <span class="sr"> changed</span> : ''}</td></tr> })}
      <tr><th scope="row">flags</th><td>{s.flags}</td></tr></tbody></table>
      {s.taken !== undefined && <p class="fine">Branch {s.taken ? 'taken' : 'not taken'}</p>}
    </div>
    {s.mem.map(m => { const size = SIZE[m.type], vals = decode(m.bytes, m.type); return <div class="mem" key={m.name}><span class="memname">{m.name}: {m.type}, {m.bytes.length} bytes</span><div class="cells">{vals.length ? vals.map((v, i) => { const hit = s.access.find(a => a.region === m.name && a.off < (i + 1) * size && a.off + a.size > i * size); return <div key={i} class={'cell' + (hit ? (hit.write ? ' wr' : ' rd') : '')}><b>{fmt(m.type === 'f32' ? v : BigInt(v))}</b><small>+{i * size}{hit ? (hit.write ? ' write' : ' read') : ''}</small></div> }) : <small>empty</small>}</div></div> })}
  </div>
}

/** Free stepping after a run, used to replay a failing case. */
export function Stepper({ src, setup }: { src: string; setup: ArmSetup }) {
  const [at, set] = useState(0)
  const f = useMemo(() => { try { return film(src, setup) } catch (e) { return e as ArmError } }, [src, setup])
  if (f instanceof Error) return <p class="bad">Line {f.line}: {f.message}</p>
  const end = f.shots.length - 1
  return <div class="stepper">
    <MachineView src={src} film={f} at={Math.min(at, end)} />
    {at >= end && f.error && <p class="bad" role="status">Line {f.error.line}: {f.error.message}</p>}
    <div class="row"><button onClick={() => set(0)} disabled={!at}>Start</button><button onClick={() => set(at - 1)} disabled={!at}>Back</button><button class="primary" onClick={() => set(at + 1)} disabled={at >= end}>Step</button><button onClick={() => set(end)} disabled={at >= end}>End</button><span class="fine" role="status">Step {at} of {end}</span></div>
  </div>
}
