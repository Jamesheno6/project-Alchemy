import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { Rng, freshSeed } from '../engine/rng.ts'
import { gradeArm, gradeBytes, gradeChoice, gradeOrder, gradePredict, same, type Verdict } from '../engine/grade.ts'
import { gradePython, python, type PyVerdict } from '../engine/python.ts'
import { callWasm, fill, gradeRust, instance, type Recorded } from '../engine/rust.ts'
import { traceAsks } from '../engine/arm.ts'
import type { ArmTask, BreakerTask, BytesTask, ChoiceTask, OrderTask, PredictTask, PythonTask, RustTask, Task, TraceTask } from '../engine/types.ts'
import type { Help, Source } from '../engine/mastery.ts'
import { dropDraft, loadDraft, saveDraft } from '../engine/store.ts'
import { langOf } from '../engine/placement.ts'
import { tasksFor } from '../content/index.ts'
import recorded from '../content/rust-results.json'
import { Checks, CodeBlock, Md, Radio, useId } from './bits.tsx'
import { lazy, Suspense } from 'preact/compat'
import { MachineView, Stepper, film } from './machine.tsx'
import { log, draftError } from './state.ts'

const CodeEditor = lazy(() => import('./editor.tsx').then(m => ({ default: m.Editor })))
function Editor(props: Parameters<typeof import('./editor.tsx').Editor>[0]) {
  return <Suspense fallback={<p role="status">Opening editor…</p>}><CodeEditor {...props} /></Suspense>
}

const rec = recorded as unknown as Recorded

/** What each kind of check really ran. Shown beside every result. */
export const RUNNER: Record<Task['kind'], string> = {
  python: 'Ran in real Python in this browser', arm: 'Ran in the AArch64 teaching simulator', trace: 'Ran in the AArch64 teaching simulator', rust: `Recorded result from ${rec.rustc.split(' (')[0]}`,
  breaker: 'Ran both versions', predict: 'Answer check', choice: 'Answer check', order: 'Structured check: line order only, not run', bytes: 'Structured check',
}
/** counted = false means a slip such as a syntax error, which is feedback and not evidence. */
export type Submit = (v: Verdict, counted?: boolean) => void
interface P<T> { task: T; seed: number; submit: Submit; locked: boolean; plain?: boolean }

function Predict({ task, seed, submit, locked }: P<PredictTask>) {
  const i = useMemo(() => task.gen(new Rng(seed)), [task, seed]), [v, set] = useState(''), id = useId('a')
  return <form onSubmit={e => { e.preventDefault(); if (v.trim()) submit(gradePredict(i, v)) }}>
    <Md text={i.prompt ?? task.prompt} />{i.code && <CodeBlock code={i.code} />}
    <div class="row"><label for={id}>Your answer</label><input id={id} class="answer" value={v} onInput={e => set(e.currentTarget.value)} autocomplete="off" autocapitalize="off" spellcheck={false} disabled={locked} /><button class="primary" disabled={locked || !v.trim()}>Check</button></div>
  </form>
}
function Choice({ task, seed, submit, locked }: P<ChoiceTask>) {
  const i = useMemo(() => task.gen(new Rng(seed)), [task, seed]), [v, set] = useState<number[]>([]), name = useId('Options ')
  const o = i.options.map(x => x.t)
  return <form onSubmit={e => { e.preventDefault(); if (v.length) submit(gradeChoice(i, v)) }}>
    <Md text={i.prompt ?? task.prompt} />{i.code && <CodeBlock code={i.code} />}
    {task.multi ? <Checks options={o} value={v} onPick={set} disabled={locked} /> : <Radio name={name} options={o} value={v[0] ?? null} onPick={x => set([x])} disabled={locked} />}
    <button class="primary" disabled={locked || !v.length}>Check</button>
  </form>
}
function Order({ task, seed, submit, locked }: P<OrderTask>) {
  const pool = useMemo(() => new Rng(seed).shuffle([...task.orders[0], ...(task.distractors ?? [])]), [task, seed]), [got, set] = useState<string[]>([])
  const left = pool.filter(l => !got.includes(l))
  const move = (i: number, d: number) => { const g = [...got]; [g[i], g[i + d]] = [g[i + d], g[i]]; set(g) }
  return <div><Md text={task.prompt} />
    <p class="fine">Tap a line to add it. Use the arrows to move it.</p>
    <ol class="lines built" aria-label="Your program">{got.map((l, i) => <li key={l}><code>{l}</code><span class="tools"><button aria-label={`Move line ${i + 1} up`} disabled={locked || !i} onClick={() => move(i, -1)}>↑</button><button aria-label={`Move line ${i + 1} down`} disabled={locked || i === got.length - 1} onClick={() => move(i, 1)}>↓</button><button aria-label={`Remove line ${i + 1}`} disabled={locked} onClick={() => set(got.filter(x => x !== l))}>×</button></span></li>)}{!got.length && <li class="empty">Your program goes here.</li>}</ol>
    <ul class="lines pool" aria-label="Lines you can use">{left.map(l => <li key={l}><button disabled={locked} onClick={() => set([...got, l])}><code>{l}</code></button></li>)}</ul>
    <button class="primary" disabled={locked || got.length < 2} onClick={() => submit(gradeOrder(task, got))}>Check</button></div>
}
function Bytes({ task, seed, submit, locked }: P<BytesTask>) {
  const i = useMemo(() => task.gen(new Rng(seed)), [task, seed]), [v, set] = useState<number[]>([])
  return <div><Md text={i.prompt ?? task.prompt} />
    <div class="bytes" role="group" aria-label="Memory bytes">{Array.from({ length: i.size }, (_, k) => <button key={k} aria-pressed={v.includes(k)} aria-label={`Byte ${k}`} disabled={locked} onClick={() => set(v.includes(k) ? v.filter(x => x !== k) : [...v, k])}>{k}</button>)}</div>
    <div class="row"><button class="primary" disabled={locked || !v.length} onClick={() => submit(gradeBytes(i, v))}>Check</button><button disabled={locked || !v.length} onClick={() => set([])}>Clear</button></div></div>
}
function Trace({ task, seed, submit, locked, plain }: P<TraceTask>) {
  const setup = useMemo(() => task.gen(new Rng(seed)), [task, seed])
  const f = useMemo(() => film(task.src, setup), [setup]), asks = useMemo(() => traceAsks(task.src, setup, task.maxAsks), [setup])
  const [k, setK] = useState(0), [v, set] = useState(''), [miss, setMiss] = useState(0), [note, setNote] = useState(''), id = useId('t')
  const a = asks[k], box = useRef<HTMLInputElement>(null)
  const check = (e: Event) => {
    e.preventDefault(); if (!a || !v.trim()) return
    if (!same(v, a.answer)) { setMiss(miss + 1); setNote(`Not ${v}. Look at the registers this line reads.`); if (plain) submit({ ok: false, msg: '' }); return }
    set(''); setNote(`Yes, ${a.reg} is ${a.answer}.`)
    if (k + 1 < asks.length) { setK(k + 1); box.current?.focus() } else { setK(k + 1); submit(miss ? { ok: false, msg: `You reached the end with ${miss} correction${miss > 1 ? 's' : ''}. ${task.explain} Trace a fresh run without corrections to finish.` } : { ok: true, msg: task.explain }) }
  }
  return <div><Md text={task.prompt} />
    <MachineView src={task.src} film={f} at={a ? a.step : f.shots.length - 1} mask={a?.reg} />
    {a && <form class="row" onSubmit={check}><label for={id}>Line {a.line} has run. What is <code>{a.reg}</code>?</label><input ref={box} id={id} class="answer" inputMode="text" value={v} onInput={e => set(e.currentTarget.value)} autocomplete="off" disabled={locked} /><button class="primary" disabled={locked || !v.trim()}>Check</button></form>}
    <p class="fine" role="status">{a ? `Pause ${k + 1} of ${asks.length}. ` : ''}{note}</p></div>
}

/** Loads a saved draft once, then saves every change after a short pause. */
function useDraft(id: string, starter: string): [string | null, (s: string) => void, () => void] {
  const [v, set] = useState<string | null>(null), t = useRef<number | undefined>(undefined), last = useRef<string | null>(null)
  const flush = () => { clearTimeout(t.current); if (last.current !== null) { void saveDraft(id, last.current).catch(draftError); last.current = null } }
  useEffect(() => { let live = true; loadDraft(id).then(d => live && set(d ?? starter), () => live && set(starter)); addEventListener('pagehide', flush); return () => { live = false; removeEventListener('pagehide', flush); flush() } }, [id])
  return [v, s => { set(s); last.current = s; clearTimeout(t.current); t.current = window.setTimeout(flush, 300) }, () => { clearTimeout(t.current); last.current = null; void dropDraft(id).catch(draftError); set(starter) }]
}
export function usePython() { const [, s] = useState(0); useEffect(() => python.subscribe(() => s(n => n + 1)), []); return python }

function Warmup({ skills }: { skills: string[] }) {
  const t = useMemo(() => skills.flatMap(tasksFor).find(t => t.kind === 'choice' || t.kind === 'predict') as PredictTask | ChoiceTask | undefined, [])
  const [v, set] = useState<Verdict | null>(null), seed = useMemo(freshSeed, [])
  if (!t) return null
  const C: any = t.kind === 'choice' ? Choice : Predict
  return <details class="warm"><summary>Warm up while Python loads (not graded)</summary><C task={t} seed={seed} submit={set} locked={!!v?.ok} />{v && <Result v={v} />}</details>
}
function PyStatus({ skills }: { skills: string[] }) {
  const p = usePython()
  if (p.state === 'ready') return null
  if (p.state === 'failed') return <div class="note bad"><p>Python could not load. {navigator.onLine ? p.error : 'You are offline, and Python has not been downloaded to this device yet.'}</p><button onClick={() => void p.load()}>Try again</button><Warmup skills={skills} /></div>
  return <div class="note" role="status"><p>Loading Python (about 13 MB, the first time only). You can start typing.</p><Warmup skills={skills} /></div>
}
function Python({ task, seed, submit, locked, plain }: P<PythonTask>) {
  const [code, set, reset] = useDraft(task.id, task.starter), [busy, setBusy] = useState(false)
  useEffect(() => { void python.load() }, [])
  const run = async () => { if (busy || locked || code === null) return; setBusy(true); const v = await gradePython(task, code, task.cases(new Rng(seed))); setBusy(false); submit(v, !v.infra && !!v.rows) }
  return <div><Md text={task.prompt} /><PyStatus skills={task.skills} />
    {code === null ? <p>Opening your draft…</p> : <Editor id={task.id} lang="python" value={code} onChange={set} onRun={run} label="Python code" />}
    <div class="runbar"><button class="primary" onClick={run} disabled={busy || locked}>{busy ? 'Running…' : plain ? 'Submit' : 'Run checks'}</button>{busy && <button onClick={() => python.cancel()}>Stop</button>}<button class="quiet" onClick={reset} disabled={busy || locked}>Reset code</button></div></div>
}
function Arm({ task, seed, submit, locked, plain }: P<ArmTask>) {
  const [code, set, reset] = useDraft(task.id, task.starter), [step, setStep] = useState<{ src: string; setup: any } | null>(null)
  const cases = useMemo(() => task.cases(new Rng(seed)), [task, seed])
  const run = () => { if (locked || code === null) return; const v = gradeArm(task, code, cases); setStep(null); submit(v, !!v.rows) }
  const failing = () => cases.find(c => !gradeArm(task, code!, [c]).ok) ?? cases[0]
  return <div><Md text={task.prompt} />
    {code === null ? <p>Opening your draft…</p> : <Editor id={task.id} lang="arm" value={code} onChange={s => { set(s); setStep(null) }} onRun={run} label="AArch64 code" />}
    <div class="runbar"><button class="primary" onClick={run} disabled={locked}>{plain ? 'Submit' : 'Run checks'}</button><button onClick={() => setStep(step ? null : { src: code!, setup: failing() })}>{step ? 'Close trace' : 'Step through'}</button><button class="quiet" onClick={reset} disabled={locked}>Reset code</button></div>
    {step && <Stepper src={step.src} setup={step.setup} />}</div>
}
function Rust({ task, submit, locked, plain }: P<RustTask>) {
  const names = Object.keys(task.slots), [pick, set] = useState<Record<string, number>>(() => Object.fromEntries(names.map(n => [n, task.slots[n].start]))), pre = useId('s')
  return <div><Md text={task.prompt} />
    <pre data-lang="rust" tabIndex={0}><code>{fill(task, pick).split('\n').map((l, i) => { const raw = task.template.split('\n')[i], m = /\[\[(\w+)\]\]/.exec(raw); return <>{m ? <mark>{l}<span class="slot"> ◂ {names.indexOf(m[1]) + 1}</span></mark> : l}{'\n'}</> })}</code></pre>
    {names.map((n, i) => <div class="row slotrow" key={n}><label for={pre + n}>Edit {i + 1}</label><select id={pre + n} value={pick[n]} disabled={locked} onChange={e => set({ ...pick, [n]: +e.currentTarget.value })}>{task.slots[n].options.map((o, k) => <option key={k} value={k}>{o}</option>)}</select></div>)}
    <button class="primary" disabled={locked} onClick={() => submit(gradeRust(task, pick, rec))}>{plain ? 'Submit' : 'Compile and test'}</button>
    {!plain && <p class="fine">Every combination here was compiled and run with rustc when this lesson was written. You see that recorded result. Nothing is compiled on this device.</p>}</div>
}
export async function compare(run: BreakerTask['runner'], code: string, args: any[]): Promise<{ got: string; want: string }> {
  if (run.type === 'wasm') { const w = await instance(() => fetch(import.meta.env.BASE_URL + 'candidates.wasm').then(r => { if (!r.ok) throw new Error('The compiled Rust module could not be loaded.'); return r.arrayBuffer() })); return { got: callWasm(w, run.fn, args), want: callWasm(w, run.reference, args) } }
  const one = async (src: string) => { const r = await python.run({ code: src, fn: run.fn, cases: [{ args }] }); return r.results[0]?.actual ?? r.message }
  return { got: await one(code), want: await one(run.reference) }
}
export function parseArgs(params: BreakerTask['params'], raw: string[]): any[] | string {
  const out: any[] = []
  for (const [i, p] of params.entries()) {
    const s = raw[i].trim().replace(/−/g, '-').replace(/^\[|\]$/g, '').trim(), arr = p.type !== 'int'
    const parts = s ? s.split(/[\s,]+/).filter(Boolean) : []
    const n = parts.map(Number)
    if (n.some(x => !Number.isFinite(x) || (p.type !== 'float[]' && !Number.isInteger(x)))) return `${p.name} needs whole numbers${arr ? ' separated by commas' : ''}.`
    if (n.some(x => Math.abs(x) > 2147483647)) return `${p.name} must fit in an i32.`
    if (!arr && n.length !== 1) return `${p.name} needs one number.`
    out.push(arr ? n : n[0])
  }
  return out
}
export const showArg = (a: any) => (Array.isArray(a) ? a.join(', ') : String(a))
function Breaker({ task, submit, locked }: P<BreakerTask>) {
  const [raw, set] = useState(() => task.example.map(showArg)), [err, setErr] = useState(''), [busy, setBusy] = useState(false), pre = useId('p')
  const py = task.runner.type === 'python'
  useEffect(() => { if (py) void python.load() }, [])
  const run = async (e: Event) => {
    e.preventDefault(); const a = parseArgs(task.params, raw); if (typeof a === 'string') return setErr(a)
    const c = task.contract(a); if (c) return setErr(`That input is outside the contract. ${c}`)
    setErr(''); setBusy(true)
    try { const { got, want } = await compare(task.runner, task.code.src, a); const ok = got !== want, input = task.params.map((p, i) => `${p.name} = ${Array.isArray(a[i]) ? `[${showArg(a[i])}]` : a[i]}`).join(', '); submit({ ok, msg: ok ? task.explain : 'Both versions agree here, so this input proves nothing. Which region have you not tried?', rows: [{ ok, input, expected: want, actual: got }] }) }
    catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }
  return <form onSubmit={run}><Md text={task.prompt} /><CodeBlock code={task.code} />{py && <PyStatus skills={task.skills} />}
    {task.params.map((p, i) => <div class="row" key={p.name}><label for={pre + i}><code>{p.name}</code>{p.type !== 'int' && <small> (numbers separated by commas, or empty)</small>}</label><input id={pre + i} class="answer wide" value={raw[i]} disabled={locked} onInput={e => set(raw.map((r, k) => (k === i ? e.currentTarget.value : r)))} autocomplete="off" /></div>)}
    {err && <p class="bad" role="alert">{err}</p>}<button class="primary" disabled={locked || busy}>{busy ? 'Running…' : 'Try this input'}</button></form>
}
const VIEW: Record<Task['kind'], any> = { predict: Predict, choice: Choice, order: Order, bytes: Bytes, trace: Trace, python: Python, arm: Arm, rust: Rust, breaker: Breaker }

export function Result({ v, kind }: { v: Verdict; kind?: Task['kind'] }) {
  const p = v as PyVerdict, [all, setAll] = useState(false), rows = v.rows ?? []
  const shown = all ? rows : rows.slice(0, v.ok ? 3 : 2)
  return <div class={'result ' + (v.ok ? 'good' : 'fail')} role="status"><p class="verdict"><span aria-hidden="true">{v.ok ? '✓' : '✗'}</span> <strong>{v.ok ? 'Correct' : kind === 'trace' ? 'Traced, with corrections' : 'Not yet'}</strong></p><Md text={v.msg} />
    {rows.length > 0 && <div class="scroll" tabIndex={0}><table class="cases"><thead><tr><th scope="col">Result</th><th scope="col">Input</th><th scope="col">Expected</th><th scope="col">Got</th></tr></thead><tbody>{shown.map((r, i) => <tr key={i} class={r.ok ? '' : 'x'}><td>{kind === 'breaker' ? (r.ok ? 'differs' : 'agrees') : r.ok ? 'pass' : 'fail'}</td><td><code>{r.input}</code></td><td><code>{r.expected}</code></td><td><code>{r.actual}</code></td></tr>)}</tbody></table></div>}
    {rows.length > shown.length && <button class="quiet" onClick={() => setAll(true)}>Show all {rows.length} cases</button>}
    {p.stdout && <details><summary>Printed output</summary><pre>{p.stdout}</pre></details>}
    {kind && <p class="fine">{RUNNER[kind]}.{(kind === 'python' || kind === 'arm') && ' These tests ship with the app, so you can inspect them.'}</p>}</div>
}
export function solution(t: Task, seed: number): { text: string; code?: { lang: any; src: string } } {
  switch (t.kind) {
    case 'predict': { const i = t.gen(new Rng(seed)); return { text: `The answer is **${i.answer}**. ${i.explain}` } }
    case 'choice': { const i = t.gen(new Rng(seed)); return { text: `${i.options.filter(o => o.ok).map(o => o.t).join('\n\n')}\n\n${i.explain}` } }
    case 'bytes': { const i = t.gen(new Rng(seed)); return { text: `Bytes ${i.answer.join(', ')}. ${i.explain}` } }
    case 'trace': return { text: `${traceAsks(t.src, t.gen(new Rng(seed)), t.maxAsks).map(a => `Line ${a.line}: \`${a.reg}\` = ${a.answer}`).join('\n\n')}\n\n${t.explain}` }
    case 'order': return { text: 'One working order:', code: { lang: t.lang, src: t.orders[0].join('\n') } }
    case 'python': case 'arm': return { text: 'One correct version:', code: { lang: t.kind, src: t.solution } }
    case 'rust': { const p = rec.tasks[t.id], names = Object.keys(t.slots), k = Object.entries(p.runs).find(([, o]) => o.k === 'ran' && !o.panic && o.rows.every(r => r[1] === r[2]))![0].split(','); return { text: `One combination that works. ${t.explain}`, code: { lang: 'rust', src: fill(t, Object.fromEntries(names.map((n, i) => [n, +k[i]]))) } } }
    case 'breaker': return { text: t.explain }
  }
}
const GUESSABLE = new Set(['rust', 'choice', 'order', 'bytes'])
export interface RunnerProps { task: Task; source: Source; seed: number; help?: number; passed?: boolean; quiet?: boolean; onSeed?: (s: number) => void; onHelp?: (n: number) => void; onPass?: (help: Help) => void; onAnswer?: (ok: boolean | null, v?: Verdict) => void }

/** One task: attempt, feedback, hint ladder and, after a reveal, a fresh unaided attempt. */
export function TaskRunner({ task, source, seed, help = 0, passed, quiet, onSeed, onHelp, onPass, onAnswer }: RunnerProps) {
  const [v, setV] = useState<Verdict | null>(null), [n, setN] = useState(0), [tries, setTries] = useState(0), out = useRef<HTMLDivElement>(null)
  useEffect(() => { setV(null); setTries(0) }, [task.id])
  const top = task.hints.length, revealed = help > top
  const level: Help = revealed ? 'revealed' : help > 0 || (GUESSABLE.has(task.kind) && tries >= 3) ? 'hint' : 'none'
  const save = (ok: boolean | null, misc?: string) => log({ task: task.id, skills: task.skills, lang: langOf(task.skills), mode: task.mode, ok, help: level, source, seed, transfer: task.transfer, misc }, ok === true && !passed)
  const submit: Submit = (r, counted = true) => {
    // A failed download or a stopped run says nothing about the learner, so show it and let them try again.
    if (quiet && (r as { infra?: boolean }).infra) return setV(r)
    if (quiet) { if (counted || task.kind === 'python' || task.kind === 'arm') { save(r.ok, r.misc); onAnswer?.(r.ok, r) } return }
    setV(r); if (counted) { setTries(tries + 1); save(r.ok, r.misc) }
    if (r.ok && !revealed) onPass?.(level)
    setTimeout(() => out.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 60)
  }
  const fresh = async (clear: boolean) => { if (clear && (task.kind === 'python' || task.kind === 'arm')) await dropDraft(task.id); setV(null); setN(n + 1); onSeed?.(freshSeed()); onHelp?.(0) }
  const View = VIEW[task.kind], coded = task.kind === 'python' || task.kind === 'arm' || task.kind === 'rust' || task.kind === 'breaker' || task.kind === 'order'
  const locked = !!v?.ok || (task.kind === 'trace' && !!v)
  return <div class="task">
    <View key={`${task.id}-${n}-${coded ? '' : seed}`} task={task} seed={seed} submit={submit} locked={locked} plain={quiet} />
    <div ref={out}>{v && <Result v={v} kind={task.kind} />}
      {v?.ok && revealed && <div class="note"><p>You saw the worked solution, so this does not show mastery yet. Do it once more without help.</p><button class="primary" onClick={() => void fresh(true)}>Start a fresh attempt</button></div>}
      {v && !v.ok && !coded && <button onClick={() => void fresh(false)}>Try a fresh one</button>}</div>
    {!quiet && !v?.ok && <div class="hints">
      {task.hints.slice(0, help).map((h, i) => <div class="hint" key={i}><small>{['A question', 'The state', 'A partial step'][i] ?? 'Hint'}</small><Md text={h} /></div>)}
      {revealed && (s => <div class="hint"><small>Worked solution</small><Md text={s.text} />{s.code && <CodeBlock code={s.code} />}<button onClick={() => void fresh(true)}>Hide it and start a fresh attempt</button></div>)(solution(task, seed))}
      {!revealed && <button class="quiet" onClick={() => onHelp?.(help + 1)}>{help < top ? (help ? 'Next hint' : 'Give me a hint') : 'Show the worked solution'}</button>}</div>}
    {quiet && <button class="quiet" onClick={() => { save(null); onAnswer?.(null) }}>I don't know</button>}
  </div>
}
/** A task that keeps its own seed and hint level, for reviews and challenges. */
export function SoloTask(p: { task: Task; source: Source; onPass: (h: Help) => void }) {
  const [seed, setSeed] = useState(freshSeed), [help, setHelp] = useState(0)
  return <TaskRunner task={p.task} source={p.source} seed={seed} help={help} onSeed={setSeed} onHelp={setHelp} onPass={p.onPass} />
}
