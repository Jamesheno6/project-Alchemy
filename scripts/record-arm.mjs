// Assembles every teaching program and a batch of random ones with GNU as, runs them under QEMU, and saves the results.
// tests/arm-native.test.ts then checks that the simulator agrees. Usage: npm run arm:record
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { TASKS } from '../src/content/index.ts'
import { ROSETTA } from '../src/content/rosetta.ts'
import { Rng } from '../src/engine/rng.ts'

const items = []
const add = (id, src, setup) => items.push({ id, src, regs: setup.regs, bufs: setup.bufs ?? {} })
for (const t of TASKS.values()) {
  if (t.kind === 'arm') for (const seed of [1, 2]) t.cases(new Rng(seed)).forEach((c, i) => add(`${t.id}/${seed}/${i}`, t.solution, c))
  if (t.kind === 'trace') for (const seed of [1, 2, 3]) add(`${t.id}/${seed}`, t.src, t.gen(new Rng(seed)))
}
const v = { type: 'i32', data: [5, -6, 7, -80000] }, w = { type: 'i32', data: [90000, 2, -3, 50000] }
const R = { 1: { w0: 101 }, 2: { w0: -4 }, 3: { x0: { buf: 'a' }, x1: 4 }, 4: { x0: { buf: 'a' }, x1: 2, x2: 1, x3: 1 }, 5: { x0: { buf: 'a' }, x1: { buf: 'b' }, x2: { buf: 'c' }, x3: 4 }, 6: { x0: { buf: 'a' }, x1: { buf: 'b' }, x2: 4 }, 7: { x0: { buf: 'v' } } }
for (const [k, x] of Object.entries(ROSETTA)) add(`rosetta/${k}`, x.arm, { regs: R[k], bufs: +k === 7 ? { v: { type: 'f32', data: [2, -3, 6] } } : +k > 2 ? { a: v, b: w, c: { type: 'i32', data: [0, 0, 0, 0] } } : {} })
const CC = ['eq', 'ne', 'hs', 'lo', 'mi', 'pl', 'vs', 'vc', 'hi', 'ls', 'ge', 'lt', 'gt', 'le']
// Every condition after an unordered comparison, with NaN on either side and on both.
for (const [i, [a, b]] of [['s0', 's1'], ['s1', 's0'], ['s0', 's0'], ['s1', 's1']].entries()) add(`nan/${i}`, `fmov s0, wzr\nfdiv s0, s0, s0\nfmov s1, #1.0\nmov x0, #0\nfcmp ${a}, ${b}\n${CC.map(c => `cset x1, ${c}\norr x0, x1, x0, lsl #1`).join('\n')}\nret`, { regs: {} })
for (let s = 1; s <= 260; s++) {
  const r = new Rng(s * 7919), out = ['cmp x0, x0'] // start from known flags
  const reg = c => c + r.int(0, 7), edge = () => r.pick([0, 1, -1, 2147483647, -2147483648, 255, -128, r.int(-1e6, 1e6)])
  for (let i = 0; i < 14; i++) {
    const c = r.pick(['w', 'x']), [d, a, b, e] = [reg(c), reg(c), reg(c), reg(c)], W = c === 'w' ? 32 : 64
    out.push(r.pick([
      () => `${r.pick(['add', 'sub', 'adds', 'subs', 'and', 'orr', 'eor', 'ands', 'mul', 'sdiv', 'udiv', 'lsl', 'lsr', 'asr'])} ${d}, ${a}, ${b}`,
      () => `${r.pick(['add', 'sub', 'adds', 'subs'])} ${d}, ${a}, ${b}, ${r.pick(['lsl', 'lsr', 'asr'])} #${r.int(0, W - 1)}`,
      () => `${r.pick(['add', 'sub', 'subs'])} ${reg('x')}, ${reg('x')}, ${reg('w')}, ${r.pick(['sxtw', 'uxtw', 'uxtb', 'sxtb'])} #${r.int(0, 4)}`,
      () => `${r.pick(['lsl', 'lsr', 'asr'])} ${d}, ${a}, #${r.int(0, W - 1)}`,
      () => `${r.pick(['madd', 'msub'])} ${d}, ${a}, ${b}, ${e}`,
      () => `${r.pick(['smull', 'umull'])} ${reg('x')}, ${reg('w')}, ${reg('w')}`,
      () => `smaddl ${reg('x')}, ${reg('w')}, ${reg('w')}, ${reg('x')}`,
      () => `${r.pick(['cmp', 'cmn', 'tst'])} ${a}, ${b}\ncset ${d}, ${r.pick(CC)}`,
      () => `cmp ${a}, #${r.int(-300, 300)}\ncsel ${d}, ${a}, ${b}, ${r.pick(CC)}\ncsinc ${e}, ${a}, ${b}, ${r.pick(CC)}`,
      () => `cinc ${d}, ${a}, ${r.pick(CC)}\ncneg ${e}, ${b}, ${r.pick(CC)}`,
      () => `${r.pick(['sxtw'])} ${reg('x')}, ${reg('w')}\n${r.pick(['sxtb', 'sxth'])} ${d}, ${reg('w')}\n${r.pick(['uxtb', 'uxth'])} ${reg('w')}, ${reg('w')}`,
      () => `${r.pick(['neg', 'mvn'])} ${d}, ${a}`,
      () => `movz ${d}, #${r.int(0, 65535)}, lsl #16\nmovk ${d}, #${r.int(0, 65535)}`,
      () => `ldr${r.pick(['b', 'h', 'sb', 'sh'])} ${reg('w')}, [x9, #${2 * r.int(0, 12)}]\nldrsw ${reg('x')}, [x9, #${4 * r.int(0, 6)}]`,
      () => `str${r.pick(['b', 'h'])} ${reg('w')}, [x9, #${2 * r.int(0, 12)}]\nstp ${reg('x')}, ${reg('x')}, [x9, #${8 * r.int(0, 2)}]\nldp ${c}1, ${c}2, [x9, #${8 * r.int(0, 2)}]`,
      () => `scvtf s0, ${reg('w')}\nscvtf s1, ${reg('w')}\n${r.pick(['fadd', 'fsub', 'fmul', 'fmax', 'fmin'])} s2, s0, s1\nfcmp s0, s1\ncset ${d}, ${r.pick(CC)}\nfcvtzs ${e}, s2`,
      () => `fmov s3, #0.5\nscvtf s0, ${reg('w')}\nfmul s0, s0, s3\nfneg s0, s0\nfabs s1, s0\nfsqrt s1, s1\nfmov ${reg('w')}, s1`,
    ])())
  }
  const regs = { x9: { buf: 'm' } }
  for (let i = 0; i < 8; i++) regs['x' + i] = edge()
  out.push('eor x0, x0, x1', 'eor x0, x0, x2, lsl #1', 'eor x0, x0, x3, lsl #2', 'eor x0, x0, x4, lsl #3', 'eor x0, x0, x5, lsl #4', 'eor x0, x0, x6, lsl #5', 'eor x0, x0, x7, lsl #6', 'ret')
  add(`random/${s}`, out.join('\n'), { regs, bufs: { m: { type: 'i32', data: r.ints(8, -2e9, 2e9) } } })
}

const DIR = { u8: '.byte', i8: '.byte', i16: '.hword', u16: '.hword', i32: '.word', u32: '.word', i64: '.quad', f32: '.single' }
const SZ = { u8: 1, i8: 1, i16: 2, u16: 2, i32: 4, u32: 4, i64: 8, f32: 4 }
let s = '.text\n', table = '', data = '.data\n'
items.forEach((it, i) => {
  const src = it.src.replace(/\/\/.*$/gm, '').replace(/([A-Za-z_]\w*):/g, `L${i}_$1:`).split('\n').map(l => l.replace(/^((?:\s*\w+:)?\s*(?:b|bl|b\.\w+|cbz\s+\w+,|cbnz\s+\w+,)\s+)([A-Za-z_]\w*)\s*$/, `$1L${i}_$2`)).join('\n')
  s += `.p2align 2\nfn${i}:\n${src}\n.p2align 2\nset${i}:\n`
  for (const [r, x] of Object.entries(it.regs)) {
    if (typeof x === 'object') s += `ldr ${r}, =buf${i}_${x.buf}${x.off ? '+' + x.off : ''}\n`
    else if (/^[sd]/.test(r)) throw new Error('float inputs are not recorded')
    else s += `ldr ${r}, =${x}\n`
  }
  s += `b fn${i}\n.ltorg\n`
  data += Object.entries(it.bufs).map(([n, b]) => `.p2align 4\nbuf${i}_${n}: ${b.data.length ? DIR[b.type] + ' ' + b.data.join(', ') : ''}\n.space 4\n`).join('')
  table += `extern long set${i}(void); ${Object.keys(it.bufs).map(n => `extern unsigned char buf${i}_${n}[];`).join(' ')}\n`
})
s += items.map((_, i) => `.global set${i}`).join('\n') + '\n' + data.replace(/^(buf\w+):/gm, '.global $1\n$1:')
const c = `#include <stdio.h>\n${table}static void hex(unsigned char*p,int n){putchar(' ');putchar('.');for(int i=0;i<n;i++)printf("%02x",p[i]);}\nint main(){\n${items.map((it, i) => `printf("%016lx", set${i}());${Object.entries(it.bufs).map(([n, b]) => `hex(buf${i}_${n},${b.data.length * SZ[b.type]});`).join('')}putchar('\\n');`).join('\n')}\n}`
const dir = mkdtempSync(join(tmpdir(), 'alchemy-arm-'))
writeFileSync(join(dir, 'k.s'), s); writeFileSync(join(dir, 'm.c'), c)
execFileSync('aarch64-linux-gnu-gcc', ['-static', '-O0', '-o', join(dir, 'k'), join(dir, 'm.c'), join(dir, 'k.s')], { stdio: 'inherit' })
const lines = execFileSync('qemu-aarch64', [join(dir, 'k')], { timeout: 60000 }).toString().trim().split('\n')
if (lines.length !== items.length) throw new Error(`Expected ${items.length} results, got ${lines.length}`)
const res = items.map((it, i) => { const [x0, ...b] = lines[i].split(' '); return { ...it, x0, out: Object.fromEntries(Object.keys(it.bufs).map((n, j) => [n, b[j].slice(1)])) } })
writeFileSync(new URL('../tests/arm-native.json', import.meta.url), '[\n' + res.map(r => JSON.stringify(r)).join(',\n') + '\n]\n')
rmSync(dir, { recursive: true })
console.log(`${res.length} programs assembled and run under QEMU`)
