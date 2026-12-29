# Project Alchemy — The Journey to Mastery

## Mandate for the coding agent

Build a working, local-first learning application called **Project Alchemy** with the subtitle **The Journey to Mastery**. Teach me to design, implement, test, explain and optimise numerical software in Python, Rust and 64-bit ARM assembly (AArch64). My two destinations are machine learning and real-time 3D graphics engines. A third skill runs through both tracks. I want to direct a small, imperfect AI model precisely enough to get useful code, find its mistakes and prove the result works.

Act as a senior systems engineer, curriculum designer and product designer. Inspect the workspace and its instructions first. Keep the learning app independent of any existing game engine or similarly named project. If the workspace contains unrelated work, use a new subdirectory. Preserve existing changes. State your assumptions briefly, then implement and test. Do not stop at a proposal, a landing page or a curriculum outline. Do not publish or change remote settings without my approval.

I am a computer science student. I have some programming and educational ARM simulator experience. Check my actual skills. My main development machine is an Apple Silicon Mac, and I also want useful five-minute sessions on my phone. Use Australian English. Teach directly, explain unfamiliar terms and avoid praise for guesses.

## Design the learning experience around one problem at a time

Start with the most readable expression of an idea and gradually expose what the machine does. Keep the problem, diagram, inputs, variable names, expected output and test cases stable while changing the implementation.

1. **Python — What are we computing?** Predict an output, build a clear reference implementation, identify the invariant and write a test. Introduce libraries after the underlying operation makes sense.
2. **Rust — How is the data represented and accessed?** Rebuild the same behaviour with explicit types, slices, ownership and error handling. Start with safe, idiomatic Rust. Justify each optimisation with a hypothesis, a correctness check and a measurement plan.
3. **AArch64 — What does the CPU actually do?** Trace a short relevant section. Connect a source expression to registers, byte offsets, loads, arithmetic, flags and branches. Progress from reading to repairing to writing routines. Distinguish hand-written teaching examples from actual compiler output.
4. **Transfer — Where else does this work?** Apply the idea in the other domain with an unfamiliar input. Later, reverse the direction and ask me to infer a high-level algorithm from a trace.

Keep each short lesson in one primary language. Group related lessons into blocks. At every switch show a brief bridge with “Already known”, “What changes” and one prediction. Let me pin the previous version. Use two panes on desktop and a toggle that preserves scroll position on mobile. Reveal all three versions together only on request. Offer extra practice in the current language before moving on.

Never teach a fixed speed ranking between languages. Compare Python loops, optimised library calls, compiler-generated machine code and hand-written routines fairly. Explain what runs on the CPU and what a GPU shader would do. Do not infer native performance from a simulator, browser timer or instruction count alone.

## First launch and adaptive placement

Open with a short choice of daily session length and application interests. Then give a resumable diagnostic covering **all three languages** before recommending a path. Offer an explicit “Start from foundations” bypass. Never require an account, a compiler installation or a long questionnaire.

- Begin with nine short probes, three per language. Include reading, tracing and modifying code. Use up to six targeted follow-ups where evidence is weak or contradictory. Include at least one shared numerical task and one debugging task. Allow “I don't know” without penalty. Track skipped skills as unknown. Avoid speed-based grades.
- Probe Python iteration, indexing and functions, Rust types, ownership and slices, and AArch64 register widths, arithmetic and loads. Separate mathematical gaps from syntax gaps. For example, if I fail a dot product, ask me to match the pairs visually before concluding that the loop was the problem.
- Track the underlying concept separately from my ability to read, trace, debug and write it in each language. Keep prompting and verification skills separate too. Store evidence for each decision. Avoid invented precision from a handful of answers.
- Use a prerequisite graph with stable skill IDs. A single correct guess can trigger a harder probe. Let two independent unaided successes on different items, including a repair or construction task, provisionally skip a skill. Confirm it later with a fresh transfer task. Provide a challenge test for any prerequisite.
- Recommend the next ready lesson, explain why and offer alternatives. Allow manual review, a harder challenge, a retest or a different domain. Keep advanced work open in a strong language while repairing gaps in a weaker one.
- Show a concrete result like “You can write Python loops and trace Rust slices. You treated an array index as a byte offset twice. Next, step through three 32-bit loads.” Never force a Python restart because ARM is new.
- Test at least four learner profiles, including a complete beginner, a strong Python user new to systems programming, a strong systems user with weak maths, and someone who can read all three but cannot yet write working code. Their routes must differ.

## A full, connected curriculum

Build a map of **16 chapters with at least eight distinct lessons each**, plus reviews, projects and challenge tests. Aim for 128 or more substantive lessons. A changed number, a retry and a translation of the same question do not each count as new lessons. Give every chapter a concrete outcome I can run, inspect or explain. Introduce the required maths visually and just in time.

| Chapter | Concepts and progression | Evidence I should produce |
| --- | --- | --- |
| 01. Values become pixels | Values, expressions, types, integer ranges, assignment, registers | Predict and repair a pixel brightness adjustment |
| 02. Decisions and bounds | Comparisons, Boolean logic, signedness, flags, conditional branches | Clamp brightness correctly at both boundaries |
| 03. Repeat and accumulate | Loops, counters, empty inputs, invariants, off-by-one errors | Sum a row of pixels and trace every iteration |
| 04. From index to address | Lists, contiguous buffers, arrays, slices, stride, byte offsets, loads and stores | Locate a vertex component in memory and fix a stride bug |
| 05. Functions and contracts | Parameters, return values, ownership, borrowing, stack frames, calling conventions | Design and test a reusable vector operation |
| 06. One operation, two worlds | Vectors, dot products, bias, normals, units and sign | Use the same kernel for a neuron and a lighting calculation |
| 07. Numerical reasoning | Binary fractions, floating-point precision, rounding, tolerances, normalisation, zero length | Explain and fix a broken vector comparison |
| 08. Matrices and batches | Shapes, matrix multiplication, layout, transforms, batching, locality | Transform a mesh and compute a small dense layer |
| 09. Learning from error | Prediction, loss, slopes, finite differences, gradients, learning rate | Fit a line and diagnose a diverging update |
| 10. From weights to inference | Activations, backpropagation, train/test split, overfitting, reproducibility | Train a tiny classifier and verify Rust inference against Python |
| 11. Seeing in 3D | Coordinate spaces, camera, projection, clipping, perspective divide | Make a wireframe cube rotate and repair a camera bug |
| 12. From triangles to pixels | Edge functions, barycentric coordinates, depth, normals, shading | Rasterise overlapping triangles and debug hidden surfaces |
| 13. Where time goes | Work per frame, profiling, allocations, memory bandwidth, caches, data layout | Compare two vertex or tensor layouts using the same workload |
| 14. Reading optimised code | Compiler output, scalar loops, registers, branches, AArch64 SIMD/NEON, tails | Explain a vectorised kernel and test a non-multiple length |
| 15. CPU and GPU collaboration | Parallelism, buffers, dispatch, synchronisation, transfer costs, frame budgets | Decide where a batch of transforms belongs and defend it with evidence |
| 16. Integration and verification | Interfaces, regression tests, portability, benchmarking, AI-assisted review | Deliver the two capstones and defend one performance decision |

Chapters 9–10 and 11–12 can branch after shared foundations. Let me choose which pair comes first and bring them back together for performance work. Keep a recurring example from the other domain in each branch. Require only the dependencies a lesson actually uses. Give me an optional Apple Silicon extension for inspecting native compiler output, profiling Rust and exploring Metal. Keep the core path usable without a Mac.

**ML capstone.** Train a small classifier on deterministic synthetic data in Python. Export weights with a documented shape and order. Reproduce inference in Rust, trace one AArch64 inner loop, test mismatched dimensions and compare predictions and intermediate values on held-out examples.

**Graphics capstone.** Develop a software renderer from a wireframe cube into a depth-tested, lit scene. Use a Python reference, a Rust implementation and one AArch64 kernel study. Compare selected pixels, images and frame-time distributions where native measurements are available. Include a deliberate bug I must localise.

**Optional combined challenge.** Train a tiny model to approximate a known shading function. Compare it to the exact formula on unseen normals. Quantify image error, memory and execution cost. A well-supported decision to keep the simple formula is a valid success.

## Make this lesson the quality benchmark

**Chapter 6 · A neuron and a light share a calculation**

Show two rows of three values, `a = [2, -1, 3]` and `b = [4, 5, 2]`. Ask me to predict what multiplying aligned pairs and adding the products will produce. Reveal the ledger progressively after my attempt.

| Index | Pair | Product | Running total | Offset in each i32 buffer |
| --- | --- | ---: | ---: | ---: |
| 0 | 2 × 4 | 8 | 8 | 0 bytes |
| 1 | −1 × 5 | −5 | 3 | 4 bytes |
| 2 | 3 × 2 | 6 | 9 | 8 bytes |

- **Python block.** Ask me to implement a dot product for equal-length integer inputs. Accept multiple algorithms. Define the empty result as zero. Ask what happens if an ordinary zip silently drops an extra element. Require an explicit mismatch error in this exercise.
- **Rust block.** Keep the same values. Ask which arguments need to be borrowed, why the elements can be read without taking ownership and how to report a mismatch. Use i32 inputs, widen operands before multiplying and constrain generated cases so every partial sum fits i64. Include a multiplication that overflows i32 but fits i64.
- **Assembly block.** Start from validated equal lengths. Show two independent buffer base addresses, an element count and a running total. Link the current pair to a memory view. Trace signed 32-bit values contributing to a 64-bit sum, including the negative element. Ask why advancing by one byte is wrong. Let me repair the step and replay it. Do not show Python list storage as a flat i32 array.
- **Transfer.** A neuron adds a bias of −4 to the original result. Ask for the pre-activation value. Then switch to floating-point unit vectors for lighting, using a surface normal of (0, 0, 1) and a direction towards the light of (0, 0.6, 0.8). Predict the clamped dot product and reverse the light. Explain the change of input contract. Author checks are 5, 0.8 and 0 respectively. Keep answers hidden until appropriate.
- **Retention.** In a later session give me a broken similarity calculation, remove the scaffold and ask for a counterexample before a repair.

For each new concept use a short intuition, a concrete trace, one prediction, active construction, informative feedback and an unfamiliar transfer problem. Ask for an explanation only when it reveals something important. Keep extra theory, derivations and diagrams available without interrupting the exercise.

## Practice and grading

Use a mix of output prediction, line ordering, completing expressions, writing from scratch, debugging, register tracing, drawing memory layouts, choosing tests, reviewing code and defending performance decisions. Mobile alternatives must preserve the reasoning required. A drag-and-drop answer alone cannot prove independent coding ability.

For each core skill provide at least three genuinely different challenge forms, such as construction, repair and transfer. Within a form use reproducible seeded data. Vary control flow, input shapes, variable names, bug types and application contexts where appropriate. Save the seed and content version so I can replay a failure. Keep retries fresh and avoid repeating the same question immediately.

Grade observable behaviour against a clear contract. Accept equivalent solutions, including loops and iterators. Use public examples plus fresh cases, edge cases and relevant properties. Check mutations, error behaviour and numerical tolerances when specified. Give a minimal failing input, expected and actual values, and a focused hint. If the exercise explicitly requires a technique, score that requirement separately. Label tests shipped to the client as inspectable. Do not present them as secret.

Use a progressive hint ladder. First ask a diagnostic question, then visualise state, then reveal a partial step, then offer a worked solution on request. Require a fresh unaided attempt before counting mastery after a reveal. Track independent success, assisted success and recurring misconceptions separately. Schedule short retrieval reviews at adjustable intervals such as 1, 3, 7, 14 and 30 days. Revisit the specific missed skill after a lapse.

## Teach me to direct a small AI model

Build **Prompt Lab** into the first playable release. It must teach specification, decomposition, verification and revision even when no model is installed.

1. Give me a vague request such as “Make this Rust dot product faster.” Ask me to identify missing information and write a short brief covering signature, input representation, mismatch behaviour, overflow policy, permitted dependencies, representative workload and acceptance tests.
2. In offline practice, let me construct or edit the brief, then review clearly labelled, pre-authored candidate patches. Include plausible failures such as silently truncating unequal inputs, widening a product too late, allocating a temporary vector or claiming a speedup without evidence. Include correct alternatives so rejection is not always rewarded.
3. Require me to predict a failure, write or choose a discriminating test, examine the result and revise the instruction. For example, inputs [50000] and [50000] should produce 2500000000 under the widened contract. An ordinary small example may miss the bug.
4. Score the requirements I specified through structured choices, the faults my tests actually expose, the correctness of the accepted patch and whether the evidence supports the performance claim. Show a rubric for self-review of free prose. Do not pretend keyword matching can judge arbitrary prompts or that a scripted response was generated live.
5. Gradually remove the checklist. Progress from one function to a multi-file change. Give the model a small context budget, ask me to select the relevant files and require a regression test. Reward clear, minimal constraints and verified outcomes. Never reward prompt length.

Define a small provider interface for future local and cloud models with separate hint, attempt review and candidate generation operations. Ship an offline fixture provider and contract tests now. Keep live providers disabled by default. Later support an explicitly configured local service or a server-side cloud gateway. Show exactly what would be sent and require opt-in. Keep private keys out of static assets and browser storage. Treat generated code as untrusted. The deterministic grader owns correctness and progression. The model can explain, ask questions and propose changes.

## Platform and execution

Prefer a single responsive, installable progressive web app built with TypeScript and a static build tool such as Vite. Use an existing suitable stack if present. Support a local HTTP server, a GitHub Pages project subpath and installation where supported. No mandatory backend, paid API, sign-in, tracking or always-online dependency. Verify changing toolchain and platform details against official documentation before relying on them.

- **Python.** Use a browser runtime such as Pyodide in a dedicated worker. Lazy-load and cache it, support cancellation and recovery from infinite loops, and provide a small offline fallback activity while it loads. Isolate learner code from app data and network access as far as the supported platform permits. A worker alone is not a security boundary. Document protection limits.
- **Rust.** Supply real browser exercises using verified traces, structured edits and precompiled examples with explicit labels. Precompiled WebAssembly demonstrates the compiled example only. For free-form Rust, provide a downloadable Cargo exercise with tests and a documented local workflow, or a verified browser compiler if practical. Keep full mobile participation possible through substantive structured tasks. Distinguish “structured check”, “reference run”, “self-reported local pass” and “compiled submission”. Never claim arbitrary Rust ran when it did not.
- **AArch64.** Provide a bounded, single-step teaching simulator for a documented subset. Include a program counter, W/X register views, flags, little-endian memory, loads, stores, arithmetic, comparisons and branching as lessons require. Reject unsupported instructions clearly. Test width changes, negative values, taken and untaken branches, invalid memory accesses and step limits. Use verified traces for advanced instructions outside the subset. Distinguish AArch64 from older 32-bit teaching dialects and label platform-specific conventions.
- **Offline and state.** Store progress, code drafts, attempts, seeds and review dates in versioned IndexedDB. Support validated JSON export and import between devices with a conflict preview. Explain that local data is device- and origin-specific. Cache the app shell and downloaded lesson packs. Show runtime download sizes, readiness, retry and offline availability. Keep code drafts intact during updates. Test under a non-root URL and avoid server-only routes.
- **Performance labs.** Use repeatable inputs, optimised builds, warm-up, multiple trials and correctness checks. Record hardware, compiler settings, workload, median and variation. Separate setup and kernel costs. Distinguish measured data from illustrative examples. Do not run arbitrary native submissions through an unrestricted local command service.

## Product and content design

Create an original visual identity inspired by a well-equipped engineering workbench. Use a legible dark or light canvas, restrained copper and teal accents, precise diagrams and monospace code. Make the primary action obvious. Borrow the short sessions, visible progression, checkpoints and spaced practice of a language-learning app. Do not copy proprietary artwork, mascots or screens.

The home view should show **Continue**, why this lesson is next, one due review and the project it advances. Provide a chapter map, skill breakdown, practice area, Prompt Lab and project gallery. Use small meaningful rewards, optional streaks and weekly goals. Never lock learning behind lives or erase mastery after a missed day. Keep XP separate from competence.

On phones, use a single column, a code punctuation bar, generous tap targets, tap alternatives to dragging and a run button that stays reachable above the keyboard. Offer trace, test and editor tabs without losing state. On desktop, support keyboard navigation, resizable panes and side-by-side state. Provide accessible labels, high contrast, reduced motion and non-colour status cues.

Keep curriculum data independent of UI logic. Define a versioned schema for IDs, prerequisites, objectives, language, domain, estimated time, teaching content, task mode, generator, tests, hints, misconceptions, completion evidence and review links. Include a validated example, an authoring guide and checks for cycles, missing references, impossible tasks, accidental duplicates and inconsistent answer keys. Test generated cases against reference solutions and deliberately faulty variants.

## Build order and definition of done

Work in tested increments. Continue through the release plan within the available session. Do not create hundreds of filler pages to meet a count.

1. **Prove the hardest parts first.** Establish static deployment, persistence, a real Python run, one honest Rust check, one stepped ARM trace and a reproducible generated exercise. Write down execution limits.
2. **Deliver a playable route.** Implement the complete initial diagnostic, explainable placement, a beginner route through values and loops, the connected dot-product lesson sequence, a Prompt Lab repair and a delayed review. Include the prerequisites needed to reach each playable activity or mark it as a standalone preview.
3. **Expand the curriculum.** Complete the chapter map, then author and test chapters in dependency order, including both projects. Keep a machine-readable coverage report of playable lessons, supported grading modes, variants, tests and remaining gaps. Clearly distinguish planned content from playable content.
4. **Verify delivery.** Exercise first use, each placement profile, a wrong answer followed by a hint and successful retry, a valid alternative solution, a hard-coded answer that should fail, refresh mid-exercise, offline restart, worker timeout, review scheduling, export/import and a static subpath build. Test phone and desktop viewports, keyboard use and touch interactions. Identify any devices or browsers only emulated or untested.
5. **Hand over a working project.** Include exact local setup, test, build and GitHub Pages deployment instructions, plus a short guide for adding a lesson or AI provider. Report test results, implemented lesson counts, real execution versus simulation, known limitations and the next unfinished task. If a session ends early, leave a runnable build and a precise resume file. Never describe a partial release as the full course.

Begin by inspecting the project, state the smallest working route you will prove, then build it.
