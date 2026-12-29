import { asm, clamp, lesson, py, rs } from './dsl.ts'
const CLAMP = 'def clamp(value, low, high):\n'
export const ch02 = [
  lesson({
    id: 'c02.l01', title: 'Ask a yes-or-no question', lang: 'python', domain: 'gfx', minutes: 5, mode: 'read',
    objective: 'Evaluate comparisons and combine them.', skills: ['bounds.concept', 'bounds.python'], needs: ['value.concept'],
    teach: `A comparison produces \`True\` or \`False\`. An \`if\` runs its block only when the answer is \`True\`.

- \`and\` needs both sides to be true
- \`or\` needs at least one
- \`not\` flips the answer

Python can chain a range check: \`0 <= p <= 255\` means \`0 <= p and p <= 255\`.

**Test the edges first.** Most mistakes live at the boundary value itself, where \`<\` and \`<=\` give different answers.`,
    tasks: [
      { kind: 'predict', mode: 'read', skills: ['bounds.python', 'bounds.concept'], prompt: 'What does this print, `True` or `False`?',
        hints: ['What is each comparison on its own?', 'Replace each comparison with T or F, then combine.'],
        gen: r => { const edge = r.pick([100, 128, 200]), p = r.pick([edge, edge - 1, edge + 1]), a = p >= edge, b = p !== edge + 1; return { code: py(`p = ${p}\nprint(p >= ${edge} and not p == ${edge + 1})`), answer: a && b ? 'True' : 'False', explain: `p >= ${edge} is ${a ? 'True' : 'False'}. "not p == ${edge + 1}" is ${b ? 'True' : 'False'}. Both must be true.` } } },
      { kind: 'choice', mode: 'read', skills: ['bounds.concept', 'bounds.python'], prompt: 'Which conditions are true for every valid pixel (0 to 255) and false for everything else? Pick all that apply.', multi: true,
        hints: ['Test each condition with −1, 0, 255 and 256.', 'A range check needs both limits to hold together. Which word says "together"?'],
        gen: r => ({ options: r.shuffle([{ t: '`0 <= p <= 255`', ok: true, why: '' }, { t: '`not (p < 0 or p > 255)`', ok: true, why: '' }, { t: '`p >= 0 or p <= 255`', why: '#and-or|Every number satisfies at least one side. 900 is >= 0, so `or` lets it through.' }, { t: '`0 < p < 256`', why: '#off-by-one|This rejects 0, which is a valid black pixel.' }]), explain: 'Both correct forms accept 0 and 255 and reject −1 and 256.' }) },
    ], evidence: 'You can check a condition at both sides of each edge.',
  }),
  lesson({
    id: 'c02.l02', title: 'Clamp to a range', lang: 'python', domain: 'gfx', minutes: 8, mode: 'write',
    objective: 'Write a clamp that is right below, inside and above the range.', skills: ['bounds.python'], needs: ['value.python'],
    teach: `Brightening can push a pixel past 255. **Clamping** limits a value to a range: below the low limit gives the low limit, above the high limit gives the high limit, and anything else is unchanged.

There are three regions, so there are three outcomes. Decide them before you write code:

| Region | Result |
| --- | --- |
| value < low | low |
| low ≤ value ≤ high | value |
| value > high | high |`,
    tasks: [
      { kind: 'python', mode: 'write', skills: ['bounds.python'], prompt: 'Write `clamp(value, low, high)`. You can assume `low <= high`. Use `if`, `min` and `max`, or anything else that is correct.', fn: 'clamp',
        hints: ['How many different outcomes does the table have?', 'For range 0 to 255: −20 → 0, 90 → 90, 300 → 255.', 'Return early for each outside region. Whatever is left must be inside.'],
        starter: CLAMP + '    pass\n', solution: CLAMP + '    if value < low:\n        return low\n    if value > high:\n        return high\n    return value\n',
        faulty: [CLAMP + '    return min(low, max(high, value))\n', CLAMP + '    if value > high:\n        return high\n    return value\n', CLAMP + '    return max(0, min(255, value))\n', CLAMP + '    if value < low:\n        return low\n    if value > high:\n        return value\n    return value\n'],
        cases: r => [[90, 0, 255], [-20, 0, 255], [300, 0, 255], [0, 0, 255], [255, 0, 255], [5, 5, 5], ...Array.from({ length: 5 }, () => { const lo = r.int(-50, 50); return [r.int(-150, 200), lo, lo + r.int(0, 80)] })].map(a => ({ args: a, expect: clamp(a[0], a[1], a[2]) })) },
      { kind: 'order', mode: 'write', lang: 'python', skills: ['bounds.python'], prompt: 'Build `brighten(pixel, amount)` so that the result never passes 255. One line does not belong.',
        hints: ['Which value has to exist before you can compare it?', 'Compute, then check, then return.'],
        orders: [['def brighten(pixel, amount):', '    out = pixel + amount', '    if out > 255:', '        out = 255', '    return out']], distractors: ['    if out < 255:'] },
    ], evidence: 'A clamp that passes at every edge.', workbook: 'wb02-clamp',
  }),
  lesson({
    id: 'c02.l03', title: 'Choose inputs that can fail', lang: 'python', domain: 'core', minutes: 6, mode: 'test',
    objective: 'Find an input that exposes a boundary fault.', skills: ['bounds.python', 'bounds.concept'], needs: ['bounds.concept'],
    teach: `A test only helps if a wrong program could fail it. \`clamp(100, 0, 255)\` passes for almost any broken clamp, because it never leaves the middle region.

For each limit, try the value just below it, the limit itself and the value just above. When a condition is wrong by one step, one of those three will show it.`,
    tasks: [
      { kind: 'breaker', mode: 'test', skills: ['bounds.python', 'bounds.concept'], prompt: 'This threshold should turn a pixel white (255) when it is **at least** `limit`, and black (0) otherwise. Find an input where it is wrong.', code: py('def threshold(pixel, limit):\n    if pixel > limit:\n        return 255\n    return 0'),
        params: [{ name: 'pixel', type: 'int' }, { name: 'limit', type: 'int' }], runner: { type: 'python', fn: 'threshold', reference: 'def threshold(pixel, limit):\n    return 255 if pixel >= limit else 0' },
        contract: ([p, l]) => (p < 0 || p > 255 || l < 0 || l > 255 ? 'Both values must be from 0 to 255.' : null), example: [200, 100],
        hints: ['Which single word in the description disagrees with the code?', 'The description says "at least", which includes equality.'], explain: 'Only `pixel == limit` tells `>` from `>=`. Every other input agrees.' },
      { kind: 'python', mode: 'debug', skills: ['bounds.python'], prompt: 'Now repair it. A pixel equal to `limit` must become white.', fn: 'threshold',
        hints: ['Your failing input tells you which case is on the wrong side.', 'Only the comparison needs to change.'],
        starter: 'def threshold(pixel, limit):\n    if pixel > limit:\n        return 255\n    return 0\n', solution: 'def threshold(pixel, limit):\n    if pixel >= limit:\n        return 255\n    return 0\n',
        faulty: ['def threshold(pixel, limit):\n    if pixel > limit:\n        return 255\n    return 0\n', 'def threshold(pixel, limit):\n    if pixel == limit:\n        return 255\n    return 0\n'],
        cases: r => { const l = r.int(20, 230); return [[l, l], [l - 1, l], [l + 1, l], [0, 0], [255, 255], [r.int(0, 255), r.int(0, 255)]].map(a => ({ args: a, expect: a[0] >= a[1] ? 255 : 0 })) } },
    ], evidence: 'One counterexample and the repair it led to.',
  }),
  lesson({
    id: 'c02.l04', title: 'Signed or unsigned?', lang: 'rust', domain: 'gfx', minutes: 6, mode: 'read',
    objective: 'Predict how a type changes a comparison near zero.', skills: ['bounds.rust'], needs: ['value.rust'],
    bridge: { known: 'Clamping has three regions, and mistakes hide at the edges.', changes: 'The type may make a region impossible. A `u8` can never be below zero.', predict: 'For `let p: u8`, can `p < 0` ever be true?', answer: 'No. The compiler even warns that the comparison is useless.' },
    teach: `In Rust, \`if\` is an expression, so it can produce a value:

\`\`\`rust
let out = if v > 255 { 255 } else { v };
\`\`\`

The condition must be a \`bool\`. Both branches must have the same type.

**Subtract before you check and it may be too late.** With \`u8\`, the expression \`10 - 20\` cannot be −10. In a debug build it panics. Either do the arithmetic in a signed type and clamp there, or use \`saturating_sub\`, which stops at 0.`,
    tasks: [
      { kind: 'predict', mode: 'read', skills: ['bounds.rust'], prompt: 'What does this print?',
        hints: ['Where does `saturating_sub` stop for a `u8`?', 'Work out the exact difference. If it is negative, the result is the type\'s minimum.'],
        gen: r => { const p = r.int(10, 60), d = r.int(20, 80); return { code: rs(`let pixel: u8 = ${p};\nprintln!("{}", pixel.saturating_sub(${d}));`), answer: `${Math.max(0, p - d)}`, wrong: p < d ? { [`${p - d}`]: '#signed-range|A `u8` cannot hold a negative number.', [`${p - d + 256}`]: 'That is wrapping. Saturating stops at the limit.' } : {}, explain: p < d ? 'The exact difference is negative, so the result stops at 0.' : `${p} − ${d} = ${p - d}, which fits.` } } },
      { kind: 'choice', mode: 'read', skills: ['bounds.rust'], prompt: 'You have `pixel: u8` and `change: i32`, where `change` may be negative. Which line is correct for every input from −1000 to 1000?',
        hints: ['At which point is each value converted to `u8`?', 'Clamp while the value is still signed and wide.'],
        gen: r => ({ options: r.shuffle([{ t: '`(i32::from(pixel) + change).clamp(0, 255) as u8`', ok: true, why: '' }, { t: '`(pixel + change as u8).clamp(0, 255)`', why: '`change as u8` discards the sign, and the addition can overflow.' }, { t: '`(i32::from(pixel) + change) as u8`', why: '#late-widen|Without a clamp, `as u8` keeps the low 8 bits. 300 becomes 44.' }, { t: '`pixel.saturating_add(change as u8)`', why: '−1 as a `u8` is 255, so this brightens when it should darken.' }]), explain: 'Widen, compute, clamp, then narrow. After the clamp the narrowing is safe.' }) },
    ], evidence: 'You can explain where a sign is lost.',
  }),
  lesson({
    id: 'c02.l05', title: 'Repair a clamp in Rust', lang: 'rust', domain: 'gfx', minutes: 7, mode: 'debug',
    objective: 'Correct a brightness adjustment at both limits.', skills: ['bounds.rust'], needs: ['value.rust'],
    teach: `Plan the types along the path:

- \`pixel: u8\` comes in
- \`i32::from(pixel) + change\` is signed and wide enough
- compare against 0 and 255 in \`i32\`
- narrow to \`u8\` only when the value is known to be in range

\`match\` can express the three regions directly. The compiler refuses a \`match\` that misses a possible value.`,
    tasks: [
      { kind: 'rust', mode: 'debug', skills: ['bounds.rust'], prompt: 'Repair `adjust`. It must stop at 0 and at 255.',
        hints: ['What happens to a negative sum in the current version?', 'pixel 10, change −30: the sum is −20, and the result should be 0.', 'The first test needs `< 0`. The second must not catch 255 for the wrong reason, although the result would be the same.'],
        template: `fn adjust(pixel: u8, change: i32) -> u8 {\n    let v = [[sum]];\n    if [[low]] {\n        0\n    } else if v > 255 {\n        [[high]]\n    } else {\n        v as u8\n    }\n}`,
        slots: { sum: { start: 0, options: ['i32::from(pixel + change as u8)', 'i32::from(pixel) + change', 'pixel + change'] }, low: { start: 0, options: ['v == 0', 'v < 0', 'v < 1'] }, high: { start: 1, options: ['255', 'v as u8', '256'] } },
        harness: `check("adjust(100, 20)", 120, adjust(100, 20));\ncheck("adjust(10, -30)", 0, adjust(10, -30));\ncheck("adjust(250, 30)", 255, adjust(250, 30));\ncheck("adjust(255, 0)", 255, adjust(255, 0));\ncheck("adjust(1, -1)", 0, adjust(1, -1));`,
        notes: { 'sum:0': 'The addition runs in `u8`, and the sign of `change` is already gone.', 'sum:2': 'Rust will not add a `u8` to an `i32`.', 'low:0': 'This catches only exactly 0. A negative sum slips past.', 'high:1': '280 as a `u8` is 24, a dark pixel where white was expected.', 'high:2': '256 does not fit in a `u8`, and the compiler says so.' },
        explain: 'The sum is computed where it cannot overflow. `v < 0` and `v < 1` are both correct, because 0 maps to 0 either way.' },
      { kind: 'order', mode: 'write', lang: 'rust', skills: ['bounds.rust'], prompt: 'Build a function that dims a pixel without going below zero. One line does not belong.',
        hints: ['Which value must be signed?', 'Signature, wide subtraction, then the tail expression.'],
        orders: [['fn dim(pixel: u8, by: u8) -> u8 {', '    let v = i32::from(pixel) - i32::from(by);', '    v.max(0) as u8', '}']], distractors: ['    let v = i32::from(pixel - by);'] },
    ], evidence: 'A clamp checked by compiled Rust at five boundary cases.', workbook: 'wb02-clamp',
  }),
  lesson({
    id: 'c02.l06', title: 'Flags and branches', lang: 'arm', domain: 'gfx', minutes: 7, mode: 'trace',
    objective: 'Follow a comparison from flags to a taken or untaken branch.', skills: ['bounds.arm'], needs: ['value.arm'],
    bridge: { known: 'An `if` picks one of two paths.', changes: 'The question and the choice are separate instructions. `cmp` records facts in flags, and a later branch reads them.', predict: 'After `cmp w0, #255`, has w0 changed?', answer: 'No. `cmp` subtracts, sets the flags and throws the difference away.' },
    teach: `\`cmp a, b\` computes \`a − b\` only to set four flags:

| Flag | Set when |
| --- | --- |
| N | the result is negative |
| Z | the result is zero, so the inputs are equal |
| C | an unsigned a ≥ b |
| V | the signed result overflowed |

A conditional branch jumps when its condition holds. Otherwise the next line runs.

- **Signed**: \`b.lt\`, \`b.le\`, \`b.gt\`, \`b.ge\`
- **Unsigned**: \`b.lo\`, \`b.ls\`, \`b.hi\`, \`b.hs\`
- **Either**: \`b.eq\`, \`b.ne\`

The bits of −1 are all ones. Read as unsigned, that is the largest value there is. **Choosing the wrong family is a real and common bug.**`,
    tasks: [
      { kind: 'trace', mode: 'trace', skills: ['bounds.arm'], prompt: 'This limits a value to 255. Give the register values when the trace pauses. If the branch is taken, the skipped line never runs.', maxAsks: 2,
        hints: ['Is w0 less than or equal to 255?', 'If `b.le` is taken, the trace jumps straight to `done`.', 'The final value is the smaller of the input and 255.'],
        src: 'cmp  w0, #255\nb.le done\nmov  w0, #255\ndone:\nadd  w1, w0, #1  //? w1\nmov  w2, w0      //? w2\nret', gen: r => ({ regs: { w0: r.pick([r.int(256, 400), r.int(-60, 254), 255]) } }), explain: 'One comparison decides whether a single instruction is skipped.' },
      { kind: 'choice', mode: 'read', skills: ['bounds.arm'], prompt: '`w0` holds −1. After `cmp w0, #10`, which branches are taken? Pick all that apply.', multi: true,
        hints: ['What is −1 when the same bits are read as unsigned?', 'Signed: −1 < 10. Unsigned: 4294967295 > 10.'],
        gen: r => ({ code: asm('mov  w0, #-1\ncmp  w0, #10'), options: r.shuffle([{ t: '`b.lt`', ok: true, why: '' }, { t: '`b.hi`', ok: true, why: '' }, { t: '`b.lo`', why: '#signedness|`lo` is unsigned. The bits of −1 are the largest unsigned value, so it is not lower.' }, { t: '`b.gt`', why: '`gt` is signed, and −1 is not greater than 10.' }]), explain: 'The bits are the same. The signed condition sees −1 and the unsigned one sees 4294967295.' }) },
    ], evidence: 'A trace with a taken or skipped branch explained.',
  }),
  lesson({
    id: 'c02.l07', title: 'Clamp without and with branches', lang: 'arm', domain: 'gfx', minutes: 9, mode: 'write',
    objective: 'Write a two-sided clamp and repair a signedness fault.', skills: ['bounds.arm'], needs: ['value.arm'],
    teach: `\`csel\` picks between two registers using the flags, with no jump:

\`\`\`arm
cmp  w0, w1
csel w0, w0, w1, lt   // w0 = (w0 < w1) ? w0 : w1
\`\`\`

That is a signed minimum. Swap the condition for \`gt\` and it becomes a maximum. A clamp is a maximum followed by a minimum.

You can also branch around a \`mov\`. Both are correct. Which one is faster depends on the CPU and on how predictable the data is, so it needs a measurement, not a rule.`,
    tasks: [
      { kind: 'arm', mode: 'write', skills: ['bounds.arm'], prompt: 'Clamp the signed value in `w0` to 0 to 255. Return it in `w0`.',
        hints: ['Which limit needs `wzr`, and which needs a constant in a register?', '−20 → 0, 90 → 90, 300 → 255.', '`cmp w0, #0` then `csel w0, w0, wzr, gt` handles the low side.'],
        starter: '// w0 = signed value\n\nret\n', solution: 'cmp  w0, #0\ncsel w0, w0, wzr, gt\nmov  w1, #255\ncmp  w0, w1\ncsel w0, w0, w1, lt\nret\n',
        faulty: ['cmp w0, #255\nb.le ok\nmov w0, #255\nok: ret', 'and w0, w0, #255\nret', 'mov w1, #255\ncmp w0, w1\ncsel w0, w0, w1, lo\nret'],
        cases: r => [-20, 90, 300, 0, 255, 256, -1, r.int(-500, -2), r.int(1, 254), r.int(257, 900)].map(v => ({ regs: { w0: v }, expect: { regs: { w0: clamp(v, 0, 255) } } })) },
      { kind: 'arm', mode: 'debug', skills: ['bounds.arm'], prompt: 'This returns the smaller of two **signed** values. It fails when one of them is negative. Repair it.',
        hints: ['Which family of conditions does `lo` belong to?', 'For −3 and 5, unsigned reads −3 as 4294967293.'],
        starter: 'cmp  w0, w1\ncsel w0, w0, w1, lo\nret\n', solution: 'cmp  w0, w1\ncsel w0, w0, w1, lt\nret\n', faulty: ['cmp w0, w1\ncsel w0, w0, w1, lo\nret', 'cmp w0, w1\ncsel w0, w0, w1, gt\nret'],
        cases: r => [[2, 5], [-3, 5], [5, -3], [-8, -2], [4, 4], [r.int(-99, 99), r.int(-99, 99)]].map(([a, b]) => ({ regs: { w0: a, w1: b }, expect: { regs: { w0: Math.min(a, b) } } })) },
    ], evidence: 'A clamp that passes at −1, 0, 255 and 256.',
  }),
  lesson({
    id: 'c02.l08', title: 'One-sided clamp: ReLU', lang: 'python', domain: 'ml', minutes: 6, mode: 'write',
    objective: 'Recognise a clamp inside a neural network.', skills: ['bounds.python', 'bounds.concept'], needs: ['bounds.python'],
    teach: `Many networks pass each result through **ReLU**: negative values become 0 and everything else is unchanged. That is a clamp with only a lower limit.

**ReLU6** adds an upper limit of 6, which keeps values in a small, known range. That helps when they are later stored in 8 bits.

You already have the three-region table. Only the limits change.`,
    tasks: [
      { kind: 'predict', mode: 'trace', transfer: true, skills: ['bounds.concept', 'bounds.python'], prompt: 'What does this print?',
        hints: ['Which of the three values are changed by `max(0, v)`?', 'Rewrite the list with every negative replaced by 0, then add.'],
        gen: r => { const v = [r.int(-9, -1), r.int(1, 9), r.pick([0, r.int(-5, 5)])]; const o = v.map(x => Math.max(0, x)); return { code: py(`total = 0\nfor v in [${v.join(', ')}]:\n    total = total + max(0, v)\nprint(total)`), answer: `${o[0] + o[1] + o[2]}`, wrong: { [`${v[0] + v[1] + v[2]}`]: 'You added the negatives. `max(0, v)` replaces them with 0.' }, explain: `The values after ReLU are ${o.join(', ')}.` } } },
      { kind: 'python', mode: 'write', transfer: true, skills: ['bounds.python'], prompt: 'Write `leaky(x, slope, top)`. Negative inputs return `x * slope`. Inputs above `top` return `top`. Everything else is unchanged.', fn: 'leaky', tol: 1e-9,
        hints: ['Draw the number line. Where does the rule change?', 'With slope 0.1 and top 6: −20 → −2.0, 3 → 3, 9 → 6.'],
        starter: 'def leaky(x, slope, top):\n    pass\n', solution: 'def leaky(x, slope, top):\n    if x < 0:\n        return x * slope\n    return min(x, top)\n',
        faulty: ['def leaky(x, slope, top):\n    return max(0, min(x, top))\n', 'def leaky(x, slope, top):\n    return x * slope if x < 0 else x\n', 'def leaky(x, slope, top):\n    return min(top, x * slope)\n'],
        cases: r => [[-20, 0.1, 6], [3, 0.1, 6], [9, 0.1, 6], [0, 0.5, 6], [6, 0.2, 6], [r.int(-40, -1), 0.25, 8], [r.int(1, 7), 0.25, 8], [r.int(9, 40), 0.25, 8]].map(a => ({ args: a, expect: a[0] < 0 ? a[0] * a[1] : Math.min(a[0], a[2]) })) },
    ], evidence: 'An activation function with every region tested.',
  }),
]
