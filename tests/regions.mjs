// Exercise the actual camp -> range -> camp navigation on both dev and bundled builds.
// The save lives only in the test browser. No account or server privileges are needed.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { createSave, transition } from '../shared/life.ts'
import { seedRandom } from '../shared/genes.ts'
import { biomes, rules } from '../shared/config.ts'
import { palettes } from '../src/wild/palette.ts'
import { launch, base } from './browser.mjs'

const out = 'test-results/regions/' + (process.env.ENGINE || 'chrome')
await mkdir(out, { recursive: true })
const b = await launch()
const errors = []
try {
  for (const [i, biome] of biomes.entries()) {
    const p = await b.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      serviceWorkers: 'block',
    })
    p.setDefaultTimeout(55000)
    p.on('pageerror', (e) => errors.push(String(e)))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const now = Date.now()
    const initial = createSave('fixture', 'Rowan', now - rules.warm, () => i / biomes.length)
    const choice = transition(initial, { type: 'choose', egg: i % 3 }, initial.created)
    const save = transition(choice, { type: 'hatch' }, now, seedRandom(100 + i))
    assert.equal(save.biome, biome)
    await p.route('**/api/state', (r) => r.fulfill({ json: { save, now } }))
    const night = Number(process.env.NIGHT || 0)
    await p.clock.setFixedTime(new Date(2026, 11, 23, night ? 22 : 12))
    await p.goto(base + '/?view=camp')
    await p.waitForSelector('#options')
    await p.waitForSelector('#arrival', { state: 'detached' })
    await p.click('#options')
    const resources = []
    p.on('response', (r) => {
      const path = new URL(r.url()).pathname
      if (!path.startsWith('/wild/')) return
      if (!r.ok()) errors.push(path + ' ' + r.status())
      resources.push(path)
    })
    const start = Date.now()
    await p.getByRole('link', { name: 'Explore in 3D' }).click()
    await p.waitForSelector('#wMap')
    await p.waitForSelector('#arrival', { state: 'detached' })
    const ready = Date.now() - start
    await p.evaluate(() => {
      const gl = document.querySelector('#range').getContext('webgl2')
      if (!gl || gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
        throw new Error('Range failed to draw')
    })
    const keys = palettes[biome]
    for (const key of [keys.rock, keys.soil, keys.shore, keys.wall, keys.turf]) {
      for (const suffix of ['', '-nr'])
        assert.ok(resources.includes('/wild/pbr/' + key + suffix + '.webp'), biome + ' ' + key)
    }
    assert.deepEqual(
      resources.filter((path) => path.startsWith('/wild/trees/')),
      ['/wild/trees/' + keys.species + '.webp'],
    )
    await p.screenshot({ path: out + '/' + biome + '.jpg', quality: 92 })
    await p.click('#wMap')
    const chart = p.locator('#atlas img')
    await chart.evaluate((el) => el.decode())
    assert.equal(await chart.getAttribute('src'), '/wild/charts/' + biome.toLowerCase() + '.webp')
    assert.deepEqual(await chart.evaluate((el) => [el.naturalWidth, el.naturalHeight]), [1280, 1280])
    assert.equal(await p.locator('#atlas button').count(), 12)
    await p.click('[data-site="4"]')
    await p.waitForSelector('[data-site="4"][aria-pressed="true"]')
    await p.screenshot({ path: out + '/' + biome + '-chart.jpg', quality: 92 })
    await p.click('#dismiss')
    await p.setViewportSize({ width: 844, height: 390 })
    await p.waitForTimeout(530)
    await p.screenshot({ path: out + '/' + biome + '-wide.jpg', quality: 92 })
    await p.click('#wMenu')
    await p.locator('.wLinks a[href="/?view=camp"]').click()
    await p.waitForSelector('#journal')
    await p.waitForSelector('#arrival', { state: 'detached' })
    assert.deepEqual(errors, [])
    console.log(
      biome,
      keys.species,
      ready + 'ms to enter the range, opened chart, rotated and returned to camp',
    )
    await p.close()
  }
} finally {
  await b.close()
}
