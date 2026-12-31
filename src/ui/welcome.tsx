import { useState } from 'preact/hooks'
import { PROBES } from '../content/diagnostic.ts'
import { freshSeed } from '../engine/rng.ts'
import { Radio } from './bits.tsx'
import { go, update, useStore } from './state.ts'

const FIRST = PROBES.map(p => p.task.id)
const MIN = [5, 10, 20], INT = ['ml', 'gfx', 'both'] as const
export function Welcome() {
  const [m, setM] = useState(1), [i, setI] = useState(2)
  const start = (skip: boolean) => { update(s => ({ ...s, prefs: { ...s.prefs, minutes: MIN[m], interest: INT[i] }, onboarded: skip, diagnostic: skip ? { index: 0, queue: [], seeds: {}, skipped: true } : s.diagnostic ?? { index: 0, queue: FIRST, seeds: Object.fromEntries(FIRST.map(f => [f, freshSeed()])) } })); go(skip ? '' : 'diagnostic') }
  const s = useStore(), resume = s.diagnostic && !s.diagnostic.done && s.diagnostic.index > 0
  return <div class="welcome"><h1>Project Alchemy</h1><p class="tagline">The Journey to Mastery</p>
    <p class="lead">Learn to compute one thing three ways: in Python to say what it is, in Rust to control the data, and in AArch64 to see what the processor does. The work leads to machine learning and 3D graphics.</p>
    <div class="ledger" aria-hidden="true"><div><b>Python</b><code>total += x * y</code></div><div><b>Rust</b><code>total += i64::from(*x) * i64::from(*y);</code></div><div><b>AArch64</b><code>smaddl x3, w4, w5, x3</code></div></div>
    <fieldset><legend>How long is a usual session?</legend><Radio name="minutes" options={['5 minutes', '10 minutes', '20 minutes']} value={m} onPick={setM} /></fieldset>
    <fieldset><legend>Which examples do you prefer?</legend><Radio name="interest" options={['Machine learning', '3D graphics', 'Both']} value={i} onPick={setI} /></fieldset>
    <div class="row"><button class="primary big" onClick={() => start(false)}>{resume ? 'Resume the skills check' : 'Check my skills'}</button><button onClick={() => start(true)}>Start from foundations</button></div>
    <p class="fine">The check is nine short questions, three per language, then up to six more. It is not timed, and you can stop and come back. No account is needed. Progress and drafts are stored in this browser.</p></div>
}
