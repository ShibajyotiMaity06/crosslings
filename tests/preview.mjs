// Browser-only fixtures for visual checks. No time override or test-only privileges in the Worker.
import { launch, base, phone } from './browser.mjs'
import { createSave, transition, active, settle } from '../shared/life.ts'
import { biomes, buildings, day, rules } from '../shared/config.ts'
import { makeEggs } from '../shared/genetics.ts'
import { seedRandom } from '../shared/genes.ts'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const b = await launch()
await mkdir('test-results/scenes', { recursive: true })
const t = Date.now()
const rng = seedRandom(204)
function baby(nick, i, num) {
  const initial = createSave(nick, nick, t - day * num - rules.warm, () => i / 8)
  const s = transition(
    transition(initial, { type: 'choose', egg: i % 3 }, initial.created),
    { type: 'hatch' },
    initial.created + rules.warm,
    rng,
  )
  active(s).updated = t
  return s
}
const game = baby('Misty', 1, 10),
  other = baby('Reed', 4, 12)
makeEggs(game, other, t - day, 'first', rng)
settle(game, t)
game.pets[1].meters = { ...rules.initial }
game.pets[1].updated = t
game.pets[1].hidden = false
makeEggs(game, other, t, 'second', rng)
game.stock = { berries: 7, wood: 4, stone: 8, shells: 3 }
const failures = []
try {
  const p = await phone(b)
  p.on('pageerror', (e) => failures.push(e.message))
  const shot = async (name) => {
    await p.waitForTimeout(470)
    await p.screenshot({ path: 'test-results/scenes/' + name + '.png' })
  }
  await p.route('**/api/state', (route) => route.fulfill({ json: { save: game, now: t } }))
  await p.goto(base + '/?view=camp')
  await p.waitForSelector('#journal', { timeout: 30000 })
  await shot('home')
  await p.touchscreen.tap(147, 434)
  await p.waitForSelector('#selectFriend')
  assert.equal(await p.locator('.detailHeader strong').innerText(), game.pets[1].name)
  await p.click('#dismiss')
  await p.click('#journal')
  await shot('journal')
  await p.locator('#journalTabs button').nth(1).click()
  await p.locator('.children button').first().click()
  await shot('family')
  await p.locator('#journalTabs button').nth(2).click()
  await shot('discoveries')
  await p.click('#dismiss')
  await p.setViewportSize({ width: 320, height: 568 })
  await shot('small')
  await p.setViewportSize({ width: 740, height: 360 })
  await shot('landscape')
  await p.setViewportSize({ width: 1100, height: 760 })
  const mod = await p.evaluate(
    () => performance.getEntriesByType('resource').find((r) => /\/src\/ui.ts/.test(r.name))?.name,
  )
  if (mod) {
    for (const [i, biome] of biomes.entries()) {
      await p.evaluate(
        async ({ name, mod }) => {
          const { scene } = await import(mod)
          await scene.setBiome(name)
        },
        { name: biome, mod },
      )
      await shot(biome)
    }
  } else {
    for (const biome of biomes) {
      game.biome = biome
      await p.reload()
      await p.waitForSelector('#journal')
      await shot(biome)
    }
  }
  await p.clock.setFixedTime(new Date('2026-12-22T23:30:00'))
  game.built = [...buildings]
  game.biome = 'Jungle'
  await p.reload()
  await p.waitForSelector('#journal')
  await shot('all-night')
  await p.setViewportSize({ width: 390, height: 844 })
  await shot('full-phone')
  assert.deepEqual(failures, [])
  console.log('All island views, family and journal rendered without page errors')
} finally {
  await b.close()
}
