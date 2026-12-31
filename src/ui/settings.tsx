import { useMemo, useState } from 'preact/hooks'
import { FIRST } from '../engine/placement.ts'
import { freshSeed } from '../engine/rng.ts'
import { allDrafts, blank, conflicts, merge, parseBackup, saveDraft, type Backup, type Conflict } from '../engine/store.ts'
import { disabledProviders, provider } from '../ai/provider.ts'
import { coverage } from '../engine/coverage.ts'
import { TASKS, lessonById } from '../content/index.ts'
import { Panel, download, useId } from './bits.tsx'
import { downloadPython, useOffline } from './offline.ts'
import { get, go, update, useStore } from './state.ts'
const mb = (n: number) => (n / 1e6).toFixed(1) + ' MB'
const what = (id: string) => { const l = lessonById(id) ?? lessonById(id.split('.').slice(0, 2).join('.')); return l ? `${l.title}${TASKS.has(id) ? `, task ${id.split('.t')[1]}` : ''}` : id }
export function Settings() {
  const s = useStore(), off = useOffline(), id = useId('s'), p = s.prefs, cov = useMemo(coverage, [])
  const [msg, setMsg] = useState(''), [imp, setImp] = useState<{ b: Backup; c: Conflict[] } | null>(null), [keep, setKeep] = useState<'newer' | 'here' | 'there'>('newer'), [prog, setProg] = useState(''), [sure, setSure] = useState(false), [iv, setIv] = useState(p.intervals.join(', '))
  const pref = (x: Partial<typeof p>) => update(s => ({ ...s, prefs: { ...s.prefs, ...x } }))
  const save = async () => { const b: Backup = { app: 'project-alchemy', version: 1, exported: new Date().toISOString(), state: get(), drafts: await allDrafts() }; download(`project-alchemy-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(b, null, 1), 'application/json') }
  const open = async (f?: File) => { setMsg(''); setImp(null); if (!f) return; try { if (f.size > 20e6) throw new Error('This file is too large to be an export.'); const b = parseBackup(await f.text()); setImp({ b, c: conflicts({ state: get(), drafts: await allDrafts() }, b) }) } catch (e) { setMsg((e as Error).message) } }
  const apply = async () => { try { const r = merge({ state: get(), drafts: await allDrafts() }, imp!.b, keep); await Promise.all(Object.entries(r.drafts).map(([k, d]) => saveDraft(k, d.code, d.t))); update(() => r.state); setImp(null); setMsg('Imported. Attempts from both devices are now combined.') } catch { setMsg('Import did not finish. Check available storage before retrying.') } }
  return <div class="settings"><h1>Settings</h1>
    <Panel title="Sessions"><div class="row"><label for={id + 'm'}>Session length</label><select id={id + 'm'} value={p.minutes} onChange={e => pref({ minutes: +e.currentTarget.value })}>{[5, 10, 20].map(m => <option key={m} value={m}>{m} minutes</option>)}</select></div>
      <div class="row"><label for={id + 'i'}>Preferred examples</label><select id={id + 'i'} value={p.interest} onChange={e => pref({ interest: e.currentTarget.value as any })}><option value="ml">Machine learning</option><option value="gfx">3D graphics</option><option value="both">Both</option></select></div>
      <div class="row"><label for={id + 'g'}>Weekly goal</label><select id={id + 'g'} value={p.goal} onChange={e => pref({ goal: +e.currentTarget.value })}>{[1, 2, 3, 4, 5, 6, 7].map(m => <option key={m} value={m}>{m} day{m > 1 ? 's' : ''}</option>)}</select></div>
      <label class="check"><input type="checkbox" checked={p.streaks} onChange={e => pref({ streaks: e.currentTarget.checked })} /> <span>Show days in a row. Missing one never removes progress.</span></label>
      <div class="row"><label for={id + 'v'}>Review after (days)</label><input id={id + 'v'} class="answer" value={iv} onInput={e => setIv(e.currentTarget.value)} onBlur={() => { const n = iv.split(/[\s,]+/).filter(Boolean).map(Number); if (n.length && n.every((x, i) => Number.isInteger(x) && x > 0 && x <= 365 && (!i || x >= n[i - 1]))) { pref({ intervals: n }); setMsg('') } else { setIv(p.intervals.join(', ')); setMsg('Review days must be whole numbers in increasing order, such as 1, 3, 7, 14, 30.') } }} /></div>
      <div class="row"><label for={id + 't'}>Theme</label><select id={id + 't'} value={p.theme} onChange={e => pref({ theme: e.currentTarget.value as any })}><option value="auto">Match the device</option><option value="dark">Dark</option><option value="light">Light</option></select></div>
      <button onClick={() => { update(s => ({ ...s, diagnostic: { index: 0, queue: FIRST, seeds: Object.fromEntries(FIRST.map(f => [f, freshSeed()])) } })); go('diagnostic') }}>{s.diagnostic?.done ? 'Retake' : 'Take'} the skills check</button></Panel>
    {msg && <p class="note" role="status">{msg}</p>}
    <Panel title="Move your progress"><p>Guest work stays in this browser. Signed-in work syncs to your account. To move guest progress into an account, export it first, then sign in and import the file. Backups include code drafts. Keep them private.</p>
      <div class="row"><button onClick={() => void save()}>Export</button><label class="button file">Import<input type="file" accept="application/json,.json" onChange={e => { void open(e.currentTarget.files?.[0]); e.currentTarget.value = '' }} /></label></div>
      {imp && <div class="note"><p>This export was made on {imp.b.exported ? new Date(imp.b.exported).toLocaleString('en-AU') : 'an unknown date'}. It has {imp.b.state.evidence.length} attempts and {Object.keys(imp.b.drafts).length} drafts. Nothing has changed yet.</p>
        {imp.c.length ? <><p>{imp.c.length} item{imp.c.length > 1 ? 's differ' : ' differs'} from this device:</p><div class="scroll" tabIndex={0}><table><thead><tr><th scope="col">Item</th><th scope="col">Here</th><th scope="col">In the file</th></tr></thead><tbody>{imp.c.map(c => <tr key={c.what + c.id}><td>{c.what === 'draft' ? 'Code' : 'Lesson'}: {what(c.id)}</td><td>{c.here}</td><td>{c.there}</td></tr>)}</tbody></table></div>
          <div class="row"><label for={id + 'k'}>When code differs, keep</label><select id={id + 'k'} value={keep} onChange={e => setKeep(e.currentTarget.value as any)}><option value="newer">the newer one</option><option value="here">the one on this device</option><option value="there">the one in the file</option></select></div></> : <p>Nothing conflicts.</p>}
        <div class="row"><button class="primary" onClick={() => void apply()}>Combine</button><button onClick={() => setImp(null)}>Cancel</button></div></div>}</Panel>
    <Panel title="Offline"><p>{off.shell ? '✓ Lessons are ready offline.' : 'Lessons are saved for offline use after the first visit to an installed copy (not in development mode).'}</p><p>{off.python ? '✓ Python is downloaded.' : `Python is not downloaded${off.bytes ? ` (${mb(off.bytes)})` : ''}. It is fetched the first time a lesson needs it.`}</p>
      {off.shell && !off.python && <button disabled={prog.endsWith('…')} onClick={() => { setProg('Downloading…'); downloadPython((d, n) => setProg(d < n ? `Downloading, ${d} of ${n} files…` : 'Done.')).catch(e => setProg(`${e.message}. Try again.`)) }}>Download Python now</button>} <span role="status">{prog}</span></Panel>
    <Panel title="What really runs"><ul><li><strong>Python</strong> is real CPython, compiled to WebAssembly. It runs in a separate worker and is stopped after six seconds.</li><li><strong>Rust</strong> in lessons is a recorded result from a real compiler. Prompt Lab runs compiled Rust. Nothing compiles Rust on this device, so free-form Rust uses the workbook.</li><li><strong>AArch64</strong> runs in a teaching simulator that covers a small part of the instruction set. Its step count says nothing about speed.</li><li>Your own code is kept away from the page and the network as far as a browser worker allows. That lowers risk. It is not a security boundary, so only run code you have read.</li></ul></Panel>
    <Panel title="AI help"><p>In use: {provider.name}. The checks decide what is correct. A model never will.</p><ul>{disabledProviders.map(d => <li key={d.id}><strong>{d.name}</strong>: not built yet. {d.note}</li>)}</ul></Panel>
    <Panel title="What is finished"><p>{cov.lessons.playable} of {cov.lessons.total} lessons, {cov.tasks.total} tasks and {cov.promptLabs} Prompt Labs are playable.</p><ul>{cov.gaps.map(g => <li key={g}>{g}</li>)}</ul></Panel>
    <Panel title="Project Alchemy licences">
      <p>© 2026 Jamesheno6 and Project Alchemy contributors. The <a href="./licences/project/LICENSE.txt">MIT licence</a> covers the software, example code and downloadable workbooks.</p>
      <p>Lessons, questions and explanations use <a href="./licences/project/LICENSE-CONTENT.txt">CC BY-NC-SA 4.0</a>. You can share them noncommercially with credit. Mark changes and follow ShareAlike when sharing adaptations. <a href="./licences/CC-BY-NC-SA-4.0.txt">Full Creative Commons terms</a></p>
      <p><a href="./licences/project/TRADEMARKS.txt">Branding policy</a> · <a href="./licences/project/THIRD-PARTY-NOTICES.txt">Third-party notices</a> · <a href="https://github.com/Jamesheno6/project-Alchemy">Project repository</a></p>
    </Panel>
    <Panel title="Third-party software">
      <p><a href="./licences/packages.txt">JavaScript licences</a></p>
      <p>Pyodide 314.0.8 is distributed unchanged under the <a href="./licences/Pyodide.txt">Mozilla Public License 2.0</a>. Its <a href="https://github.com/pyodide/pyodide/tree/314.0.8">source code and build instructions</a> are available on GitHub. It includes <a href="./licences/CPython.txt">CPython 3.14.2 and its notices</a>.</p>
    </Panel>
    <Panel title="Start over"><p>This resets progress and attempts for the current profile, including synced progress if signed in. Saved code drafts are kept. Export first if you might want your progress back.</p>{sure ? <div class="row"><button class="danger" onClick={() => { update(() => ({ ...blank(), prefs: p })); setSure(false); go('') }}>Delete my progress</button><button onClick={() => setSure(false)}>Keep it</button></div> : <button onClick={() => setSure(true)}>Delete progress…</button>}</Panel></div>
}
