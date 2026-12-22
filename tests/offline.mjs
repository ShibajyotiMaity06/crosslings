import { launch, phone } from './browser.mjs'
import assert from 'node:assert/strict'
const preview = process.env.BASE_URL || 'http://localhost:4173'
const b = await launch()
try {
  const p = await phone(b)
  await p.goto(preview + '/?view=camp')
  await p.waitForSelector('#play', { timeout: 25000 })
  await p.waitForFunction(() => !!navigator.serviceWorker.controller)
  const inspect = () =>
    p.evaluate(async () => {
      const cache = await caches.open('crosslings-reconnect-v1')
      return (await cache.keys()).map((r) => new URL(r.url).pathname).sort()
    })
  assert.deepEqual(await inspect(), ['/away.html', '/crosslings-192.png'])
  await p.click('#play')
  await p.fill('#playerName', 'Sunny')
  await p.click('#nameForm button')
  await p.waitForSelector('#saved')
  await p.click('#saved')
  await p.waitForSelector('[data-choice]')
  assert.deepEqual(await inspect(), ['/away.html', '/crosslings-192.png'])
  await p.context().setOffline(true)
  await p.reload()
  await p.getByRole('button', { name: 'Try again' }).waitFor()
  assert.ok(await p.evaluate(() => document.querySelector('img').naturalWidth === 192))
  await p.screenshot({ path: 'test-results/offline.png' })
  await p.context().setOffline(false)
  await p.waitForSelector('[data-choice]', { timeout: 25000 })
  console.log(
    'Offline reload stayed on the same island. Cache contains only the fallback page and icon.',
  )
} finally {
  await b.close()
}
