import type { Lesson, Task } from '../engine/types.ts'
import { ch01 } from './ch01.ts'
import { ch02 } from './ch02.ts'
import { ch03 } from './ch03.ts'
import { ch04 } from './ch04.ts'
import { ch05 } from './ch05.ts'
import { ch06 } from './ch06.ts'
import { ch07 } from './ch07.ts'
import { BANK } from './bank.ts'
import { FOLLOWUPS, PROBES } from './diagnostic.ts'
import { PROMPT_BANK } from './labs.ts'
export const LESSONS: Lesson[] = [...ch01, ...ch02, ...ch03, ...ch04, ...ch05, ...ch06, ...ch07]
export const REVIEW_BANK: Task[] = [...BANK, ...PROMPT_BANK]
export const DIAGNOSTIC: Task[] = [...PROBES, ...FOLLOWUPS].map(p => p.task)
export const TASKS = new Map<string, Task>([...LESSONS.flatMap(l => l.tasks), ...REVIEW_BANK, ...DIAGNOSTIC].map(t => [t.id, t]))
export const lessonById = (id: string) => LESSONS.find(l => l.id === id)
/** Tasks that can review or challenge a skill. Bank items come first, then lesson tasks with fresh data. */
export const tasksFor = (skill: string): Task[] => [...REVIEW_BANK, ...LESSONS.flatMap(l => l.tasks)].filter(t => t.skills.includes(skill))
