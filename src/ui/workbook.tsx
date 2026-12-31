import licence from '../../LICENSE?raw'
import { zip } from '../engine/zip.ts'
import { download } from './bits.tsx'
import { update, useStore } from './state.ts'
const raw = import.meta.glob(['../../rust/workbook/*/Cargo.toml', '../../rust/workbook/*/src/lib.rs', '../../rust/workbook/*/tests/check.rs'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const books: Record<string, Record<string, string>> = {}
for (const [p, text] of Object.entries(raw)) { const m = /workbook\/([^/]+)\/(.+)$/.exec(p)!; (books[m[1]] ??= {})[m[2]] = text }
export const workbooks = Object.keys(books).sort()
export function Workbook({ id }: { id: string }) {
  const s = useStore(), b = books[id], name = /description = "(.*)"/.exec(b['Cargo.toml'])![1], at = s.local[id]
  return <div class="book"><h3>{name}</h3><p class="fine"><code>{id}</code></p>
    <button onClick={() => download(id + '.zip', zip(Object.fromEntries(Object.entries({ ...b, LICENSE: licence }).map(([f, t]) => [`${id}/${f}`, t]))), 'application/zip')}>Download crate</button>
    <details><summary>View the starter and tests</summary><pre data-lang="rust" tabIndex={0}><code>{b['src/lib.rs']}</code></pre><pre data-lang="rust" tabIndex={0}><code>{b['tests/check.rs']}</code></pre><p>Unzip it, open a terminal in the folder, edit <code>src/lib.rs</code> and run <code>cargo test</code>.</p></details>
    <label class="check"><input type="checkbox" checked={!!at} onChange={e => { const on = e.currentTarget.checked; update(s => { const local = { ...s.local }; if (on) local[id] = Date.now(); else delete local[id]; return { ...s, local } }) }} /> <span>All tests passed on my computer <small>(self-reported)</small></span></label></div>
}
