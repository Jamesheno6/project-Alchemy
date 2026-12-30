import type { ComponentChildren } from 'preact'
import { useMemo, useRef } from 'preact/hooks'
import { md } from '../engine/md.ts'
import type { Code, Lang } from '../engine/types.ts'
import type { Status } from '../engine/mastery.ts'
export const Md = ({ text, class: c = '' }: { text: string; class?: string }) => { const html = useMemo(() => md(text), [text]); return <div class={'md ' + c} dangerouslySetInnerHTML={{ __html: html }} /> }
export const Inline = ({ text }: { text: string }) => { const html = useMemo(() => md(text).replace(/^<p>|<\/p>$/g, ''), [text]); return <span dangerouslySetInnerHTML={{ __html: html }} /> }
export const CodeBlock = ({ code }: { code: Code }) => <pre data-lang={code.lang === 'text' ? '' : code.lang} tabIndex={0}><code>{code.src}</code></pre>
const TAG: Record<Lang, [string, string]> = { python: ['PY', 'Python'], rust: ['RS', 'Rust'], arm: ['A64', 'AArch64'], concept: ['IDEA', 'Concept'], prompt: ['AI', 'Prompt Lab'] }
export const langName = (l: Lang) => TAG[l][1]
export const LangTag = ({ lang }: { lang: Lang }) => <span class={`tag ${lang}`} title={TAG[lang][1]}><span aria-hidden="true">{TAG[lang][0]}</span><span class="sr">{TAG[lang][1]}</span></span>
export const STATUS: Record<Status | 'implied', [string, string]> = { unknown: ['○', 'Not tested'], gap: ['!', 'Needs work'], developing: ['◔', 'Developing'], provisional: ['◑', 'Shown twice'], confirmed: ['●', 'Confirmed later'], implied: ['◌', 'Covered by harder work'] }
export const StatusMark = ({ s }: { s: Status | 'implied' }) => <span class={`status ${s}`}><span aria-hidden="true">{STATUS[s][0]}</span> {STATUS[s][1]}</span>
export const Panel = ({ title, children, class: c = '' }: { title?: string; children: ComponentChildren; class?: string }) => <section class={'panel ' + c}>{title && <h2>{title}</h2>}{children}</section>
export const Link = ({ to, children, class: c }: { to: string; children: ComponentChildren; class?: string }) => <a href={'#/' + to} class={c}>{children}</a>
/** Arrow keys move between options, as in a native radio group. */
export function Radio({ name, options, value, onPick, disabled }: { name: string; options: string[]; value: number | null; onPick: (i: number) => void; disabled?: boolean }) {
  return <div class="opts" role="radiogroup" aria-label={name}>{options.map((o, i) => <label key={i} class={value === i ? 'on' : ''}><input type="radio" name={name} checked={value === i} disabled={disabled} onChange={() => onPick(i)} /><Inline text={o} /></label>)}</div>
}
export function Checks({ options, value, onPick, disabled }: { options: string[]; value: number[]; onPick: (v: number[]) => void; disabled?: boolean }) {
  return <div class="opts">{options.map((o, i) => <label key={i} class={value.includes(i) ? 'on' : ''}><input type="checkbox" checked={value.includes(i)} disabled={disabled} onChange={() => onPick(value.includes(i) ? value.filter(x => x !== i) : [...value, i])} /><Inline text={o} /></label>)}</div>
}
export function useId(p: string) { return useRef(p + Math.random().toString(36).slice(2, 8)).current }
export function download(name: string, data: BlobPart, type: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
