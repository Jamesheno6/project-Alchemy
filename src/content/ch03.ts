import { asm, lesson, list, py, rs, sum } from './dsl.ts'
export const ch03 = [
  lesson({
    id: 'c03.l01', title: 'Watch a total grow', lang: 'python', domain: 'gfx', minutes: 5, mode: 'trace',
    objective: 'Trace an accumulator through every iteration.', skills: ['loop.concept', 'loop.python'], needs: ['value.python'],
    teach: `To add a row of pixels, keep a running total. Start it at 0 and add one pixel per pass.

\`\`\`python
total = 0
for p in [40, 10, 25]:
    total = total + p
\`\`\`

| Pass | p | total after |
| --- | --- | --- |
| start | | 0 |
| 1 | 40 | 40 |
| 2 | 10 | 50 |
| 3 | 25 | 75 |

The table is true after **every** pass: \`total\` is the sum of the pixels seen so far. A statement that stays true like this is called an **invariant**. If you can say it, you can usually write the loop.`,
    tasks: [
      { kind: 'predict', mode: 'trace', skills: ['loop.python', 'loop.concept'], prompt: 'What is printed on the **second** pass?',
        hints: ['How many times has the body run when the second line is printed?', 'Fill in the table for two passes only.'],
        gen: r => { const v = r.ints(4, 5, 60); return { code: py(`total = 0\nfor p in ${list(v)}:\n    total = total + p\n    print(total)`), answer: `${v[0] + v[1]}`, wrong: { [`${v[1]}`]: 'That is the pixel. The loop prints the running total.', [`${sum(v)}`]: 'That is the last line printed.', [`${sum(v.slice(0, 3))}`]: '#off-by-one|That is the third pass.' }, explain: `After two passes the total is ${v[0]} + ${v[1]} = ${v[0] + v[1]}.` } } },
      { kind: 'predict', mode: 'trace', skills: ['loop.python'], prompt: 'What does this print?',
        hints: ['Which values does `range` produce here?', '`range(1, n)` starts at 1 and stops before n.'],
        gen: r => { const n = r.int(4, 7), t = Array.from({ length: n - 1 }, (_, i) => i + 1); return { code: py(`total = 0\nfor i in range(1, ${n}):\n    total = total + i\nprint(total)`), answer: `${sum(t)}`, wrong: { [`${sum(t) + n}`]: `#off-by-one|\`range(1, ${n})\` stops before ${n}.` }, explain: `i takes the values ${t.join(', ')}.` } } },
    ], evidence: 'A pass-by-pass table that matches the program.',
  }),
  lesson({
    id: 'c03.l02', title: 'Start right, even for nothing', lang: 'python', domain: 'core', minutes: 6, mode: 'read',
    objective: 'Choose a starting value and say what an empty input returns.', skills: ['loop.concept', 'loop.python'], needs: ['value.python'],
    teach: `An empty row is a legal input. The loop body never runs, so the result is whatever you started with. **The starting value is your answer for "nothing yet".**

- a sum starts at 0, because adding 0 changes nothing
- a product starts at 1, because multiplying by 1 changes nothing
- a maximum has no natural start: there is no largest element of an empty list

For a maximum, start from the first element and decide what an empty input should do. Starting at 0 looks harmless until every value is negative.`,
    tasks: [
      { kind: 'choice', mode: 'read', skills: ['loop.concept', 'loop.python'], prompt: 'This finds the largest value. For which input is it wrong?',
        hints: ['What does `best` hold before the first comparison?', 'Try each input. Which one never replaces the starting value?'],
        gen: r => { const n = r.int(2, 6); return { code: py('best = 0\nfor v in values:\n    if v > best:\n        best = v'), options: r.shuffle([{ t: `\`[-${n + 3}, -${n}, -${n + 7}]\``, ok: true, why: '' }, { t: `\`[${n}, ${n + 9}, 0]\``, why: 'The largest value is positive, so it replaces the start.' }, { t: `\`[-${n}, ${n}]\``, why: 'The positive value replaces the start.' }, { t: '`[0, 0]`', why: 'The answer is 0, and 0 is what it returns.' }]), explain: `Every value is negative, so none beats the starting 0. The answer should be −${n}, not 0.` } } },
      { kind: 'order', mode: 'write', lang: 'python', skills: ['loop.python'], prompt: 'Build a function that counts the pixels above a limit. One line does not belong.',
        hints: ['Where must the counter start so that it is not reset on every pass?', 'Start, loop, test, count, return.'],
        orders: [['def count_bright(row, limit):', '    count = 0', '    for p in row:', '        if p > limit:', '            count += 1', '    return count']], distractors: ['        return count'] },
    ], evidence: 'You can justify a starting value.',
  }),
  lesson({
    id: 'c03.l03', title: 'Sum a row of pixels', lang: 'python', domain: 'gfx', minutes: 9, mode: 'write',
    objective: 'Write an accumulator and repair an off-by-one loop.', skills: ['loop.python'], needs: ['value.python'],
    teach: `You can visit the values directly, or visit the positions:

\`\`\`python
for p in row:              # values
for i in range(len(row)):  # positions 0 to len(row) - 1
\`\`\`

Prefer values when you do not need the position. There is no index to get wrong.

Write the loop yourself here. \`sum()\` is the right choice in real code, and it is worth knowing what it does.`,
    tasks: [
      { kind: 'python', mode: 'write', skills: ['loop.python'], prompt: 'Write `row_sum(row)`. It returns the total of a list of integers, and 0 for an empty list. Write the loop yourself.', fn: 'row_sum', pure: true, forbid: { calls: ['sum'], why: 'the goal is to write the accumulator.' },
        hints: ['What should the function return if the loop never runs?', 'For [40, 10, 25] the total goes 0, 40, 50, 75.', 'Set `total = 0` before the loop. Return it after the loop, at the same indentation as `for`.'],
        starter: 'def row_sum(row):\n    pass\n', solution: 'def row_sum(row):\n    total = 0\n    for p in row:\n        total += p\n    return total\n',
        faulty: ['def row_sum(row):\n    for p in row:\n        total = 0\n        total += p\n    return total\n', 'def row_sum(row):\n    total = 0\n    for i in range(len(row) - 1):\n        total += row[i]\n    return total\n', 'def row_sum(row):\n    total = 0\n    for p in row:\n        total += p\n        return total\n', 'def row_sum(row):\n    return 75\n'],
        cases: r => [[40, 10, 25], [], [7], [-4, 4, -9], r.ints(5, -50, 50), r.ints(8, 0, 255)].map(a => ({ args: [a], expect: sum(a) })) },
      { kind: 'python', mode: 'debug', skills: ['loop.python'], prompt: 'This should add up the differences between neighbours, `row[i + 1] - row[i]`. It crashes. Repair it without changing what it computes. An empty or one-pixel row gives 0.', fn: 'edge_total',
        hints: ['When `i` is the last position, what is `row[i + 1]`?', 'Four pixels have three neighbouring pairs.', 'Change what `range` counts up to.'],
        starter: 'def edge_total(row):\n    total = 0\n    for i in range(len(row)):\n        total += abs(row[i + 1] - row[i])\n    return total\n', solution: 'def edge_total(row):\n    total = 0\n    for i in range(len(row) - 1):\n        total += abs(row[i + 1] - row[i])\n    return total\n',
        faulty: ['def edge_total(row):\n    total = 0\n    for i in range(len(row)):\n        total += abs(row[i + 1] - row[i])\n    return total\n', 'def edge_total(row):\n    total = 0\n    for i in range(len(row) - 2):\n        total += abs(row[i + 1] - row[i])\n    return total\n', 'def edge_total(row):\n    total = 0\n    for i in range(len(row)):\n        total += abs(row[i] - row[i - 1])\n    return total\n'],
        cases: r => [[10, 14, 9], [], [5], [3, 3], r.ints(6, 0, 99)].map(a => ({ args: [a], expect: a.slice(1).reduce((s, v, i) => s + Math.abs(v - a[i]), 0) })) },
    ], evidence: 'A row sum that handles empty, single and negative inputs.', workbook: 'wb03-row',
  }),
  lesson({
    id: 'c03.l04', title: 'Iterate in Rust', lang: 'rust', domain: 'gfx', minutes: 6, mode: 'trace',
    objective: 'Predict ranges and iterator results.', skills: ['loop.rust'], needs: ['value.rust'],
    bridge: { known: 'An accumulator starts at "nothing yet" and changes once per pass.', changes: 'The accumulator needs `mut`, and its type must be wide enough for the largest total.', predict: 'A row has 1000 pixels of up to 255 each. Can a `u8` hold the total?', answer: 'No. The total can reach 255000, so the accumulator must be wider than the elements.' },
    teach: `\`\`\`rust
let row: [u8; 3] = [40, 10, 25];
let mut total: u32 = 0;
for p in row {
    total += u32::from(p);
}
\`\`\`

- \`mut\` allows a variable to change. Without it the compiler refuses \`+=\`.
- \`0..4\` stops before 4. \`0..=4\` includes 4.
- \`row.iter().map(|&p| u32::from(p)).sum::<u32>()\` describes the same work as a pipeline.

Neither style is automatically faster. An optimised build often compiles both to the same instructions, and you can check that rather than assume it.`,
    tasks: [
      { kind: 'predict', mode: 'trace', skills: ['loop.rust'], prompt: 'What does this print?',
        hints: ['Does this range include its end?', 'List the values of `i` first, then square and add.'],
        gen: r => { const n = r.int(3, 5), inc = r.pick([true, false]), v = Array.from({ length: n + (inc ? 1 : 0) }, (_, i) => i * i); return { code: rs(`let mut total = 0;\nfor i in 0..${inc ? '=' : ''}${n} {\n    total += i * i;\n}\nprintln!("{total}");`), answer: `${sum(v)}`, wrong: { [`${inc ? sum(v) - n * n : sum(v) + n * n}`]: `#off-by-one|\`0..${inc ? '=' : ''}${n}\` ${inc ? 'includes' : 'stops before'} ${n}.` }, explain: `The squares are ${v.join(', ')}.` } } },
      { kind: 'choice', mode: 'read', skills: ['loop.rust'], prompt: 'A row of `u8` pixels can be 4000 long. Which accumulator is correct, and why?',
        hints: ['What is 4000 × 255?', 'The worst total is 1 020 000. Compare that with each type\'s maximum.'],
        gen: r => ({ options: r.shuffle([{ t: '`let mut total: u32 = 0;` because the worst total fits', ok: true, why: '' }, { t: '`let mut total: u8 = 0;` because it matches the pixels', why: '#accumulator-width|The element type limits one pixel, not the total.' }, { t: '`let mut total: u16 = 0;` because it is twice as wide', why: '#accumulator-width|A `u16` stops at 65535. The worst total is over a million.' }, { t: '`let total: u32 = 0;` because it is wide enough', why: 'It is wide enough, but without `mut` it cannot change.' }]), explain: '4000 × 255 = 1 020 000, which needs more than 16 bits.' }) },
    ], evidence: 'You can size an accumulator from its worst case.',
  }),
  lesson({
    id: 'c03.l05', title: 'Repair a Rust accumulator', lang: 'rust', domain: 'gfx', minutes: 7, mode: 'debug',
    objective: 'Fix the start, the range and the width of a loop.', skills: ['loop.rust'], needs: ['value.rust'],
    teach: `Three questions catch most broken loops:

- **Start.** What is the answer for an empty input?
- **Range.** Which element is visited first, and which last?
- **Width.** What is the largest value the accumulator reaches?

\`row.len()\` is the number of elements, so the last valid index is \`row.len() - 1\`. Indexing past that panics. Rust checks, and it never reads the neighbour's memory by accident.`,
    tasks: [
      { kind: 'rust', mode: 'debug', skills: ['loop.rust'], prompt: 'Repair `row_sum`. It must work for an empty row and for long, bright rows.',
        hints: ['Ask the three questions in order. Which one fails first?', 'For three elements the valid indices are 0, 1 and 2.', 'Widen each pixel before it is added.'],
        template: `fn row_sum(row: &[u8]) -> u32 {\n    let mut total: [[ty]] = 0;\n    for i in [[range]] {\n        total += [[add]];\n    }\n    total.into()\n}`,
        slots: { ty: { start: 0, options: ['u8', 'u32'] }, range: { start: 0, options: ['0..=row.len()', '0..row.len()', '1..row.len()'] }, add: { start: 0, options: ['row[i]', 'u32::from(row[i])'] } },
        harness: `check("row_sum([40, 10, 25])", 75, row_sum(&[40, 10, 25]));\ncheck("row_sum([])", 0, row_sum(&[]));\ncheck("row_sum([255; 3])", 765, row_sum(&[255; 3]));`,
        notes: { 'ty:0': 'A `u8` total overflows as soon as it passes 255.', 'range:0': '`..=` includes `row.len()`, which is one past the last element.', 'range:2': 'This skips the first pixel.', 'add:0': 'The element type must match the accumulator.' },
        explain: 'A `u32` start of zero, every index exactly once, and each pixel widened before the addition.' },
      { kind: 'order', mode: 'write', lang: 'rust', skills: ['loop.rust'], prompt: 'Build a function that returns the largest pixel, or `None` for an empty row. One line does not belong.',
        hints: ['What is the honest answer for an empty row?', '`best` starts as the first element, if there is one. `?` returns `None` early.'],
        orders: [['fn brightest(row: &[u8]) -> Option<u8> {', '    let mut best = *row.first()?;', '    for &p in row {', '        if p > best { best = p; }', '    }', '    Some(best)', '}']], distractors: ['    let mut best = 0;'] },
    ], evidence: 'A row sum that compiled Rust accepts at the edges.', workbook: 'wb03-row',
  }),
  lesson({
    id: 'c03.l06', title: 'A loop is a backward branch', lang: 'arm', domain: 'gfx', minutes: 7, mode: 'trace',
    objective: 'Trace a counted loop, including its last pass.', skills: ['loop.arm'], needs: ['bounds.arm'],
    bridge: { known: 'A loop has a start, a range and an update.', changes: 'There is no loop statement. A branch jumps back to a label until a counter runs out.', predict: 'If the check comes at the bottom, how many times does the body run when the count is 0?', answer: 'Once, which is wrong. An empty input needs a check before the loop.' },
    teach: `\`\`\`arm
        mov  w1, #0          // total = 0
        cbz  w0, done        // nothing to do
loop:   add  w1, w1, w0      // total += n
        subs w0, w0, #1      // n -= 1, and set the flags
        b.ne loop            // repeat while n is not 0
done:   mov  w0, w1
        ret
\`\`\`

- \`subs\` subtracts **and** sets the flags, so no separate \`cmp\` is needed.
- \`cbz\` branches if a register is zero.
- Counting down to zero saves a comparison. The invariant is that \`w1\` holds the sum of every \`n\` already used.`,
    tasks: [
      { kind: 'trace', mode: 'trace', skills: ['loop.arm'], prompt: 'The loop adds n + (n−1) + … + 1. Give the running total at each pause.', maxAsks: 4,
        hints: ['What is w0 on the first pass, before `subs` runs?', 'Keep two columns, w0 and w1. One row per pass.'],
        src: 'mov  w1, #0\ncbz  w0, done\nloop:\nadd  w1, w1, w0  //? w1\nsubs w0, w0, #1\nb.ne loop\ndone:\nmov  w0, w1      //? w0\nret', gen: r => ({ regs: { w0: r.int(3, 6) } }), explain: 'Each pass adds the current count, then lowers it. The branch is untaken once the count reaches zero.' },
      { kind: 'predict', mode: 'trace', skills: ['loop.arm'], prompt: 'How many times does the instruction at `loop` run?',
        hints: ['When does `b.ne` stop jumping?', 'List w0 after each `subs`.'],
        gen: r => { const k = r.int(2, 4), n = r.int(3, 6); return { code: asm(`mov  w0, #${k * n}\nloop:\nadd  w1, w1, #1\nsubs w0, w0, #${k}\nb.ne loop\nret`), answer: `${n}`, wrong: { [`${n + 1}`]: '#off-by-one|When w0 reaches 0 the branch is not taken, so there is no extra pass.', [`${k * n}`]: `Each pass subtracts ${k}, not 1.`, [`${n - 1}`]: '#off-by-one|The body runs before the first check.' }, explain: `${k * n} ÷ ${k} = ${n} passes.` } } },
    ], evidence: 'A trace of every iteration, including the exit.',
  }),
  lesson({
    id: 'c03.l07', title: 'Write a counted loop', lang: 'arm', domain: 'gfx', minutes: 9, mode: 'write',
    objective: 'Write a loop that handles zero, and repair one that does not.', skills: ['loop.arm'], needs: ['bounds.arm'],
    teach: `A reliable shape for a loop:

- set up the total and the counter
- leave at once if there is nothing to do
- body, then update, then branch back

If the counter starts at 0 and you decrement before you check, it becomes −1 and the loop runs about four billion times. This simulator stops after 5000 steps and tells you. Real hardware does not.`,
    tasks: [
      { kind: 'arm', mode: 'write', skills: ['loop.arm'], prompt: 'Compute the sum of squares 1² + 2² + … + n². `w0` holds n, which is 0 or more. Return the total in `w0`, and 0 when n is 0.',
        hints: ['What must happen before the first pass when n is 0?', 'n = 3 gives 9, then 13, then 14 if you count down.', '`madd w1, w0, w0, w1` computes w1 + w0 × w0.'],
        starter: '// w0 = n\nmov  w1, #0\n\nmov  w0, w1\nret\n', solution: 'mov  w1, #0\ncbz  w0, done\nloop:\nmadd w1, w0, w0, w1\nsubs w0, w0, #1\nb.ne loop\ndone:\nmov  w0, w1\nret\n',
        faulty: ['mov w1, #0\nloop:\nmadd w1, w0, w0, w1\nsubs w0, w0, #1\nb.ne loop\nmov w0, w1\nret', 'mov w1, #0\ncbz w0, done\nloop:\nadd w1, w1, w0\nsubs w0, w0, #1\nb.ne loop\ndone:\nmov w0, w1\nret', 'mov w0, #14\nret'],
        cases: r => [3, 0, 1, 2, r.int(4, 12), r.int(13, 40)].map(n => ({ regs: { w0: n }, expect: { regs: { w0: n * (n + 1) * (2 * n + 1) / 6 } } })) },
      { kind: 'arm', mode: 'debug', skills: ['loop.arm'], prompt: 'This should multiply `w0` by `w1` using repeated addition, with `w1` at 0 or more. It is wrong for one valid input and never finishes for it. Repair it.',
        hints: ['Try w1 = 1 and w1 = 0 on paper.', 'With w1 = 0, `subs` gives −1, which is not zero, so the branch is taken.', 'Leave before the loop when there is nothing to add.'],
        starter: 'mov  w2, #0\nloop:\nadd  w2, w2, w0\nsubs w1, w1, #1\nb.ne loop\nmov  w0, w2\nret\n', solution: 'mov  w2, #0\ncbz  w1, done\nloop:\nadd  w2, w2, w0\nsubs w1, w1, #1\nb.ne loop\ndone:\nmov  w0, w2\nret\n', faulty: ['mov w2, #0\nloop:\nadd w2, w2, w0\nsubs w1, w1, #1\nb.ne loop\nmov w0, w2\nret', 'mov w2, #0\nloop:\nadd w2, w2, w0\nsubs w1, w1, #1\nb.gt loop\nmov w0, w2\nret'],
        cases: r => [[6, 3], [7, 0], [9, 1], [-4, 5], [r.int(2, 30), r.int(2, 20)]].map(([a, b]) => ({ regs: { w0: a, w1: b }, expect: { regs: { w0: a * b } } })) },
    ], evidence: 'A loop that returns immediately for zero.',
  }),
  lesson({
    id: 'c03.l08', title: 'Pick the winning class', lang: 'python', domain: 'ml', minutes: 8, mode: 'write',
    objective: 'Use an accumulator that remembers a position.', skills: ['loop.python', 'loop.concept'], needs: ['loop.python'],
    teach: `A classifier produces one score per class. The prediction is the **position** of the largest score, called the **argmax**.

The accumulator now carries two facts: the best score so far and where it was. The invariant is "\`best\` is the index of the largest score among those visited".

Ties need a rule. "The first one wins" is common, and it follows directly from using \`>\` instead of \`>=\`.`,
    tasks: [
      { kind: 'python', mode: 'write', transfer: true, skills: ['loop.python', 'loop.concept'], prompt: 'Write `argmax(scores)`. It returns the index of the largest score. The first one wins a tie. Raise `ValueError` for an empty list.', fn: 'argmax', pure: true,
        hints: ['What do you know before you have looked at the second score?', 'For [2, 9, 9, 1], best goes 0, 1, 1, 1.', 'Compare `scores[i] > scores[best]`, and check for an empty list first.'],
        starter: 'def argmax(scores):\n    pass\n', solution: 'def argmax(scores):\n    if not scores:\n        raise ValueError("no scores")\n    best = 0\n    for i in range(1, len(scores)):\n        if scores[i] > scores[best]:\n            best = i\n    return best\n',
        faulty: ['def argmax(scores):\n    if not scores:\n        raise ValueError\n    best = 0\n    for i in range(len(scores)):\n        if scores[i] >= scores[best]:\n            best = i\n    return best\n', 'def argmax(scores):\n    if not scores:\n        raise ValueError\n    top, best = 0, 0\n    for i, s in enumerate(scores):\n        if s > top:\n            top, best = s, i\n    return best\n', 'def argmax(scores):\n    best = 0\n    for i in range(len(scores)):\n        if scores[i] > scores[best]:\n            best = i\n    return best\n'],
        cases: r => [...[[2, 9, 9, 1], [5], [-8, -2, -5], r.ints(6, -40, 40), r.ints(9, -9, 9)].map(a => ({ args: [a], expect: a.indexOf(Math.max(...a)) })), { args: [[]], raises: 'ValueError' }] },
      { kind: 'choice', mode: 'read', transfer: true, skills: ['loop.concept'], prompt: 'Which statement is the invariant of a correct argmax loop, after the pass for index `i`?',
        hints: ['It must already be true before the loop ends.', 'It should mention only the scores that have been visited.'],
        gen: r => ({ options: r.shuffle([{ t: '`best` is the first position of the largest score in `scores[0..i]`, including `i`', ok: true, why: '' }, { t: '`best` is the position of the largest score in the whole list', why: 'That is only certain after the final pass.' }, { t: '`scores[i]` is larger than `scores[best]`', why: 'That is the test that triggers an update. It is usually false.' }, { t: '`best` equals `i`', why: 'That is only true on passes that find a new maximum.' }]), explain: 'It holds after every pass. When `i` reaches the last index, it says exactly what we wanted.' }) },
    ], evidence: 'An argmax with a tie rule and an empty-input rule.', workbook: 'wb03-row',
  }),
]
