import type { ArmCase } from '../engine/types.ts'
import { dot, lesson, py, rs } from './dsl.ts'
const len = (v: number[]) => Math.sqrt(dot(v, v))
export const NORM_ARM = `ldr   s1, [x0]
ldr   s2, [x0, #4]
ldr   s3, [x0, #8]
fmul  s0, s1, s1
fmadd s0, s2, s2, s0
fmadd s0, s3, s3, s0
fcmp  s0, #0.0
b.eq  zero
fsqrt s0, s0
fdiv  s1, s1, s0
fdiv  s2, s2, s0
fdiv  s3, s3, s0
str   s1, [x0]
str   s2, [x0, #4]
str   s3, [x0, #8]
mov   w0, #1
ret
zero:
mov   w0, #0
ret
`
const RELU = 'mov  x2, x0\nfmov s2, wzr\ncbz  x1, done\nloop:\nldr  s1, [x2]\nfmax s1, s1, s2\nstr  s1, [x2], #4\nsubs x1, x1, #1\nb.ne loop\ndone:\nret\n'
const NEAREST = `def dot(a, b):
    return sum(x * y for x, y in zip(a, b))

def nearest(query, items):
    q = dot(query, query) ** 0.5
    if q == 0:
        raise ValueError("the query has no direction")
    best, best_score = None, None
    for i, item in enumerate(items):
        size = dot(item, item) ** 0.5
        if size == 0:
            continue
        score = dot(query, item) / (q * size)
        if best is None or score > best_score + 1e-9:
            best, best_score = i, score
    return best
`
const nearest = (q: number[], items: number[][]) => { let best: number | null = null, s = 0; items.forEach((v, i) => { if (!len(v)) return; const c = dot(q, v) / (len(q) * len(v)); if (best === null || c > s + 1e-9) { best = i; s = c } }); return best }
export const ch07 = [
  lesson({
    id: 'c07.l01', title: 'Why 0.1 is not 0.1', lang: 'concept', domain: 'core', minutes: 7, mode: 'trace',
    objective: 'Say which fractions a computer can store exactly, and what happens to the rest.', skills: ['float.concept'], needs: ['value.concept'],
    teach: `In decimal, the places after the point are tenths, hundredths, thousandths. In binary they are **halves, quarters, eighths**.

| Binary | Means | Value |
| --- | --- | --- |
| 0.1 | 1/2 | 0.5 |
| 0.01 | 1/4 | 0.25 |
| 0.11 | 1/2 + 1/4 | 0.75 |

A fraction is exact in binary only if it is a sum of such pieces. One tenth is not. It repeats forever, the way 1/3 does in decimal, so the computer stores the nearest value it has.

A floating-point number keeps a fixed count of significant bits: 24 for \`f32\` and 53 for \`f64\`. **The gap between neighbouring values grows with the size of the number.** The result of every operation is rounded to the nearest neighbour.`,
    more: 'Python prints `0.1` because it shows the shortest decimal that leads back to the same stored value. The value itself is 0.1000000000000000055511151231257827…',
    tasks: [
      { kind: 'predict', mode: 'read', skills: ['float.concept'], prompt: 'Read a binary fraction.',
        hints: ['What is the first place after the point worth in binary?', 'The places are 1/2, 1/4 and 1/8. Add the ones that hold a 1.'],
        gen: r => { const n = r.pick([3, 5, 6, 7]), b = n.toString(2).padStart(3, '0'); return { prompt: `What is binary \`0.${b}\` as a decimal number?`, answer: `${n / 8}`, accept: [`${n}/8`], tol: 1e-9, wrong: { [`0.${b}`]: '#float-exact|Those are the same digits read as tenths. In binary the first place is worth one half.', [`${n}`]: 'That ignores the point. Divide by 8, because there are three places after it.' }, explain: `${b.split('').flatMap((d, i) => (d === '1' ? [`1/${2 << i}`] : [])).join(' + ')} = ${n / 8}.` } } },
      { kind: 'choice', mode: 'read', multi: true, skills: ['float.concept'], prompt: 'Which of these can an `f64` store exactly? Pick all that apply.',
        hints: ['Which ones can you build from halves, quarters and eighths?', 'Write each as a fraction. Is the denominator a power of two once it is simplified?'],
        gen: r => { const ok = r.shuffle([[0.5, '1/2'], [0.75, '3/4'], [0.375, '3/8'], [2.25, '9/4'], [0.125, '1/8']] as const).slice(0, 2), no = r.shuffle([[0.1, '1/10'], [0.2, '1/5'], [0.3, '3/10'], [0.7, '7/10'], [1.1, '11/10']] as const).slice(0, 2); return { options: r.shuffle([...ok.map(([v]) => ({ t: `${v}`, ok: true, why: '' })), ...no.map(([v, f]) => ({ t: `${v}`, why: `#float-exact|${v} is ${f}. The denominator has a factor of 5, so it never ends in binary.` }))]), explain: `${ok.map(([v, f]) => `${v} is ${f}`).join(' and ')}. A denominator that is a power of two is exact.` } } },
      { kind: 'predict', mode: 'trace', transfer: true, skills: ['float.concept'], prompt: 'An `f32` holds 24 significant bits, so from 16777216 (2 to the power of 24) the neighbouring values are 2 apart. A frame counter stored as `f32` holds 16777216. You add 1. When a result sits exactly between two neighbours, this one rounds down. What does the counter hold?',
        hints: ['Is 16777217 one of the values an `f32` can hold here?', 'The neighbours are 16777216 and 16777218.'],
        gen: () => ({ answer: '16777216', wrong: { '16777217': '#float-exact|That value does not exist in `f32`. The neighbours are 2 apart.', '16777218': 'It is a tie between two neighbours, and this one rounds down.' }, explain: 'The counter is stuck. Adding 1 forever changes nothing. At 60 frames a second a game reaches this after about 78 hours.' }) },
    ], evidence: 'You can tell an exact fraction from a rounded one.',
  }),
  lesson({
    id: 'c07.l02', title: 'Compare with a tolerance', lang: 'python', domain: 'core', minutes: 7, mode: 'write',
    objective: 'Replace an equality test that rounding breaks.', skills: ['float.python'], needs: ['func.python', 'float.concept'],
    teach: `\`\`\`python
0.1 + 0.2          # 0.30000000000000004
0.1 + 0.2 == 0.3   # False
\`\`\`

Three roundings happened: one for each input and one for the sum. They did not cancel.

So ask a different question. Instead of "are these the same?", ask **"are these close enough for this job?"** That needs a tolerance, and choosing it is part of the design:

- too tight, and harmless rounding fails the test
- too loose, and real errors pass

The distance between two numbers is \`abs(a - b)\`. Without \`abs\`, a large negative difference looks small.`,
    tasks: [
      { kind: 'predict', mode: 'trace', skills: ['float.python', 'float.concept'], prompt: 'What does this print?',
        hints: ['Which of these numbers can be stored exactly?', 'If all three are sums of halves, quarters and eighths, nothing is rounded.'],
        gen: r => { const [a, b, c] = r.pick([[0.1, 0.2, 0.3], [0.25, 0.5, 0.75], [0.1, 0.7, 0.8], [0.125, 0.25, 0.375], [0.2, 0.4, 0.6]] as const), t = a + b === c; return { code: py(`print(${a} + ${b} == ${c})`), answer: t ? 'True' : 'False', wrong: (t ? { False: 'These fractions are exact in binary, so nothing was rounded.' } : { True: '#float-exact|That holds for the decimal numbers. The stored values were rounded.' }) as Record<string, string>, explain: t ? 'All three are sums of powers of two, so the arithmetic is exact.' : `The sum is stored as ${a + b}.` } } },
      { kind: 'python', mode: 'write', skills: ['float.python'], prompt: 'Write `close(a, b, tol)`. It returns `True` when `a` and `b` are at most `tol` apart, and `False` otherwise.', fn: 'close',
        hints: ['What is the distance between −1 and 1? Does your formula give a positive number?', 'Distance is `abs(a - b)`. "At most" includes the limit itself.', '`return abs(a - b) <= …`'],
        starter: 'def close(a, b, tol):\n    return a == b\n', solution: 'def close(a, b, tol):\n    return abs(a - b) <= tol\n',
        faulty: ['def close(a, b, tol):\n    return a - b <= tol\n', 'def close(a, b, tol):\n    return abs(a - b) < tol\n', 'def close(a, b, tol):\n    return round(a) == round(b)\n'],
        cases: r => { const a = r.int(-40, 40) / 4; return [[0.1 + 0.2, 0.3, 1e-9], [1, 1.25, 0.25], [1.25, 1, 0.25], [-1, 1, 0.5], [1, -1, 0.5], [0.2, 0.4, 0.01], [a, a + 0.5, 0.5], [a, a + 0.5, 0.25]].map(([a, b, t]) => ({ args: [a, b, t], expect: Math.abs(a - b) <= t })) } },
    ], evidence: 'A comparison that survives rounding and still catches real differences.',
  }),
  lesson({
    id: 'c07.l03', title: 'Normalise, and the zero-length trap', lang: 'python', domain: 'gfx', minutes: 9, mode: 'write',
    objective: 'Turn a vector into a direction, and decide what to do when it has none.', skills: ['float.python'], needs: ['dot.python', 'float.concept'],
    teach: `The lighting formula needed vectors of length 1. **Normalising** makes one: divide every component by the vector's length.

The length comes from the dot product you already have. \`dot(v, v)\` is the squared length, so take its square root.

\`\`\`python
v = [3, 0, 4]
# squared length 9 + 0 + 16 = 25, length 5
# result [0.6, 0.0, 0.8]
\`\`\`

A vector of all zeros has length 0. **It has no direction, so there is no right answer to divide out.** Python raises \`ZeroDivisionError\`. Rust and the CPU carry on with NaN, which then spreads into every pixel it touches.

So the contract has to say what happens. Here it returns \`None\`, and the caller must deal with it.`,
    more: 'It is tempting to treat every very short vector as zero. That is a different contract: a triangle that is tiny on screen can still have a perfectly good normal. If you use a threshold, choose it from the size of your data and write it down.',
    tasks: [
      { kind: 'predict', mode: 'trace', skills: ['float.python'], prompt: 'What does this print?',
        hints: ['What is the length of the vector?', 'It is a 3-4-5 triangle, scaled up.'],
        gen: r => { const k = r.int(2, 9), i = r.int(0, 1); return { code: py(`v = [${3 * k}, ${4 * k}]\nlength = (v[0] ** 2 + v[1] ** 2) ** 0.5\nprint(v[${i}] / length)`), answer: `${[0.6, 0.8][i]}`, tol: 1e-9, wrong: { [`${5 * k}`]: 'That is the length. The last line divides by it.', [`${[0.8, 0.6][i]}`]: 'That is the other component.' }, explain: `The length is ${5 * k}, and ${[3, 4][i] * k} ÷ ${5 * k} = ${[0.6, 0.8][i]}. Scaling the vector did not change its direction.` } } },
      { kind: 'python', mode: 'write', skills: ['float.python'], prompt: 'Write `normalise(v)`. It returns a new list with the same direction and length 1. If every component is 0, it returns `None`. Very short vectors are valid.', fn: 'normalise', tol: 1e-9, pure: true,
        hints: ['Which input makes the division impossible? Can you test for it before dividing?', 'Compute the length once: the square root of the sum of squares.', '`length = sum(x * x for x in v) ** 0.5`, then check it, then divide each component.'],
        starter: 'def normalise(v):\n    pass\n', solution: 'def normalise(v):\n    length = sum(x * x for x in v) ** 0.5\n    if length == 0:\n        return None\n    return [x / length for x in v]\n',
        faulty: ['def normalise(v):\n    length = sum(x * x for x in v) ** 0.5\n    return [x / length for x in v]\n', 'def normalise(v):\n    s = sum(x * x for x in v)\n    return [x / s for x in v] if s else None\n', 'def normalise(v):\n    length = sum(x * x for x in v) ** 0.5\n    return [x / length for x in v] if length > 0.001 else None\n', 'def normalise(v):\n    length = sum(abs(x) for x in v)\n    return [x / length for x in v] if length else None\n', 'def normalise(v):\n    length = sum(x * x for x in v) ** 0.5\n    if length == 0:\n        return None\n    for i in range(len(v)):\n        v[i] /= length\n    return v\n'],
        cases: r => [[3, 0, 4], [0, 0, 0], [0, -2, 0], [0.00003, 0.00004], r.ints(3, 1, 20), r.ints(4, -20, -1)].map(v => ({ args: [v], expect: len(v) ? v.map(x => x / len(v)) : null })) },
      { kind: 'choice', mode: 'read', transfer: true, skills: ['float.python', 'float.concept'], prompt: 'A mesh has a triangle with two corners in the same place. Its computed normal is (0, 0, 0). What should the renderer do?',
        hints: ['Which way does a triangle with no area face?', 'Is the problem in the arithmetic or in the data?'],
        gen: r => ({ options: r.shuffle([{ t: 'Detect it and skip the triangle, because it covers no area', ok: true, why: '' }, { t: 'Add a tiny number to the length so the division works', why: '#zero-length|The division works, and the normal is still (0, 0, 0). The fault is hidden and the lighting is wrong.' }, { t: 'Divide anyway and let the lighting clamp fix it', why: '#zero-length|0 ÷ 0 is NaN. A clamp does not reliably remove it.' }, { t: 'Use (1, 1, 1) as a safe normal', why: 'That invents a direction, and its length is not 1 either.' }]), explain: 'The zero length is telling you something true about the data. Handle the case instead of disguising it.' }) },
    ], evidence: 'A normalise function with a stated answer for the zero vector.',
  }),
  lesson({
    id: 'c07.l04', title: 'f32, f64 and NaN', lang: 'rust', domain: 'core', minutes: 9, mode: 'debug',
    objective: 'Handle NaN in a comparison instead of being surprised by it.', skills: ['float.rust'], needs: ['func.rust', 'float.concept'],
    bridge: { known: 'Decimal fractions are rounded, and a zero-length vector has no direction.', changes: 'Rust makes you choose the width: `f32` or `f64`. Dividing 0 by 0 does not stop the program. It produces NaN.', predict: 'If `x` is NaN, what is `x == x`?', answer: '`false`. NaN is not equal to anything, including itself. Use `x.is_nan()`.' },
    teach: `- \`f64\` keeps about 15 decimal digits. Python's \`float\` is this type.
- \`f32\` keeps about 7. Graphics and machine learning mostly use it, because it is half the size.

Rust never mixes them for you. \`f64::from(x)\` widens and is always exact. \`y as f32\` narrows and rounds.

**NaN** means "not a number". It comes from \`0.0 / 0.0\` or the square root of a negative. Every comparison with it is false, apart from \`!=\`:

\`\`\`rust
let n = f32::NAN;
n == n     // false
n < 1.0    // false
n >= 1.0   // false
\`\`\`

That is why \`f32\` has no total order in the type system, and why \`v.iter().max()\` does not compile for floats.`,
    tasks: [
      { kind: 'predict', mode: 'read', skills: ['float.rust'], prompt: 'What does this print?',
        hints: ['Is any ordinary comparison with NaN true?', 'Work out the comparison first. Then apply `!` if there is one.'],
        gen: r => { const [e, a] = r.pick([['n == n', 'false'], ['n < 1.0', 'false'], ['n != n', 'true'], ['!(n > 1.0)', 'true'], ['n >= 0.0 || n < 0.0', 'false']] as const); return { code: rs(`let n = 0.0_f32 / 0.0;\nprintln!("{}", ${e});`), answer: a, wrong: { [a === 'true' ? 'false' : 'true']: '#nan-compare|`n` is NaN. Every comparison with it is false, except `!=`.' }, explain: a === 'true' ? (e.startsWith('!') ? 'The comparison is false, and `!` turns that into true. This is not the same as `n <= 1.0`.' : '`!=` is the one comparison that NaN passes.') : 'NaN fails every one of these comparisons.' } } },
      { kind: 'choice', mode: 'read', skills: ['float.rust'], prompt: 'Why does `scores.iter().max()` not compile when `scores` is a `Vec<f32>`?',
        hints: ['What does `max` need to know about every pair of values?'],
        gen: r => ({ options: r.shuffle([{ t: '`max` needs a type where every pair can be ordered, and NaN breaks that', ok: true, why: '' }, { t: '`f32` values are too imprecise to compare', why: 'Rounded values still have a clear order. Only NaN does not.' }, { t: '`max` only works on arrays', why: 'It works on any iterator, including one over a `Vec<i32>`.' }, { t: '`f32` is not `Copy`', why: 'It is `Copy`. The missing trait is `Ord`.' }]), explain: '`f32` has `PartialOrd`, not `Ord`. `total_cmp` gives a full order when you want one, with NaN placed at the ends.' }) },
      { kind: 'rust', mode: 'debug', skills: ['float.rust'], prompt: 'Repair `largest`. It returns the largest score, ignores NaN, and returns `None` if there is nothing left to compare.',
        hints: ['Can `x == f32::NAN` ever be true?', 'Try the row [−3, −1]. What does the first comparison use before anything has been stored?', 'Skip with `is_nan()`. Then take the first real value whatever it is.'],
        template: 'fn largest(v: &[f32]) -> Option<f32> {\n    let mut best: Option<f32> = None;\n    for &x in v {\n        if [[skip]] {\n            continue;\n        }\n        if [[better]] {\n            best = Some(x);\n        }\n    }\n    best\n}',
        slots: { skip: { start: 0, options: ['x == f32::NAN', 'x.is_nan()', 'x < 0.0'] }, better: { start: 0, options: ['x > best.unwrap_or(0.0)', 'best.is_none_or(|b| x > b)', 'best.is_none_or(|b| x < b)'] } },
        harness: 'check("largest([1.5, 3.0, 2.0])", Some(3.0), largest(&[1.5, 3.0, 2.0]));\ncheck("largest([NaN, 2.0])", Some(2.0), largest(&[f32::NAN, 2.0]));\ncheck("largest([1.0, NaN, 0.5])", Some(1.0), largest(&[1.0, f32::NAN, 0.5]));\ncheck("largest([-3.0, -1.0])", Some(-1.0), largest(&[-3.0, -1.0]));\ncheck("largest([NaN])", None, largest(&[f32::NAN]));\ncheck("largest([])", None, largest(&[]));',
        notes: { 'skip:0': 'Nothing equals NaN, so this never skips anything. Use the method made for it.', 'skip:2': 'Negative scores are real scores.', 'better:0': 'Starting from 0 loses a row that is entirely negative.', 'better:2': 'That keeps the smallest.' },
        explain: '`is_nan()` is the only reliable test. Letting the first real value through means no invented starting value can win.' },
    ], evidence: 'A maximum that NaN and negative rows cannot break.',
  }),
  lesson({
    id: 'c07.l05', title: 'Relative and absolute error', lang: 'rust', domain: 'core', minutes: 9, mode: 'debug',
    objective: 'Choose a tolerance that works for large and small numbers.', skills: ['float.rust', 'float.concept'], needs: ['float.rust', 'float.concept'],
    teach: `Is an error of 0.5 large? For a distance of 100 000 it is nothing. For a colour between 0 and 1 it is a disaster.

- **Absolute error**: \`|got - want|\`
- **Relative error**: \`|got - want| / |want|\`

Neighbouring floats are further apart as numbers grow, so one fixed tolerance cannot suit every size. Around 1 000 000, neighbouring \`f32\` values are already 0.0625 apart. A limit of 0.000001 there means "must be identical".

A relative test scales the limit with the numbers. It has its own weak spot: near zero the allowed error shrinks to nothing. So a robust check uses both:

\`\`\`text
limit = max(relative * size, floor)
close when difference <= limit
\`\`\``,
    tasks: [
      { kind: 'predict', mode: 'trace', skills: ['float.concept'], prompt: 'Work out a relative error.',
        hints: ['What is the absolute error?', 'Divide the absolute error by the size of the true value.'],
        gen: r => { const w = r.pick([200, 400, 500, 1000]), e = r.pick([1, 2, 4]); return { prompt: `The true value is ${w}. A kernel returns ${w + e}. What is the relative error?`, answer: `${e / w}`, accept: [`${e}/${w}`, `${(100 * e) / w}%`], tol: 1e-9, wrong: { [`${e}`]: '#absolute-tolerance|That is the absolute error. Divide it by the size of the true value.' }, explain: `${e} ÷ ${w} = ${e / w}.` } } },
      { kind: 'rust', mode: 'debug', skills: ['float.rust'], prompt: 'Repair `close`. Two values are close if they differ by at most one part in 100 000 of the larger magnitude, **or** by at most 0.000001. NaN is close to nothing.',
        hints: ['Why does 1 000 001 fail against 1 000 000 at the moment?', 'What is the size of −2? A limit must not be negative.', 'Take the larger absolute value for the scale, and the larger of the two limits.'],
        template: 'fn close(a: f32, b: f32) -> bool {\n    let scale = [[scale]];\n    let limit = [[limit]];\n    (a - b).abs() <= limit\n}',
        slots: { scale: { start: 0, options: ['a', 'a.abs().max(b.abs())', '1.0_f32'] }, limit: { start: 0, options: ['1e-6', '1e-5 * scale', '(1e-5 * scale).max(1e-6)', '(1e-5 * scale).min(1e-6)'] } },
        harness: 'check("close(1000000.0, 1000001.0)", true, close(1_000_000.0, 1_000_001.0));\ncheck("close(0.0, 0.0000005)", true, close(0.0, 5e-7));\ncheck("close(0.0, 0.000005)", false, close(0.0, 5e-6));\ncheck("close(1.0, 1.1)", false, close(1.0, 1.1));\ncheck("close(-2.0, -2.00001)", true, close(-2.0, -2.00001));\ncheck("close(NaN, NaN)", false, close(f32::NAN, f32::NAN));',
        notes: { 'limit:0': 'A fixed limit treats a million and a millionth alike.', 'limit:1': 'Near zero the scale is almost 0, so almost nothing is close enough.', 'limit:3': 'The smaller limit makes the test stricter than either rule.', 'scale:0': 'What size does this give when `a` is −2? A scale must never be negative.', 'scale:2': 'A scale of 1 is a fixed tolerance again.' },
        explain: 'The relative part handles large values and the floor handles values near zero.' },
      { kind: 'choice', mode: 'test', transfer: true, skills: ['float.rust'], prompt: 'A colleague compares every tensor with a fixed tolerance of 0.001. The tensors hold weight updates of about 0.00001. Which test exposes the problem?',
        hints: ['Which wrong answer would still be within 0.001?'],
        gen: r => ({ options: r.shuffle([{ t: 'Compare the real updates with a tensor of zeros', ok: true, why: '' }, { t: 'Compare the updates with themselves', why: 'Identical tensors pass under any tolerance.' }, { t: 'Compare two tensors of values near 1000', why: 'That tests a size this code never sees.' }, { t: 'Run the same comparison a hundred times', why: 'The comparison gives the same answer every time.' }]), explain: 'The check says the updates equal zero. A training step that does nothing would pass.' }) },
    ], evidence: 'A comparison with a reason for both of its limits.',
  }),
  lesson({
    id: 'c07.l06', title: 'Float registers and fcmp', lang: 'arm', domain: 'core', minutes: 9, mode: 'trace',
    objective: 'Trace floating-point instructions and pick a branch that treats NaN correctly.', skills: ['float.arm'], needs: ['loop.arm', 'address.arm', 'float.concept'],
    bridge: { known: 'An `f32` is four bytes, and every comparison with NaN is false.', changes: 'Floats live in their own registers. `fcmp` sets the same N, Z, C and V flags as `cmp`, and NaN has a flag pattern of its own.', predict: 'After comparing with NaN, should "less than" be taken?', answer: 'No. But `b.lt` **is** taken. For floats use `b.mi` when you mean less than.' },
    teach: `\`s0\` to \`s31\` hold an \`f32\`. \`d0\` to \`d31\` hold an \`f64\`. They are the same registers seen at two widths, and they are separate from \`x0\` to \`x30\`.

\`\`\`arm
ldr   s1, [x0]          // load four bytes as an f32
fmul  s2, s1, s1
fmadd s2, s3, s3, s2    // s2 = s2 + s3 * s3, rounded once
fcmp  s1, s2            // sets the flags
\`\`\`

If either side is NaN the result is **unordered**: C and V are set, N and Z are clear. The conditions read those flags as usual:

| You mean | Use | With NaN |
| --- | --- | --- |
| less than | \`mi\` | not taken |
| less than or equal | \`ls\` | not taken |
| greater than | \`gt\` | not taken |
| greater than or equal | \`ge\` | not taken |
| \`lt\` or \`le\` | | **taken** |`,
    tasks: [
      { kind: 'trace', mode: 'trace', skills: ['float.arm'], prompt: 'Trace two loads, some arithmetic and a comparison.', maxAsks: 4,
        hints: ['Which four bytes does the second load read?', 'Everything here is a multiple of 0.25, so nothing is rounded.'],
        src: 'ldr  s0, [x0]\nldr  s1, [x0, #4]  //? s1\nfmul s2, s0, s1    //? s2\nfadd s3, s2, s0    //? s3\nfcmp s3, s1\ncset w0, gt        //? w0\nret', gen: r => ({ regs: { x0: { buf: 'v' } }, bufs: { v: { type: 'f32', data: [r.int(1, 6) / 2, r.int(-6, 6) / 2 || 1.5] } } }), explain: '`cset` turned the comparison into a 1 or a 0 in an ordinary register.' },
      { kind: 'choice', mode: 'read', skills: ['float.arm'], prompt: '`s0` holds NaN. After `fcmp s0, s1`, which branch is taken?',
        hints: ['Which flags does an unordered result set?', '`lt` is true when N and V differ. Here N is 0 and V is 1.'],
        gen: r => ({ options: r.shuffle([{ t: '`b.lt`', ok: true, why: '' }, { t: '`b.gt`', why: '#nan-compare|`gt` needs N and V to match. Unordered sets V alone.' }, { t: '`b.mi`', why: '#nan-compare|`mi` needs N, which is clear. That is why it is the right choice for "less than".' }, { t: '`b.eq`', why: '#nan-compare|`eq` needs Z, which is clear.' }]), explain: 'N is 0 and V is 1, so they differ, and `lt` is true. A NaN would be treated as a small number.' }) },
      { kind: 'arm', mode: 'debug', transfer: true, skills: ['float.arm'], prompt: 'A neural network layer often ends with **ReLU**: negative values become 0 and the rest stay. `x0` points at `f32` values and `x1` is the count (possibly 0). Repair this in-place version.',
        hints: ['What does this do to a value of 3?', 'You want the larger of the value and 0.'],
        starter: RELU.replace('fmax', 'fmin'), solution: RELU, faulty: [RELU.replace('fmax s1, s1, s2', 'fabs s1, s1'), RELU.replace('#4', '#8')],
        cases: r => [[1.5, -2, 0, 3], [-1], [], Array.from({ length: 5 }, () => r.int(-20, 20) / 4), [-0.5, 4]].map((v): ArmCase => ({ regs: { x0: { buf: 'v' }, x1: v.length }, bufs: { v: { type: 'f32', data: v } }, expect: { bufs: { v: v.map(x => Math.max(0, x)) } } })) },
    ], evidence: 'A trace through float registers, and a branch you can defend.',
  }),
  lesson({
    id: 'c07.l07', title: 'A normalise kernel', lang: 'arm', domain: 'gfx', minutes: 12, mode: 'write',
    objective: 'Write a normalise function that reports the zero vector.', skills: ['float.arm'], needs: ['dot.arm', 'float.arm'],
    teach: `Same contract as the Python version. The caller now needs a different signal, because a register cannot hold \`None\`. This function returns 1 in \`w0\` on success and 0 when there is no direction.

Plan it in four steps:

1. Load three components.
2. Squared length: one \`fmul\`, then two \`fmadd\`.
3. **Compare with 0 before the square root and the divisions.** Nothing may be stored on this path.
4. \`fsqrt\`, three \`fdiv\`, three stores.

\`fcmp s0, #0.0\` compares with zero directly. It is the only constant that \`fcmp\` accepts.`,
    more: 'Division is slow compared with multiplication, so real kernels often compute 1 ÷ length once and multiply three times. That rounds twice instead of once, so the last digit can differ. The checks here allow for it.',
    tasks: [
      { kind: 'order', mode: 'write', skills: ['float.arm'], lang: 'arm', prompt: 'Build the length calculation. `s1`, `s2` and `s3` hold the components. The length goes in `s0`. One line does not belong.',
        hints: ['Which instruction starts the total, and which ones add to it?', 'The square root comes after all three squares are added.'],
        orders: [['fmul  s0, s1, s1', 'fmadd s0, s2, s2, s0', 'fmadd s0, s3, s3, s0', 'fsqrt s0, s0', 'ret'], ['fmul  s0, s1, s1', 'fmadd s0, s3, s3, s0', 'fmadd s0, s2, s2, s0', 'fsqrt s0, s0', 'ret']], distractors: ['fsqrt s0, s1'] },
      { kind: 'arm', mode: 'write', skills: ['float.arm'], abi: true, prompt: 'Write the kernel. `x0` points at three `f32` values. Normalise them in place and return 1 in `w0`. If all three are 0, leave them alone and return 0.',
        hints: ['Which check must come before the divisions?', 'Keep the pointer in `x0` until the last store. Only then put the result in `w0`.', 'After the squared length is in `s0`: `fcmp s0, #0.0`, then `b.eq` to a label that returns 0.'],
        starter: '// x0 = three f32 values\n// return 1 in w0, or 0 if there is no direction\n\nret\n', solution: NORM_ARM,
        faulty: [NORM_ARM.replace('b.eq  zero\n', ''), NORM_ARM.replace('fsqrt s0, s0\n', ''), NORM_ARM.replace('mov   w0, #1\n', ''), NORM_ARM.replace('fmadd s0, s3, s3, s0\n', '')],
        cases: r => [[3, 0, 4], [0, 0, 0], [0, -2, 0], [1, 2, 2], [r.int(1, 30) / 4, -r.int(1, 30) / 4, r.int(1, 30) / 4]].map((v): ArmCase => ({ regs: { x0: { buf: 'v' } }, bufs: { v: { type: 'f32', data: v } }, expect: { regs: { w0: len(v) ? 1 : 0 }, bufs: { v: len(v) ? v.map(x => +(x / len(v)).toFixed(6)) : v } } })) },
    ], evidence: 'A kernel that cannot write NaN into a mesh.',
  }),
  lesson({
    id: 'c07.l08', title: 'Repair a similarity search', lang: 'python', domain: 'ml', minutes: 12, mode: 'write',
    objective: 'Explain and fix a broken vector comparison.', skills: ['float.python', 'dot.python'], needs: ['float.python', 'dot.python'],
    teach: `Many systems turn a picture or a sentence into a vector, then find the stored vector that points in the most similar direction. The usual score is **cosine similarity**:

\`\`\`text
dot(a, b) / (length(a) × length(b))
\`\`\`

It is the dot product of the two normalised vectors: 1 for the same direction, 0 for a right angle, −1 for opposite.

Three faults from this chapter meet here:

- **Skipping the lengths** rewards long vectors, not similar ones.
- **A zero vector** has no direction and no score.
- **Rounding** can give 0.9999999999999998 where the exact answer is 1, so equal scores may not compare as equal.`,
    tasks: [
      { kind: 'breaker', mode: 'test', skills: ['float.python'], prompt: 'This should say whether two vectors point the same way. Find two vectors where it is wrong.', code: py('def same_way(a, b):\n    dot = sum(x * y for x, y in zip(a, b))\n    la = sum(x * x for x in a) ** 0.5\n    lb = sum(x * x for x in b) ** 0.5\n    return dot / (la * lb) == 1'),
        params: [{ name: 'a', type: 'float[]' }, { name: 'b', type: 'float[]' }], runner: { type: 'python', fn: 'same_way', reference: 'def same_way(a, b):\n    dot = sum(x * y for x, y in zip(a, b))\n    la = sum(x * x for x in a) ** 0.5\n    lb = sum(x * x for x in b) ** 0.5\n    return abs(dot / (la * lb) - 1) <= 1e-9' },
        contract: ([a, b]) => (a.length !== b.length ? 'The lengths must match here.' : !len(a) || !len(b) ? 'A zero vector is outside this contract.' : null), example: [[3, 4], [6, 8]],
        hints: ['Which lengths are not whole numbers?', 'Try the same vector twice, with a length that involves √2.'], explain: 'The square roots are rounded, so the score lands next to 1 instead of on it. The comparison needs a tolerance.' },
      { kind: 'python', mode: 'debug', transfer: true, skills: ['float.python', 'dot.python'], prompt: 'Repair `nearest(query, items)`. It returns the **index** of the item with the highest cosine similarity.\n\n- Skip items that are all zeros. If none are left, return `None`.\n- Raise `ValueError` if the query is all zeros.\n- Scores within 0.000000001 of each other are a tie, and the earliest item wins.', fn: 'nearest', pure: true,
        hints: ['Which item does the current score prefer when one vector is ten times longer?', 'Divide by both lengths. Which inputs make that impossible?', 'Replace the best only when `score > best_score + 1e-9`.'],
        starter: 'def dot(a, b):\n    return sum(x * y for x, y in zip(a, b))\n\ndef nearest(query, items):\n    best, best_score = None, None\n    for i, item in enumerate(items):\n        score = dot(query, item)\n        if best is None or score > best_score:\n            best, best_score = i, score\n    return best\n', solution: NEAREST,
        faulty: [NEAREST.replace(' + 1e-9', ''), NEAREST.replace('        if size == 0:\n            continue\n', ''), NEAREST.replace('    if q == 0:\n        raise ValueError("the query has no direction")\n', '    q = q or 1\n'), NEAREST.replace('(q * size)', 'q')],
        cases: r => { const rnd = () => Array.from({ length: 4 }, () => r.ints(3, 1, 12)), q = r.ints(3, 1, 12); return [...([[[1, 0], [[10, 10], [1, 0.1]]], [[1, 1], [[1, 1], [3, 3]]], [[1, 2], [[0, 0], [-1, -2], [2, 1]]], [[1, 2], [[0, 0]]], [[1, 2], []], [q, rnd()], [q, rnd()]] as [number[], number[][]][]).map(([a, b]) => ({ args: [a, b], expect: nearest(a, b) })), { args: [[0, 0], [[1, 2]]], raises: 'ValueError' }] } },
      { kind: 'choice', mode: 'read', transfer: true, skills: ['float.concept'], prompt: 'To turn a cosine into an angle, a program calls `acos(score)`. For two identical vectors it sometimes crashes with "math domain error". Why?',
        hints: ['Which inputs does `acos` accept?', 'Rounding can land on either side of the exact answer.'],
        gen: r => ({ options: r.shuffle([{ t: 'Rounding made the score slightly larger than 1', ok: true, why: '' }, { t: '`acos` cannot handle exactly 1', why: '`acos(1)` is 0.' }, { t: 'Identical vectors have no angle between them', why: 'They do. It is 0.' }, { t: 'The vectors were too long', why: 'The lengths are divided out.' }]), explain: 'A score such as 1.0000000000000002 is outside the range of `acos`. Clamp it to −1 to 1 first. This is the same clamp as in chapter 2.' }) },
    ], evidence: 'A search that length, zeros and rounding cannot fool.',
  }),
]
