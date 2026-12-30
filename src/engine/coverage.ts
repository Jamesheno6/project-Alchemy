import { LESSONS, REVIEW_BANK, tasksFor } from '../content/index.ts'
import { CHAPTERS, PLANNED, SKILLS } from '../content/skills.ts'
import { LABS } from '../content/labs.ts'
export const RUNS: Record<string, string> = { python: 'real Python (Pyodide)', arm: 'AArch64 teaching simulator', trace: 'AArch64 teaching simulator', rust: 'recorded rustc runs', breaker: 'real Python, or compiled Rust as WebAssembly', predict: 'answer check', choice: 'answer check', order: 'structured check', bytes: 'structured check' }
export function coverage() {
  const tasks = [...LESSONS.flatMap(l => l.tasks), ...REVIEW_BANK]
  const kinds: Record<string, number> = {}
  for (const t of tasks) kinds[t.kind] = (kinds[t.kind] ?? 0) + 1
  return {
    lessons: { playable: LESSONS.length, planned: PLANNED.length, total: LESSONS.length + PLANNED.length },
    chapters: CHAPTERS.map(c => ({ n: c.n, title: c.title, playable: LESSONS.filter(l => l.chapter === c.n).length, planned: PLANNED.filter(l => l.chapter === c.n).length })),
    tasks: { total: tasks.length, lesson: LESSONS.flatMap(l => l.tasks).length, review: REVIEW_BANK.length, byKind: kinds, gradedBy: RUNS },
    skills: SKILLS.map(s => { const t = tasksFor(s.id); return { id: s.id, tasks: t.length, forms: new Set(t.map(x => `${x.kind}/${x.mode}`)).size, transfer: t.filter(x => x.transfer).length } }),
    promptLabs: LABS.length,
    projects: { playable: 0, planned: ['ML classifier', 'Software renderer', 'Neural shading (optional)'] },
    gaps: ['Chapters 8 to 16 are outlined, not written.', 'Both capstones and the combined challenge are not built.', 'Rust exercises offer a fixed set of edits and fixed test cases. Free-form Rust needs the Cargo workbook on a computer.', 'NEON, performance labs and the Apple Silicon extension are not built.'],
  }
}
