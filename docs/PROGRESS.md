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

## Pages review of ac0c665

- **Blocking launch bug.** The Jekyll workflow published the source index with an absolute /src/main.tsx URL. Removed it. Publish the Vite dist directory with the manual Pages workflow.
- **Startup.** The welcome screen now loads without the course screens or CodeMirror. The worker still downloads both in the background for offline use. Initial JS fell from 241.62 to 21.83 kB gzip. In three fresh Chromium contexts per build at 100 ms latency and 200 kB/s download, median time to the first welcome button was 1.466 s before and 0.366 s after. This compares locally served, gzipped production builds. The old live site did not serve a functional build.
- **Offline and navigation.** Scoped cache cleanup to the registered path, reused fingerprinted assets, preserved direct access to licence files and handled malformed URL escapes. Earlier unscoped caches are left intact because their owner is ambiguous. An older installation may need to download Python once more.
- **Redistribution.** Settings links to bundled [MIT](https://opensource.org/license/mit) and [font](https://openfontlicense.org/open-font-license-official-text/) notices, [Pyodide source](https://github.com/pyodide/pyodide/tree/314.0.8) and [MPL terms](https://www.mozilla.org/en-US/MPL/2.0/#distribution-of-executable-form), and CPython notices. Recheck runtime versions, upstream sources and included native libraries when upgrading. This review does not establish rights to every item in the course or clear the project name. The repository has no project-wide licence. The owner should decide what reuse to permit.
- **Privacy.** Progress and drafts use browser storage. Reset keeps drafts. [GitHub Pages logs IP addresses](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages). Other sites on the same origin share browser storage access. Use a separate origin if isolation is required.
- **Verification.** Unit tests, coverage report, production build and Chromium subpath checks passed, including offline Python, app updates with drafts, offline notices, cache separation and malformed navigation.

## Licensing update

The owner selected MIT for software and CC BY-NC-SA 4.0 for course material.
This resolves the earlier open licensing decision. See the README for mixed
files, branding and third-party notices. The build copies the root notices
into the offline cache and downloadable workbook crates include LICENSE.

## Review of 3a93c18

- Guest work stays in IndexedDB. Signed-in sessions use tab storage and a revision-checked Supabase snapshot. Row-level policies restrict access by user ID. A private team list gates registration. The deletion function has elevated rights only to delete the current authenticated user, with no caller-supplied ID. This intentional permission triggers a Supabase advisor warning.
- Prevented stale tab refreshes from replacing pending changes. Backups preserve draft timestamps, read keys and values together and reject broken intervals and skills checks. Failed draft writes now have a visible warning.
- The new layout defaults to white, keeps the dark option and removes three web fonts totalling about 65 kB. Account code loads separately. The worker still downloads deferred chunks for offline use.
- Tests cover two isolated browser contexts using simulated Auth and PostgREST responses. Database tests exercise real grants, policies, revisions, registration checks and cascading deletion in a transaction. Email delivery requires a real team mailbox.
