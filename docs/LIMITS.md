# What runs, and what does not

| In the app | What actually happens |
| --- | --- |
| Python exercises | Your code runs in real CPython, compiled to WebAssembly (Pyodide), in a worker |
| Rust repair exercises | Nothing is compiled on the device. Every combination of edits was compiled and run by `rustc` when the lesson was written, and you see that recorded result |
| Prompt Lab, and some "find a breaking input" tasks | Real compiled Rust runs in the page as WebAssembly. It is the code shown, not code you type |
| Free-form Rust | A Cargo crate you download and test yourself. Ticking it off is a self-reported result |
| AArch64 exercises | A teaching simulator written in TypeScript |
| Line ordering, byte selection | A structured check against accepted answers |
| Prompt Lab replies | Written in advance. No model is running |

All tests ship with the app, so a curious learner can read them. They are not secret.

## Python

- A run is stopped after six seconds. The worker is replaced, and the code is kept.
- Network and storage functions are removed from the worker before learner code runs. **This is not a security boundary.** A worker on the same origin shares that origin, and JavaScript reachable from Python may offer a way round. Run only code you have read.
- The download is about 13 MB and happens once. Without it, Python exercises cannot be checked offline.
- There is no memory limit beyond the browser's own.

## Rust

The recorded exercises use a fixed set of edits and fixed test cases. They show whether you can find and repair a fault. They do not show that you can write Rust from a blank file, which is what the workbook is for.

## AArch64 simulator

It runs a subset of A64 with the standard calling convention (arguments in `x0` to `x7`, result in `x0` or `d0`), little-endian memory, the N, Z, C and V flags, and bounds-checked buffers. It stops after 5000 steps. Anything else is refused by name.

- Moves and arithmetic: `mov movz movk mvn neg add sub adds subs mul madd msub smull umull smaddl sdiv udiv`
- Bits and extension: `and orr eor ands tst lsl lsr asr sxtw sxtb sxth uxtb uxth`
- Comparison and selection: `cmp cmn cset csel csinc cinc cneg`
- Branches: `b b.<condition> bl cbz cbnz ret nop`
- Memory: `ldr str ldrb strb ldrsb ldrh strh ldrsh ldrsw ldp stp`
- Scalar floating point: `fmov fadd fsub fmul fdiv fmax fmin fneg fabs fsqrt fmadd fcmp scvtf fcvtzs fcsel`

`fmadd` can differ from hardware in the last bit in rare cases, because the simulator rounds twice. There is no NEON, no system calls, no atomics and no macOS-specific behaviour. It was compared with a real assembler and QEMU on 514 programs (`tests/arm-native.test.ts`). For the few programs that return a moved pointer, the pointer itself is not compared, because addresses differ between machines.

A step count is not a speed. Nothing in the app measures performance.

## Saved progress

Progress lives in this browser, for this address. A different device, browser, port or address has its own. Clearing site data deletes it, and a browser short of space may do so too. Export from Settings to keep or move it.

## What has been tested

The browser checks run in desktop Chromium, including an emulated iPhone 13 screen with touch. **Not tested:** any physical phone, Safari, Firefox, installing to a home screen, a screen reader, and the real on-screen keyboard. The code that keeps the run button above the iOS keyboard is therefore unproven.

## Account sync

- One cloud snapshot per account, limited to 4,000,000 bytes of JSON in PostgreSQL. The browser may impose a smaller storage limit. Export before leaving if sync fails.
- The latest saved copy loads at sign-in. Sync now refreshes a clean tab. Concurrent edits require the export and import workflow in the README.
- Authenticated work uses tab storage. Closing the tab before sync finishes may discard changes. Guest work uses IndexedDB and is separate.
- Age eligibility is self-declared. The project uses 18 as an account policy. The service does not verify identity. Password recovery currently requires administrator support.
