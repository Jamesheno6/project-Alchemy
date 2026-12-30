// The build fills in the file lists. The app shell is cached at install; Python only when it is first used or requested.
const APP = 'alchemy-app-__APP_V__', PY = 'alchemy-py-__PY_V__'
const appFiles = __APP__, pyFiles = __PY__
const url = f => new URL(f, self.registration.scope).href
const pySet = new Set(pyFiles.map(url))
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(['./', ...appFiles].map(f => new Request(url(f), { cache: 'reload' }))))))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('alchemy-') && k !== APP && k !== PY).map(k => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('message', e => { if (e.data === 'skip-waiting') self.skipWaiting() })
self.addEventListener('fetch', e => {
  const r = e.request
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return
  e.respondWith((async () => {
    const key = r.mode === 'navigate' ? url('./') : r.url.split('?')[0]
    const isPy = pySet.has(key)
    const cache = await caches.open(isPy ? PY : APP)
    const hit = await cache.match(key)
    if (hit) return hit
    const res = await fetch(r)
    if (isPy && res.ok) e.waitUntil(cache.put(key, res.clone()))
    return res
  })())
})
