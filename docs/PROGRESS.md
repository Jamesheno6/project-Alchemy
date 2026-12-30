# Progress and resume notes

Read this first, then `docs/MASTER-PROMPT.md`, which is the specification. Numbers per chapter, skill and task type are in `docs/coverage.json`, written by `npm run coverage`.

## State

| Release step in the specification | State |
| --- | --- |
| 1. Prove the hardest parts | Done |
| 2. Playable route | Done |
| 3. Expand the curriculum | **Chapters 1 to 7 of 16.** 56 of 128 lessons, 159 tasks, 3 Prompt Labs |
| 4. Verify delivery | Done for what exists, in Chromium only (see `docs/LIMITS.md`) |
| 5. Hand over | Done for this release |

## Not built

- Chapters 8 to 16. Their 72 lesson titles are in `PLANNED` in `src/content/skills.ts`.
- The classifier capstone, the renderer capstone, and the optional combined challenge.
- NEON, performance labs, and the Apple Silicon extension.
- Live AI providers and their consent screen.
- Randomised cases for Rust repair exercises. The recorded cases are fixed.

## Next task

Write chapter 8, *Matrices and batches*. It is needed by both capstones and depends only on chapter 6.

1. Add skills `matrix.concept`, `matrix.python`, `matrix.rust` and `matrix.arm` in `src/content/skills.ts`, needing the matching `dot` skills and `address.concept`. Also add the topic to `TOPIC` in `src/engine/placement.ts` and the row to `Skills` in `src/ui/home.tsx`.
2. Write `src/content/ch08.ts` using the eight chapter 8 titles in `PLANNED`, then remove those titles. `ch07.ts` is the newest example. Finish with the specification's evidence: transform a mesh and compute a small dense layer.
3. Add review tasks, a `ROSETTA[8]` entry with its registers in `scripts/record-arm.mjs`, and run everything in `docs/AUTHORING.md`.

After that, go in dependency order: 9 and 10 lead to the classifier, and 11 and 12 lead to the renderer.

## Decisions to keep

- Recorded `rustc` results, not a compiler in the browser. The label must always say so.
- Evidence from hints and revealed solutions is stored separately and never counts as mastery.
- A failed Python download, a stopped run or a syntax error is not evidence about the learner. In the skills check only, submitting code with a syntax error does count as a miss.
- XP never affects recommendations.
- Publishing is manual. Do not add an automatic deploy without the owner's approval.
