import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { launch, base, phone } from './browser.mjs'
import { transition, createSave, settle } from '../shared/life.ts'
import { biomes, day, rules as R, buildings } from '../shared/config.ts'
import { seedRandom, randomGenes } from '../shared/genes.ts'

const b = await launch()
try {
  await mkdir('test-results/table', { recursive: true })
  const p = await phone(b, 390, 844)
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  const now = Date.now()
  const home = createSave('household', 'Rowan', now - day * 6, () => 3 / biomes.length)
  const save = transition(
    transition(home, { type: 'choose', egg: 2 }, home.created),
    { type: 'hatch' },
    home.created + R.warm,
    seedRandom(273),
  )
  const first = save.pets[0]
  const rnd = seedRandom(852)
  for (let i = 0; i < R.memberCapacity - 1; i++) {
    save.pets.push({
      ...structuredClone(first),
      location: save.id,
      id: 'extra' + i,
      name: ['Lumi', 'Bramble', 'Pia', 'Sage', 'Clover'][i],
      genes: randomGenes(rnd),
      native: biomes[i],
      born: now - day * i,
    })
  }
  save.built = [...buildings]
  for (const p of save.pets) {
    p.updated = now
    p.meters = { ...R.initial }
  }
  save.membership = { source: 'preview', style: 'cedar', until: now + day }
  settle(save, now)
  await p.route('**/api/state', (r) => r.fulfill({ json: { save, now } }))
  const photo = async (key) => {
    await p.waitForTimeout(550)
    await p.screenshot({ path: 'test-results/table/house-' + key + '.png' })
  }
  await p.clock.setFixedTime(new Date(2026, 11, 23, 12))
  await p.goto(base + '/?view=camp')
  await p.waitForSelector('#options')
  await p.waitForTimeout(800)
  await photo('six')
  await p.tap('#focusView')
  await photo('near')
  await p.tap('#journal')
  assert.equal(await p.locator('[data-friend]').count(), 6)
  assert.equal(await p.locator('.lineup .specimen.empty').count(), 0)
  await photo('list')
  for (const width of [390, 320, 812]) {
    await p.setViewportSize({ width, height: width === 812 ? 375 : width === 320 ? 568 : 844 })
    await p.waitForTimeout(250)
    const result = await p.locator('.lineup').evaluate((el) => [el.clientWidth, el.scrollWidth])
    assert(result[1] <= result[0] + 1, String(result))
    await photo(String(width))
  }
  delete save.membership
  await p.setViewportSize({ width: 375, height: 740 })
  await p.reload()
  await p.tap('#journal')
  assert.equal(await p.locator('[data-friend]').count(), 6)
  assert.match(await p.innerText('#pages'), /Everyone stays/)
  await photo('after')
  assert.deepEqual(errors, [])
  console.log(
    'All six companions stay visible after expiry. Full journal checked on three screen sizes.',
  )
} finally {
  await b.close()
}
