// Cache static assets only. Room traffic and player messages never enter Cache Storage.
const name = 'wildstep-trail-v1'
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(name)
      .then((c) => c.addAll(['/', '/mark.svg', '/wildstep.webmanifest']))
      .then(() => self.skipWaiting()),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})
self.addEventListener('fetch', (event) => {
  const req = event.request,
    url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  const page = req.mode === 'navigate'
  if (!page && !/^\/(?:wild|step|assets)\//.test(url.pathname)) return
  event.respondWith(
    (async () => {
      const storage = await caches.open(name)
      const key = page ? '/' : req
      try {
        const response = await fetch(req)
        if (response.ok && response.status === 200)
          await storage.put(key, response.clone()).catch(() => {})
        return response
      } catch {
        return (
          (await storage.match(key)) ??
          new Response('Reconnect to finish loading the trail.', { status: 503 })
        )
      }
    })(),
  )
})
