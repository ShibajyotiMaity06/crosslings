// Record browser renders for the visual guide. Only fixture responses on this
// isolated page are substituted. Nothing is written to an account or Worker.
import { launch, phone, base } from '../tests/browser.mjs'
import { createSave, transition, weather, active, settle } from '../shared/life.ts'
import { day, biomes, rules, buildings } from '../shared/config.ts'
import { makeEggs } from '../shared/genetics.ts'
import { seedRandom } from '../shared/genes.ts'
import { mkdir } from 'node:fs/promises'
const extras = 'test-results/settlements'
await mkdir(extras, { recursive: true })
import assert from 'node:assert/strict'
const dir = 'docs/preview'
await mkdir(dir, { recursive: true })
const b = await launch()
const t = new Date('2026-12-22T12:00:00').getTime()
function testIsland(index, egg, seed) {
  const at = t - 5 * day - rules.warm
  let save
  for (let i = 0; i < 100; i++) {
    save = createSave('isle-' + index + '-' + i, index === 4 ? 'Rowan' : 'Maple', at, () => index / 8)
    if (weather(save, t) === (index === 1 ? 'Snowfall' : 'Clear')) break
  }
  save = transition(
    transition(save, { type: 'choose', egg }, at),
    { type: 'hatch' },
    at + rules.warm,
    seedRandom(seed),
  )
  active(save).updated = t
  save.stock = { berries: 8, wood: 14, stone: 9, shells: 3 }
  return save
}
try {
  const p = await phone(b, 1390, 858)
  await p.addInitScript(() => performance.setResourceTimingBufferSize(4096))
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.clock.setFixedTime(new Date(t))
  let save = null
  await p.route('**/api/state', (route) => route.fulfill({ json: { save, now: t } }))
  const capture = async (key) => {
    await p.waitForTimeout(900)
    await p.screenshot({ path: dir + '/' + key + '.jpg', type: 'jpeg', quality: 94 })
  }
  await p.goto(base + '/?view=camp')
  await p.waitForSelector('#play', { timeout: 30000 })
  await capture('start')
  await p.setViewportSize({ width: 1100, height: 800 })
  for (const [i, name] of biomes.entries()) {
    save = testIsland(i, [0, 1, 2, 0, 2, 1, 0, 2][i], 98 + i * 51)
    save.built = ['nest', 'pond', 'garden']
    await p.reload()
    await p.waitForSelector('#journal', { timeout: 24000 })
    await p.waitForTimeout(950)
    await capture(name.toLowerCase())
    await p.clock.setFixedTime(new Date('2026-12-22T22:00:00'))
    await p.reload()
    await p.waitForSelector('#journal', { timeout: 24000 })
    await p.waitForSelector('#arrival', { state: 'detached' })
    await p.waitForTimeout(1540)
    await p.screenshot({ path: extras + '/' + name + '-night.jpg', type: 'jpeg', quality: 94 })
    await p.clock.setFixedTime(new Date(t))
  }
  save = testIsland(0, 0, 92)
  save.built = [...buildings]
  const other = testIsland(4, 1, 190)
  makeEggs(save, other, t - 10 * 3600000, 'demo', seedRandom(90))
  settle(save, t)
  await p.clock.setFixedTime(new Date('2026-12-22T22:00:00'))
  await p.reload()
  await p.waitForSelector('#journal')
  await capture('night')
  await p.clock.setFixedTime(new Date(t))
  await p.setViewportSize({ width: 414, height: 884 })
  await p.click('#focusView')
  await capture('detail')
  assert.deepEqual(errors, [])
  console.log('Captured title, eight day and night pairs, family and close-up in ' + dir)
} finally {
  await b.close()
}
