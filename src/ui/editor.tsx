import { useEffect, useRef } from 'preact/hooks'
import { EditorState } from '@codemirror/state'
import { EditorView, drawSelection, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentLess, indentMore, redo, undo } from '@codemirror/commands'
import { HighlightStyle, StreamLanguage, bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language'
import { python } from '@codemirror/lang-python'
import { tags as t } from '@lezer/highlight'

const arm = StreamLanguage.define({
  startState: () => ({ start: true }),
  token(s, st: { start: boolean }) {
    if (s.sol()) st.start = true
    if (s.eatSpace()) return null
    if (s.match(/^(\/\/|;).*/)) return 'comment'
    if (s.match(/^[\w.$]+:/)) return 'labelName'
    if (st.start && s.match(/^[a-z][\w.]*/i)) { st.start = false; return 'keyword' }
    if (s.match(/^#?-?(0x[\da-f]+|\d+(\.\d+)?)/i)) return 'number'
    if (s.match(/^([xwsd]\d{1,2}|sp|[wx]zr)\b/i)) return 'variableName'
    s.next(); return null
  },
  languageData: { commentTokens: { line: '//' } },
})
const colours = syntaxHighlighting(HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword], color: 'var(--copper)' }, { tag: [t.number, t.string, t.bool], color: 'var(--teal)' }, { tag: t.comment, color: 'var(--dim)', fontStyle: 'italic' }, { tag: t.labelName, color: 'var(--teal)', fontWeight: '600' }, { tag: t.function(t.definition(t.variableName)), fontWeight: '600' },
]))
const KEYS: Record<string, string[]> = { python: ['(', ')', '[', ']', ':', '=', '+', '-', '*', '/', '<', '>', ',', '.', '_', '"'], arm: ['[', ']', '#', ',', ':', '!', '-', '.', 'x', 'w', '0', '1', '2', '3', '4'] }

export function Editor({ id, lang, value, onChange, onRun, label }: { id: string; lang: 'python' | 'arm'; value: string; onChange: (s: string) => void; onRun: () => void; label: string }) {
  const host = useRef<HTMLDivElement>(null), view = useRef<EditorView | undefined>(undefined)
  const cb = useRef({ onChange, onRun }); cb.current = { onChange, onRun }
  useEffect(() => {
    const v = view.current = new EditorView({
      parent: host.current!,
      state: EditorState.create({ doc: value, extensions: [
        lineNumbers(), history(), drawSelection(), indentOnInput(), bracketMatching(), highlightActiveLine(), colours, lang === 'python' ? python() : arm, indentUnit.of('    '), EditorState.tabSize.of(4),
        // Tab indents. Escape then Tab leaves the editor, so the keyboard is never trapped.
        keymap.of([{ key: 'Mod-Enter', run: () => { cb.current.onRun(); return true } }, { key: 'Tab', run: indentMore, shift: indentLess }, ...defaultKeymap, ...historyKeymap]),
        EditorView.contentAttributes.of({ 'aria-label': label, autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
        EditorView.updateListener.of(u => { if (u.docChanged) cb.current.onChange(u.state.doc.toString()) }),
      ] }),
    })
    return () => v.destroy()
  }, [id])
  useEffect(() => { const v = view.current; if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } }) }, [value])
  const act = (f: (v: EditorView) => void) => (e: Event) => { e.preventDefault(); f(view.current!); view.current!.focus() }
  const put = (s: string) => act(v => v.dispatch(v.state.replaceSelection(s)))
  return <div class="editor">
    <div ref={host} />
    <div class="punct" role="toolbar" aria-label="Insert symbols">
      <button type="button" onPointerDown={act(indentMore)} aria-label="Indent">⇥</button><button type="button" onPointerDown={act(indentLess)} aria-label="Remove indent">⇤</button>
      {KEYS[lang].map(k => <button type="button" key={k} onPointerDown={put(k)}>{k}</button>)}
      <button type="button" onPointerDown={act(undo)} aria-label="Undo">↶</button><button type="button" onPointerDown={act(redo)} aria-label="Redo">↷</button>
    </div>
    <p class="fine keys">Ctrl or ⌘ + Enter runs the checks. Escape, then Tab, leaves the editor.</p>
  </div>
}
