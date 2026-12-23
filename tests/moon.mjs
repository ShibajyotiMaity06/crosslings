// Development-only fixture. Exercise real Pixi assets in deliberately
// reordered network conditions without creating accounts or changing saves.
import { launch, phone, base } from './browser.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const b = await launch()
const errors = []
try {
  await mkdir('test-results/moon', { recursive: true })
  const p = await phone(b, 1072, 790)
  p.setDefaultTimeout(45000)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('**/moon-check', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"></body>',
    }),
  )
  let reveal
  const hold = new Promise((r) => {
    reveal = r
  })
  let blocked = 0
  await p.route('**/art/jungle-night.webp', async (r) => {
    blocked++
    await hold
    await r.continue()
  })
  await p.goto(base + '/moon-check')
  await p.evaluate(async () => {
    const { Scene } = await import('/src/scene.ts')
    const s = (window.camp = new Scene())
    await s.init(document.body)
    s.title = false
  })
  await p.waitForTimeout(370)
  assert.equal(blocked, 0, 'daylight loads no moonlight art')
  const started = p.waitForRequest('**/art/jungle-night.webp')
  await p.evaluate(() => {
    window.camp.dark = 1
  })
  await started
  assert.equal(await p.evaluate(() => window.camp.island.visible), true)
  const switchTo = async (name) => {
    await p.evaluate(async (b) => window.camp.setBiome(b), name)
    await p.waitForFunction(
      (b) =>
        window.camp.biome === b && window.camp.twilight.visible && window.camp.twilight.alpha > 0.999,
      name,
    )
  }
  const shot = (name) => p.screenshot({ path: 'test-results/moon/' + name + '.png' })
  await switchTo('Snow')
  await p.evaluate(() => {
    window.savedNight = window.camp.twilight.texture
  })
  const late = p.waitForResponse('**/art/jungle-night.webp')
  reveal()
  await late
  await p.waitForTimeout(320)
  assert.equal(
    await p.evaluate(() => window.savedNight === window.camp.twilight.texture),
    true,
    'late Jungle texture was ignored',
  )
  await shot('Snow')
  for (const b of ['Ocean', 'Desert', 'Mushroom', 'Swamp', 'Sky', 'Volcano', 'Jungle']) {
    await switchTo(b)
    await shot(b)
  }
  // Replace the asset resolver for this isolated page only. A failed
  // request must keep the daylight fallback visible and avoid a retry loop.
  const fallback = await p.evaluate(async () => {
    const source = performance
      .getEntriesByType('resource')
      .find((r) => /\/pixi(?:__js|[-.]js|_js)/.test(r.name))?.name
    if (!source) return null
    const { Assets } = await import(source)
    if (!Assets) return null
    const scene = window.camp
    scene.nightReady = false
    scene.nightRetry = 0
    let count = 0
    const old = Assets.load
    Assets.load = () => {
      count++
      return Promise.reject(new Error('offline texture fixture'))
    }
    await new Promise((resolve) => setTimeout(resolve, 400))
    Assets.load = old
    const state = { count, fallback: scene.island.visible && !scene.twilight.visible }
    scene.nightRetry = 0
    return state
  })
  assert.deepEqual(fallback, { count: 1, fallback: true })
  await p.waitForFunction(() => window.camp.twilight.alpha === 1)
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.evaluate(() => {
    window.camp.dark = 0
  })
  await p.waitForFunction(() => window.camp.island.visible && !window.camp.twilight.visible)
  assert.equal(await p.evaluate(() => window.camp.reduced), true)
  await p.evaluate(() => {
    window.camp.dark = 0.5
  })
  await p.waitForFunction(() => window.camp.twilight.alpha === 0.5)
  assert.equal(await p.evaluate(() => window.camp.island.visible), true)
  assert.deepEqual(errors, [])
  console.log(
    'Daylight, delayed travel, eight night scenes, missing texture, reduced motion and dusk passed',
  )
} finally {
  await b.close()
}
