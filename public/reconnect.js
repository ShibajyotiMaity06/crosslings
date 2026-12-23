// Offline artwork v2. Only the disconnected view and its local portrait are cached.
const name = 'crosslings-reconnect-v1'
const resources = ['/away.html', '/crosslings-192.png']
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(name)
      .then((cache) => cache.addAll(resources))
      .then(() => self.skipWaiting()),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter(
        (key) => key.startsWith('crosslings-reconnect-') && key !== name,
      )
      await Promise.all(old.map((key) => caches.delete(key)))
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(async () => {
        // The asset host redirects .html requests to extensionless paths. Navigation
        // requests use manual redirects, so supply the HTML as a fresh response.
        const offline = await (await caches.open(name)).match('/away.html')
        return new Response(offline?.body ?? 'You are offline. Connect and try again.', {
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
        })
      }),
    )
  } else if (url.pathname === '/crosslings-192.png') {
    event.respondWith(
      caches.open(name).then(async (cache) => (await cache.match('/crosslings-192.png')) || fetch(req)),
    )
  }
})
