import type { Chapter, Lang, Planned, Skill } from '../engine/types.ts'
const NAME: Record<string, string> = { value: 'values and types', bounds: 'comparisons and bounds', loop: 'loops and accumulation', address: 'indexing and addresses', func: 'functions and contracts', dot: 'dot products' }
const L: Record<string, string> = { concept: 'the idea of', python: 'Python', rust: 'Rust', arm: 'AArch64' }
const s = (concept: string, lang: Lang, ...needs: string[]): Skill => ({ id: `${concept}.${lang}`, concept, lang, name: `${L[lang]} ${NAME[concept]}`, needs })
export const SKILLS: Skill[] = [
  s('value', 'concept'), s('value', 'python', 'value.concept'), s('value', 'rust', 'value.concept'), s('value', 'arm', 'value.concept'),
  s('bounds', 'concept', 'value.concept'), s('bounds', 'python', 'value.python', 'bounds.concept'), s('bounds', 'rust', 'value.rust', 'bounds.concept'), s('bounds', 'arm', 'value.arm', 'bounds.concept'),
  s('loop', 'concept', 'value.concept'), s('loop', 'python', 'value.python', 'loop.concept'), s('loop', 'rust', 'value.rust', 'loop.concept'), s('loop', 'arm', 'bounds.arm', 'loop.concept'),
  s('address', 'concept', 'value.concept'), s('address', 'python', 'loop.python', 'address.concept'), s('address', 'rust', 'loop.rust', 'address.concept'), s('address', 'arm', 'value.arm', 'address.concept'),
  s('func', 'concept', 'value.concept'), s('func', 'python', 'loop.python', 'func.concept'), s('func', 'rust', 'address.rust', 'func.concept'), s('func', 'arm', 'address.arm', 'loop.arm', 'func.concept'),
  s('dot', 'concept', 'value.concept'), s('dot', 'python', 'func.python', 'dot.concept'), s('dot', 'rust', 'func.rust', 'dot.concept'), s('dot', 'arm', 'address.arm', 'loop.arm', 'dot.concept'),
  { id: 'prompt.spec', concept: 'prompt', lang: 'prompt', name: 'writing a precise brief', needs: [] },
  { id: 'prompt.test', concept: 'prompt', lang: 'prompt', name: 'choosing tests that expose faults', needs: [] },
  { id: 'prompt.review', concept: 'prompt', lang: 'prompt', name: 'judging a patch and its claims', needs: ['prompt.test'] },
]
export const skillName = (id: string) => SKILLS.find(k => k.id === id)?.name ?? id

const c = (n: number, title: string, outcome: string, ...needs: number[]): Chapter => ({ n, title, outcome, needs })
export const CHAPTERS: Chapter[] = [
  c(1, 'Values become pixels', 'Predict and repair a pixel brightness adjustment'),
  c(2, 'Decisions and bounds', 'Clamp brightness correctly at both boundaries', 1),
  c(3, 'Repeat and accumulate', 'Sum a row of pixels and trace every iteration', 1, 2),
  c(4, 'From index to address', 'Locate a vertex component in memory and fix a stride bug', 3),
  c(5, 'Functions and contracts', 'Design and test a reusable vector operation', 3, 4),
  c(6, 'One operation, two worlds', 'Use the same kernel for a neuron and a lighting calculation', 4, 5),
  c(7, 'Numerical reasoning', 'Explain and fix a broken vector comparison', 6),
  c(8, 'Matrices and batches', 'Transform a mesh and compute a small dense layer', 6),
  c(9, 'Learning from error', 'Fit a line and diagnose a diverging update', 7),
  c(10, 'From weights to inference', 'Train a tiny classifier and verify Rust inference against Python', 8, 9),
  c(11, 'Seeing in 3D', 'Make a wireframe cube rotate and repair a camera bug', 7, 8),
  c(12, 'From triangles to pixels', 'Rasterise overlapping triangles and debug hidden surfaces', 11),
  c(13, 'Where time goes', 'Compare two vertex or tensor layouts using the same workload', 8),
  c(14, 'Reading optimised code', 'Explain a vectorised kernel and test a non-multiple length', 6, 13),
  c(15, 'CPU and GPU collaboration', 'Decide where a batch of transforms belongs and defend it with evidence', 13),
  c(16, 'Integration and verification', 'Deliver the two capstones and defend one performance decision', 10, 12, 14, 15),
]
const LANGS: Record<string, Lang> = { p: 'python', r: 'rust', a: 'arm', c: 'concept' }
const plan = (chapter: number, rows: string[]): Planned[] => rows.map((t, i) => ({ id: `c${String(chapter).padStart(2, '0')}.l${String(i + 1).padStart(2, '0')}`, chapter, lang: LANGS[t[0]], title: t.slice(2) }))
/** Designed, not written. The app labels these as planned and they never open. */
export const PLANNED: Planned[] = [
  ...plan(7, ['c Why 0.1 is not 0.1', 'p Compare with a tolerance', 'p Normalise, and the zero-length trap', 'r f32, f64 and NaN', 'r Relative and absolute error', 'a Float registers and fcmp', 'a A normalise kernel', 'p Repair a similarity search']),
  ...plan(8, ['c Shapes before numbers', 'p Matrix times vector', 'p Matrix times matrix', 'r Row-major storage', 'r Loop order and locality', 'a A 4 by 4 inner loop', 'p Transform a mesh', 'r A small dense layer']),
  ...plan(9, ['c What a loss measures', 'p Slopes by finite difference', 'p Gradients for a line', 'p Fit a line', 'p Learning rates that diverge', 'r Accumulate gradients safely', 'a Trace one weight update', 'p Fit a light direction']),
  ...plan(10, ['c Why a layer needs an activation', 'p Backpropagation by hand', 'p Check gradients numerically', 'p Split, train, overfit', 'p Export weights with a shape', 'r Load weights and infer', 'a The inner loop of inference', 'r Compare with the reference']),
  ...plan(11, ['c Object, world, view, clip', 'p Rotate a point', 'p Place a camera', 'p Perspective divide', 'r Clip before you divide', 'r Draw a line', 'a Transform one vertex', 'p Repair a mirrored camera']),
  ...plan(12, ['c Which side of an edge?', 'p Fill one triangle', 'p Barycentric weights', 'r A depth buffer', 'r Interpolate normals', 'a The edge function', 'r Shade a scene', 'p Find the hidden-surface bug']),
  ...plan(13, ['c Work per frame', 'p Profile before guessing', 'r Count allocations', 'r Benchmark honestly', 'c Caches and lines', 'r Arrays of structs, structs of arrays', 'a Read the load pattern', 'p A tensor layout decision']),
  ...plan(14, ['r From source to assembly', 'a Spot the scalar loop', 'a Four lanes at once', 'a Widening multiplies', 'a Reduce to one value', 'r Handle the tail', 'r When the compiler gives up', 'a Compare two kernels']),
  ...plan(15, ['c Many small workers', 'c What a dispatch costs', 'r Lay out a buffer', 'c Synchronise and wait', 'r Batch or not?', 'p Model a frame budget', 'c Where should inference run?', 'r Defend a placement']),
  ...plan(16, ['c Draw the interfaces', 'p Reference outputs', 'r Regression images', 'r Portable kernels', 'c Benchmark report', 'a Kernel study', 'p Review a patch set', 'r Final defence']),
]
