import type { ArmCase } from '../engine/types.ts'
import type { Rng } from '../engine/rng.ts'
import { dot, lesson, list, py, rs } from './dsl.ts'
export const dotCases = (r: Rng): ArmCase[] => [[[2, -1, 3], [4, 5, 2]], [[], []], [[50000], [50000]], [[-60000, 7], [50000, -3]], [r.ints(5, -99, 99), r.ints(5, -99, 99)]]
  .map(([a, b]) => ({ regs: { x0: { buf: 'a' }, x1: { buf: 'b' }, x2: a.length }, bufs: { a: { type: 'i32', data: a }, b: { type: 'i32', data: b } }, expect: { regs: { x0: dot(a, b) } } }))
export const DOT_ARM = 'mov    x3, #0\ncbz    x2, done\nloop:\nldr    w4, [x0], #4\nldr    w5, [x1], #4\nsmaddl x3, w4, w5, x3\nsubs   x2, x2, #1\nb.ne   loop\ndone:\nmov    x0, x3\nret\n'
export const ch06 = [
  lesson({
    id: 'c06.l01', title: 'Match, multiply, add', lang: 'concept', domain: 'core', minutes: 6, mode: 'trace',
    objective: 'Compute a dot product by hand and say what its sign means.', skills: ['dot.concept'], needs: ['value.concept'],
    teach: `Take two rows of the same length. Multiply the numbers that line up, then add the products. That is a **dot product**.

- Each pair contributes one product.
- A pair with matching signs pushes the total up. Opposite signs pull it down.
- The result is one number, not a row.

A neuron uses it to weigh inputs. A renderer uses it to ask how directly a surface faces a light. In both cases a large positive total means "these agree".`,
    more: `Geometrically, a · b = |a| |b| cos θ, where θ is the angle between the two arrows. If both have length 1, the dot product **is** the cosine: 1 when they point the same way, 0 at a right angle, −1 when opposite.`,
    tasks: [
      { kind: 'predict', mode: 'trace', skills: ['dot.concept'], prompt: 'Two rows of three values:\n\n`a = [2, -1, 3]`\n\n`b = [4, 5, 2]`\n\nMultiply the aligned pairs and add the products. What do you get?',
        hints: ['Which number in `b` lines up with −1?', 'Three products: 2 × 4, −1 × 5, 3 × 2. One of them is negative.'],
        gen: () => ({ answer: '9', wrong: { '19': '#sign|Check the middle pair. −1 × 5 is −5.', '36': 'That multiplies the two sums. Multiply pair by pair, then add.', '13': 'Those are the sums of the numbers, not their products.' }, explain: '8 − 5 + 6 = 9.\n\n| Index | Pair | Product | Running total | Offset in each i32 buffer |\n| --- | --- | --- | --- | --- |\n| 0 | 2 × 4 | 8 | 8 | 0 bytes |\n| 1 | −1 × 5 | −5 | 3 | 4 bytes |\n| 2 | 3 × 2 | 6 | 9 | 8 bytes |' }) },
      { kind: 'predict', mode: 'trace', skills: ['dot.concept'], prompt: 'Fresh numbers. What is the dot product?',
        hints: ['Write each product with its sign before you add anything.', 'Add from left to right and keep a running total.'],
        gen: r => { const a = [r.int(1, 6), -r.int(1, 6), r.int(1, 6)], b = [r.int(1, 6), r.int(1, 6), -r.int(1, 4)]; return { code: { lang: 'text', src: `a = ${list(a)}\nb = ${list(b)}` }, answer: `${dot(a, b)}`, wrong: { [`${dot(a.map(Math.abs), b.map(Math.abs))}`]: '#sign|Two of these products are negative.' }, explain: `${a.map((x, i) => x * b[i]).join(' + ').replace(/\+ -/g, '− ')} = ${dot(a, b)}.` } } },
      { kind: 'choice', mode: 'read', skills: ['dot.concept'], prompt: 'Two arrows of length 1 have a dot product close to −1. What does that tell you?',
        hints: ['What does a negative total say about the matching pairs?', 'Try [0, 1] and [0, −1].'],
        gen: r => ({ options: r.shuffle([{ t: 'They point in nearly opposite directions', ok: true, why: '' }, { t: 'They are at right angles', why: 'At a right angle the products cancel and the total is 0.' }, { t: 'They are nearly the same', why: 'Then the total would be close to +1.' }, { t: 'One of them is very short', why: 'Both have length 1, as stated.' }]), explain: 'Every pair disagrees in sign, so every product pulls down.' }) },
    ], evidence: 'A ledger of products and running totals.',
  }),
  lesson({
    id: 'c06.l02', title: 'Write the dot product', lang: 'python', domain: 'core', minutes: 9, mode: 'write',
    objective: 'Implement the operation with an explicit mismatch error.', skills: ['dot.python'], needs: ['func.python', 'dot.concept'],
    teach: `Same rows, same answer. Now describe the ledger to Python.

- The running total starts at 0, so the dot product of two empty rows is 0.
- Each pass handles one aligned pair.
- **Unequal lengths are an error here.** There is no aligned pair for the extra element.

The invariant: after \`i\` passes, \`total\` is the sum of the first \`i\` products.`,
    tasks: [
      { kind: 'python', mode: 'write', skills: ['dot.python'], prompt: 'Write `dot(a, b)` for lists of integers. Empty lists give 0. Unequal lengths raise `ValueError`. Any correct algorithm is accepted.', fn: 'dot', pure: true,
        hints: ['Which contract sentence can you check before the loop?', 'The total goes 0, 8, 3, 9 for the rows from the last lesson.', 'After the length check: `for x, y in zip(a, b):` then update the total.'],
        starter: 'def dot(a, b):\n    pass\n', solution: 'def dot(a, b):\n    if len(a) != len(b):\n        raise ValueError("lengths differ")\n    total = 0\n    for x, y in zip(a, b):\n        total += x * y\n    return total\n',
        faulty: ['def dot(a, b):\n    return sum(x * y for x, y in zip(a, b))\n', 'def dot(a, b):\n    if len(a) != len(b):\n        raise ValueError\n    return sum(a) * sum(b)\n', 'def dot(a, b):\n    if len(a) != len(b):\n        raise ValueError\n    total = 0\n    for i in range(1, len(a)):\n        total += a[i] * b[i]\n    return total\n', 'def dot(a, b):\n    if len(a) != len(b):\n        raise ValueError\n    return 9\n'],
        cases: r => [{ args: [[2, -1, 3], [4, 5, 2]], expect: 9 }, { args: [[], []], expect: 0 }, { args: [[1, 2, 3], [1, 2]], raises: 'ValueError' }, { args: [[], [4]], raises: 'ValueError' }, ...[1, 4, 7].map(n => { const a = r.ints(n, -30, 30), b = r.ints(n, -30, 30); return { args: [a, b], expect: dot(a, b) } })] },
    ], evidence: 'A reference implementation for every later version.', workbook: 'wb06-dot',
  }),
  lesson({
    id: 'c06.l03', title: 'The element that vanished', lang: 'python', domain: 'core', minutes: 6, mode: 'test',
    objective: 'Expose a silent truncation.', skills: ['dot.python'], needs: ['func.python', 'dot.concept'],
    teach: `\`zip\` is convenient, and it is quiet about problems. If one list is longer, the extra elements are dropped and the answer looks reasonable.

In a model that might be a missing weight. In a renderer it might be a normal with a component left off. The program runs and the output is a little wrong, which is harder to find than a crash.

Python 3.10 added \`zip(a, b, strict=True)\`, which raises \`ValueError\` on a mismatch.`,
    tasks: [
      { kind: 'predict', mode: 'trace', skills: ['dot.python'], prompt: 'What does this print?',
        hints: ['How many pairs does `zip` produce?', 'It stops when the shorter list runs out.'],
        gen: r => { const a = r.ints(3, 1, 9), b = r.ints(2, 1, 9); return { code: py(`a = ${list(a)}\nb = ${list(b)}\nprint(sum(x * y for x, y in zip(a, b)))`), answer: `${a[0] * b[0] + a[1] * b[1]}`, wrong: { 'ValueError': 'Plain `zip` does not complain. That is the problem.' }, explain: `Only two pairs exist. The ${a[2]} is ignored without a message.` } } },
      { kind: 'breaker', mode: 'test', skills: ['dot.python'], prompt: 'The contract says unequal lengths raise `ValueError`. This version tries to follow it. Find an input where it still gives an answer it should not.', code: py('def dot(a, b):\n    if len(a) < len(b):\n        raise ValueError("lengths differ")\n    return sum(x * y for x, y in zip(a, b))'),
        params: [{ name: 'a', type: 'int[]' }, { name: 'b', type: 'int[]' }], runner: { type: 'python', fn: 'dot', reference: 'def dot(a, b):\n    if len(a) != len(b):\n        raise ValueError("lengths differ")\n    return sum(x * y for x, y in zip(a, b))' }, contract: () => null, example: [[2, -1, 3], [4, 5, 2]],
        hints: ['The check covers one direction. Which direction is left?', 'What happens when `a` is the longer list?'], explain: 'The guard uses `<`, so a longer `a` is truncated without an error.' },
    ], evidence: 'An input that proves the silent failure.',
  }),
  lesson({
    id: 'c06.l04', title: 'Look, don\'t take', lang: 'rust', domain: 'core', minutes: 7, mode: 'read',
    objective: 'Explain why the inputs are borrowed and what the zip yields.', skills: ['dot.rust'], needs: ['func.rust', 'dot.concept'],
    bridge: { known: 'The ledger: match, multiply, add. a = [2, −1, 3], b = [4, 5, 2], and the answer is 9.', changes: 'The signature states that both rows are only read, and that a mismatch is a possible result.', predict: 'Does computing a dot product require owning either row?', answer: 'No. It reads each element once, so two shared borrows are enough.' },
    teach: `\`\`\`rust
fn dot(a: &[i32], b: &[i32]) -> Result<i64, String>
\`\`\`

Every part of that line is a decision:

- \`&[i32]\`: read-only access to elements stored side by side. The caller keeps both rows.
- \`Result\`: the mismatch cannot be ignored by accident.
- \`i64\`: the total may need more room than the elements.

\`i32\` is \`Copy\`. Reading \`a[0]\` copies four bytes and takes nothing away from the slice. That is why no ownership is needed for the elements either.`,
    tasks: [
      { kind: 'choice', mode: 'read', skills: ['dot.rust'], prompt: 'Why can the function read `a[i]` through a `&[i32]` without taking ownership?',
        hints: ['What happens to the slice when an `i32` is read?', 'Small plain values are copied, not moved.'],
        gen: r => ({ options: r.shuffle([{ t: '`i32` is `Copy`, so reading duplicates the value and leaves the slice intact', ok: true, why: '' }, { t: 'The function gives the element back when it returns', why: 'Nothing is taken, so there is nothing to give back.' }, { t: 'Slices own their elements', why: 'A slice only borrows. The `Vec` or array owns them.' }, { t: 'Rust ignores ownership for reads', why: 'It does not. Reading a non-`Copy` element, such as a `String`, out of a slice is an error.' }]), explain: 'A copy of four bytes is all the arithmetic needs.' }) },
      { kind: 'predict', mode: 'trace', skills: ['dot.rust'], prompt: 'What does this print?',
        hints: ['Which pairs does `zip` form after `skip(1)`?', 'Line up a[1] with b[0].'],
        gen: r => { const a = r.ints(3, 1, 9), b = r.ints(3, 1, 9); return { code: rs(`let a = ${list(a)};\nlet b = ${list(b)};\nlet s: i32 = a.iter().skip(1).zip(&b).map(|(x, y)| x * y).sum();\nprintln!("{s}");`), answer: `${a[1] * b[0] + a[2] * b[1]}`, wrong: { [`${dot(a, b)}`]: '`skip(1)` moves `a` along by one before pairing.', [`${a[1] * b[1] + a[2] * b[2]}`]: 'Only `a` skips. `b` still starts at element 0.' }, explain: `The pairs are (${a[1]}, ${b[0]}) and (${a[2]}, ${b[1]}).` } } },
    ], evidence: 'A signature you can defend part by part.',
  }),
  lesson({
    id: 'c06.l05', title: 'Widen, then multiply', lang: 'rust', domain: 'core', minutes: 9, mode: 'debug',
    objective: 'Repair a dot product that overflows between correct endpoints.', skills: ['dot.rust'], needs: ['func.rust', 'dot.concept'],
    teach: `Every input is a valid \`i32\`. The answer is a valid \`i64\`. The multiplication in between can still overflow:

**50000 × 50000 = 2 500 000 000**, and the largest \`i32\` is 2 147 483 647.

A test with small numbers will never show this. That is why the check list includes a case that overflows \`i32\` but fits \`i64\`.

In this exercise the generated inputs also keep every partial sum inside \`i64\`. State that limit in the contract instead of leaving it to luck.`,
    tasks: [
      { kind: 'rust', mode: 'debug', skills: ['dot.rust'], prompt: 'Repair `dot`. It must report a mismatch and give the exact result for large elements.',
        hints: ['At which width does the multiplication run?', '50000 × 50000 passes the `i32` limit before any widening happens.', 'Both factors need `i64::from` before `*`.'],
        template: `fn dot(a: &[i32], b: &[i32]) -> Result<i64, String> {\n    if [[guard]] {\n        return Err("lengths differ".to_string());\n    }\n    let mut total: i64 = 0;\n    for (x, y) in a.iter().zip(b) {\n        total += [[term]];\n    }\n    Ok(total)\n}`,
        slots: { guard: { start: 0, options: ['a.len() < b.len()', 'a.len() != b.len()'] }, term: { start: 0, options: ['i64::from(x * y)', 'i64::from(*x) * i64::from(*y)', 'x.wrapping_mul(*y) as i64', 'x * y'] } },
        harness: `check("dot([2, -1, 3], [4, 5, 2])", Ok(9), dot(&[2, -1, 3], &[4, 5, 2]));\ncheck("dot([], [])", Ok(0), dot(&[], &[]));\ncheck("dot([1, 2], [1])", true, dot(&[1, 2], &[1]).is_err());\ncheck("dot([1], [1, 2])", true, dot(&[1], &[1, 2]).is_err());\ncheck("dot([50000], [50000])", Ok(2_500_000_000), dot(&[50000], &[50000]));`,
        notes: { 'guard:0': 'Only one direction of the mismatch is caught.', 'term:0': 'Too late. `x * y` runs in `i32`, and only the damaged result is widened.', 'term:2': 'This hides the overflow. The answer is wrong with no error.', 'term:3': 'The types differ, and the compiler refuses to add an `i32` to an `i64`.' },
        explain: 'Widening both factors gives an exact product. The small example passes either way, so only the large case tells the versions apart.' },
      { kind: 'breaker', mode: 'test', skills: ['dot.rust'], prompt: 'This is compiled Rust, running here as WebAssembly. Its contract matches yours. Find an input where it is wrong.', code: rs('pub fn dot(a: &[i32], b: &[i32]) -> i64 {\n    // lengths are already checked\n    a.iter().zip(b)\n        .map(|(x, y)| x.wrapping_mul(*y) as i64)\n        .sum()\n}'),
        params: [{ name: 'a', type: 'int[]' }, { name: 'b', type: 'int[]' }], runner: { type: 'wasm', fn: 'dot_late_widen', reference: 'dot_exact' }, contract: ([a, b]) => (a.length !== b.length ? 'The lengths must match here.' : null), example: [[2, -1, 3], [4, 5, 2]],
        hints: ['Which step is narrower than the answer?', 'Pick one pair whose product passes 2 147 483 647.'], explain: 'Any product outside the `i32` range wraps before it is widened.' },
    ], evidence: 'A dot product that is exact at 2.5 billion.', workbook: 'wb06-dot',
  }),
  lesson({
    id: 'c06.l06', title: 'Two pointers, one total', lang: 'arm', domain: 'core', minutes: 9, mode: 'trace',
    objective: 'Link each pair to its loads and its contribution.', skills: ['dot.arm'], needs: ['address.arm', 'loop.arm', 'dot.concept'],
    bridge: { known: 'Same rows, same ledger: totals of 8, 3 and 9. The lengths have been checked already.', changes: 'Each row is a base address. You move both pointers yourself, and one instruction multiplies, widens and adds.', predict: 'After one `i32` pair, how far must each pointer move?', answer: 'Four bytes. The offsets are 0, 4 and 8.' },
    teach: `\`\`\`arm
smaddl x3, w4, w5, x3   // x3 = x3 + (i64)w4 * (i64)w5
\`\`\`

Read the name in pieces: **s**igned **m**ultiply **add** **l**ong. It takes two 32-bit factors, produces a 64-bit product and adds it to a 64-bit total. The widening you wrote as two \`i64::from\` calls is built in.

- \`x0\` and \`x1\` point at the next element of each row
- \`x2\` counts the pairs left
- \`x3\` is the running total

The two buffers are separate, so each has its own base address. These are flat \`i32\` buffers, as in a Rust slice. A Python list does not look like this in memory.`,
    tasks: [
      { kind: 'trace', mode: 'trace', skills: ['dot.arm'], prompt: 'Trace the ledger. Give the running total after each pair.', maxAsks: 4,
        hints: ['Which two values were loaded on this pass?', 'It is the ledger from the first lesson. The second product is negative.'],
        src: DOT_ARM.replace('x3\nsubs', 'x3  //? x3\nsubs').trimEnd(), gen: () => ({ regs: { x0: { buf: 'a' }, x1: { buf: 'b' }, x2: 3 }, bufs: { a: { type: 'i32', data: [2, -1, 3] }, b: { type: 'i32', data: [4, 5, 2] } } }), explain: 'The totals 8, 3 and 9 match the ledger. −1 stayed negative because the multiply is signed.' },
      { kind: 'bytes', mode: 'trace', skills: ['dot.arm', 'address.concept'], prompt: 'Select the bytes of buffer `a` that the load reads.',
        hints: ['How far has x0 moved before this pass?', 'Each earlier pass added 4.'],
        gen: r => { const p = r.int(2, 4), s = (p - 1) * 4; return { prompt: `Select the bytes of buffer \`a\` that \`ldr w4, [x0], #4\` reads on pass **${p}**.`, size: 16, group: 4, labels: [], answer: [s, s + 1, s + 2, s + 3], wrong: { [`${[p - 1, p, p + 1, p + 2].join()}`]: '#index-as-offset|You moved one byte per pass. Each pass moves four.', [`${p < 4 ? [s + 4, s + 5, s + 6, s + 7].join() : 'x'}`]: '#off-by-one|The load happens before the pointer moves. Pass 1 reads bytes 0 to 3.' }, explain: `Pass ${p} reads element ${p - 1}, at offset ${s}.` } } },
      { kind: 'choice', mode: 'read', skills: ['dot.arm'], prompt: 'Someone changes both steps from `#4` to `#1`. What does the second pass load?',
        hints: ['Where does each pointer sit after moving by one byte?', 'Bytes 1 to 4 are parts of two different elements.'],
        gen: r => ({ options: r.shuffle([{ t: 'Three bytes of element 0 and one byte of element 1', ok: true, why: '' }, { t: 'Element 1, as before', why: '#index-as-offset|That would need a step of 4 bytes.' }, { t: 'Only one byte', why: 'The step does not change the width. `ldr w` still reads four bytes.' }, { t: 'Nothing, because the CPU reports an error', why: 'Ordinary loads like this are allowed at unaligned addresses. It gives a wrong number, not an error.' }]), explain: 'It reads bytes 1 to 4. The number is meaningless, and nothing warns you.' }) },
    ], evidence: 'Three totals tied to three pairs of loads.',
  }),
  lesson({
    id: 'c06.l07', title: 'Repair and rebuild the kernel', lang: 'arm', domain: 'core', minutes: 11, mode: 'write',
    objective: 'Fix the pointer step, then write the loop yourself.', skills: ['dot.arm'], needs: ['address.arm', 'loop.arm', 'dot.concept'],
    teach: `You will repair the step first. Then the scaffold goes away.

Before you write, answer the usual questions:

- **Start:** what is the total for zero pairs?
- **Step:** how many bytes to the next element?
- **Width:** where does the product become 64 bits?
- **Stop:** what decides the last pass?

After a failed run, use **Step through** to replay it and watch both pointers.`,
    tasks: [
      { kind: 'arm', mode: 'debug', skills: ['dot.arm'], prompt: 'The pointers advance by the wrong amount. Repair the step and run it again. `x0` and `x1` are the rows, `x2` is the count and the 64-bit result goes in `x0`.',
        hints: ['What does the immediate after `[x0],` count: elements or bytes?', 'The second element starts at offset 4.'],
        starter: DOT_ARM.replaceAll('#4', '#1'), solution: DOT_ARM, faulty: [DOT_ARM.replaceAll('#4', '#1'), DOT_ARM.replace('#4', '#8')], cases: dotCases },
      { kind: 'arm', mode: 'write', skills: ['dot.arm'], abi: true, prompt: 'Write the whole kernel. `x0` and `x1` point at `i32` rows, `x2` is the count (possibly 0) and the exact 64-bit total goes in `x0`.',
        hints: ['Answer the four questions in the lesson before you type.', 'You need: zero a total, leave if the count is 0, two loads, one widening multiply-add, a count, a branch.', '`smaddl x3, w4, w5, x3` is the centre of the loop.'],
        starter: '// x0 = a, x1 = b, x2 = count\n// return the 64-bit total in x0\n\nret\n', solution: DOT_ARM,
        faulty: [DOT_ARM.replace('smaddl x3, w4, w5, x3', 'madd w3, w4, w5, w3'), DOT_ARM.replace('cbz    x2, done\n', ''), 'mov x0, #9\nret'], cases: dotCases },
    ], evidence: 'A kernel that passes zero pairs, negatives and 50000 × 50000.',
  }),
  lesson({
    id: 'c06.l08', title: 'A neuron and a light share a calculation', lang: 'python', domain: 'core', minutes: 10, mode: 'write',
    objective: 'Reuse the kernel under two different input contracts.', skills: ['dot.python', 'dot.concept'], needs: ['dot.python'],
    teach: `**Neuron.** Inputs and weights go through the dot product, then a **bias** is added. The result is the pre-activation value.

**Light.** One vector is the surface **normal**, the direction the surface faces. The other points **towards** the light. If both have length 1, the dot product is the cosine of the angle between them. A negative value means the light is behind the surface, so it is clamped to 0.

The kernel is the same. **The contracts are not.** A neuron accepts any numbers. The lighting result only means "brightness from 0 to 1" when both vectors have length 1.`,
    tasks: [
      { kind: 'predict', mode: 'trace', transfer: true, skills: ['dot.concept'], prompt: 'The rows are `a = [2, -1, 3]` and `b = [4, 5, 2]`, as before. The neuron adds a bias of −4. What is the pre-activation value?',
        hints: ['What was the dot product?', 'Add the bias once, after the sum.'], gen: () => ({ answer: '5', wrong: { '-3': 'The bias is added once, not once per pair.', '9': 'That is the dot product before the bias.', '13': '#sign|The bias is negative.' }, explain: '9 + (−4) = 5.' }) },
      { kind: 'predict', mode: 'trace', transfer: true, skills: ['dot.concept'], prompt: 'Now the light. The normal is (0, 0, 1) and the direction towards the light is (0, 0.6, 0.8). Both have length 1. What is the clamped dot product?',
        hints: ['Which components of the normal are not zero?', 'Only the last pair contributes.'], gen: () => ({ answer: '0.8', tol: 1e-6, wrong: { '1.4': 'The y pair is 0 × 0.6, which contributes nothing.' }, explain: '0 + 0 + 1 × 0.8 = 0.8. The surface receives 80% of the full light.' }) },
      { kind: 'predict', mode: 'trace', transfer: true, skills: ['dot.concept', 'bounds.concept'], prompt: 'Reverse the light, so the direction towards it is (0, −0.6, −0.8). What is the clamped dot product now?',
        hints: ['Is the light in front of the surface or behind it?', 'What does the clamp do to a negative value?'], gen: () => ({ answer: '0', wrong: { '-0.8': 'That is the raw dot product. The clamp turns a light behind the surface into 0.', '0.8': '#sign|The z pair is now 1 × −0.8.' }, explain: 'The raw value is −0.8. The light is behind the surface, so the clamp gives 0.' }) },
      { kind: 'python', mode: 'write', transfer: true, skills: ['dot.python'], prompt: 'Write `lambert(normal, to_light)`. It returns the dot product clamped to be at least 0. Raise `ValueError` for unequal lengths, **or** if either vector is not length 1 (allow an error of 0.001 in the squared length).', fn: 'lambert', tol: 1e-6, pure: true,
        hints: ['How can a dot product tell you a vector\'s length?', 'v · v is the squared length. For (0, 0.6, 0.8) it is 0.36 + 0.64 = 1.', 'Write a small helper for the dot product and use it three times.'],
        starter: 'def lambert(normal, to_light):\n    pass\n', solution: 'def dot(a, b):\n    if len(a) != len(b):\n        raise ValueError("lengths differ")\n    return sum(x * y for x, y in zip(a, b))\n\ndef lambert(normal, to_light):\n    for v in (normal, to_light):\n        if abs(dot(v, v) - 1) > 0.001:\n            raise ValueError("not a unit vector")\n    return max(0, dot(normal, to_light))\n',
        faulty: ['def lambert(n, l):\n    return max(0, sum(x * y for x, y in zip(n, l)))\n', 'def lambert(n, l):\n    if len(n) != len(l):\n        raise ValueError\n    for v in (n, l):\n        if abs(sum(x * x for x in v) - 1) > 0.001:\n            raise ValueError\n    return sum(x * y for x, y in zip(n, l))\n', 'def lambert(n, l):\n    if len(n) != len(l):\n        raise ValueError\n    for v in (n, l):\n        if abs(sum(x * x for x in v) - 1) > 0.001:\n            raise ValueError\n    return abs(sum(x * y for x, y in zip(n, l)))\n'],
        cases: r => { const U = [[0, 0, 1], [0, 0.6, 0.8], [0.6, 0, -0.8], [-1, 0, 0], [0.48, 0.64, 0.6]]; return [[U[0], U[1]], [U[0], [0, -0.6, -0.8]], [U[0], [1, 0, 0]], [r.pick(U), r.pick(U)], [r.pick(U), r.pick(U)]].map(([a, b]) => ({ args: [a, b] as unknown[], expect: Math.max(0, dot(a, b)) as unknown })).concat([{ args: [[0, 0, 2], [0, 0, 1]], raises: 'ValueError' }, { args: [[0, 0, 1], [0, 1]], raises: 'ValueError' }] as any) } },
      { kind: 'choice', mode: 'read', transfer: true, skills: ['dot.concept'], prompt: 'Why may the neuron skip the length-1 check when the light may not?',
        hints: ['What does each caller do with the size of the result?'],
        gen: r => ({ options: r.shuffle([{ t: 'The neuron uses the size of its inputs as information. Lighting reads the result as a cosine, which needs length 1.', ok: true, why: '' }, { t: 'Neurons only use integers, so length does not apply', why: 'Real networks mostly use floating-point values. The number type is not the reason.' }, { t: 'The bias normalises the vectors', why: 'A bias shifts the total. It does not change any vector.' }, { t: 'It is an optimisation, and the check would be correct in both', why: 'Forcing a neuron\'s inputs to length 1 would change what the model computes.' }]), explain: 'Same arithmetic, different meaning, so a different contract.' }) },
    ], evidence: 'One kernel, two contracts, both defended.',
  }),
]
