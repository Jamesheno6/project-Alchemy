import type { Param, Task } from '../engine/types.ts'
import { bank, rs } from './dsl.ts'
export interface Pickable { t: string; ok?: boolean; why: string }
export interface Field { label: string; ask: string; options: Pickable[] }
export interface Candidate {
  id: string; summary: string; claim?: string; code: string
  /** Export in the compiled WebAssembly module. */
  fn: string
  /** What a careful reviewer predicts before testing. */
  predict: Pickable[]
  verdict: 'accept' | 'reject'
  /** Set when every input gives the right answer, so a test alone cannot settle it. */
  behaves?: boolean
  reason: string
}
export interface Lab {
  id: string; title: string; minutes: number; request: string; context: string; original: string
  /** 3 = full checklist, 1 = the learner recalls most of it. */
  support: 1 | 2 | 3
  missing: Pickable[]
  files?: { budget: number; items: { name: string; tokens: number; ok?: boolean; why: string }[] }
  fields: Field[]
  params: Param[]; reference: string; example: any[]; contract: (a: any[]) => string | null
  candidates: Candidate[]
  revise: Pickable[]
  rubric: string[]
}
const eq = ([a, b]: any[]): string | null => (a.length > 64 || b.length > 64 ? 'Use at most 64 elements.' : null)
export const LABS: Lab[] = [
  {
    id: 'lab1', title: 'Make this Rust dot product faster', minutes: 10, support: 3, request: 'Make this Rust dot product faster.',
    context: 'You are about to hand this one line to a small model. It will fill every gap with a guess.',
    original: 'fn dot(a: &[i32], b: &[i32]) -> Result<i64, String> {\n    if a.len() != b.len() {\n        return Err("lengths differ".to_string());\n    }\n    let mut total = 0i64;\n    for i in 0..a.len() {\n        total += i64::from(a[i]) * i64::from(b[i]);\n    }\n    Ok(total)\n}',
    missing: [
      { t: 'What must happen when the lengths differ', ok: true, why: '' }, { t: 'How large the products can get', ok: true, why: '' }, { t: 'A typical workload to measure', ok: true, why: '' }, { t: 'Which dependencies or `unsafe` code are allowed', ok: true, why: '' },
      { t: 'The loop variable names', why: 'Names do not change what the caller gets.' }, { t: 'A polite greeting', why: 'It adds no constraint.' }, { t: 'A history of the dot product', why: 'Background uses up context without narrowing the solution.' },
    ],
    fields: [
      { label: 'Mismatch', ask: 'Unequal lengths…', options: [{ t: 'return `Err`, as now', ok: true, why: '' }, { t: 'use the shorter length', why: 'That changes the contract and hides bugs in the caller.' }, { t: 'left for the model to decide', why: 'It will choose the shortest code, which is truncation.' }] },
      { label: 'Overflow', ask: 'Products…', options: [{ t: 'widen each factor to `i64` before multiplying', ok: true, why: '' }, { t: 'must not overflow', why: 'True, but vague. A model can answer this with a cast in the wrong place.' }, { t: 'left for the model to decide', why: 'Late widening passes every small test.' }] },
      { label: 'Limits', ask: 'Allowed changes…', options: [{ t: 'safe Rust, no new crates, no heap allocation', ok: true, why: '' }, { t: 'anything that works', why: 'You may receive `unsafe` code or a new dependency to maintain.' }, { t: 'use SIMD', why: 'That dictates one method before anyone has measured the problem.' }] },
      { label: 'Evidence', ask: 'A speed claim needs…', options: [{ t: 'an optimised build, 1024 elements, several trials, and the median against the original', ok: true, why: '' }, { t: 'an explanation of why it is faster', why: 'An explanation is a hypothesis. It is not a measurement.' }, { t: 'one timing run', why: 'One run cannot be told apart from noise.' }] },
    ],
    params: [{ name: 'a', type: 'int[]' }, { name: 'b', type: 'int[]' }], reference: 'lab_dot_ref', example: [[2, -1, 3], [4, 5, 2]], contract: eq,
    candidates: [
      { id: 'a', summary: 'Replaced the index loop with iterators.', claim: 'Removes bounds checks. Much faster.', fn: 'lab_dot_truncate', verdict: 'reject', reason: 'It returns `Ok` for unequal lengths, and the speed claim has no measurement.',
        code: 'fn dot(a: &[i32], b: &[i32]) -> Result<i64, String> {\n    Ok(a.iter().zip(b)\n        .map(|(x, y)| i64::from(*x) * i64::from(*y))\n        .sum())\n}',
        predict: [{ t: 'It accepts unequal lengths', ok: true, why: '' }, { t: 'It overflows on large values', why: 'Both factors are widened before the multiplication.' }, { t: 'It crashes on empty input', why: 'An empty iterator sums to 0.' }] },
      { id: 'b', summary: 'Simplified the conversion.', claim: 'Half as many casts per element.', fn: 'lab_dot_late', verdict: 'reject', reason: 'The product is computed in `i32` and widened too late.',
        code: 'fn dot(a: &[i32], b: &[i32]) -> Result<i64, String> {\n    if a.len() != b.len() {\n        return Err("lengths differ".to_string());\n    }\n    Ok(a.iter().zip(b)\n        .map(|(x, y)| x.wrapping_mul(*y) as i64)\n        .sum())\n}',
        predict: [{ t: 'It accepts unequal lengths', why: 'The length check is still there.' }, { t: 'It overflows on large values', ok: true, why: '' }, { t: 'It drops the last element', why: '`zip` visits every pair when the lengths match.' }] },
      { id: 'c', summary: 'Split the work into two passes.', claim: '4× faster thanks to cache locality.', fn: 'lab_dot_alloc', verdict: 'reject', behaves: true, reason: 'The answers are right, but it allocates a temporary vector, which the brief rules out, and "4×" comes with no measurement.',
        code: 'fn dot(a: &[i32], b: &[i32]) -> Result<i64, String> {\n    if a.len() != b.len() {\n        return Err("lengths differ".to_string());\n    }\n    let products: Vec<i64> = a.iter().zip(b)\n        .map(|(x, y)| i64::from(*x) * i64::from(*y))\n        .collect();\n    Ok(products.iter().sum())\n}',
        predict: [{ t: 'Its answers are right, but it breaks a limit in the brief', ok: true, why: '' }, { t: 'It overflows on large values', why: 'Both factors are widened first.' }, { t: 'It accepts unequal lengths', why: 'The length check is still there.' }] },
      { id: 'd', summary: 'Iterator version that keeps the check and the widening.', claim: 'May remove bounds checks. Not measured yet: compare medians in a release build before you adopt it.', fn: 'lab_dot_good', verdict: 'accept', behaves: true, reason: 'It meets the contract and the limits, and it says plainly that the speed is still a hypothesis. Accept the code, not a speed-up.',
        code: 'fn dot(a: &[i32], b: &[i32]) -> Result<i64, String> {\n    if a.len() != b.len() {\n        return Err("lengths differ".to_string());\n    }\n    Ok(a.iter().zip(b)\n        .map(|(x, y)| i64::from(*x) * i64::from(*y))\n        .sum())\n}',
        predict: [{ t: 'It accepts unequal lengths', why: 'The check is on the second line.' }, { t: 'I see no fault in its answers', ok: true, why: '' }, { t: 'It overflows on large values', why: 'Both factors are widened before the multiplication.' }] },
    ],
    revise: [
      { t: 'Add: "Widen both factors to i64 before multiplying. dot([50000], [50000]) must return Ok(2500000000)."', ok: true, why: '' },
      { t: 'Add: "Be more careful and double-check your work."', why: 'It gives the model nothing to check against.' },
      { t: 'Add: "The last answer was wrong. Try again."', why: 'It does not say what was wrong, so the same mistake can come back.' },
      { t: 'Paste the whole repository so that the model has more context', why: 'More text does not state the missing constraint, and a small model loses track of it.' },
    ],
    rubric: ['The signature is written out', 'Mismatch behaviour is stated', 'Overflow behaviour is stated', 'Allowed changes are limited', 'At least one test would fail for a tempting wrong answer', 'Nothing in it could be removed without losing a constraint'],
  },
  {
    id: 'lab2', title: 'Brighten this image', minutes: 8, support: 2, request: 'Write a function that brightens an image row.',
    context: 'The checklist is shorter this time. Decide what else the model needs to know.',
    original: 'fn brighten(row: &mut [u8], amount: i32)',
    missing: [
      { t: 'What happens above 255 and below 0', ok: true, why: '' }, { t: 'Whether `amount` can be negative', ok: true, why: '' }, { t: 'Whether the row changes in place or a new one is returned', ok: true, why: '' },
      { t: 'The image file format', why: 'The function only sees decoded bytes.' }, { t: 'The author of the picture', why: 'It has no effect on the arithmetic.' },
    ],
    fields: [
      { label: 'Range', ask: 'Results outside 0 to 255…', options: [{ t: 'stop at 0 or 255', ok: true, why: '' }, { t: 'should look right', why: 'Nobody can test "look right".' }, { t: 'wrap around', why: 'Bright areas would turn black.' }] },
      { label: 'Input', ask: '`amount`…', options: [{ t: 'is an `i32` from −1000 to 1000', ok: true, why: '' }, { t: 'is a number', why: 'The sign and the range decide which conversions are safe.' }] },
      { label: 'Tests', ask: 'It must pass…', options: [{ t: '[250] + 10 → [255], [5] − 10 → [0], [0] + 300 → [255]', ok: true, why: '' }, { t: '[100] + 10 → [110]', why: 'Almost every broken version passes this.' }] },
    ],
    params: [{ name: 'row', type: 'int[]' }, { name: 'amount', type: 'int' }], reference: 'lab_bright_ref', example: [[100, 200], 10],
    contract: ([r, a]) => (r.length > 64 ? 'Use at most 64 pixels.' : r.some((v: number) => v < 0 || v > 255) ? 'Pixels run from 0 to 255.' : Math.abs(a) > 1000 ? 'The amount runs from −1000 to 1000.' : null),
    candidates: [
      { id: 'a', summary: 'Uses saturating arithmetic.', fn: 'lab_bright_sat', verdict: 'reject', reason: '`amount as u8` destroys negative and large amounts.',
        code: 'for p in row.iter_mut() {\n    *p = p.saturating_add(amount as u8);\n}', predict: [{ t: 'It fails for negative or large amounts', ok: true, why: '' }, { t: 'It wraps past 255', why: '`saturating_add` stops at 255.' }, { t: 'It skips the first pixel', why: '`iter_mut` visits every element.' }] },
      { id: 'b', summary: 'Computes in i32 and limits the result.', fn: 'lab_bright_good', verdict: 'accept', behaves: true, reason: 'It widens, adds, clamps and then narrows. It meets every line of the brief.',
        code: 'for p in row.iter_mut() {\n    let v = i32::from(*p) + amount;\n    *p = v.clamp(0, 255) as u8;\n}', predict: [{ t: 'It fails for negative amounts', why: 'The sum is signed, and the clamp handles anything below 0.' }, { t: 'I see no fault in its answers', ok: true, why: '' }, { t: 'It overflows for bright pixels', why: 'The sum is an `i32`.' }] },
      { id: 'c', summary: 'Computes in i32 and checks the top.', fn: 'lab_bright_top', verdict: 'reject', reason: 'It guards one side only. A negative sum becomes a bright pixel after the cast.',
        code: 'for p in row.iter_mut() {\n    let v = i32::from(*p) + amount;\n    *p = if v > 255 { 255 } else { v as u8 };\n}', predict: [{ t: 'It fails above 255', why: 'That side is guarded.' }, { t: 'It fails below 0', ok: true, why: '' }, { t: 'I see no fault in its answers', why: 'Try a dark pixel and a negative amount.' }] },
    ],
    revise: [
      { t: 'Add: "Clamp at both ends before converting to u8. [5] with amount −10 must give [0]."', ok: true, why: '' }, { t: 'Add: "Handle edge cases."', why: 'It does not name an edge or the result you expect there.' }, { t: 'Add: "Use i32."', why: 'The faulty version already does.' },
    ],
    rubric: ['Both limits are stated', 'The range and sign of the amount are stated', 'In-place behaviour is stated', 'The tests touch both limits'],
  },
  {
    id: 'lab3', title: 'Add texture coordinates to the mesh', minutes: 10, support: 1, request: 'Our mesh now has texture coordinates. Update the code.',
    context: 'This change touches several files, and the model can only take 1200 tokens of context. Each vertex used to be `x y z`. It is now `x y z u v`.',
    original: '// mesh.rs\npub fn heights(buf: &[i32], stride: usize) -> Vec<i32>  // y of every vertex',
    missing: [
      { t: 'The new layout: five values per vertex, in the order x y z u v', ok: true, why: '' }, { t: 'What to do with an incomplete last vertex', ok: true, why: '' }, { t: 'A regression test for the old three-value layout', ok: true, why: '' },
      { t: 'The names of all the textures', why: 'The buffer layout does not depend on them.' }, { t: 'The full commit history', why: 'The current layout is what matters.' },
    ],
    files: { budget: 1200, items: [
      { name: 'mesh.rs', tokens: 420, ok: true, why: 'It holds the function that must change.' }, { name: 'vertex_layout.md', tokens: 180, ok: true, why: 'It defines the new order.' }, { name: 'tests/mesh.rs', tokens: 350, ok: true, why: 'It shows the existing behaviour that must survive.' },
      { name: 'renderer.rs', tokens: 2600, why: 'It is over budget by itself, and it only calls the function.' }, { name: 'audio.rs', tokens: 700, why: 'It is unrelated.' }, { name: 'README.md', tokens: 500, why: 'It says nothing about the layout.' } ] },
    fields: [
      { label: 'Stride', ask: 'The distance between vertices…', options: [{ t: 'comes from the `stride` argument, never a constant', ok: true, why: '' }, { t: 'is 5', why: 'That repeats the original mistake with a new number.' }] },
      { label: 'Remainder', ask: 'An incomplete last vertex…', options: [{ t: 'is ignored, as before', ok: true, why: '' }, { t: 'is left open', why: 'One version may drop it while another reads a partial vertex.' }] },
      { label: 'Regression', ask: 'Tests cover…', options: [{ t: 'stride 3 and stride 5, with at least two vertices each', ok: true, why: '' }, { t: 'the new layout only', why: 'Then nothing protects the old meshes.' }, { t: 'one vertex of each layout', why: 'With a single vertex the stride is never used.' }] },
    ],
    params: [{ name: 'buf', type: 'int[]' }, { name: 'stride', type: 'int' }], reference: 'lab_mesh_ref', example: [[1, 2, 3, 0, 0], 5],
    contract: ([b, s]) => (b.length > 64 ? 'Use at most 64 values.' : s < 3 || s > 16 ? 'The stride runs from 3 to 16.' : null),
    candidates: [
      { id: 'a', summary: 'Updated the vertex size.', claim: 'All tests pass.', fn: 'lab_mesh_five', verdict: 'reject', reason: 'It replaces one hard-coded number with another, so every old mesh breaks. "All tests pass" says nothing about stride 3.',
        code: 'const VERTEX: usize = 5;\npub fn heights(buf: &[i32], _stride: usize) -> Vec<i32> {\n    buf.chunks_exact(VERTEX).map(|v| v[1]).collect()\n}', predict: [{ t: 'It breaks meshes with stride 3', ok: true, why: '' }, { t: 'It breaks meshes with stride 5', why: 'Five is the number it uses.' }, { t: 'It reads x instead of y', why: '`v[1]` is y.' }] },
      { id: 'b', summary: 'Walks the buffer by stride.', fn: 'lab_mesh_partial', verdict: 'reject', reason: '`step_by` starts at y, so an incomplete last vertex with two values is still counted.',
        code: 'pub fn heights(buf: &[i32], stride: usize) -> Vec<i32> {\n    buf.iter().skip(1).step_by(stride).copied().collect()\n}', predict: [{ t: 'It ignores `stride`', why: '`step_by(stride)` uses it.' }, { t: 'It counts an incomplete last vertex', ok: true, why: '' }, { t: 'I see no fault in its answers', why: 'Try a buffer whose length is not a multiple of the stride.' }] },
      { id: 'c', summary: 'Uses whole vertices of the given stride.', fn: 'lab_mesh_good', verdict: 'accept', behaves: true, reason: '`chunks_exact(stride)` handles both layouts and drops an incomplete vertex, as the brief asks.',
        code: 'pub fn heights(buf: &[i32], stride: usize) -> Vec<i32> {\n    buf.chunks_exact(stride).map(|v| v[1]).collect()\n}', predict: [{ t: 'It counts an incomplete last vertex', why: '`chunks_exact` leaves the remainder out.' }, { t: 'It breaks meshes with stride 3', why: 'The stride is an argument.' }, { t: 'I see no fault in its answers', ok: true, why: '' }] },
    ],
    revise: [
      { t: 'Add: "Ignore an incomplete last vertex. heights([1, 2, 3, 4, 5], 3) must return [2]."', ok: true, why: '' }, { t: 'Add: "Make sure it is robust."', why: 'The model cannot tell which behaviour you mean.' }, { t: 'Add renderer.rs to the context', why: 'It goes over the budget and does not state the missing rule.' },
    ],
    rubric: ['The layout is stated in order', 'The files fit the budget', 'The remainder rule is stated', 'Old and new layouts are both tested', 'Files outside the change are declared off limits'],
  },
]
export const PROMPT_BANK: Task[] = bank('rv.prompt', [
  { kind: 'choice', mode: 'write', skills: ['prompt.spec'], transfer: true, prompt: 'You want a small model to write a function that normalises a vector. Which line removes the most dangerous guess?', hints: ['Which input makes the formula impossible?'],
    gen: r => ({ options: r.shuffle([{ t: '"A zero-length vector returns None."', ok: true, why: '' }, { t: '"Write clean, idiomatic code."', why: 'It does not decide any behaviour.' }, { t: '"You are an expert in linear algebra."', why: 'A role does not define what happens when the length is 0.' }, { t: '"Explain each step."', why: 'You get more text, and the gap is still open.' }]), explain: 'Dividing by a length of zero is the one input the formula cannot handle.' }) },
  { kind: 'choice', mode: 'read', skills: ['prompt.spec'], prompt: 'Which acceptance test is worth the most in a brief for `clamp(v, 0, 255)`?', hints: ['Which test would a one-sided clamp fail?'],
    gen: r => ({ options: r.shuffle([{ t: 'clamp(−1) = 0 and clamp(256) = 255', ok: true, why: '' }, { t: 'clamp(100) = 100', why: 'Returning the input unchanged passes this.' }, { t: 'clamp(0) = 0', why: 'Returning the input unchanged passes this too.' }, { t: '"It handles all inputs"', why: 'That is a wish. Nothing can run it.' }]), explain: 'One test just outside each limit rejects the common wrong versions.' }) },
  { kind: 'breaker', mode: 'test', skills: ['prompt.test'], transfer: true, prompt: 'A model wrote this row brightener, compiled here to WebAssembly. Find an input that exposes it. Amounts run from −1000 to 1000.', code: rs('for p in row.iter_mut() {\n    let v = i32::from(*p) + amount;\n    *p = if v > 255 { 255 } else { v as u8 };\n}'), params: LABS[1].params, runner: { type: 'wasm', fn: 'lab_bright_top', reference: 'lab_bright_ref' }, contract: LABS[1].contract, example: LABS[1].example, hints: ['Which limit is never checked?'], explain: 'A negative sum is cast straight to `u8`.' },
  { kind: 'breaker', mode: 'test', skills: ['prompt.test'], prompt: 'This patch claims to handle any mesh layout. Find an input that proves it does not.', code: rs(LABS[2].candidates[1].code), params: LABS[2].params, runner: { type: 'wasm', fn: 'lab_mesh_partial', reference: 'lab_mesh_ref' }, contract: LABS[2].contract, example: LABS[2].example, hints: ['What if the buffer ends in the middle of a vertex?'], explain: 'An incomplete vertex that still has a y value is counted.' },
  { kind: 'choice', mode: 'debug', skills: ['prompt.review'], transfer: true, prompt: 'A patch says "2× faster". What do you ask for first?', hints: ['What turns a claim into evidence?'],
    gen: r => ({ options: r.shuffle([{ t: 'The workload, the build settings and the medians of repeated runs against the old version', ok: true, why: '' }, { t: 'A longer explanation of the optimisation', why: 'An explanation is not a measurement.' }, { t: 'A count of the assembly instructions', why: 'Fewer instructions can still run slower.' }, { t: 'A second model\'s opinion', why: 'Two guesses are still guesses.' }]), explain: 'A performance claim is about a workload on a machine, so it needs a measurement there.' }) },
  { kind: 'choice', mode: 'read', skills: ['prompt.review'], prompt: 'A patch passes your three tests, and its answers look right. It also adds a new dependency your brief ruled out. What do you do?', hints: ['Are the tests the whole brief?'],
    gen: r => ({ options: r.shuffle([{ t: 'Reject it and point to the constraint it broke', ok: true, why: '' }, { t: 'Accept it, because the tests pass', why: 'Tests cover behaviour. The brief also limits how it is achieved.' }, { t: 'Add more tests until it fails', why: 'The problem is not in its answers.' }]), explain: 'Correct output is necessary, not sufficient.' }) },
  { kind: 'choice', mode: 'debug', skills: ['prompt.spec'], transfer: true, prompt: 'Your brief said "average the row". The patch returns 0 for an empty row, and your renderer then draws a black bar. Which change to the brief fixes the cause?', hints: ['Did the model break a rule, or was there no rule?'],
    gen: r => ({ options: r.shuffle([{ t: '"Return None when the row is empty."', ok: true, why: '' }, { t: '"Do not make mistakes with empty rows."', why: 'It still does not say what an empty row should give.' }, { t: '"Be careful. This is important."', why: 'Emphasis adds no information.' }, { t: '"Use an iterator."', why: 'That fixes the technique and leaves the behaviour open.' }]), explain: 'The model filled a gap you left. State the result you want for that input.' }) },
  { kind: 'predict', mode: 'read', skills: ['prompt.test'], prompt: 'You are writing a test for a dot product that must widen before it multiplies. What should this call return under that contract?', hints: ['Work out the exact product. Do not let it wrap.', 'Multiply the leading digits, then put the zeros back.'],
    gen: r => { const a = r.int(5, 9) * 10000, b = r.int(5, 9) * 10000; return { code: rs(`dot(&[${a}], &[${b}])  // Ok(?)`), answer: `${a * b}`, wrong: { [`${Math.imul(a, b)}`]: 'That is the wrapped `i32` result. It is what the faulty patch gives, so expecting it would hide the bug.' }, explain: `${a} × ${b} = ${a * b}. That is larger than 2147483647, so a version that multiplies in \`i32\` cannot return it.` } } },
  { kind: 'choice', mode: 'test', skills: ['prompt.test'], transfer: true, prompt: 'A patch searches a sorted list for the first value at or above a target. Which pair of tests is most likely to expose an off-by-one?', hints: ['Where do the first and last valid positions sit?'],
    gen: r => ({ options: r.shuffle([{ t: 'A target equal to the first value, and one above the last value', ok: true, why: '' }, { t: 'Two targets near the middle of a long list', why: 'A search that is wrong only at the ends passes both.' }, { t: 'The same target twice', why: 'The second run repeats the first.' }, { t: 'A very long list and a longer one', why: 'Size tests speed. The boundary stays untested.' }]), explain: 'Off-by-one errors live at the first and last positions.' }) },
  { kind: 'choice', mode: 'test', multi: true, skills: ['prompt.review'], prompt: 'A patch claims "returns an error when the lengths differ". Which observations support that claim? Pick all that apply.', hints: ['Which ones actually give it unequal lengths?'],
    gen: r => ({ options: r.shuffle([{ t: '`dot(&[1, 2], &[3])` returned `Err`', ok: true, why: '' }, { t: '`dot(&[], &[3])` returned `Err`', ok: true, why: '' }, { t: '`dot(&[1], &[3])` returned `Ok(3)`', why: 'The lengths match, so this says nothing about a mismatch.' }, { t: 'The summary says it handles mismatches', why: 'That repeats the claim.' }]), explain: 'Evidence for a claim has to exercise the case the claim is about.' }) },
])
