import { describe, expect, test } from 'vitest'
import { Machine, assemble, traceAsks } from '../src/engine/arm.ts'
import type { ArmSetup } from '../src/engine/types.ts'
const run = (src: string, s: ArmSetup = { regs: {} }) => new Machine(assemble(src + '\nret'), s).run()
describe('AArch64 simulator', () => {
  test('writing W clears the upper half of X', () => expect(run('mov x0, #-1\nmov w0, #5').read('x0')).toBe(5n))
  test('ldrsw keeps the sign and ldr w does not', () => {
    const s: ArmSetup = { regs: { x0: { buf: 'a' } }, bufs: { a: { type: 'i32', data: [-2] } } }
    expect(run('ldrsw x1, [x0]', s).read('x1')).toBe(-2n)
    expect(run('ldr w1, [x0]', s).read('x1')).toBe(4294967294n)
  })
  test('memory is little-endian', () => {
    const m = run('mov w1, #0x102\nstr w1, [x0]', { regs: { x0: { buf: 'a' } }, bufs: { a: { type: 'u8', data: [0, 0, 0, 0] } } })
    expect(m.buffer('a')).toEqual([2, 1, 0, 0])
  })
  test('taken and untaken branches', () => {
    const src = 'cmp w0, #3\nb.lt low\nmov w1, #1\nret\nlow: mov w1, #2'
    expect(run(src, { regs: { w0: 2 } }).read('w1')).toBe(2n)
    expect(run(src, { regs: { w0: 3 } }).read('w1')).toBe(1n)
  })
  test('an out-of-bounds read names the buffer and the line', () => {
    expect(() => run('nop\nldr w1, [x0, #8]', { regs: { x0: { buf: 'a' } }, bufs: { a: { type: 'i32', data: [1, 2] } } })).toThrow(/byte 8 of "a", which holds 8 bytes/)
  })
  test('endless loops stop', () => expect(() => run('here: b here')).toThrow(/Stopped after 5000 steps/))
  test('running past the end is an error', () => expect(() => new Machine(assemble('nop'), { regs: {} }).run()).toThrow(/ran past the last instruction/))
  test.each([['vadd.i32 q0, q1, q2', /outside this simulator/], ['ldr r0, [r1]', /Cannot read/], ['add x0, w1, w2', /cannot mix register widths/], ['ldr w0, [w1]', /64-bit X register/], ['b nowhere', /no label/],
    ['mov w0, #123456', /movz then movk/], ['add w0, w1, #5000', /0 to 4095/], ['ldr w0, [x1, x2, lsl #3]', /scaled by 2/], ['and w0, w0, #5', /logical immediate/], ['add w0, w1', /needs 3 operands/], ['constructor w0', /outside/], ['b.zz x', /not a condition/], ['cmp w0, #0\nb constructor', /no label/]])('rejects %s', (src, why) => expect(() => assemble(src)).toThrow(why))
  test('stack must stay aligned', () => expect(() => run('sub sp, sp, #8\nstr x0, [sp]')).toThrow(/multiple of 16/))
  test('trace stops give the ledger totals', () => {
    const a = traceAsks('mov x3, #0\nloop: ldr w4, [x0], #4\nldr w5, [x1], #4\nsmaddl x3, w4, w5, x3 //? x3\nsubs x2, x2, #1\nb.ne loop\nret', { regs: { x0: { buf: 'a' }, x1: { buf: 'b' }, x2: 3 }, bufs: { a: { type: 'i32', data: [2, -1, 3] }, b: { type: 'i32', data: [4, 5, 2] } } }, 9)
    expect(a.map(x => x.answer)).toEqual(['8', '3', '9'])
  })
})
