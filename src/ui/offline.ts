import { useEffect, useState } from 'preact/hooks'
import { python } from '../engine/python.ts'
interface Info { python: boolean; bytes: number; shell: boolean; waiting: boolean; cache: string; files: string[] }
let info: Info = { python: false, bytes: 0, shell: false, waiting: false, cache: '', files: [] }, reg: ServiceWorkerRegistration | undefined
const subs = new Set<() => void>(), set = (p: Partial<Info>) => { info = { ...info, ...p }; subs.forEach(f => f()) }
export function useOffline() { const [, n] = useState(0); useEffect(() => { const f = () => n(x => x + 1); subs.add(f); return () => { subs.delete(f) } }, []); return info }
export async function check() {
  if (!info.cache || !('caches' in window)) return
  const c = await caches.open(info.cache)
  const hits = await Promise.all(info.files.map(f => c.match(new URL(f, document.baseURI).href)))
  set({ python: hits.every(Boolean) })
}
/** Store everything Python needs. The page writes the cache itself, because on a first visit the service worker may not be in control yet. */
export async function downloadPython(progress: (done: number, of: number) => void = () => {}) {
  const c = await caches.open(info.cache); let done = 0
  for (const f of info.files) {
    const url = new URL(f, document.baseURI).href
    if (!(await c.match(url))) { const r = await fetch(url); if (!r.ok) throw new Error(`Could not download ${f}`); await c.put(url, r) }
    progress(++done, info.files.length)
  }
  await check()
  if (!info.python) throw new Error('This browser did not keep the files')
}
/** Python that loaded before the service worker took control has not been kept, so top the cache up. */
const topUp = () => { if (python.state === 'ready' && info.cache && !info.python) downloadPython().catch(() => {}) }
export const updateReady = () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); reg?.waiting?.postMessage('skip-waiting') }
async function start() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  reg = await navigator.serviceWorker.register('./sw.js')
  const seen = () => { if (reg!.waiting && navigator.serviceWorker.controller) set({ waiting: true }) }
  seen(); reg.addEventListener('updatefound', () => reg!.installing?.addEventListener('statechange', seen))
  await navigator.serviceWorker.ready
  const m = await fetch('./runtime.json').then(r => r.json())
  const cache = 'alchemy-py-' + encodeURIComponent(reg.scope) + ':' + m.pythonVersion
  set({ shell: true, bytes: m.pythonBytes, cache, files: m.files })
  await check()
  python.subscribe(topUp); topUp()
}
start().catch(() => {})
