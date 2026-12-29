import { asm, clamp, lesson, py, rs } from './dsl.ts'
export const ch01 = [
  lesson({
    id: 'c01.l01', title: 'A pixel is a number', lang: 'python', domain: 'gfx', minutes: 5, mode: 'read',
    objective: 'Read an arithmetic expression and predict the value it produces.', skills: ['value.concept', 'value.python'], needs: [],
    teach: `A greyscale pixel is one number. **0 is black and 255 is white.** Those limits come from storage: 8 bits can hold 256 different patterns, so an unsigned byte counts from 0 to 255.

Making a pixel brighter means computing a larger number.

\`\`\`python
pixel = 90
pixel = pixel + 40   # now 130, a mid grey
\`\`\`

The right-hand side is worked out first. The name on the left then refers to the result.`,
    more: `A colour pixel usually has three such numbers: red, green and blue. Screens also apply a curve between the stored number and the light you see, so 128 does not look half as bright as 255. We ignore that curve until the shading chapters.`,
    tasks: [
      { kind: 'predict', mode: 'read', skills: ['value.python', 'value.concept'], prompt: 'What does this print?',
        hints: ['Which operation happens first, the multiplication or the addition?', 'Write the product above the `*`, then add.'],
        gen: r => { const a = r.int(20, 60), b = r.int(2, 4), c = r.int(5, 15); return { code: py(`pixel = ${a}\nboost = ${b}\nprint(pixel + boost * ${c})`), answer: `${a + b * c}`, wrong: { [`${(a + b) * c}`]: '#precedence|You added first. Multiplication binds more tightly than addition, so the product is computed before the sum.' }, explain: `${b} × ${c} = ${b * c}, then ${a} + ${b * c} = ${a + b * c}.` } } },
      { kind: 'choice', mode: 'read', skills: ['value.concept'], prompt: 'A pixel is stored in one unsigned byte. Which values can it hold exactly?', multi: true,
        hints: ['How many patterns do 8 bits have, and which one is the smallest?', 'The range is 0 to 255. Mark each value on that line.'],
        gen: r => { const v = r.int(100, 200); return { options: r.shuffle([{ t: '0', ok: true, why: '' }, { t: `${v}`, ok: true, why: '' }, { t: '255', ok: true, why: '' }, { t: '256', why: '#byte-range|256 patterns include zero, so the largest value is 255.' }, { t: '-1', why: 'An unsigned byte has no negative values.' }]), explain: '8 bits give 256 patterns, numbered 0 to 255.' } } },
    ], evidence: 'You can state the range of a byte and evaluate a pixel expression.',
  }),
  lesson({
    id: 'c01.l02', title: 'Follow the assignments', lang: 'python', domain: 'gfx', minutes: 5, mode: 'trace',
    objective: 'Track what each name refers to as statements run in order.', skills: ['value.python'], needs: ['value.concept'],
    teach: `Assignment is not an equation. It is an instruction: work out the right side **now**, then point the name at that result.

\`\`\`python
a = 10
b = a      # b is 10
a = 99     # b is still 10
\`\`\`

\`b\` does not follow later changes to \`a\`. When you trace code, keep a small table with one column per name and update it line by line.

Python has two divisions. \`7 / 2\` gives \`3.5\`. \`7 // 2\` gives \`3\`, rounded **down**.`,
    more: 'Rounding down matters for negatives: `-7 // 2` is `-4` in Python. Rust and AArch64 `sdiv` round towards zero and give -3. That difference has broken many ports.',
    tasks: [
      { kind: 'predict', mode: 'trace', skills: ['value.python'], prompt: 'What does this print?',
        hints: ['What is `old` when line 3 has finished? Does line 3 change it?', 'Make two columns, `pixel` and `old`. Fill one row per line.'],
        gen: r => { const p = r.int(40, 90), k = r.int(10, 30); return { code: py(`pixel = ${p}\nold = pixel\npixel = pixel + ${k}\nprint(pixel - old)`), answer: `${k}`, wrong: { '0': '#alias|`old` kept the value from line 2. It does not follow `pixel`.', [`${p + k}`]: 'That is `pixel`. The last line subtracts `old`.' }, explain: `old stays ${p} while pixel becomes ${p + k}. The difference is ${k}.` } } },
      { kind: 'predict', mode: 'trace', skills: ['value.python'], prompt: 'Swap two channels with a spare name. What does this print?',
        hints: ['What would be lost without `spare`?', 'After line 3, `red` holds the old blue. What does `spare` hold?'],
        gen: r => { const a = r.int(10, 99), b = r.int(110, 199); return { code: py(`red, blue = ${a}, ${b}\nspare = red\nred = blue\nblue = spare\nprint(red - blue)`), answer: `${b - a}`, wrong: { [`${a - b}`]: 'Those are the values before the swap.', '0': '#alias|`spare` saved the original red before line 3 replaced it.' }, explain: `red is now ${b} and blue is ${a}.` } } },
      { kind: 'predict', mode: 'trace', skills: ['value.python'], prompt: 'What does this print?',
        hints: ['Which division is `//`?', 'Work out the exact quotient, then round down.'],
        gen: r => { const q = r.int(20, 60), d = r.pick([3, 4]), k = r.int(1, d - 1), n = q * d + k; return { code: py(`total = ${n}\nprint(total // ${d})`), answer: `${q}`, wrong: { [`${q + 1}`]: '`//` rounds down, never to the nearest.' }, explain: `${n} ÷ ${d} is ${(n / d).toFixed(2)}, and // rounds down to ${q}.` } } },
    ], evidence: 'You can produce a line-by-line table of every name.',
  }),
  lesson({
    id: 'c01.l03', title: 'Scale the brightness', lang: 'python', domain: 'gfx', minutes: 8, mode: 'write',
    objective: 'Write and repair a pixel adjustment that uses only integers.', skills: ['value.python'], needs: ['value.concept'],
    teach: `To dim a pixel to three quarters, multiply by 3 and divide by 4. **Order matters with integers.** Dividing first throws away the remainder before you use it.

| Order | pixel = 101 |
| --- | --- |
| \`101 * 3 // 4\` | 303 // 4 = 75 |
| \`101 // 4 * 3\` | 25 * 3 = 75 |

Those agree by luck. Try 103: the first gives 77 and the second gives 75.

A function packages the step so you can test it:

\`\`\`python
def dim(pixel):
    return pixel * 3 // 4
\`\`\``,
    tasks: [
      { kind: 'python', mode: 'write', skills: ['value.python'], prompt: 'Write `scale(pixel, num, den)`. It returns `pixel × num ÷ den`, rounded down. Multiply before you divide. All inputs are non-negative and `den` is at least 1.', fn: 'scale',
        hints: ['Which operation loses information: the multiplication or the division?', 'For pixel 103, num 3, den 4: 103 → 309 → 77.', 'Start with `return pixel * num` and finish the expression.'],
        starter: 'def scale(pixel, num, den):\n    # return the scaled pixel\n    pass\n', solution: 'def scale(pixel, num, den):\n    return pixel * num // den\n',
        faulty: ['def scale(pixel, num, den):\n    return pixel // den * num\n', 'def scale(pixel, num, den):\n    return pixel * num / den\n', 'def scale(pixel, num, den):\n    return 77\n'],
        cases: r => [[103, 3, 4], [0, 5, 2], ...Array.from({ length: 6 }, () => [r.int(1, 255), r.int(1, 9), r.int(2, 9)])].concat([[7, 1, 8], [255, 7, 9]]).map(a => ({ args: a, expect: Math.floor(a[0] * a[1] / a[2]) })) },
      { kind: 'python', mode: 'debug', skills: ['value.python'], prompt: 'This should average three channels, rounded down. It returns values that are far too bright. Find the cause and repair it.', fn: 'grey',
        hints: ['For channels 30, 60 and 90, which part of the expression does `// 3` apply to?', 'Python reads it as `red + green + (blue // 3)`.', 'Brackets decide what gets divided.'],
        starter: 'def grey(red, green, blue):\n    return red + green + blue // 3\n', solution: 'def grey(red, green, blue):\n    return (red + green + blue) // 3\n',
        faulty: ['def grey(red, green, blue):\n    return red + green + blue // 3\n', 'def grey(red, green, blue):\n    return red // 3 + green // 3 + blue // 3\n'],
        cases: r => [[30, 60, 90], [2, 2, 2], [1, 1, 1], ...Array.from({ length: 5 }, () => r.ints(3, 0, 255))].map(a => ({ args: a, expect: Math.floor((a[0] + a[1] + a[2]) / 3) })) },
    ], evidence: 'A tested scaling function and a repaired average.', workbook: 'wb01-scale',
  }),
  lesson({
    id: 'c01.l04', title: 'Give the value a type', lang: 'rust', domain: 'gfx', minutes: 6, mode: 'read',
    objective: 'Choose an integer type and predict what happens at its limit.', skills: ['value.rust'], needs: ['value.concept'],
    bridge: { known: 'A pixel is a whole number from 0 to 255, and adding makes it brighter.', changes: 'Rust makes you state how many bits hold the number, and whether it can be negative.', predict: 'A pixel is 250 in one unsigned byte. You add 10. Does 260 fit?', answer: 'No. The largest value is 255, so the program has to decide what happens instead.' },
    teach: `Python integers grow as needed. A Rust integer has a fixed width, named in its type.

| Type | Bits | Range |
| --- | --- | --- |
| \`u8\` | 8, unsigned | 0 to 255 |
| \`i8\` | 8, signed | −128 to 127 |
| \`i32\` | 32, signed | about ±2.1 billion |
| \`i64\` | 64, signed | about ±9.2 × 10¹⁸ |

When a result might not fit, name the behaviour you want:

- \`a.wrapping_add(b)\` keeps the low bits, so 255 + 1 becomes 0
- \`a.saturating_add(b)\` stops at the limit
- \`a.checked_add(b)\` gives \`None\` when it does not fit

Plain \`a + b\` panics on overflow in a debug build. In a default release build it wraps.`,
    tasks: [
      { kind: 'predict', mode: 'read', skills: ['value.rust'], prompt: 'What does this print?',
        hints: ['What is the exact sum, and what is the largest `u8`?', 'Wrapping subtracts 256 when the sum passes 255.'],
        gen: r => { const a = r.int(200, 250), b = r.int(60, 100); return { code: rs(`let pixel: u8 = ${a};\nprintln!("{}", pixel.wrapping_add(${b}));`), answer: `${(a + b) % 256}`, wrong: { [`${a + b}`]: `#byte-range|${a + b} does not fit in a u8. The largest value is 255.`, '255': 'That is what `saturating_add` gives. Wrapping keeps the low 8 bits.', [`${(a + b) % 256 - 1}`]: 'Close. There are 256 patterns, so subtract 256, not 255.' }, explain: `${a} + ${b} = ${a + b}, and ${a + b} − 256 = ${(a + b) % 256}.` } } },
      { kind: 'choice', mode: 'read', skills: ['value.rust'], prompt: 'You compute the difference between two `u8` pixels. The answer may be negative. Which type holds every possible result?',
        hints: ['What are the smallest and largest possible differences?', 'The differences run from −255 to 255. Does `i8` reach that far?'],
        gen: r => ({ options: r.shuffle([{ t: '`i16`', ok: true, why: '' }, { t: '`u8`', why: 'An unsigned type cannot hold a negative difference.' }, { t: '`i8`', why: '#signed-range|`i8` stops at −128 and 127, but 0 − 255 is −255.' }, { t: '`u32`', why: 'More bits do not add a sign. `u32` still starts at 0.' }]), explain: 'The range is −255 to 255. `i16` is the smallest of these types that covers it.' }) },
    ], evidence: 'You can match a range to a type and predict wrapping.',
  }),
  lesson({
    id: 'c01.l05', title: 'Widen before you multiply', lang: 'rust', domain: 'gfx', minutes: 7, mode: 'debug',
    objective: 'Repair a calculation whose intermediate value does not fit.', skills: ['value.rust'], needs: ['value.concept'],
    teach: `The final answer can fit while a step on the way does not. Scaling the pixel 200 by 3/4 gives 150, a valid \`u8\`. The step \`200 * 3\` is 600, which is not.

Convert to a wider type **before** the operation that could overflow, and narrow after:

\`\`\`rust
let wide = u16::from(pixel) * 3;  // 600 fits in u16
let out = (wide / 4) as u8;       // 150 fits in u8
\`\`\`

\`(pixel * 3) as u16\` is too late. The multiplication has already happened in \`u8\`.`,
    more: '`u16::from(x)` only compiles when every input value fits. `x as u16` always compiles, and when it narrows it discards high bits without telling you. Prefer `from` for widening, so that a later type change cannot silently turn it into a narrowing.',
    tasks: [
      { kind: 'rust', mode: 'debug', skills: ['value.rust'], prompt: 'Repair `scale` so that it works for every `u8` pixel with `num` and `den` from 1 to 9. The result saturates at 255. Choose an edit for each slot, then check it.',
        hints: ['Which step first produces a number above 255?', 'For 200 × 3 ÷ 4 the values are 200, 600, 150. Label each with the type that holds it.', 'Both operands have to be `u16` before `*` runs.'],
        template: `fn scale(pixel: u8, num: u8, den: u8) -> u8 {\n    let wide = [[product]];\n    let out = [[divide]];\n    [[narrow]]\n}`,
        slots: { product: { start: 0, options: ['(pixel * num) as u16', 'u16::from(pixel) * u16::from(num)', 'u16::from(pixel) * num'] }, divide: { start: 0, options: ['wide / u16::from(den)', 'wide / den'] }, narrow: { start: 0, options: ['out as u8', 'out.min(255) as u8'] } },
        harness: `check("scale(8, 3, 4)", 6, scale(8, 3, 4));\ncheck("scale(255, 9, 2)", 255, scale(255, 9, 2));\ncheck("scale(200, 3, 4)", 150, scale(200, 3, 4));`,
        notes: { 'product:0': 'The multiplication still happens in `u8`. The cast widens a result that has already overflowed.', 'product:2': 'Rust will not mix widths. Both operands need the same type.', 'narrow:0': '`as u8` keeps the low 8 bits, so 1147 becomes 123.' },
        explain: 'Widening both operands first gives the product room. `min(255)` then guarantees that the final narrowing loses nothing.' },
      { kind: 'choice', mode: 'read', skills: ['value.rust'], prompt: 'Which expression computes the exact product of two `i32` values `a` and `b`, whatever they are?',
        hints: ['How large can the product of two 32-bit numbers be?', 'The product needs up to 64 bits, and the multiplication itself must run at that width.'],
        gen: r => ({ options: r.shuffle([{ t: '`i64::from(a) * i64::from(b)`', ok: true, why: '' }, { t: '`(a * b) as i64`', why: '#late-widen|The product is computed in `i32` first. Widening the result cannot recover lost bits.' }, { t: '`a * b`', why: 'This overflows for inputs such as 50000 × 50000.' }, { t: '`a.wrapping_mul(b) as i64`', why: '#late-widen|This hides the overflow instead of preventing it.' }]), explain: 'Two 32-bit factors always fit in a 64-bit product, provided they are widened first.' }) },
    ], evidence: 'A scaling function that holds for all 256 pixel values.', workbook: 'wb01-scale',
  }),
  lesson({
    id: 'c01.l06', title: 'Registers hold bits', lang: 'arm', domain: 'gfx', minutes: 7, mode: 'trace',
    objective: 'Trace arithmetic through W and X registers.', skills: ['value.arm'], needs: ['value.concept'],
    bridge: { known: 'A value has a width, and arithmetic can go past that width.', changes: 'There are no names or types. The CPU has numbered registers, and each instruction decides how to treat the bits.', predict: 'In `add w0, w1, w2`, which register receives the result?', answer: 'w0. The destination comes first, as in `w0 = w1 + w2`.' },
    teach: `An AArch64 core has 31 general registers. Each has two names: **X** for all 64 bits and **W** for the low 32. \`w3\` and \`x3\` are the same storage.

\`\`\`arm
mov  w1, #90        // w1 = 90
add  w0, w1, #40    // w0 = w1 + 40
sub  w0, w0, w1     // w0 = w0 - w1
\`\`\`

- The destination is written first.
- An arithmetic instruction works on registers and small constants, never directly on memory.
- **Writing a W register sets the upper 32 bits of its X register to zero.**

\`lsr w0, w0, #2\` shifts right by 2 bits. For an unsigned value that divides by 4 and rounds down.`,
    more: 'These are hand-written teaching examples. A compiler may choose different registers, reorder the work or remove it entirely.',
    tasks: [
      { kind: 'trace', mode: 'trace', skills: ['value.arm'], prompt: 'The program scales a pixel by 3/4. Give each register value when the trace pauses.', maxAsks: 3,
        hints: ['Which operand is the destination?', '`add w2, w1, w1, lsl #1` adds w1 to w1 shifted left by one bit, which is 2 × w1.', 'Left shift by 1 doubles. Right shift by 2 divides by 4 and rounds down.'],
        src: 'mov  w1, w0             // keep the pixel\nadd  w2, w1, w1, lsl #1 //? w2\nlsr  w2, w2, #2         //? w2\nmov  w0, w2             //? w0\nret', gen: r => ({ regs: { w0: r.int(20, 200) } }), explain: 'Three times the pixel, then a quarter of that. No multiply or divide instruction was needed.' },
      { kind: 'predict', mode: 'read', skills: ['value.arm'], prompt: 'After both instructions run, what is `x0`? Answer in decimal.',
        hints: ['Which half of x0 does `mov w0, …` write, and what happens to the other half?', 'Draw x0 as two 32-bit boxes. The first line fills both with ones.'],
        gen: r => { const v = r.int(2, 90); return { code: asm(`mov  x0, #-1\nmov  w0, #${v}`), answer: `${v}`, wrong: { '-1': 'The second instruction replaced the low half.' }, explain: `Writing w0 clears the upper 32 bits, so x0 is exactly ${v}.` } } },
    ], evidence: 'A completed register trace.',
  }),
  lesson({
    id: 'c01.l07', title: 'Write arithmetic in registers', lang: 'arm', domain: 'gfx', minutes: 8, mode: 'write',
    objective: 'Turn an expression into instructions and repair a width mistake.', skills: ['value.arm'], needs: ['value.concept'],
    teach: `Take \`(pixel * gain) / 256\`. Break it into one operation per line and give each result a register.

| Expression | Instruction |
| --- | --- |
| \`pixel * gain\` | \`mul w2, w0, w1\` |
| \`… / 256\` | \`lsr w0, w2, #8\` |

Inputs arrive in \`w0\`, \`w1\`, and so on. The result goes back in \`w0\`. The function ends with \`ret\`.

A gain of 256 means "unchanged", 128 means "half" and 384 means "one and a half". Storing a fraction as a scaled integer like this is called **fixed point**.`,
    tasks: [
      { kind: 'arm', mode: 'write', skills: ['value.arm'], prompt: 'Write `w0 = (w0 × w1 + w2) ÷ 256`, rounded down. The pixel is in `w0`, the gain in `w1` and a bias in `w2`. All are non-negative.',
        hints: ['Which part of the expression must be finished before the shift?', 'pixel 100, gain 128, bias 64: 12800, then 12864, then 50.', '`mul w3, w0, w1` gives the product. Two more operations and `ret` remain.'],
        starter: '// w0 = pixel, w1 = gain, w2 = bias\n\nret\n', solution: 'mul  w3, w0, w1\nadd  w3, w3, w2\nlsr  w0, w3, #8\nret\n',
        faulty: ['mul w3, w0, w1\nlsr w3, w3, #8\nadd w0, w3, w2\nret', 'mul w0, w0, w1\nlsr w0, w0, #8\nret', 'mov w0, #50\nret'],
        cases: r => [[100, 128, 64], [0, 300, 255], [1, 255, 1], ...Array.from({ length: 5 }, () => [r.int(1, 255), r.int(1, 512), r.int(0, 255)])].map(([a, b, c]) => ({ regs: { w0: a, w1: b, w2: c }, expect: { regs: { w0: Math.floor((a * b + c) / 256) } } })) },
      { kind: 'arm', mode: 'debug', skills: ['value.arm'], prompt: 'This should put the exact signed product of `w0` and `w1` in `x0`. It fails for large and negative inputs. Repair it.',
        hints: ['How many bits can the product of two 32-bit values need?', '`mul w0, …` keeps only the low 32 bits and clears the rest of x0.', 'There is a signed widening multiply: it reads two W registers and writes an X register.'],
        starter: 'mul  w0, w0, w1\nret\n', solution: 'smull x0, w0, w1\nret\n', faulty: ['mul w0, w0, w1\nret', 'umull x0, w0, w1\nret', 'mul w0, w0, w1\nsxtw x0, w0\nret'],
        cases: r => [[3, 4], [-3, 4], [50000, 50000], [-60000, 50000], ...Array.from({ length: 3 }, () => [r.int(-90000, 90000), r.int(40000, 90000)])].map(([a, b]) => ({ regs: { w0: a, w1: b }, expect: { regs: { x0: a * b } } })) },
    ], evidence: 'A working fixed-point routine and a widening multiply.',
  }),
  lesson({
    id: 'c01.l08', title: 'The same step in a neuron', lang: 'python', domain: 'ml', minutes: 7, mode: 'write',
    objective: 'Apply scale-and-offset to an unfamiliar problem.', skills: ['value.python', 'value.concept'], needs: ['value.python'],
    teach: `Brightness adjustment is \`pixel * gain + offset\`. A model with one input computes \`x * weight + bias\`. The arithmetic is identical. Only the meaning changes:

- the **weight** says how strongly the input matters, and its sign says in which direction
- the **bias** shifts the result, whatever the input is

Models are often stored in 8 bits to save memory. A weight is then kept as an integer \`q\` with a shared scale \`s\`, so that the real weight is about \`q * s\`.`,
    tasks: [
      { kind: 'predict', mode: 'read', transfer: true, skills: ['value.concept', 'value.python'], prompt: 'A one-input neuron has these values. What does it compute?',
        hints: ['What does a negative weight do to a positive input?', 'Find the product with its sign first, then add the bias.'],
        gen: r => { const x = r.int(2, 9), w = -r.int(2, 7), b = r.int(5, 20); return { code: py(`x, weight, bias = ${x}, ${w}, ${b}\nprint(x * weight + bias)`), answer: `${x * w + b}`, wrong: { [`${-x * w + b}`]: 'Check the sign of the product.', [`${x * (w + b)}`]: '#precedence|The bias is added after the multiplication.' }, explain: `${x} × ${w} = ${x * w}, then add ${b}.` } } },
      { kind: 'python', mode: 'write', transfer: true, skills: ['value.python'], prompt: 'Write `quantise(weight, steps)`. It returns the nearest integer to `weight × steps`, limited to the signed 8-bit range −128 to 127. The tests avoid exact halves.', fn: 'quantise',
        hints: ['There are three jobs here. What are they?', 'weight 1.2, steps 127: 152.4, then 152, then 127.', '`round(...)` gives the nearest integer. `max(-128, min(127, q))` limits it.'],
        starter: 'def quantise(weight, steps):\n    pass\n', solution: 'def quantise(weight, steps):\n    q = round(weight * steps)\n    return max(-128, min(127, q))\n',
        faulty: ['def quantise(weight, steps):\n    return round(weight * steps)\n', 'def quantise(weight, steps):\n    return max(-128, min(127, int(weight * steps)))\n', 'def quantise(weight, steps):\n    return max(-127, min(128, round(weight * steps)))\n'],
        cases: r => [[0.5, 100.4], [1.2, 127], [-1.3, 127], [-0.017, 100], [0, 64], ...Array.from({ length: 5 }, () => [r.int(-140, 140) / 100 + 0.003, 100])].map(([w, s]) => ({ args: [w, s], expect: clamp(Math.round(w * s), -128, 127) + 0 })) },
    ], evidence: 'A weight quantiser that respects the signed byte range.',
  }),
]
