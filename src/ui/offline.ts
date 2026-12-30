import { useEffect, useState } from 'preact/hooks'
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
/** Fetch everything Python needs through the service worker, so it is cached. */
export async function downloadPython(progress: (done: number, of: number) => void) {
  let done = 0
  for (const f of info.files) { const r = await fetch(new URL(f, document.baseURI).href); if (!r.ok) throw new Error(`Could not download ${f}`); await r.arrayBuffer(); progress(++done, info.files.length) }
  await check()
}
export const updateReady = () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); reg?.waiting?.postMessage('skip-waiting') }
async function start() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  reg = await navigator.serviceWorker.register('./sw.js')
  const seen = () => { if (reg!.waiting && navigator.serviceWorker.controller) set({ waiting: true }) }
  seen(); reg.addEventListener('updatefound', () => reg!.installing?.addEventListener('statechange', seen))
  await navigator.serviceWorker.ready; set({ shell: true })
  const m = await fetch('./runtime.json').then(r => r.json()); set({ bytes: m.pythonBytes, cache: m.pythonCache, files: m.files }); await check()
}
start().catch(() => {})
