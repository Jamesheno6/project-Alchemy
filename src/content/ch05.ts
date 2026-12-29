import { lesson, list, py, rs } from './dsl.ts'
const vec = (type: 'i32', data: number[]) => ({ type, data })
export const ch05 = [
  lesson({
    id: 'c05.l01', title: 'What a function promises', lang: 'python', domain: 'core', minutes: 6, mode: 'read',
    objective: 'Write down inputs, output and failure behaviour before code.', skills: ['func.concept', 'func.python'], needs: ['loop.python'],
    teach: `A **contract** says what a function accepts, what it returns and what happens when the input is not acceptable.

> \`add(a, b)\` takes two lists of the same length and returns a new list of sums. It raises \`ValueError\` if the lengths differ. It does not change its inputs.

Each sentence can be tested. "Adds two vectors" cannot, because it leaves open what happens to unequal lengths.

A Python function that reaches its end without \`return\` gives back \`None\`. Printing a result is not returning it.`,
    tasks: [
      { kind: 'choice', mode: 'read', skills: ['func.concept'], prompt: '"Return the average of the pixels." Which missing decision can crash the program or give a meaningless answer?',
        hints: ['Which input makes the calculation impossible?', 'What does an average divide by?'],
        gen: r => ({ options: r.shuffle([{ t: 'What to do for an empty list', ok: true, why: '' }, { t: 'What to call the loop variable', why: 'The caller never sees that name.' }, { t: 'Whether to use `for` or `while`', why: 'Both can meet the same contract.' }, { t: 'How many comments to write', why: 'Comments do not change behaviour.' }]), explain: 'The average of nothing is 0 ÷ 0. The contract has to choose an error or an agreed value.' }) },
      { kind: 'predict', mode: 'trace', skills: ['func.python'], prompt: 'What does this print?',
        hints: ['Does the function return anything?', 'What is the value of a call to a function with no `return`?'],
        gen: r => { const a = r.int(2, 9); return { code: py(`def double(p):\n    p = p * 2\n\nv = ${a}\nprint(double(v), v)`), answer: `None ${a}`, wrong: { [`${2 * a} ${a}`]: '#no-return|The function computes 2p but never returns it.', [`${2 * a} ${2 * a}`]: '#alias|Reassigning `p` inside the function does not change `v`.', [`None ${2 * a}`]: '#alias|Reassigning `p` inside the function does not change `v`.' }, explain: 'There is no `return`, so the call gives None. The caller\'s `v` is untouched.' } } },
    ], evidence: 'A contract with every sentence testable.',
  }),
  lesson({
    id: 'c05.l02', title: 'Add two vectors', lang: 'python', domain: 'gfx', minutes: 9, mode: 'write',
    objective: 'Implement a contract that includes a mismatch error.', skills: ['func.python'], needs: ['loop.python'],
    teach: `Moving a point means adding a displacement, one component at a time: \`[1, 2, 3] + [10, 0, -1] = [11, 2, 2]\`.

\`zip(a, b)\` gives aligned pairs, but it **stops at the shorter list without telling you**. Check the lengths yourself, and raise an error before doing any work:

\`\`\`python
if len(a) != len(b):
    raise ValueError("lengths differ")
\`\`\``,
    tasks: [
      { kind: 'python', mode: 'write', skills: ['func.python'], prompt: 'Write `add(a, b)`. Return a **new** list of sums. Raise `ValueError` if the lengths differ. Do not change the inputs.', fn: 'add', pure: true,
        hints: ['Which part of the contract should be checked first?', '[1, 2] and [10, 20, 30] must raise, not return [11, 22].', 'After the check, `zip` is safe to use.'],
        starter: 'def add(a, b):\n    pass\n', solution: 'def add(a, b):\n    if len(a) != len(b):\n        raise ValueError("lengths differ")\n    return [x + y for x, y in zip(a, b)]\n',
        faulty: ['def add(a, b):\n    return [x + y for x, y in zip(a, b)]\n', 'def add(a, b):\n    if len(a) != len(b):\n        raise ValueError\n    for i in range(len(a)):\n        a[i] += b[i]\n    return a\n', 'def add(a, b):\n    if len(a) != len(b):\n        raise ValueError\n    return a + b\n'],
        cases: r => [...[3, 0, 1, 5].map(n => { const a = r.ints(n, -50, 50), b = r.ints(n, -50, 50); return { args: [a, b], expect: a.map((x, i) => x + b[i]) } }), { args: [[1, 2], [10, 20, 30]], raises: 'ValueError' }, { args: [[1], []], raises: 'ValueError' }] },
      { kind: 'python', mode: 'debug', skills: ['func.python'], prompt: 'This scales a vector. Callers complain that their original vector changes. Repair it.', fn: 'scaled', pure: true,
        hints: ['Is `out` a new list, or another name for `v`?', 'Assignment never copies a list.'],
        starter: 'def scaled(v, k):\n    out = v\n    for i in range(len(out)):\n        out[i] = out[i] * k\n    return out\n', solution: 'def scaled(v, k):\n    return [x * k for x in v]\n',
        faulty: ['def scaled(v, k):\n    out = v\n    for i in range(len(out)):\n        out[i] = out[i] * k\n    return out\n', 'def scaled(v, k):\n    return v * k\n'],
        cases: r => [3, 0, 1, 4].map(n => { const v = r.ints(n, -9, 9), k = r.int(2, 5); return { args: [v, k], expect: v.map(x => x * k) } }) },
    ], evidence: 'A vector add that leaves its inputs alone.', workbook: 'wb05-axpy',
  }),
  lesson({
    id: 'c05.l03', title: 'Test the contract', lang: 'python', domain: 'core', minutes: 6, mode: 'test',
    objective: 'Find an input that separates a wrong function from a right one.', skills: ['func.python', 'func.concept'], needs: ['loop.python'],
    teach: `Read the contract one sentence at a time and ask: **which input would show that this sentence is broken?**

Good candidates are the empty input, one element, equal values, negative values and mismatched lengths. A test full of ordinary values checks one sentence many times and leaves the others untested.`,
    tasks: [
      { kind: 'breaker', mode: 'test', skills: ['func.python', 'func.concept'], prompt: 'Contract: "return the range of the values, largest minus smallest. The list has at least one element." Find an input where this code breaks the contract.', code: py('def spread(values):\n    low = 0\n    high = 0\n    for v in values:\n        if v < low:\n            low = v\n        if v > high:\n            high = v\n    return high - low'),
        params: [{ name: 'values', type: 'int[]' }], runner: { type: 'python', fn: 'spread', reference: 'def spread(values):\n    return max(values) - min(values)' },
        contract: ([v]) => (v.length ? null : 'The contract requires at least one element.'), example: [[-2, 5]],
        hints: ['Which value do `low` and `high` hold before the loop, and is it in your list?', 'Try a list where every value is far from zero on the same side.'], explain: 'Both trackers start at 0, a value that may not be in the list. All-positive or all-negative inputs expose it.' },
      { kind: 'choice', mode: 'read', skills: ['func.concept'], prompt: 'A contract says "returns a new list and does not change its input". Which test checks **that** sentence?',
        hints: ['What must you look at after the call, apart from the result?', 'Keep a copy of the input and compare it afterwards.'],
        gen: r => ({ options: r.shuffle([{ t: 'Copy the input, call the function, then compare the input with the copy', ok: true, why: '' }, { t: 'Compare the result with the expected list', why: 'A function that edits its input in place can still return the right list.' }, { t: 'Call it with an empty list', why: 'An empty list has nothing to change, so the fault cannot show.' }, { t: 'Call it twice with different inputs', why: 'Neither call looks at the input afterwards.' }]), explain: 'The property is about the input, so the test must inspect the input.' }) },
    ], evidence: 'A counterexample linked to one sentence of a contract.',
  }),
  lesson({
    id: 'c05.l04', title: 'Say what you need to touch', lang: 'rust', domain: 'gfx', minutes: 7, mode: 'read',
    objective: 'Choose between a borrow, a mutable borrow and ownership.', skills: ['func.rust'], needs: ['address.rust'],
    bridge: { known: 'The contract promises "does not change its inputs".', changes: 'In Rust that promise is part of the type, and the compiler enforces it.', predict: 'A function takes `a: &[i32]`. Can it write `a[0] = 5`?', answer: 'No. A shared borrow is read-only, so that line does not compile.' },
    teach: `| Parameter | Meaning |
| --- | --- |
| \`a: &[i32]\` | look at it |
| \`a: &mut [i32]\` | change its elements in place |
| \`a: Vec<i32>\` | take it over |

While a \`&mut\` borrow is in use, nothing else can read or write that data. This is how Rust rules out one part of a program changing a buffer while another is reading it.

Failure is part of the signature too. \`Result<Vec<i32>, String>\` is either \`Ok(values)\` or \`Err(message)\`, and the caller has to deal with both.`,
    tasks: [
      { kind: 'choice', mode: 'read', skills: ['func.rust'], prompt: 'A function adds a displacement to every vertex **in place** and leaves the displacement alone. Which signature says that?',
        hints: ['Which of the two buffers changes?', 'Changing needs `&mut`. Looking needs `&`.'],
        gen: r => ({ options: r.shuffle([{ t: '`fn shift(verts: &mut [f32], by: &[f32])`', ok: true, why: '' }, { t: '`fn shift(verts: &[f32], by: &[f32])`', why: 'A shared borrow cannot be written through.' }, { t: '`fn shift(verts: Vec<f32>, by: Vec<f32>)`', why: 'This takes both buffers from the caller and returns nothing.' }, { t: '`fn shift(verts: &mut [f32], by: &mut [f32])`', why: 'It compiles, but it claims the right to change `by`, which the contract rules out.' }]), explain: 'Ask for the least access that does the job.' }) },
      { kind: 'predict', mode: 'trace', skills: ['func.rust'], prompt: 'What does this print?',
        hints: ['Does `bump` get a copy of the row, or access to it?', '`&mut row` lets the function change the caller\'s elements.'],
        gen: r => { const v = r.ints(3, 1, 20), k = r.int(2, 9); return { code: rs(`fn bump(row: &mut [i32], k: i32) {\n    for p in row.iter_mut() { *p += k; }\n}\n\nlet mut row = ${list(v)};\nbump(&mut row, ${k});\nprintln!("{}", row[1]);`), answer: `${v[1] + k}`, wrong: { [`${v[1]}`]: 'The function changed the original through a mutable borrow.' }, explain: `Every element grew by ${k}, so row[1] is ${v[1] + k}.` } } },
    ], evidence: 'A signature that asks for the least access.',
  }),
  lesson({
    id: 'c05.l05', title: 'Return a Result', lang: 'rust', domain: 'gfx', minutes: 8, mode: 'debug',
    objective: 'Repair a vector add that hides a mismatch.', skills: ['func.rust'], needs: ['address.rust'],
    teach: `Rust's \`zip\` stops at the shorter side, like Python's. The fix is also the same: compare the lengths first. The difference is that the failure travels in the return type.

\`\`\`rust
if a.len() != b.len() {
    return Err("lengths differ".to_string());
}
\`\`\`

\`collect()\` gathers an iterator into a collection. The success value is then wrapped in \`Ok(…)\`.`,
    tasks: [
      { kind: 'rust', mode: 'debug', skills: ['func.rust'], prompt: 'Repair `add`. It borrows both inputs, reports a mismatch and returns the sums.',
        hints: ['What does the current guard compare?', '[1, 2] with [10, 20, 30] must be an `Err`.', 'The closure receives references. What does `x + y` give for two `&i32`?'],
        template: `fn add(a: &[i32], b: &[i32]) -> Result<Vec<i32>, String> {\n    if [[guard]] {\n        return Err("lengths differ".to_string());\n    }\n    let out = a.iter().zip(b).map([[map]]).collect();\n    [[ret]]\n}`,
        slots: { guard: { start: 0, options: ['a.is_empty()', 'a.len() != b.len()', 'a.len() > b.len()'] }, map: { start: 0, options: ['|(x, y)| x * y', '|(x, y)| x + y'] }, ret: { start: 0, options: ['out', 'Ok(out)'] } },
        harness: `check("add([1, 2], [10, 20])", Ok(vec![11, 22]), add(&[1, 2], &[10, 20]));\ncheck("add([], [])", Ok(vec![]), add(&[], &[]));\ncheck("add([1, 2], [1, 2, 3])", true, add(&[1, 2], &[1, 2, 3]).is_err());\ncheck("add([1, 2, 3], [1])", true, add(&[1, 2, 3], &[1]).is_err());`,
        notes: { 'guard:0': 'Empty vectors are valid. Unequal lengths are the problem.', 'guard:2': 'This catches only one direction of the mismatch.', 'map:0': 'That multiplies.', 'ret:0': 'The signature promises a `Result`, so the value has to be wrapped.' },
        explain: 'The guard covers both directions, and the caller cannot overlook the `Err`.' },
      { kind: 'order', mode: 'write', lang: 'rust', skills: ['func.rust'], prompt: 'Build a function that scales a vector in place and returns the number of elements. One line does not belong.',
        hints: ['Which access does the function need?', '`iter_mut` gives a mutable reference to each element. `*x` reaches the value.'],
        orders: [['fn scale(v: &mut [i32], k: i32) -> usize {', '    for x in v.iter_mut() {', '        *x *= k;', '    }', '    v.len()', '}']], distractors: ['fn scale(v: &[i32], k: i32) -> usize {'] },
    ], evidence: 'A fallible vector add, checked by rustc.', workbook: 'wb05-axpy',
  }),
  lesson({
    id: 'c05.l06', title: 'Call and return', lang: 'arm', domain: 'core', minutes: 8, mode: 'trace',
    objective: 'Follow arguments, the link register and a saved value.', skills: ['func.arm'], needs: ['address.arm', 'loop.arm'],
    bridge: { known: 'A function has parameters, a result and rules about what it may change.', changes: 'The rules are a convention about registers. Nothing enforces them.', predict: 'Which register does `bl` write before it jumps?', answer: 'x30, the link register. It holds the address to return to.' },
    teach: `The standard AArch64 calling convention:

| Registers | Role |
| --- | --- |
| x0 to x7 | arguments, with the result in x0 |
| x9 to x15 | scratch: a callee may overwrite them |
| x19 to x28 | a callee must restore them |
| x30 | return address, written by \`bl\` |
| sp | stack pointer, always a multiple of 16 |

A function that calls another one must save x30 first, or its own return address is lost:

\`\`\`arm
stp x19, x30, [sp, #-16]!   // push both
// ...
ldp x19, x30, [sp], #16     // pop both
\`\`\`

Platforms add rules. On Apple systems and Windows, **x18 is reserved**, so never use it.`,
    tasks: [
      { kind: 'trace', mode: 'trace', skills: ['func.arm'], prompt: 'The program computes square(n) + n. Give the values at each pause.', maxAsks: 4,
        hints: ['Where is n kept while `square` runs?', 'x19 is restored by the callee or, as here, never touched by it.'],
        src: 'stp  x19, x30, [sp, #-16]!\nmov  w19, w0      //? w19\nbl   square\nadd  w0, w0, w19  //? w0\nldp  x19, x30, [sp], #16\nret\nsquare:\nmul  w0, w0, w0   //? w0\nret', gen: r => ({ regs: { w0: r.int(3, 12) } }), explain: 'n survives in w19, because `square` uses only w0. x30 was saved, so the last `ret` goes back to the original caller.' },
      { kind: 'choice', mode: 'read', skills: ['func.arm', 'func.concept'], prompt: 'A value must survive a `bl` to a function you did not write. Where can it go?', multi: true,
        hints: ['Which registers may a callee overwrite?', 'Either the convention protects it, or you store it in your own stack frame.'],
        gen: r => ({ options: r.shuffle([{ t: 'x19, after saving the caller\'s x19', ok: true, why: '' }, { t: 'your own stack frame', ok: true, why: '' }, { t: 'x9', why: '#caller-saved|x9 is scratch. The callee may overwrite it.' }, { t: 'x1', why: '#caller-saved|Argument registers may be overwritten too.' }]), explain: 'Callee-saved registers and your own stack frame are both safe.' }) },
    ], evidence: 'A trace across a call and two returns.',
  }),
  lesson({
    id: 'c05.l07', title: 'A vector routine that behaves', lang: 'arm', domain: 'gfx', minutes: 10, mode: 'write',
    objective: 'Write a memory-to-memory loop and repair a broken convention.', skills: ['func.arm'], needs: ['address.arm', 'loop.arm'],
    teach: `A vector add walks three pointers together. Post-index addressing keeps each one in step:

\`\`\`arm
ldr w4, [x0], #4    // next a
ldr w5, [x1], #4    // next b
add w4, w4, w5
str w4, [x2], #4    // next out
\`\`\`

\`str\` is the one instruction here where the **first** operand is the source.

The checker also looks at x19 to x28 and sp. A routine that gives the right answer but destroys its caller's x19 is broken, and the crash appears somewhere else.`,
    tasks: [
      { kind: 'arm', mode: 'write', skills: ['func.arm'], abi: true, prompt: 'Write `out[i] = a[i] + b[i]` for `x3` elements of `i32`. `x0` is a, `x1` is b and `x2` is out. `x3` can be 0.',
        hints: ['What must be checked before the first load?', 'Each pass: two loads, one add, one store, one count.', 'Start with `cbz x3, done`. End the body with `subs x3, x3, #1` and `b.ne loop`.'],
        starter: '// x0 = a, x1 = b, x2 = out, x3 = count\n\nret\n', solution: 'cbz  x3, done\nloop:\nldr  w4, [x0], #4\nldr  w5, [x1], #4\nadd  w4, w4, w5\nstr  w4, [x2], #4\nsubs x3, x3, #1\nb.ne loop\ndone:\nret\n',
        faulty: ['loop:\nldr w4, [x0], #4\nldr w5, [x1], #4\nadd w4, w4, w5\nstr w4, [x2], #4\nsubs x3, x3, #1\nb.ne loop\nret', 'cbz x3, done\nloop:\nldr w19, [x0], #4\nldr w5, [x1], #4\nadd w19, w19, w5\nstr w19, [x2], #4\nsubs x3, x3, #1\nb.ne loop\ndone:\nret', 'cbz x3, done\nloop:\nldr w4, [x0], #4\nldr w5, [x1], #4\nadd w4, w4, w5\nstr w4, [x0], #4\nsubs x3, x3, #1\nb.ne loop\ndone:\nret'],
        cases: r => [3, 0, 1, 6].map(n => { const a = r.ints(n, -99, 99), b = r.ints(n, -99, 99); return { regs: { x0: { buf: 'a' }, x1: { buf: 'b' }, x2: { buf: 'out' }, x3: n }, bufs: { a: vec('i32', a), b: vec('i32', b), out: vec('i32', a.map(() => 0)) }, expect: { bufs: { out: a.map((x, i) => x + b[i]), a, b } } } }) },
      { kind: 'arm', mode: 'debug', skills: ['func.arm'], abi: true, prompt: 'The result is right, but this routine damages its caller. It computes 3n + 1 with a helper. Repair the convention.',
        hints: ['Which register is changed and never put back?', 'It saves x30 but not x19.', '`stp x19, x30, …` can save both in the same 16 bytes.'],
        starter: 'str  x30, [sp, #-16]!\nmov  w19, w0\nbl   twice\nadd  w0, w0, w19\nadd  w0, w0, #1\nldr  x30, [sp], #16\nret\ntwice:\nadd  w0, w0, w0\nret\n', solution: 'stp  x19, x30, [sp, #-16]!\nmov  w19, w0\nbl   twice\nadd  w0, w0, w19\nadd  w0, w0, #1\nldp  x19, x30, [sp], #16\nret\ntwice:\nadd  w0, w0, w0\nret\n',
        faulty: ['str x30, [sp, #-16]!\nmov w19, w0\nbl twice\nadd w0, w0, w19\nadd w0, w0, #1\nldr x30, [sp], #16\nret\ntwice:\nadd w0, w0, w0\nret', 'stp x19, x30, [sp, #-16]!\nmov w19, w0\nbl twice\nadd w0, w0, w19\nadd w0, w0, #1\nret\ntwice:\nadd w0, w0, w0\nret'],
        cases: r => [4, 0, -7, r.int(10, 500)].map(n => ({ regs: { w0: n }, expect: { regs: { w0: 3 * n + 1 } } })) },
    ], evidence: 'A vector routine that passes the convention check.',
  }),
  lesson({
    id: 'c05.l08', title: 'Scale, add, reuse', lang: 'python', domain: 'ml', minutes: 9, mode: 'write',
    objective: 'Design one function that moves a vertex and updates a weight.', skills: ['func.python', 'func.concept'], needs: ['func.python'],
    teach: `Move a point along a direction: \`point + t × direction\`. Update model weights: \`weights + (−rate) × gradient\`.

Both are **a × x + y**, applied to every element. Numerical libraries call it *axpy*. One tested function serves both, provided its contract does not mention points or weights.`,
    tasks: [
      { kind: 'python', mode: 'write', transfer: true, skills: ['func.python', 'func.concept'], prompt: 'Write `axpy(a, x, y)`. It returns a new list of `a * x[i] + y[i]`. Raise `ValueError` for unequal lengths. Inputs stay unchanged.', fn: 'axpy', pure: true, tol: 1e-9,
        hints: ['Which argument is a single number?', 'a = 2, x = [1, 3], y = [10, 20] gives [12, 26].'],
        starter: 'def axpy(a, x, y):\n    pass\n', solution: 'def axpy(a, x, y):\n    if len(x) != len(y):\n        raise ValueError("lengths differ")\n    return [a * p + q for p, q in zip(x, y)]\n',
        faulty: ['def axpy(a, x, y):\n    if len(x) != len(y):\n        raise ValueError\n    return [a * (p + q) for p, q in zip(x, y)]\n', 'def axpy(a, x, y):\n    return [a * p + q for p, q in zip(x, y)]\n', 'def axpy(a, x, y):\n    if len(x) != len(y):\n        raise ValueError\n    return [p + a * q for p, q in zip(x, y)]\n'],
        cases: r => [...[2, 0, 3, 5].map(n => { const x = r.ints(n, -9, 9), y = r.ints(n, -9, 9), a = r.pick([2, -1, 0.5, -0.25]); return { args: [a, x, y], expect: x.map((v, i) => a * v + y[i]) } }), { args: [1, [1], [1, 2]], raises: 'ValueError' }] },
      { kind: 'choice', mode: 'read', transfer: true, skills: ['func.concept'], prompt: 'Weights are `w`, the gradient is `g` and the learning rate is 0.1. The update steps **against** the gradient. Which call is right?',
        hints: ['Which list is scaled, and by what sign?', 'We want w − 0.1 × g.'],
        gen: r => ({ options: r.shuffle([{ t: '`axpy(-0.1, g, w)`', ok: true, why: '' }, { t: '`axpy(0.1, g, w)`', why: 'That steps along the gradient, and the error grows.' }, { t: '`axpy(-0.1, w, g)`', why: 'That scales the weights instead of the gradient.' }, { t: '`axpy(0.1, w, g)`', why: 'Both the scaled list and the sign are wrong.' }]), explain: '−0.1 × g + w is the update, from the same function that moves a vertex.' }) },
    ], evidence: 'One function used in both worlds.', workbook: 'wb05-axpy',
  }),
]
