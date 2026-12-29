import type { Lesson, Task } from '../engine/types.ts'
type Bare<T> = T extends any ? Omit<T, 'id'> : never
export type NewTask = Bare<Task>
type NewLesson = Omit<Lesson, 'tasks' | 'chapter'> & { tasks: NewTask[] }
/** Task IDs come from position. Append new tasks at the end, or saved evidence will point at the wrong one. */
export const lesson = (l: NewLesson): Lesson => ({ ...l, chapter: +l.id.slice(1, 3), tasks: l.tasks.map((t, i) => ({ ...t, id: `${l.id}.t${i + 1}` }) as Task) })
export const bank = (prefix: string, ts: NewTask[]): Task[] => ts.map((t, i) => ({ ...t, id: `${prefix}.${i + 1}` }) as Task)
export const py = (src: string) => ({ lang: 'python' as const, src })
export const rs = (src: string) => ({ lang: 'rust' as const, src })
export const asm = (src: string) => ({ lang: 'arm' as const, src })
export const list = (xs: number[]) => `[${xs.join(', ')}]`
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
export const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0)
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
