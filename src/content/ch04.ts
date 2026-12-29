import { lesson, list, py, rs } from './dsl.ts'
export const ch04 = [
  lesson({
    id: 'c04.l01', title: 'Index is not address', lang: 'concept', domain: 'gfx', minutes: 6, mode: 'read',
    objective: 'Turn an element index into a byte offset.', skills: ['address.concept'], needs: ['value.concept'],
    teach: `Memory is a long row of numbered **bytes**. An array of 32-bit integers places its elements side by side, four bytes each.

| Element | Bytes it covers | Offset |
| --- | --- | --- |
| 0 | 0 to 3 | 0 |
| 1 | 4 to 7 | 4 |
| 2 | 8 to 11 | 8 |

**byte offset = index × element size**

The index counts elements. The offset counts bytes. They agree only for one-byte elements, which is why code that works on \`u8\` pixels can fail as soon as the elements get larger.`,
    more: 'A Python list does not store its integers this way. It stores references to separate objects. The flat layout here describes Rust slices, NumPy arrays and GPU buffers.',
    tasks: [
      { kind: 'bytes', mode: 'trace', skills: ['address.concept'], prompt: 'Select every byte that belongs to the element.',
        hints: ['How many bytes does one element cover?', 'Count in groups of the element size, starting at 0.'],
        gen: r => { const g = r.pick([2, 4]), i = r.int(1, 16 / g - 2), a = Array.from({ length: g }, (_, k) => i * g + k); return { prompt: `An array of ${g === 4 ? '`i32`' : '`i16`'} values starts at byte 0. Select the bytes of element **${i}**.`, size: 16, group: g, labels: [], answer: a, wrong: { [`${Array.from({ length: g }, (_, k) => i + k).join()}`]: `#index-as-offset|You started at byte ${i}. That is the index. Multiply it by ${g}.`, [`${i}`]: '#index-as-offset|That is one byte at the index. An element is wider.', [`${a.map(x => x - g).join()}`]: '#off-by-one|That is the element before. Indices start at 0.' }, explain: `${i} × ${g} = ${i * g}, and the element covers ${g} bytes from there.` } } },
      { kind: 'predict', mode: 'read', skills: ['address.concept'], prompt: 'What is the byte offset?',
        hints: ['What does the index count, and what does the offset count?', 'Multiply the index by the element size.'],
        gen: r => { const [t, s] = r.pick([['f32', 4], ['i64', 8], ['u16', 2]] as [string, number][]), i = r.int(3, 20); return { prompt: `Element ${i} of an array of \`${t}\`. What is its byte offset?`, answer: `${i * s}`, wrong: { [`${i}`]: '#index-as-offset|That is the index. Each element is wider than one byte.', [`${(i + 1) * s}`]: '#off-by-one|Element 0 starts at offset 0.' }, explain: `${i} × ${s} bytes = ${i * s}.` } } },
    ], evidence: 'A memory drawing with the right bytes marked.',
  }),
  lesson({
    id: 'c04.l02', title: 'Two dimensions in one row', lang: 'python', domain: 'gfx', minutes: 8, mode: 'write',
    objective: 'Find pixel (x, y) in a flat buffer.', skills: ['address.python'], needs: ['loop.python', 'address.concept'],
    teach: `An image looks two-dimensional, but it is stored as one long row. Row 0 comes first, then row 1, and so on.

To reach row \`y\`, skip \`y\` whole rows of \`width\` pixels. Then step \`x\` along:

**index = y × width + x**

The number you multiply by to move one row down is called the **stride**. Here the stride is the width. Real images sometimes pad each row, and then the stride is larger than the width.`,
    tasks: [
      { kind: 'predict', mode: 'trace', skills: ['address.python'], prompt: 'What does this print?',
        hints: ['How many pixels come before row y?', 'Draw the rows under each other and write the flat index in each cell.'],
        gen: r => { const w = r.int(5, 9), x = r.int(1, 4), y = r.int(2, 5); return { code: py(`width, x, y = ${w}, ${x}, ${y}\nprint(y * width + x)`), prompt: `Which flat index holds pixel x = ${x}, y = ${y} in an image ${w} wide?`, answer: `${y * w + x}`, wrong: { [`${x * w + y}`]: '#swap-axes|That swaps the axes. Rows are stored one after another, so y is multiplied by the width.' }, explain: `${y} full rows of ${w} is ${y * w}, then ${x} more.` } } },
      { kind: 'python', mode: 'write', skills: ['address.python'], prompt: 'Write `pixel_at(buf, width, height, x, y)`. It returns the pixel at (x, y). Raise `IndexError` when x or y is outside the image, **including negative values**.', fn: 'pixel_at', pure: true,
        hints: ['Which bad inputs would Python accept without complaint?', 'With width 4, x = 5 and y = 0 lands on row 1 by accident.', 'Check `0 <= x < width` and the same for y, then index.'],
        starter: 'def pixel_at(buf, width, height, x, y):\n    pass\n', solution: 'def pixel_at(buf, width, height, x, y):\n    if not (0 <= x < width and 0 <= y < height):\n        raise IndexError("outside the image")\n    return buf[y * width + x]\n',
        faulty: ['def pixel_at(buf, width, height, x, y):\n    return buf[y * width + x]\n', 'def pixel_at(buf, width, height, x, y):\n    if not (0 <= x < width and 0 <= y < height):\n        raise IndexError\n    return buf[x * width + y]\n', 'def pixel_at(buf, width, height, x, y):\n    if x >= width or y >= height:\n        raise IndexError\n    return buf[y * width + x]\n', 'def pixel_at(buf, width, height, x, y):\n    if not (0 <= x < width and 0 <= y < height):\n        raise IndexError\n    return buf[y * height + x]\n'],
        cases: r => { const w = r.int(3, 6), h = r.int(2, 3) + (r.int(0, 1) ? 4 : 0), b = r.ints(w * h, 0, 255); const q = [[0, 0], [w - 1, h - 1], [1, 1], [r.int(0, w - 1), r.int(0, h - 1)], [w - 1, 0]]; return [...q.map(([x, y]) => ({ args: [b, w, h, x, y], expect: b[y * w + x] })), { args: [b, w, h, w, 0], raises: 'IndexError' }, { args: [b, w, h, -1, 1], raises: 'IndexError' }, { args: [b, w, h, 0, h], raises: 'IndexError' }] } },
    ], evidence: 'A bounds-checked pixel lookup.', workbook: 'wb04-vertex',
  }),
  lesson({
    id: 'c04.l03', title: 'Repair a stride', lang: 'python', domain: 'gfx', minutes: 7, mode: 'debug',
    objective: 'Read one component from interleaved vertices.', skills: ['address.python'], needs: ['loop.python', 'address.concept'],
    teach: `A mesh often stores its vertices **interleaved**: \`x0 y0 z0 x1 y1 z1 …\`

The stride is now 3 elements, the number of components per vertex. To read one component of vertex \`v\`:

**index = v × stride + component**

Add a texture coordinate to each vertex and the stride becomes 5. Any code that has 3 written into it now reads the wrong numbers, and it will not crash. **The picture just looks wrong.**`,
    tasks: [
      { kind: 'python', mode: 'debug', skills: ['address.python'], prompt: 'This collects the y coordinate of every vertex. It works for some meshes. Repair it so that it respects `stride`.', fn: 'ys', pure: true,
        hints: ['What does the code assume about how far apart vertices are?', 'With stride 5, y values are at 1, 6, 11.', 'Two places use the number 3.'],
        starter: 'def ys(buf, stride):\n    out = []\n    for v in range(len(buf) // 3):\n        out.append(buf[v * 3 + 1])\n    return out\n', solution: 'def ys(buf, stride):\n    out = []\n    for v in range(len(buf) // stride):\n        out.append(buf[v * stride + 1])\n    return out\n',
        faulty: ['def ys(buf, stride):\n    out = []\n    for v in range(len(buf) // 3):\n        out.append(buf[v * 3 + 1])\n    return out\n', 'def ys(buf, stride):\n    return [buf[v * stride] for v in range(len(buf) // stride)]\n', 'def ys(buf, stride):\n    return [buf[v * 3 + 1] for v in range(len(buf) // stride)]\n'],
        cases: r => [3, 5, 4, 3, 8].map((s, i) => { const n = i === 3 ? 0 : r.int(2, 4), b = r.ints(s * n, -9, 9); return { args: [b, s], expect: Array.from({ length: n }, (_, v) => b[v * s + 1]) } }) },
      { kind: 'breaker', mode: 'test', skills: ['address.python', 'address.concept'], prompt: 'This reads component `c` of vertex `v`. It is wrong for most vertices. Find an input that proves it.', code: py('def component(buf, stride, v, c):\n    return buf[v + stride * c]'),
        params: [{ name: 'buf', type: 'int[]' }, { name: 'stride', type: 'int' }, { name: 'v', type: 'int' }, { name: 'c', type: 'int' }], runner: { type: 'python', fn: 'component', reference: 'def component(buf, stride, v, c):\n    return buf[v * stride + c]' },
        contract: ([b, s, v, c]) => (s < 1 || b.length % s ? 'The buffer length must be a multiple of a positive stride.' : c < 0 || c >= s ? 'The component must be from 0 to stride − 1.' : v < 0 || v >= b.length / s ? 'That vertex is not in the buffer.' : null), example: [[1, 2, 3, 4, 5, 6], 3, 0, 0],
        hints: ['When do `v + stride × c` and `v × stride + c` give the same number?', 'Use a buffer with all different values, so that a wrong index gives a wrong value.'], explain: 'The two multiplications are swapped. Vertex 0, component 0 hides it.' },
    ], evidence: 'A component reader that works for any stride.', workbook: 'wb04-vertex',
  }),
  lesson({
    id: 'c04.l04', title: 'Borrow a slice', lang: 'rust', domain: 'gfx', minutes: 7, mode: 'read',
    objective: 'Read data through a slice without taking it over.', skills: ['address.rust'], needs: ['loop.rust', 'address.concept'],
    bridge: { known: 'A flat buffer plus a stride locates any component.', changes: 'The function says in its signature that it only looks at the buffer. The caller keeps it.', predict: 'After a function borrows a buffer with `&buf`, can the caller still use `buf`?', answer: 'Yes. A borrow ends, and the owner still has the data.' },
    teach: `A \`Vec<f32>\` **owns** its memory. A slice \`&[f32]\` **borrows** a view of it: a start address and a length.

\`\`\`rust
fn first_x(buf: &[f32]) -> f32 { buf[0] }

let mesh = vec![1.0, 2.0, 3.0];
let x = first_x(&mesh);   // borrow
println!("{x} {}", mesh.len());  // still ours
\`\`\`

Taking \`Vec<f32>\` by value would **move** the buffer into the function, and the caller could not use it again.

\`&buf[3..6]\` is elements 3, 4 and 5. Creating it copies nothing. Indexing is checked: a bad index panics. \`buf.get(i)\` returns an \`Option\` so you can handle the miss.`,
    tasks: [
      { kind: 'predict', mode: 'trace', skills: ['address.rust'], prompt: 'What does this print?',
        hints: ['Which elements are in the slice, and what is its own index 0?', 'Write the slice out as a separate list first.'],
        gen: r => { const b = r.ints(8, 10, 99), s = r.int(1, 3), n = r.int(3, 4), i = r.int(1, 2); return { code: rs(`let buf = ${list(b)};\nlet part = &buf[${s}..${s + n}];\nprintln!("{}", part[${i}]);`), answer: `${b[s + i]}`, wrong: { [`${b[i]}`]: 'You indexed `buf`. Index 0 of `part` is where the slice starts.', [`${b[s + i - 1]}`]: '#off-by-one|Indices inside the slice also start at 0.' }, explain: `part is ${list(b.slice(s, s + n))}, and its element ${i} is ${b[s + i]}.` } } },
      { kind: 'choice', mode: 'read', skills: ['address.rust'], prompt: 'Why does the last line fail to compile?',
        hints: ['Who owns the buffer after `total` is called?', 'Look at the parameter type. Is there an `&`?'],
        gen: r => ({ code: rs('fn total(buf: Vec<i32>) -> i32 { buf.iter().sum() }\n\nlet mesh = vec![1, 2, 3];\nlet t = total(mesh);\nprintln!("{} {t}", mesh.len());'), options: r.shuffle([{ t: '`total` took ownership of `mesh`, so it is no longer usable here', ok: true, why: '' }, { t: '`mesh` needs `mut` to be passed to a function', why: '`mut` allows changes. Nothing here changes `mesh`.' }, { t: '`iter()` consumed the numbers', why: '`iter()` only borrows. The move happens at the call.' }, { t: '`len()` returns the wrong type', why: '`usize` prints without a problem.' }]), explain: 'Changing the parameter to `&[i32]` and the call to `total(&mesh)` lends the buffer instead.' }) },
    ], evidence: 'You can say who owns a buffer at each line.',
  }),
  lesson({
    id: 'c04.l05', title: 'Index a vertex safely', lang: 'rust', domain: 'gfx', minutes: 8, mode: 'debug',
    objective: 'Repair a component lookup and its bounds handling.', skills: ['address.rust'], needs: ['loop.rust', 'address.concept'],
    teach: `\`get\` turns a possible crash into a value you can check:

\`\`\`rust
buf.get(i).copied()   // Some(value) or None
\`\`\`

There is still a trap. With stride 3, asking for component 4 of vertex 0 gives index 4. That is inside the buffer, but it belongs to **vertex 1**. A bounds check on the buffer does not check your layout. Test the component against the stride as well.`,
    tasks: [
      { kind: 'rust', mode: 'debug', skills: ['address.rust'], prompt: 'Repair `component`. It returns `None` for a missing vertex **or** a component that is not below the stride.',
        hints: ['Which wrong request would still land inside the buffer?', 'For stride 3, vertex 1, component 2 the index is 5.', 'The guard compares `c` with `stride`.'],
        template: `fn component(buf: [[param]], stride: usize, v: usize, c: usize) -> Option<i32> {\n    if [[guard]] {\n        return None;\n    }\n    buf.get([[index]]).copied()\n}`,
        slots: { param: { start: 0, options: ['Vec<i32>', '&[i32]'] }, guard: { start: 0, options: ['c > stride', 'c >= stride', 'c >= buf.len()'] }, index: { start: 0, options: ['v + stride * c', 'v * stride + c', '(v * stride + c) * 4'] } },
        harness: `let mesh = vec![10, 11, 12, 20, 21, 22];\ncheck("component(mesh, 3, 1, 2)", Some(22), component(&mesh, 3, 1, 2));\ncheck("component(mesh, 3, 0, 1)", Some(11), component(&mesh, 3, 0, 1));\ncheck("component(mesh, 3, 0, 3)", None, component(&mesh, 3, 0, 3));\ncheck("component(mesh, 3, 2, 0)", None, component(&mesh, 3, 2, 0));`,
        notes: { 'param:0': 'This takes ownership. The caller passes `&mesh`, which is a borrow.', 'guard:0': 'Component 3 with stride 3 gets through and reads the next vertex.', 'guard:2': 'The buffer length is not the limit for a component.', 'index:0': 'The stride multiplies the vertex, not the component.', 'index:2': 'Rust slices are indexed by element. The compiler applies the byte size for you.' },
        explain: 'The slice borrow avoids a move, the guard protects the layout, and `get` protects the buffer.' },
      { kind: 'choice', mode: 'read', skills: ['address.rust', 'address.concept'], prompt: 'In Rust, `buf[2]` on a `&[i32]` reads which bytes, counting from the start of the slice?',
        hints: ['Does Rust index by element or by byte?', 'Element 2 of a 4-byte type.'],
        gen: r => ({ options: r.shuffle([{ t: 'Bytes 8 to 11', ok: true, why: '' }, { t: 'Bytes 2 to 5', why: '#index-as-offset|2 is an element index. The compiler scales it by the element size.' }, { t: 'Byte 2 only', why: '#index-as-offset|An `i32` is four bytes wide.' }, { t: 'Bytes 12 to 15', why: '#off-by-one|Those belong to element 3.' }]), explain: 'The type tells the compiler the element size, so you write indices and it computes offsets.' }) },
    ], evidence: 'A lookup that refuses both kinds of bad request.', workbook: 'wb04-vertex',
  }),
  lesson({
    id: 'c04.l06', title: 'Load from memory', lang: 'arm', domain: 'gfx', minutes: 8, mode: 'trace',
    objective: 'Trace loads with offsets, signs and byte order.', skills: ['address.arm'], needs: ['value.arm', 'address.concept'],
    bridge: { known: 'Offset = index × element size.', changes: 'Now you do that multiplication yourself. The instruction decides how many bytes to read.', predict: 'x0 points at an `i32` array. Which offset reads element 2?', answer: '#8. Assembly offsets are in bytes.' },
    teach: `\`\`\`arm
ldr   w1, [x0]            // 4 bytes at x0
ldr   w2, [x0, #8]        // 4 bytes at x0 + 8
ldrb  w3, [x0]            // 1 byte, zero-extended
ldrsw x4, [x0]            // 4 bytes, sign-extended to 64
ldr   w5, [x0, x1, lsl #2]  // x0 + x1 * 4
ldr   w6, [x0], #4        // read at x0, then x0 += 4
\`\`\`

The base is always an **X** register, because addresses are 64-bit. \`lsl #2\` multiplies the index by 4, the size of an \`i32\`.

AArch64 normally runs **little-endian**: the lowest byte of a number sits at the lowest address. The value 0x01020304 is stored as 04 03 02 01.`,
    tasks: [
      { kind: 'trace', mode: 'trace', skills: ['address.arm'], prompt: 'Vertex data is stored as `i32` values. Give each loaded value.', maxAsks: 4,
        hints: ['Divide the byte offset by 4. Which element is that?', 'After `ldr …, [x0], #4`, x0 has moved on by one element.'],
        src: 'ldr   w2, [x0, #8]          //? w2\nldr   w3, [x0, x1, lsl #2]  //? w3\nldr   w4, [x0], #4          //? w4\nldrsw x5, [x0]              //? x5\nret', gen: r => ({ regs: { x0: { buf: 'v' }, x1: r.int(3, 5) }, bufs: { v: { type: 'i32', data: r.ints(6, -90, 90) } } }), explain: 'The post-index form read element 0 and then moved x0, so the last load saw element 1.' },
      { kind: 'predict', mode: 'trace', skills: ['address.arm'], prompt: 'Memory at `x0` holds these four bytes, lowest address first. What is `w1` after `ldr w1, [x0]`? Hex or decimal.',
        hints: ['Which byte is worth the least?', 'Reverse the order of the bytes, then read them as one hex number.'],
        gen: r => { const b = [r.int(16, 127), r.int(1, 127), r.int(0, 1), 0], h = (x: number) => x.toString(16).padStart(2, '0'); const v = b[0] + b[1] * 256 + b[2] * 65536, big = '0x' + b.map(h).join(''); return { code: { lang: 'text', src: b.map((x, i) => `x0 + ${i}:  0x${h(x)}`).join('\n') }, answer: '0x' + [...b].reverse().map(h).join(''), wrong: { [big]: '#endian|That is big-endian order. The lowest address holds the least significant byte.' }, explain: `Little-endian gives 0x${[...b].reverse().map(h).join('')}, which is ${v}.` } } },
    ], evidence: 'A trace that links each load to its bytes.',
  }),
  lesson({
    id: 'c04.l07', title: 'Reach a vertex component', lang: 'arm', domain: 'gfx', minutes: 9, mode: 'write',
    objective: 'Compute an address from a stride and repair a load width.', skills: ['address.arm'], needs: ['value.arm', 'address.concept'],
    teach: `Build the address in the same order as the formula:

- \`madd x4, x2, x1, x3\` gives index = vertex × stride + component
- \`ldr w0, [x0, x4, lsl #2]\` scales the index by 4 and loads

The load width has to match the data. Reading a \`u8\` image with \`ldr w\` returns four pixels glued together, and near the end of the buffer it reads memory that is not yours.`,
    tasks: [
      { kind: 'arm', mode: 'write', skills: ['address.arm'], prompt: '`x0` is the base of an `i32` buffer, `x1` the stride in elements, `x2` the vertex and `x3` the component. Load that component into `w0`.',
        hints: ['What is the element index, as a formula?', 'Stride 3, vertex 1, component 2: index 5, byte offset 20.', '`madd x4, x2, x1, x3` gives the index. The load still has to scale it.'],
        starter: '// x0 = base, x1 = stride, x2 = vertex, x3 = component\n\nret\n', solution: 'madd x4, x2, x1, x3\nldr  w0, [x0, x4, lsl #2]\nret\n',
        faulty: ['madd x4, x2, x1, x3\nldr w0, [x0, x4]\nret', 'madd x4, x3, x1, x2\nldr w0, [x0, x4, lsl #2]\nret', 'ldr w0, [x0, #20]\nret'],
        cases: r => [[3, 1, 2], [3, 0, 0], [5, 2, 1], [4, r.int(0, 2), r.int(0, 3)], [3, 2, 0]].map(([s, v, c]) => { const d = r.ints(s * 3, -99, 99); return { regs: { x0: { buf: 'mesh' }, x1: s, x2: v, x3: c }, bufs: { mesh: { type: 'i32' as const, data: d } }, expect: { regs: { w0: d[v * s + c] } } } }) },
      { kind: 'arm', mode: 'debug', skills: ['address.arm'], prompt: 'This adds `x1` pixels from a `u8` image at `x0`. `x1` is at least 1. Two things are wrong: the load width and the step. Repair both.',
        hints: ['How many bytes is one pixel here?', 'The first load reads bytes 0 to 3 as one number.'],
        starter: 'mov  w2, #0\nloop:\nldr  w3, [x0], #4\nadd  w2, w2, w3\nsubs x1, x1, #1\nb.ne loop\nmov  w0, w2\nret\n', solution: 'mov  w2, #0\nloop:\nldrb w3, [x0], #1\nadd  w2, w2, w3\nsubs x1, x1, #1\nb.ne loop\nmov  w0, w2\nret\n',
        faulty: ['mov w2, #0\nloop:\nldrb w3, [x0], #4\nadd w2, w2, w3\nsubs x1, x1, #1\nb.ne loop\nmov w0, w2\nret', 'mov w2, #0\nloop:\nldrsb w3, [x0], #1\nadd w2, w2, w3\nsubs x1, x1, #1\nb.ne loop\nmov w0, w2\nret'],
        cases: r => [[40, 10, 25], [255, 200], [7], r.ints(6, 0, 255)].map(d => ({ regs: { x0: { buf: 'row' }, x1: d.length }, bufs: { row: { type: 'u8' as const, data: d } }, expect: { regs: { w0: d.reduce((a, b) => a + b, 0) } } })) },
    ], evidence: 'A component load that works for any stride.',
  }),
  lesson({
    id: 'c04.l08', title: 'Find a feature in a batch', lang: 'python', domain: 'ml', minutes: 8, mode: 'write',
    objective: 'Apply strides to a tensor.', skills: ['address.python', 'address.concept'], needs: ['address.python'],
    teach: `Models process several samples at once. A **batch** of samples with several features each is again one flat buffer:

**index = sample × features + feature**

It is the vertex formula with new names. With three dimensions, each stride is the product of the sizes to its right. For a shape (batch, rows, cols), the strides are \`rows × cols\`, \`cols\` and \`1\`.`,
    tasks: [
      { kind: 'predict', mode: 'read', transfer: true, skills: ['address.concept', 'address.python'], prompt: 'Find the flat index.',
        hints: ['How many elements does one whole sample hold?', 'The strides are rows × cols, cols, and 1.'],
        gen: r => { const [R, C] = [r.int(2, 4), r.int(3, 5)], b = r.int(1, 3), y = r.int(1, R - 1), x = r.int(0, C - 1); return { prompt: `A tensor has shape (8, ${R}, ${C}). What is the flat element index of [${b}, ${y}, ${x}]?`, answer: `${b * R * C + y * C + x}`, wrong: { [`${b * R + y * C + x}`]: 'One sample holds rows × cols elements.', [`${(b * R * C + y * C + x) * 4}`]: 'That is a byte offset for 4-byte elements. The question asks for the element index.' }, explain: `${b} × ${R * C} + ${y} × ${C} + ${x} = ${b * R * C + y * C + x}.` } } },
      { kind: 'python', mode: 'write', transfer: true, skills: ['address.python'], prompt: 'Write `column(buf, features, k)`. It returns feature `k` of every sample as a list. Raise `ValueError` when the buffer length is not a multiple of `features`.', fn: 'column', pure: true,
        hints: ['Which index does sample 0 use? And sample 1?', 'features 4, k 2: indices 2, 6, 10.', 'Check `len(buf) % features` first.'],
        starter: 'def column(buf, features, k):\n    pass\n', solution: 'def column(buf, features, k):\n    if len(buf) % features:\n        raise ValueError("incomplete sample")\n    return [buf[i] for i in range(k, len(buf), features)]\n',
        faulty: ['def column(buf, features, k):\n    return buf[k::features]\n', 'def column(buf, features, k):\n    if len(buf) % features:\n        raise ValueError\n    return buf[k * features:(k + 1) * features]\n'],
        cases: r => [...[[4, 2], [3, 0], [5, 4], [2, 1]].map(([f, k]) => { const n = r.int(2, 4), b = r.ints(f * n, -9, 9); return { args: [b, f, k], expect: Array.from({ length: n }, (_, i) => b[i * f + k]) } }), { args: [[], 3, 1], expect: [] }, { args: [[1, 2, 3, 4, 5], 3, 0], raises: 'ValueError' }] },
    ], evidence: 'A column extractor with a shape check.',
  }),
]
