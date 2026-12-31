import { useEffect, useState } from 'preact/hooks'
import { loadState, record, saveState, type State } from '../engine/store.ts'
import { CONTENT_VERSION } from '../engine/types.ts'
import type { Evidence } from '../engine/mastery.ts'

let state: State
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())
export const get = () => state
export let saveError = ''
export let draftWarning = ''
export function draftError() {
  draftWarning = 'Could not save your draft. Copy your code before leaving this exercise.'
  emit()
}
export async function boot() {
  state = await loadState()
  // Another tab may have saved newer work. Reload it when this one comes back.
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible') return
    const writes = pending
    await writes
    if (writes !== pending || saveError) return
    try {
      const fresh = await loadState()
      if (writes === pending && !saveError) { state = fresh; emit() }
    } catch { saveError = 'Could not refresh progress. Export your work before reloading.'; emit() }
  })
  void navigator.storage?.persist?.().catch(() => {})
}
let pending: Promise<unknown> = Promise.resolve()
export function update(f: (s: State) => State) {
  state = f(state)
  const snap = { ...state, content: CONTENT_VERSION }
  pending = pending.then(() => saveState(snap)).then(() => { if (saveError) { saveError = ''; emit() } }, e => { saveError = `Progress could not be saved: ${e.message}`; emit() })
  emit()
}
export function useStore(): State {
  const [, set] = useState(0)
  useEffect(() => { const f = () => set(n => n + 1); subs.add(f); return () => { subs.delete(f) } }, [])
  return state
}
export function log(e: Omit<Evidence, 'id' | 't'>, first = false) { update(s => record(s, { ...e, id: crypto.randomUUID(), t: Date.now() }, first)) }

export function useRoute(): string[] {
  const read = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(part => {
    try { return decodeURIComponent(part) } catch { return part }
  })
  const [r, set] = useState(read)
  useEffect(() => { const f = () => { set(read()); scrollTo(0, 0) }; addEventListener('hashchange', f); /* it may have changed before this ran */ set(read()); return () => removeEventListener('hashchange', f) }, [])
  return r
}
export const go = (path: string) => { location.hash = '#/' + path }
