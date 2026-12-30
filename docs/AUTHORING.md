# Adding a lesson

Lessons are data in `src/content/chNN.ts`. The types in `src/engine/types.ts` are the schema, and `npm test` is the validator.

## Steps

1. Add a `lesson({...})` to the chapter file. For a new chapter, create `chNN.ts`, add it to `LESSONS` in `src/content/index.ts`, and remove the lesson's title from `PLANNED` in `src/content/skills.ts`.
2. If it teaches something new, add the skill to `SKILLS`. Every skill needs at least three different forms of task, counting lessons and the review bank in `bank.ts`.
3. Run `npm test` and `npx tsc --noEmit`. After changing a Rust task run `npm run rust:record`. After changing AArch64 run `npm run arm:record`.
4. Run `npm run coverage`, then play the lesson.

## A validated example

This is the shape of a small lesson. Every lesson in `ch01.ts` to `ch06.ts` passes the full validator, so copy from there: `c01.l03` for Python, `c01.l05` for Rust, `c06.l07` for AArch64.

```ts
lesson({
  id: 'c01.l01', title: 'A pixel is a number', lang: 'python', domain: 'gfx', minutes: 5, mode: 'read',
  objective: 'Read an arithmetic expression and predict the value it produces.',
  skills: ['value.concept', 'value.python'],   // what success is evidence for
  needs: [],                                   // skills to show first
  teach: 'Short, then code, then one idea.',
  more: 'Optional depth, folded away.',
  tasks: [
    { kind: 'predict', mode: 'read', skills: ['value.python'], prompt: 'What does this print?',
      hints: ['A question about the first step.', 'A partial step.'],
      gen: r => {                              // r is seeded, so a failure can be replayed
        const a = r.int(20, 60), b = r.int(2, 4)
        return { code: py(`print(${a} + 10 * ${b})`), answer: `${a + 10 * b}`,
          wrong: { [`${(a + 10) * b}`]: '#precedence|You added first.' },
          explain: `10 × ${b} first, then + ${a}.` }
      } },
  ],
  evidence: 'You can evaluate a pixel expression.',
})
```

`#precedence|` links a wrong answer to a named misconception in `diagnostic.ts`.

## Rules that are easy to break

- **Append tasks, never insert or reorder them.** Task IDs come from position, and saved progress refers to them.
- Import with the `.ts` extension, and do not import JSON or `?raw` files into content. Node scripts load these files directly.
- Python tasks need a `solution` that passes and `faulty` versions that fail. AArch64 tasks need the same.
- Accept any correct solution. If a technique is required, use the separate technique check.
- Hints go from a question, to the state, to a partial step. Do not give the answer: the worked solution is separate.
- Use Australian English. Teach directly, and do not praise guesses.

## What the validator catches

Missing or circular prerequisites, unknown skills, duplicates, tasks without hints, answers that disagree with real CPython or the simulator, reference solutions that fail, faulty versions that pass, skills without enough variety, and learners who could get stuck by following the recommendations.
