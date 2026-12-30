import { useState } from 'preact/hooks'
import { LABS, type Candidate, type Lab } from '../content/labs.ts'
import { provider } from '../ai/provider.ts'
import { Checks, CodeBlock, Inline, Link, Md, Panel, Radio, useId } from './bits.tsx'
import { log, update, useStore } from './state.ts'
import { compare, parseArgs, showArg } from './task.tsx'
export function Labs() {
  const s = useStore()
  return <div><h1>Prompt Lab</h1><p class="lead">A small model writes what you ask for, not what you meant. Practise saying exactly what you need, then prove whether you got it.</p>
    <p>The replies here are <strong>pre-written</strong>. No model is running. The Rust in them is real: each version was compiled, and it runs in this page when you test it.</p>
    <ol class="plain labs">{LABS.map((l, i) => <li key={l.id}><Link to={`lab/${l.id}`} class="card"><strong>{i + 1}. {l.title}</strong><span>{['', 'You write most of the brief', 'Shorter checklist', 'Full checklist'][l.support]}. About {l.minutes} minutes.</span>{s.labs[l.id]?.done && <small>✓ Best score: {s.labs[l.id].score}%</small>}</Link></li>)}</ol></div>
}
type Tally = { spec: [number, number]; test: [number, number]; review: [number, number] }
function Pickone({ name, opts, onDone }: { name: string; opts: { t: string; ok?: boolean; why: string }[]; onDone: (firstTry: boolean) => void }) {
  const [v, set] = useState<number | null>(null), [n, setN] = useState(0), [msg, setMsg] = useState(''), done = msg === 'ok'
  return <div><Radio name={name} options={opts.map(o => o.t)} value={v} onPick={i => { set(i); if (!done) setMsg('') }} disabled={done} />{msg && !done && <p class="bad" role="status"><Inline text={msg} /></p>}{!done && <button disabled={v === null} onClick={() => { if (opts[v!].ok) { setMsg('ok'); onDone(n === 0) } else { setN(n + 1); setMsg(opts[v!].why) } }}>Check</button>}{done && <p class="ok" role="status">✓ Yes.</p>}</div>
}
export function LabView({ id }: { id: string }) {
  const lab = LABS.find(l => l.id === id), [step, setStep] = useState(0), [t, setT] = useState<Tally>({ spec: [0, 0], test: [0, 0], review: [0, 0] })
  if (!lab) return <div><h1>There is no such lab</h1><Link to="lab">Prompt Lab</Link></div>
  const add = (k: keyof Tally, got: number, of: number) => setT(t => ({ ...t, [k]: [t[k][0] + got, t[k][1] + of] }))
  const next = () => { setStep(step + 1); scrollTo(0, 0) }
  const last = 3 + lab.candidates.length, names = ['Find the gaps', 'Write the brief', ...lab.candidates.map((_, i) => `Review patch ${i + 1}`), 'Revise']
  return <div class="lab"><p class="where"><Link to="lab">Prompt Lab</Link></p><h1>{lab.title}</h1>
    {step < last && <><progress value={step} max={last} aria-label="Progress" /><h2>{names[step]}</h2></>}
    {step === 0 && <Gaps lab={lab} done={(g, o) => { add('spec', g, o); next() }} />}
    {step === 1 && <Brief lab={lab} done={(g, o) => { add('spec', g, o); next() }} />}
    {step > 1 && step < last - 1 && <Patch key={step} lab={lab} c={lab.candidates[step - 2]} done={(test, rev) => { if (test) add('test', ...test); add('review', ...rev); next() }} />}
    {step === last - 1 && <Revise lab={lab} done={ok => { add('spec', +ok, 1); next() }} />}
    {step >= last && <Score lab={lab} t={t} />}</div>
}
function Gaps({ lab, done }: { lab: Lab; done: (g: number, of: number) => void }) {
  const [v, set] = useState<number[]>([]), [shown, setShown] = useState(false), want = lab.missing.flatMap((m, i) => (m.ok ? [i] : []))
  return <div><blockquote>{lab.request}</blockquote><Md text={lab.context} /><CodeBlock code={{ lang: 'rust', src: lab.original }} /><p><strong>Which missing facts would change the code you get back?</strong>{lab.support > 1 && ` There are ${want.length}.`}</p>
    <Checks options={lab.missing.map(m => m.t)} value={v} onPick={set} disabled={shown} />
    {!shown ? <button class="primary" disabled={!v.length} onClick={() => setShown(true)}>Check</button> : <><ul role="status">{want.filter(i => !v.includes(i)).map(i => <li key={i} class="bad">Missed: {lab.missing[i].t}</li>)}{v.filter(i => !lab.missing[i].ok).map(i => <li key={i} class="bad">{lab.missing[i].t}: {lab.missing[i].why}</li>)}{v.length === want.length && v.every(i => lab.missing[i].ok) && <li class="ok">✓ You found every gap that matters.</li>}</ul>
      <button class="primary" onClick={() => done(Math.max(0, v.filter(i => lab.missing[i].ok).length - v.filter(i => !lab.missing[i].ok).length), want.length)}>Write the brief</button></>}</div>
}
function Brief({ lab, done }: { lab: Lab; done: (g: number, of: number) => void }) {
  const [pick, set] = useState<(number | null)[]>(lab.fields.map(() => null)), [files, setFiles] = useState<number[]>([]), [text, setText] = useState(''), [shown, setShown] = useState(false), id = useId('b')
  const f = lab.files, used = f ? files.reduce((n, i) => n + f.items[i].tokens, 0) : 0, over = !!f && used > f.budget
  const right = lab.fields.filter((x, i) => pick[i] !== null && x.options[pick[i]!].ok).length, need = f ? f.items.flatMap((x, i) => (x.ok ? [i] : [])) : [], filesOk = !f || (files.length === need.length && need.every(i => files.includes(i)))
  return <div>{f && <Panel title="Choose the context"><p>{used} of {f.budget} tokens used.{over && <strong class="bad"> Over budget.</strong>}</p><Checks options={f.items.map(x => `\`${x.name}\` (${x.tokens} tokens)`)} value={files} onPick={setFiles} disabled={shown} />{shown && f.items.map((x, i) => (files.includes(i) !== !!x.ok ? <p class="bad" key={i}><code>{x.name}</code>: {x.why}</p> : null))}</Panel>}
    {lab.fields.map((x, i) => <fieldset key={i}><legend>{lab.support > 1 ? `${x.label}. ` : ''}{x.ask}</legend><Radio name={`${id}${i}`} options={x.options.map(o => o.t)} value={pick[i]} disabled={shown} onPick={v => set(pick.map((p, k) => (k === i ? v : p)))} />{shown && !x.options[pick[i]!].ok && <p class="bad">{x.options[pick[i]!].why}</p>}</fieldset>)}
    <label for={id}><strong>Now write the brief in your own words.</strong> Short is good.</label><textarea id={id} rows={6} value={text} onInput={e => setText(e.currentTarget.value)} />
    <details open={shown}><summary>Check your wording</summary><p class="fine">The app does not mark this text. Tick what you can point to.</p>{lab.rubric.map(r => <label class="check" key={r}><input type="checkbox" /> <span>{r}</span></label>)}</details>
    {!shown ? <button class="primary" disabled={pick.includes(null) || over || (!!f && !files.length)} onClick={() => setShown(true)}>Check the brief</button> : <button class="primary" onClick={() => done(right + (f ? +filesOk : 0), lab.fields.length + (f ? 1 : 0))}>See what comes back</button>}</div>
}
function Patch({ lab, c, done }: { lab: Lab; c: Candidate; done: (test: [number, number] | null, review: [number, number]) => void }) {
  const [pred, setPred] = useState<boolean | null>(null), [raw, set] = useState(() => lab.example.map(showArg)), [runs, setRuns] = useState<{ in: string; got: string; want: string }[]>([]), [err, setErr] = useState(''), [verdict, setV] = useState<string | null>(null), pre = useId('c')
  const found = runs.some(r => r.got !== r.want)
  const run = async (e: Event) => {
    e.preventDefault(); const a = parseArgs(lab.params, raw); if (typeof a === 'string') return setErr(a); const bad = lab.contract(a); if (bad) return setErr(bad); setErr('')
    try { const r = await compare({ type: 'wasm', fn: c.fn, reference: lab.reference }, '', a); setRuns([{ in: lab.params.map((p, i) => `${p.name} = ${Array.isArray(a[i]) ? `[${showArg(a[i])}]` : a[i]}`).join(', '), ...r }, ...runs]) } catch (x) { setErr((x as Error).message) }
  }
  const judge = (v: string) => {
    setV(v); const ok = v === c.verdict
    if (!c.behaves) log({ task: `${lab.id}.${c.id}.test`, skills: ['prompt.test'], lang: 'prompt', mode: 'test', ok: found, help: 'none', source: 'lesson', seed: 0 }, found)
    log({ task: `${lab.id}.${c.id}.review`, skills: ['prompt.review'], lang: 'prompt', mode: 'debug', ok, help: 'none', source: 'lesson', seed: 0 }, ok)
  }
  return <div><p class="flag">{provider.name}. This is not a live model.</p><p>"{c.summary}{c.claim ? ` ${c.claim}` : ''}"</p><CodeBlock code={{ lang: 'rust', src: c.code }} />
    <h3>Before you run anything, what do you expect?</h3><Pickone name={pre + 'pred'} opts={c.predict} onDone={setPred} />
    {pred !== null && <><h3>Find an input that would prove it</h3><p class="fine">Both this patch and the original run as compiled Rust.</p><form onSubmit={run}>{lab.params.map((p, i) => <div class="row" key={p.name}><label for={pre + i}><code>{p.name}</code></label><input id={pre + i} class="answer wide" value={raw[i]} disabled={!!verdict} onInput={e => set(raw.map((r, k) => (k === i ? e.currentTarget.value : r)))} autocomplete="off" /></div>)}{err && <p class="bad" role="alert">{err}</p>}<button disabled={!!verdict}>Run both</button></form>
      {runs.length > 0 && <div class="scroll" tabIndex={0}><table class="cases"><thead><tr><th scope="col">Input</th><th scope="col">Original</th><th scope="col">Patch</th></tr></thead><tbody>{runs.map((r, i) => <tr key={i} class={r.got === r.want ? '' : 'x'}><td><code>{r.in}</code></td><td><code>{r.want}</code></td><td><code>{r.got}</code>{r.got !== r.want && ' differs'}</td></tr>)}</tbody></table></div>}
      <h3>Your decision</h3><div class="row"><button disabled={!runs.length || !!verdict} aria-pressed={verdict === 'accept'} onClick={() => judge('accept')}>Accept</button><button disabled={!runs.length || !!verdict} aria-pressed={verdict === 'reject'} onClick={() => judge('reject')}>Reject</button></div>
      {verdict && <div class={'result ' + (verdict === c.verdict ? 'good' : 'fail')} role="status"><p class="verdict"><strong>{verdict === c.verdict ? 'A sound decision' : `This one should be ${c.verdict}ed`}</strong></p><Md text={c.reason} />{!c.behaves && !found && <p>Your tests did not expose the fault, so this verdict was not backed by evidence.</p>}<button class="primary" onClick={() => done(c.behaves ? null : [+found, 1], [+pred + +(verdict === c.verdict), 2])}>Continue</button></div>}</>}</div>
}
function Revise({ lab, done }: { lab: Lab; done: (ok: boolean) => void }) { const [r, set] = useState<boolean | null>(null); return <div><p>One of the rejected patches needs another round. Which change to your brief is most likely to fix it?</p><Pickone name="revise" opts={lab.revise} onDone={set} />{r !== null && <button class="primary" onClick={() => done(r)}>See the result</button>}</div> }
function Score({ lab, t }: { lab: Lab; t: Tally }) {
  const pct = Math.round((100 * (t.spec[0] + t.test[0] + t.review[0])) / (t.spec[1] + t.test[1] + t.review[1])), [saved, set] = useState(false)
  if (!saved) { set(true); queueMicrotask(() => { const ok = t.spec[0] / t.spec[1] >= 0.8; log({ task: `${lab.id}.brief`, skills: ['prompt.spec'], lang: 'prompt', mode: 'write', ok, help: lab.support === 3 ? 'hint' : 'none', source: 'lesson', seed: 0 }, ok); update(s => ({ ...s, labs: { ...s.labs, [lab.id]: { done: Date.now(), score: Math.max(pct, s.labs[lab.id]?.score ?? 0) } } })) }) }
  return <div><h2>How it went</h2><table><tbody><tr><th scope="row">Requirements you pinned down</th><td>{t.spec.join(' of ')}</td></tr><tr><th scope="row">Faults your tests exposed</th><td>{t.test.join(' of ')}</td></tr><tr><th scope="row">Predictions and verdicts</th><td>{t.review.join(' of ')}</td></tr></tbody></table>
    <p>Only your structured choices and test results are scored. The length of your brief is not.</p><div class="row"><Link to="lab" class="button primary">All labs</Link><Link to="" class="button">Bench</Link></div></div>
}
