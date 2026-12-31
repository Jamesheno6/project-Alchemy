// The build fills in the file lists. The app shell is cached at install; Python only when it is first used or requested.
const scope = encodeURIComponent(self.registration.scope) + ':'
const APP = 'alchemy-app-' + scope + '__APP_V__', PY = 'alchemy-py-' + scope + '__PY_V__'
const appFiles = __APP__, pyFiles = __PY__
const url = f => new URL(f, self.registration.scope).href
const pySet = new Set(pyFiles.map(url))
// Reuse fingerprinted assets from the HTTP cache. Both entry URLs share one copy.
self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(APP)
  const files = ['./', ...appFiles.filter(f => f !== 'index.html')]
  await cache.addAll(files.map(f => new Request(url(f), { cache: f.startsWith('assets/') ? 'default' : 'reload' })))
})()))
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const key of await caches.keys()) {
    const ours = key.startsWith('alchemy-app-' + scope) || key.startsWith('alchemy-py-' + scope)
    if (ours && key !== APP && key !== PY) await caches.delete(key)
  }
  await self.clients.claim()
})()))
self.addEventListener('message', e => { if (e.data === 'skip-waiting') self.skipWaiting() })
self.addEventListener('fetch', e => {
  const r = e.request
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return
  e.respondWith((async () => {
    const path = r.url.split('?')[0]
    const key = path === url('index.html') ? url('./') : path
    const isPy = pySet.has(key)
    const cache = await caches.open(isPy ? PY : APP)
    const hit = await cache.match(key)
    if (hit) return hit
    const res = await fetch(r)
    if (isPy && res.ok) e.waitUntil(cache.put(key, res.clone()))
    return res
  })())
})
