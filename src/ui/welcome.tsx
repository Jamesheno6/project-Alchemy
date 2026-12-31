import { useState } from 'preact/hooks'
import { PROBES } from '../content/diagnostic.ts'
import { freshSeed } from '../engine/rng.ts'
import { Radio } from './bits.tsx'
import { go, update, useStore } from './state.ts'

const FIRST = PROBES.map(p => p.task.id)
const MIN = [5, 10, 20], INT = ['ml', 'gfx', 'both'] as const
export function Welcome() {
  const s = useStore(), resume = s.diagnostic && !s.diagnostic.done && s.diagnostic.index > 0
  const [m, setM] = useState(MIN.includes(s.prefs.minutes) ? MIN.indexOf(s.prefs.minutes) : 1), [i, setI] = useState(INT.includes(s.prefs.interest) ? INT.indexOf(s.prefs.interest) : 2)
  const start = (skip: boolean) => { update(s => ({ ...s, prefs: { ...s.prefs, minutes: MIN[m], interest: INT[i] }, onboarded: skip, diagnostic: skip ? { index: 0, queue: [], seeds: {}, skipped: true } : s.diagnostic ?? { index: 0, queue: FIRST, seeds: Object.fromEntries(FIRST.map(f => [f, freshSeed()])) } })); go(skip ? '' : 'diagnostic') }
  return <div class="welcome">
    <section class="intro">
      <h1>One problem.<br/><span>Three languages.</span></h1>
      <p>Learn Python, Rust and AArch64 side by side. Follow the same calculation from a line of code to the processor.</p>
      <Wave />
    </section>
    <section class="setup">
      <h2>{resume ? 'Welcome back' : 'Set up your practice'}</h2>
      <fieldset><legend>Session length</legend><Radio name="minutes" options={['5 min', '10 min', '20 min']} value={m} onPick={setM} /></fieldset>
      <fieldset><legend>Examples</legend><Radio name="interest" options={['Machine learning', '3D graphics', 'Both']} value={i} onPick={setI} /></fieldset>
      <button class="primary big" onClick={() => start(false)}>{resume ? 'Resume the skills check' : 'Check my skills'}</button>
      <button class="from" onClick={() => start(true)}>Start from foundations</button>
      <p class="fine">The skills check takes 9 to 15 questions. You can pause anytime. Your work saves automatically.</p>
    </section>
  </div>
}

// A family of cubic curves illustrates how changing one parameter reshapes a surface.
export function Wave() {
  return <svg class="wave" aria-hidden="true" viewBox="0 0 550 260" fill="none">
    <defs><linearGradient id="spectrum" x1="0" x2="1" y1=".4" y2=".6">
      <stop stop-color="#13c6f5"/><stop offset=".44" stop-color="#0072f8"/><stop offset=".76" stop-color="#6340fa"/><stop offset="1" stop-color="#d083ff"/>
    </linearGradient></defs>
    <g transform="translate(0 36) scale(1 .65)" stroke="url(#spectrum)" stroke-width="1.25">
      {Array.from({ length: 61 }, (_, j) => {
        const t = j / 60
        return <path key={j} d={`M${4+48*t} ${143+28*t} C145 ${-173+770*t} 268 ${490-620*t} ${358+38*t} ${124-24*t} S510 ${75+155*t} ${545-18*t} ${110+37*t}`} />
      })}
    </g>
  </svg>
}
