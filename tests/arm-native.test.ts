import { expect, test } from 'vitest'
import native from './arm-native.json'
import { Machine, assemble } from '../src/engine/arm.ts'
/** These return a moved pointer in x0. Addresses differ between machines, so only their buffers are compared. */
const POINTER = /^(c04\.l06\.t1|c05\.l07\.t1|c07\.l06\.t3|rosetta\/5)/
const hex = (b: Uint8Array) => [...b].map(x => x.toString(16).padStart(2, '0')).join('')
test('the simulator matches results recorded from a real assembler under QEMU', () => {
  const bad: string[] = []
  for (const c of native as any[]) {
    try {
      const m = new Machine(assemble(c.src), c).run()
      if (!POINTER.test(c.id) && m.x[0].toString(16).padStart(16, '0') !== c.x0) bad.push(`${c.id}: x0 ${m.x[0].toString(16)} != ${c.x0}\n${c.src}`)
      for (const [n, h] of Object.entries(c.out)) if (hex(m.region(n).bytes) !== h) bad.push(`${c.id}: buffer ${n}`)
    } catch (e) { bad.push(`${c.id}: ${(e as Error).message}`) }
  }
  expect(native.length).toBeGreaterThan(400)
  expect(bad).toEqual([])
})
