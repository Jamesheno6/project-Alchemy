import type { ArmSetup, Buf, BufType } from './types.ts'
/**
 * A bounded AArch64 teaching simulator. It covers a documented subset (docs/LIMITS.md) and refuses
 * everything else by name. tests/arm-native.test.ts replays results recorded from a real assembler and QEMU.
 */
export class ArmError extends Error {
  line: number
  constructor(message: string, line = 0) { super(message); this.line = line }
}
const M64 = (1n << 64n) - 1n
const u64 = (v: bigint) => v & M64
const u32 = (v: bigint) => v & 0xffffffffn
const s64 = (v: bigint) => BigInt.asIntN(64, v)
const s32 = (v: bigint) => BigInt.asIntN(32, v)
const signed = (v: bigint, w: number) => BigInt.asIntN(w, v)

export const SIZE: Record<BufType, number> = { u8: 1, i8: 1, i16: 2, u16: 2, i32: 4, u32: 4, i64: 8, f32: 4 }
const CONDS = ['eq', 'ne', 'cs', 'hs', 'cc', 'lo', 'mi', 'pl', 'vs', 'vc', 'hi', 'ls', 'ge', 'lt', 'gt', 'le', 'al'] as const

type Reg = { k: 'reg'; t: 'x' | 'w' | 's' | 'd'; n: number; sp?: boolean }
type Ext = { op: string; by: number }
type Arg = Reg | { k: 'imm'; v: bigint } | { k: 'fimm'; v: number } | { k: 'cond'; c: string } | { k: 'label'; name: string }
  | { k: 'mem'; base: Reg; off: bigint; idx?: Reg; ext?: Ext; mode: 'off' | 'pre' | 'post' }
export interface Instr { op: string; args: Arg[]; ext?: Ext; line: number; text: string; ask?: string }
export interface Program { code: Instr[]; labels: Record<string, number> }

function reg(s: string): Reg | null {
  s = s.toLowerCase()
  if (s === 'sp') return { k: 'reg', t: 'x', n: 31, sp: true }
  if (s === 'xzr') return { k: 'reg', t: 'x', n: 31 }
  if (s === 'wzr') return { k: 'reg', t: 'w', n: 31 }
  if (s === 'lr') return { k: 'reg', t: 'x', n: 30 }
  if (s === 'fp') return { k: 'reg', t: 'x', n: 29 }
  const m = /^([xwsd])(\d{1,2})$/.exec(s)
  if (!m) return null
  const n = +m[2]
  if (n > (m[1] === 'x' || m[1] === 'w' ? 30 : 31)) return null
  return { k: 'reg', t: m[1] as Reg['t'], n }
}
function int(s: string): bigint | null {
  const m = /^#?(-?)(0x[0-9a-f]+|0b[01]+|\d+)$/i.exec(s)
  if (!m) return null
  const v = BigInt(m[2])
  return m[1] ? -v : v
}
const EXT = /^(lsl|lsr|asr|sxtw|uxtw|sxtx|uxtb|sxtb)(?:\s+#?(\d+))?$/i

function split(s: string): string[] {
  const out: string[] = []; let depth = 0, cur = ''
  for (const c of s) {
    if (c === '[') depth++
    if (c === ']') depth--
    if (c === ',' && !depth) { out.push(cur.trim()); cur = '' } else cur += c
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

function parseMem(s: string, post: string | undefined, line: number): Arg {
  const m = /^\[([^\]]*)\](!?)$/.exec(s)
  if (!m) throw new ArmError(`Cannot read the address "${s}"`, line)
  const p = m[1].split(',').map(x => x.trim())
  const base = reg(p[0])
  if (!base || base.t !== 'x') throw new ArmError(`An address needs a 64-bit X register as its base, not "${p[0]}"`, line)
  if (base.n === 31 && !base.sp) throw new ArmError('xzr cannot be a base address', line)
  if (post !== undefined) {
    const v = int(post)
    if (v === null || p.length > 1 || m[2]) throw new ArmError('Post-index form is [base], #offset', line)
    return { k: 'mem', base, off: v, mode: 'post' }
  }
  if (p.length === 1) return { k: 'mem', base, off: 0n, mode: 'off' }
  const v = int(p[1])
  if (v !== null) return { k: 'mem', base, off: v, mode: m[2] ? 'pre' : 'off' }
  const idx = reg(p[1])
  if (!idx || (idx.t !== 'x' && idx.t !== 'w')) throw new ArmError(`Cannot read the offset "${p[1]}"`, line)
  let ext: Ext | undefined
  if (p[2]) {
    const e = EXT.exec(p[2])
    if (!e || !['lsl', 'sxtw', 'uxtw'].includes(e[1].toLowerCase())) throw new ArmError(`Cannot read the offset scale "${p[2]}"`, line)
    ext = { op: e[1].toLowerCase(), by: +(e[2] ?? 0) }
  }
  if (idx.t === 'w' && (!ext || ext.op === 'lsl')) throw new ArmError('A W index must say how to widen: use sxtw or uxtw', line)
  if (idx.t === 'x' && ext && ext.op !== 'lsl') throw new ArmError('An X index can only be scaled with lsl', line)
  return { k: 'mem', base, off: 0n, idx, ext, mode: 'off' }
}

// Operand shapes: d/n = general register, f = float register, i = immediate, o = register or immediate, l = label, c = condition, m = memory
const SHAPES: Record<string, string> = {
  mov: 'do', movz: 'di', movk: 'di', mvn: 'dn', neg: 'dn', add: 'dno', sub: 'dno', adds: 'dno', subs: 'dno',
  mul: 'dnn', madd: 'dnnn', msub: 'dnnn', smull: 'dnn', umull: 'dnn', smaddl: 'dnnn', sdiv: 'dnn', udiv: 'dnn',
  and: 'dno', orr: 'dno', eor: 'dno', ands: 'dno', tst: 'no', lsl: 'dno', lsr: 'dno', asr: 'dno',
  sxtw: 'dn', sxtb: 'dn', sxth: 'dn', uxtb: 'dn', uxth: 'dn', cmp: 'no', cmn: 'no',
  cset: 'dc', csel: 'dnnc', csinc: 'dnnc', cinc: 'dnc', cneg: 'dnc',
  b: 'l', bl: 'l', cbz: 'nl', cbnz: 'nl', ret: '', nop: '',
  ldr: 'am', str: 'am', ldrb: 'dm', strb: 'dm', ldrsb: 'dm', ldrh: 'dm', strh: 'dm', ldrsh: 'dm', ldrsw: 'dm',
  ldp: 'aam', stp: 'aam',
  fmov: 'aF', fadd: 'fff', fsub: 'fff', fmul: 'fff', fdiv: 'fff', fmax: 'fff', fmin: 'fff', fneg: 'ff', fabs: 'ff', fsqrt: 'ff',
  fmadd: 'ffff', fcmp: 'fF', scvtf: 'fn', fcvtzs: 'df', fcsel: 'fffc',
}
export const SUPPORTED = Object.keys(SHAPES).concat(CONDS.filter(c => c !== 'al').map(c => 'b.' + c))
const DESC: Record<string, string> = { d: 'an X or W register', n: 'an X or W register', a: 'a register', f: 'an S or D register', i: 'an immediate such as #4', o: 'a register or an immediate', l: 'a label', c: 'a condition such as lt', m: 'an address such as [x0]', F: 'a float register or constant' }

function fits(ch: string, a: Arg): boolean {
  const gp = a.k === 'reg' && (a.t === 'x' || a.t === 'w'), fl = a.k === 'reg' && !gp
  switch (ch) {
    case 'd': case 'n': return gp
    case 'a': return a.k === 'reg'
    case 'f': return fl
    case 'i': return a.k === 'imm'
    case 'o': return gp || a.k === 'imm'
    case 'l': return a.k === 'label' || a.k === 'cond'
    case 'c': return a.k === 'cond'
    case 'm': return a.k === 'mem'
    case 'F': return a.k === 'reg' || a.k === 'fimm' || a.k === 'imm'
  }
  return false
}

export function assemble(src: string): Program {
  const code: Instr[] = [], labels: Record<string, number> = {}
  src.split('\n').forEach((raw, i) => {
    const line = i + 1
    const ask = /\/\/\?\s*(\w+)/.exec(raw)?.[1]
    let s = raw.replace(/\/\/.*$/, '').replace(/;.*$/, '').trim()
    let m: RegExpExecArray | null
    while ((m = /^([.\w$]+):\s*/.exec(s))) {
      if (m[1] in labels) throw new ArmError(`The label "${m[1]}" is defined twice`, line)
      labels[m[1]] = code.length; s = s.slice(m[0].length)
    }
    if (!s || /^\.(global|globl|text|align|p2align|type|size)\b/.test(s)) return
    const sp = s.search(/\s/)
    const op = (sp < 0 ? s : s.slice(0, sp)).toLowerCase()
    const parts = sp < 0 ? [] : split(s.slice(sp + 1))
    const branch = /^b\.(\w+)$/.exec(op)
    if (branch && !(CONDS as readonly string[]).includes(branch[1])) throw new ArmError(`"${branch[1]}" is not a condition`, line)
    const shape = branch ? 'l' : SHAPES[op]
    if (shape === undefined || !Object.hasOwn(SHAPES, branch ? 'b' : op)) throw new ArmError(`"${op}" is outside this simulator's subset. It may still be valid AArch64.`, line)
    let ext: Ext | undefined
    const last = parts.at(-1)
    const em = last && EXT.exec(last)
    if (em && !(['sxtw', 'uxtb', 'sxtb'].includes(op))) {
      const e = em[1].toLowerCase()
      if (!['add', 'sub', 'adds', 'subs', 'and', 'orr', 'eor', 'ands', 'cmp', 'cmn', 'movz', 'movk', 'neg', 'tst'].includes(op)) throw new ArmError(`"${op}" does not take a shifted operand here`, line)
      ext = { op: e, by: +(em[2] ?? 0) }; parts.pop()
    }
    const args: Arg[] = []
    for (let j = 0; j < parts.length; j++) {
      const p = parts[j]
      if (p.startsWith('[')) { args.push(parseMem(p, parts[j + 1], line)); break }
      const r = reg(p); if (r) { args.push(r); continue }
      const v = int(p); if (v !== null) { args.push({ k: 'imm', v }); continue }
      if (/^#?-?\d+\.\d+$/.test(p)) { args.push({ k: 'fimm', v: parseFloat(p.replace('#', '')) }); continue }
      if (shape[j] === 'c' && (CONDS as readonly string[]).includes(p.toLowerCase())) { args.push({ k: 'cond', c: p.toLowerCase() }); continue }
      if (shape[j] === 'l' && /^[.\w$]+$/.test(p)) { args.push({ k: 'label', name: p }); continue }
      throw new ArmError(`Cannot read the operand "${p}"`, line)
    }
    if (args.length !== shape.length) throw new ArmError(`${op} needs ${shape.length} operand${shape.length === 1 ? '' : 's'}, but this line has ${args.length}`, line)
    args.forEach((a, j) => { if (!fits(shape[j], a)) throw new ArmError(`Operand ${j + 1} of ${op} must be ${DESC[shape[j]]}`, line) })
    const ins: Instr = { op, args, ext, line, text: s, ask }
    validate(ins)
    code.push(ins)
  })
  for (const c of code) for (const a of c.args) if (a.k === 'label' && !Object.hasOwn(labels, a.name)) throw new ArmError(`There is no label called "${a.name}"`, c.line)
  if (!code.length) throw new ArmError('There are no instructions to run')
  return { code, labels }
}

/** Reject lines that a real assembler would also reject, so habits transfer. */
function validate({ op, args, ext, line }: Instr) {
  const bad = (m: string): never => { throw new ArmError(m, line) }
  const R = args.filter((a): a is Reg => a.k === 'reg')
  const t = R.map(r => r.t)
  const same = () => { if (new Set(t).size > 1) bad(`${op} cannot mix register widths (${R.map(r => (r.sp ? 'sp' : r.t + (r.n === 31 ? 'zr' : r.n))).join(', ')})`) }
  const spOk = ['add', 'sub', 'mov', 'cmp'].includes(op)
  if (!spOk && R.some(r => r.sp)) bad(`${op} cannot use sp directly`)
  const imm = args.find(a => a.k === 'imm') as { v: bigint } | undefined
  if (['sxtw', 'smull', 'umull', 'smaddl'].includes(op)) {
    const want = op === 'sxtw' ? 'xw' : op === 'smaddl' ? 'xwwx' : 'xww'
    if (t.join('') !== want) bad(`${op} widens: it takes ${[...want].map(c => c.toUpperCase()).join(', ')} registers`)
    return
  }
  if (['uxtb', 'uxth'].includes(op) && t.join('') !== 'ww') bad(`${op} takes two W registers`)
  if (['sxtb', 'sxth'].includes(op) && t[1] !== 'w') bad(`${op} reads a W register`)
  if (['add', 'sub', 'adds', 'subs', 'cmp', 'cmn'].includes(op)) {
    if (ext && ['sxtw', 'uxtw', 'uxtb', 'sxtb'].includes(ext.op)) {
      if (t.at(-1) !== 'w') bad(`${ext.op} widens a W register`)
      if (ext.by > 4) bad('An extended operand can shift by at most 4')
      if (new Set(t.slice(0, -1)).size > 1) bad('Destination and first operand must have the same width')
    } else same()
    if (imm && (imm.v < -4095n || imm.v > 4095n)) bad(`${op} takes an immediate from 0 to 4095. Load larger values with mov first.`)
    if (ext && imm) bad('Shifted immediates are outside this subset')
  } else if (['and', 'orr', 'eor', 'ands', 'tst'].includes(op)) {
    same()
    if (imm && !bitmask(imm.v, t[0] === 'w' ? 32 : 64)) bad(`#${imm.v} cannot be encoded as a logical immediate. It must be a repeating run of 1 bits, such as #0xff.`)
  } else if (['lsl', 'lsr', 'asr'].includes(op)) {
    same()
    const w = t[0] === 'w' ? 32n : 64n
    if (imm && (imm.v < 0n || imm.v >= w)) bad(`A shift on a ${t[0].toUpperCase()} register must be 0 to ${w - 1n}`)
  } else if (op === 'mov' && imm) {
    const w = t[0] === 'w' ? 32 : 64, v = BigInt.asUintN(w, imm.v), inv = BigInt.asUintN(w, ~imm.v)
    if (imm.v >= (1n << BigInt(w)) || imm.v < -(1n << BigInt(w - 1))) bad(`#${imm.v} does not fit in ${w} bits`)
    const one = (x: bigint) => [0n, 16n, 32n, 48n].some(s => (x & ~(0xffffn << s)) === 0n)
    if (!one(v) && !one(inv) && !bitmask(v, w)) bad(`mov cannot encode #${imm.v} in one instruction. Use movz then movk.`)
  } else if (op === 'movz' || op === 'movk') {
    if (imm!.v < 0n || imm!.v > 65535n) bad(`${op} takes a 16-bit immediate`)
    if (ext && (ext.op !== 'lsl' || ![0, 16, 32, 48].includes(ext.by) || (t[0] === 'w' && ext.by > 16))) bad(`${op} can shift by 0, 16, 32 or 48`)
  } else if (['mul', 'madd', 'msub', 'sdiv', 'udiv', 'mov', 'mvn', 'neg', 'csel', 'csinc', 'cinc', 'cneg', 'fadd', 'fsub', 'fmul', 'fdiv', 'fmax', 'fmin', 'fneg', 'fabs', 'fsqrt', 'fmadd', 'fcsel', 'fcmp'].includes(op)) {
    same()
    if (op === 'fcmp' && args[1].k !== 'reg' && Number((args[1] as any).v) !== 0) bad('fcmp can only compare with a register or #0.0')
  } else if (op === 'fmov') {
    if (args[1].k === 'reg') {
      const pair = t.join('')
      if (!['ss', 'dd', 'sw', 'ws', 'dx', 'xd'].includes(pair)) bad('fmov copies between registers of the same size')
    } else if (t[0] === 'x' || t[0] === 'w') bad('fmov with a constant needs an S or D destination')
    else {
      const v = Math.abs(Number((args[1] as any).v))
      const ok = Array.from({ length: 128 }, (_, i) => ((16 + (i & 15)) / 16) * 2 ** ((i >> 4) - 3)).includes(v)
      if (!ok) bad(v === 0 ? 'fmov cannot encode 0.0 as a constant. Use fmov s0, wzr.' : `fmov cannot encode ${v} as a constant`)
    }
  } else if (['ldrb', 'strb', 'ldrh', 'strh'].includes(op) && t[0] !== 'w') bad(`${op} uses a W register`)
  else if (op === 'ldrsw' && t[0] !== 'x') bad('ldrsw widens into an X register')
  const m = args.find(a => a.k === 'mem') as Extract<Arg, { k: 'mem' }> | undefined
  if (m) {
    const size = BigInt(width(op, t[0]))
    if (op === 'ldp' || op === 'stp') {
      same()
      if (m.idx || m.off % size || m.off < -64n * size || m.off > 63n * size) bad(`${op} needs an offset that is a multiple of ${size}`)
      if (op === 'ldp' && R[0].n === R[1].n) bad('ldp needs two different registers')
    } else if (m.idx) {
      if (m.ext && m.ext.by && BigInt(1 << m.ext.by) !== size) bad(`This access reads ${size} byte${size > 1n ? 's' : ''}, so the index can only be scaled by ${Math.log2(Number(size))}`)
    } else if (m.mode !== 'off') { if (m.off < -256n || m.off > 255n) bad('Pre- and post-index offsets run from -256 to 255') }
    else if (!((m.off >= 0n && m.off % size === 0n && m.off <= 4095n * size) || (m.off >= -256n && m.off <= 255n))) bad(`Offset #${m.off} cannot be encoded for a ${size}-byte access`)
  }
}
function bitmask(v: bigint, w: number): boolean {
  v = BigInt.asUintN(w, v)
  if (v === 0n || v === (1n << BigInt(w)) - 1n) return false
  for (let size = 2; size <= w; size *= 2) {
    const mask = (1n << BigInt(size)) - 1n, e = v & mask
    let ok = true
    for (let i = size; i < w; i += size) if (((v >> BigInt(i)) & mask) !== e) { ok = false; break }
    if (!ok) continue
    for (let r = 0; r < size; r++) { const x = ((e >> BigInt(r)) | (e << BigInt(size - r))) & mask; if (((x + 1n) & x) === 0n && x) return true }
    return false
  }
  return false
}
function width(op: string, t: string): number {
  if (op.endsWith('b')) return 1
  if (op.endsWith('h')) return 2
  if (op === 'ldrsw') return 4
  return t === 'x' || t === 'd' ? 8 : 4
}

export interface Region { name: string; base: number; bytes: Uint8Array; type: BufType }
export interface Access { region: string; off: number; size: number; write: boolean }
const RETURN = 0xffff_fff0n

export class Machine {
  x = new Array<bigint>(31).fill(0n)
  sp = 0n
  f = new DataView(new ArrayBuffer(32 * 8))
  n = false; z = false; c = false; v = false
  pc = 0
  steps = 0
  halted = false
  regions: Region[] = []
  /** Memory touched and branch outcome of the most recent step. */
  last: { access: Access[]; taken?: boolean; line: number } = { access: [], line: 0 }
  readonly prog: Program
  constructor(prog: Program, setup: ArmSetup) {
    this.prog = prog
    let base = 0x1000
    for (const [name, b] of Object.entries(setup.bufs ?? {})) {
      this.regions.push({ name, base, bytes: encode(b), type: b.type })
      base += 0x1000 * Math.ceil((b.data.length * SIZE[b.type] + 1) / 0x1000)
    }
    this.regions.push({ name: 'stack', base: 0x8000, bytes: new Uint8Array(512), type: 'i64' })
    this.sp = 0x8200n
    this.x[30] = RETURN
    for (const [r, init] of Object.entries(setup.regs)) {
      const q = reg(r)
      if (!q) throw new ArmError(`Bad register ${r}`)
      if (typeof init === 'object') this.x[q.n] = BigInt(this.region(init.buf).base + (init.off ?? 0))
      else if (q.t === 's' || q.t === 'd') this.setF(q, init)
      else this.set(q, BigInt(init))
    }
  }
  region(name: string): Region { const r = this.regions.find(r => r.name === name); if (!r) throw new ArmError(`No buffer ${name}`); return r }
  get(r: Reg): bigint { const v = r.sp ? this.sp : r.n === 31 ? 0n : this.x[r.n]; return r.t === 'w' ? u32(v) : v }
  set(r: Reg, v: bigint) {
    v = r.t === 'w' ? u32(v) : u64(v) // writing a W register clears the upper half
    if (r.sp) this.sp = v; else if (r.n !== 31) this.x[r.n] = v
  }
  getF(r: Reg): number { return r.t === 's' ? this.f.getFloat32(r.n * 8, true) : this.f.getFloat64(r.n * 8, true) }
  setF(r: Reg, v: number) { this.f.setBigUint64(r.n * 8, 0n, true); if (r.t === 's') this.f.setFloat32(r.n * 8, v, true); else this.f.setFloat64(r.n * 8, v, true) }
  bits(r: Reg): bigint { return r.t === 's' ? BigInt(this.f.getUint32(r.n * 8, true)) : r.t === 'd' ? this.f.getBigUint64(r.n * 8, true) : this.get(r) }
  setBits(r: Reg, v: bigint) { if (r.t === 's' || r.t === 'd') this.f.setBigUint64(r.n * 8, r.t === 's' ? u32(v) : v, true); else this.set(r, v) }
  /** Read a register by name: X and W as signed numbers, S and D as floats. */
  read(name: string): number | bigint {
    const r = reg(name)
    if (!r) throw new ArmError(`Bad register ${name}`)
    if (r.t === 's' || r.t === 'd') return this.getF(r)
    return r.t === 'w' ? s32(this.get(r)) : s64(this.get(r))
  }
  private at(addr: bigint, size: number, write: boolean, line: number): [Uint8Array, number] {
    for (const r of this.regions) {
      const off = Number(addr) - r.base
      if (off >= 0 && off + size <= r.bytes.length) { this.last.access.push({ region: r.name, off, size, write }); return [r.bytes, off] }
    }
    const near = this.regions.find(r => Number(addr) >= r.base - 64 && Number(addr) < r.base + r.bytes.length + 64)
    const where = near ? ` That is byte ${Number(addr) - near.base} of "${near.name}", which holds ${near.bytes.length} bytes.` : ''
    throw new ArmError(`Invalid memory access: ${write ? 'write' : 'read'} of ${size} byte${size > 1 ? 's' : ''} at 0x${addr.toString(16)}.${where}`, line)
  }
  load(addr: bigint, size: number, line = 0): bigint {
    const [b, o] = this.at(addr, size, false, line)
    let v = 0n
    for (let i = size - 1; i >= 0; i--) v = (v << 8n) | BigInt(b[o + i]) // little-endian
    return v
  }
  store(addr: bigint, size: number, v: bigint, line = 0) {
    const [b, o] = this.at(addr, size, true, line)
    for (let i = 0; i < size; i++) { b[o + i] = Number(v & 255n); v >>= 8n }
  }
  cond(c: string): boolean {
    const { n, z, v } = this
    switch (c) {
      case 'eq': return z; case 'ne': return !z; case 'cs': case 'hs': return this.c; case 'cc': case 'lo': return !this.c
      case 'mi': return n; case 'pl': return !n; case 'vs': return v; case 'vc': return !v
      case 'hi': return this.c && !z; case 'ls': return !this.c || z
      case 'ge': return n === v; case 'lt': return n !== v; case 'gt': return !z && n === v; case 'le': return z || n !== v
    }
    return true
  }
  private extend(v: bigint, e: Ext, w: number): bigint {
    const by = BigInt(e.by)
    switch (e.op) {
      case 'lsl': return v << by
      case 'lsr': return v >> by
      case 'asr': return signed(v, w) >> by
      case 'sxtw': return s32(v) << by
      case 'uxtw': return u32(v) << by
      case 'uxtb': return (v & 255n) << by
      case 'sxtb': return signed(v, 8) << by
    }
    return v
  }
  private addFlags(a: bigint, b: bigint, carry: bigint, w: number): bigint {
    const mask = (1n << BigInt(w)) - 1n
    const full = (a & mask) + (b & mask) + carry, r = full & mask
    this.n = signed(r, w) < 0n; this.z = r === 0n; this.c = full > mask
    this.v = signed(a, w) + signed(b, w) + carry !== signed(r, w)
    return r
  }
  step(): void {
    if (this.halted) return
    const ins = this.prog.code[this.pc]
    if (!ins) throw new ArmError('Execution ran past the last instruction. A function must end with ret.', this.prog.code.at(-1)!.line)
    const { op, args, ext, line } = ins
    this.last = { access: [], line }
    this.steps++
    let next = this.pc + 1
    const A = args as any[]
    const w = A[0]?.k === 'reg' && (A[0].t === 'w' || A[0].t === 's') ? 32 : 64
    const val = (a: Arg): bigint => (a.k === 'imm' ? a.v : this.get(a as Reg))
    const opnd = (a: Arg): bigint => { const v = val(a); return ext && a.k === 'reg' ? this.extend(v, ext, w) : v }
    const go = (a: Arg) => { next = this.prog.labels[(a as any).name] }
    const F = (i: number) => this.getF(A[i])
    const put = (v: number) => this.setF(A[0], A[0].t === 's' ? Math.fround(v) : v)
    if (op.startsWith('b.')) { const t = this.cond(op.slice(2)); this.last.taken = t; if (t) go(A[0]) }
    else switch (op) {
      case 'nop': break
      case 'mov': this.set(A[0], val(A[1])); break
      case 'movz': this.set(A[0], A[1].v << BigInt(ext?.by ?? 0)); break
      case 'movk': { const s = BigInt(ext?.by ?? 0); this.set(A[0], (this.get(A[0]) & ~(0xffffn << s)) | (A[1].v << s)); break }
      case 'mvn': this.set(A[0], ~val(A[1])); break
      case 'neg': this.set(A[0], -opnd(A[1])); break
      case 'add': this.set(A[0], val(A[1]) + opnd(A[2])); break
      case 'sub': this.set(A[0], val(A[1]) - opnd(A[2])); break
      case 'adds': case 'cmn': case 'subs': case 'cmp': {
        const two = op === 'cmp' || op === 'cmn'
        const a = val(A[two ? 0 : 1]), last = A[two ? 1 : 2] as Arg
        let sub = op === 'cmp' || op === 'subs', b = opnd(last)
        if (last.k === 'imm' && b < 0n) { b = -b; sub = !sub } // assemblers turn cmp #-1 into cmn #1
        const r = sub ? this.addFlags(a, ~b, 1n, w) : this.addFlags(a, b, 0n, w)
        if (!two) this.set(A[0], r)
        break
      }
      case 'mul': this.set(A[0], val(A[1]) * val(A[2])); break
      case 'madd': this.set(A[0], val(A[3]) + val(A[1]) * val(A[2])); break
      case 'msub': this.set(A[0], val(A[3]) - val(A[1]) * val(A[2])); break
      case 'smull': this.set(A[0], s32(val(A[1])) * s32(val(A[2]))); break
      case 'umull': this.set(A[0], val(A[1]) * val(A[2])); break
      case 'smaddl': this.set(A[0], val(A[3]) + s32(val(A[1])) * s32(val(A[2]))); break
      case 'udiv': { const d = val(A[2]); this.set(A[0], d ? val(A[1]) / d : 0n); break }
      case 'sdiv': { const d = signed(val(A[2]), w); this.set(A[0], d ? signed(val(A[1]), w) / d : 0n); break }
      case 'and': this.set(A[0], val(A[1]) & opnd(A[2])); break
      case 'orr': this.set(A[0], val(A[1]) | opnd(A[2])); break
      case 'eor': this.set(A[0], val(A[1]) ^ opnd(A[2])); break
      case 'ands': case 'tst': {
        const two = op === 'tst', r = BigInt.asUintN(w, val(A[two ? 0 : 1]) & opnd(A[two ? 1 : 2]))
        this.n = signed(r, w) < 0n; this.z = r === 0n; this.c = this.v = false
        if (!two) this.set(A[0], r)
        break
      }
      case 'lsl': case 'lsr': case 'asr': {
        const by = val(A[2]) & BigInt(w - 1), v = val(A[1])
        this.set(A[0], op === 'lsl' ? v << by : op === 'lsr' ? v >> by : signed(v, w) >> by); break
      }
      case 'sxtw': this.set(A[0], s32(val(A[1]))); break
      case 'sxtb': this.set(A[0], signed(val(A[1]), 8)); break
      case 'sxth': this.set(A[0], signed(val(A[1]), 16)); break
      case 'uxtb': this.set(A[0], val(A[1]) & 255n); break
      case 'uxth': this.set(A[0], val(A[1]) & 65535n); break
      case 'cset': this.set(A[0], this.cond(A[1].c) ? 1n : 0n); break
      case 'csel': this.set(A[0], this.cond(A[3].c) ? val(A[1]) : val(A[2])); break
      case 'csinc': this.set(A[0], this.cond(A[3].c) ? val(A[1]) : val(A[2]) + 1n); break
      case 'cinc': this.set(A[0], this.cond(A[2].c) ? val(A[1]) + 1n : val(A[1])); break
      case 'cneg': this.set(A[0], this.cond(A[2].c) ? -val(A[1]) : val(A[1])); break
      case 'b': go(A[0]); break
      case 'bl': this.x[30] = BigInt(next); go(A[0]); break
      case 'cbz': case 'cbnz': { const t = (val(A[0]) === 0n) === (op === 'cbz'); this.last.taken = t; if (t) go(A[1]); break }
      case 'ret':
        if (this.x[30] === RETURN) { this.halted = true; return }
        if (this.x[30] > BigInt(this.prog.code.length)) throw new ArmError('ret jumped to a bad address: x30 was overwritten and not restored', line)
        next = Number(this.x[30]); break
      case 'fmov': if (A[1].k === 'reg') this.setBits(A[0], this.bits(A[1])); else put(Number(A[1].v)); break
      case 'fadd': put(F(1) + F(2)); break
      case 'fsub': put(F(1) - F(2)); break
      case 'fmul': put(F(1) * F(2)); break
      case 'fdiv': put(F(1) / F(2)); break
      case 'fmax': put(Math.max(F(1), F(2))); break
      case 'fmin': put(Math.min(F(1), F(2))); break
      case 'fneg': put(-F(1)); break
      case 'fabs': put(Math.abs(F(1))); break
      case 'fsqrt': put(Math.sqrt(F(1))); break
      case 'fmadd': put(F(3) + F(1) * F(2)); break // S: the product is exact in double; rounding twice can differ from hardware in rare cases
      case 'fcsel': put(this.cond(A[3].c) ? F(1) : F(2)); break
      case 'scvtf': put(Number(signed(val(A[1]), A[1].t === 'w' ? 32 : 64))); break
      case 'fcvtzs': {
        const v = F(1), hi = 2n ** BigInt(w - 1)
        const i = Number.isNaN(v) ? 0n : v >= Number(hi) ? hi - 1n : v <= -Number(hi) ? -hi : BigInt(Math.trunc(v))
        this.set(A[0], i); break
      }
      case 'fcmp': {
        const a = F(0), b = A[1].k === 'reg' ? F(1) : 0
        if (Number.isNaN(a) || Number.isNaN(b)) { this.n = this.z = false; this.c = this.v = true }
        else { this.n = a < b; this.z = a === b; this.c = a >= b; this.v = false }
        break
      }
      default: this.memory(ins)
    }
    this.pc = next
  }
  private memory({ op, args, line }: Instr) {
    const m = args.at(-1) as Extract<Arg, { k: 'mem' }>
    const r = args[0] as Reg, size = width(op, r.t)
    const base = this.get(m.base)
    if (m.base.sp && base % 16n) throw new ArmError('sp must stay a multiple of 16 when it is used as an address', line)
    const off = m.idx ? this.extend(this.get(m.idx), m.ext ?? { op: 'lsl', by: 0 }, 64) : m.off
    const addr = u64(m.mode === 'post' ? base : base + off)
    const two = op === 'ldp' || op === 'stp'
    if (op.startsWith('st')) {
      this.store(addr, size, this.bits(r), line)
      if (two) this.store(addr + BigInt(size), size, this.bits(args[1] as Reg), line)
    } else {
      let v = this.load(addr, size, line)
      const v2 = two ? this.load(addr + BigInt(size), size, line) : 0n
      if (op.startsWith('ldrs')) v = signed(v, size * 8)
      this.setBits(r, v)
      if (two) this.setBits(args[1] as Reg, v2)
    }
    if (m.mode !== 'off') this.set(m.base, base + m.off)
  }
  run(limit = 5000): this {
    while (!this.halted) {
      if (this.steps >= limit) throw new ArmError(`Stopped after ${limit} steps. The loop probably never reaches its exit condition.`, this.last.line)
      this.step()
    }
    return this
  }
  buffer(name: string): number[] { const r = this.region(name); return decode(r.bytes, r.type) }
}

export function encode(b: Buf): Uint8Array {
  const size = SIZE[b.type], out = new Uint8Array(b.data.length * size), d = new DataView(out.buffer)
  b.data.forEach((v, i) => {
    if (b.type === 'f32') d.setFloat32(i * 4, v, true)
    else if (size === 8) d.setBigInt64(i * 8, BigInt(v), true)
    else if (size === 4) d.setUint32(i * 4, v >>> 0, true)
    else if (size === 2) d.setUint16(i * 2, v & 65535, true)
    else out[i] = v & 255
  })
  return out
}
export function decode(bytes: Uint8Array, type: BufType): number[] {
  const d = new DataView(bytes.buffer, bytes.byteOffset), size = SIZE[type]
  return Array.from({ length: bytes.length / size }, (_, i) => {
    const o = i * size
    switch (type) {
      case 'f32': return d.getFloat32(o, true); case 'i64': return Number(d.getBigInt64(o, true))
      case 'i32': return d.getInt32(o, true); case 'u32': return d.getUint32(o, true)
      case 'i16': return d.getInt16(o, true); case 'u16': return d.getUint16(o, true)
      case 'i8': return d.getInt8(o); default: return bytes[o]
    }
  })
}

export interface Ask { step: number; line: number; reg: string; answer: string }
/** Find every "//? reg" stop in a run. */
export function traceAsks(src: string, setup: ArmSetup, max: number): Ask[] {
  const m = new Machine(assemble(src), setup), out: Ask[] = []
  while (!m.halted && out.length < max) {
    const ins = m.prog.code[m.pc]
    m.step()
    if (m.steps > 5000) throw new ArmError('Trace too long')
    if (ins?.ask) out.push({ step: m.steps, line: ins.line, reg: ins.ask, answer: fmt(m.read(ins.ask)) })
  }
  return out
}
export const fmt = (v: number | bigint): string => typeof v === 'bigint' ? v.toString() : String(+v.toPrecision(7))
