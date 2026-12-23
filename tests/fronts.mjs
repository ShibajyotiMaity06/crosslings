// Title, recovery and hatchery layout at common portrait and landscape sizes.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { base, launch, phone } from './browser.mjs'
import { createSave } from '../shared/life.ts'
const out = 'test-results/fronts'
await mkdir(out, { recursive: true })
const b = await launch(),
  errors = []
try {
  const p = await phone(b, 1366, 768)
  p.setDefaultTimeout(60000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  let save
  await p.route('**/api/state', (r) => r.fulfill({ json: { save, now: Date.now() } }))
  async function inspect(id) {
    for (const [width, height] of [
      [1366, 768],
      [390, 844],
      [320, 568],
      [740, 360],
    ]) {
      await p.setViewportSize({ width, height })
      await p.evaluate(() => document.fonts.ready)
      await p.waitForTimeout(940)
      await p.screenshot({ path: out + '/' + id + '-' + width + '.png' })
      const clipped = await p.locator('#ui button, #ui a, #ui h1').evaluateAll((elements) =>
        elements
          .filter((e) => {
            const b = e.getBoundingClientRect()
            return (
              b.width > 0 &&
              (b.left < -2 || b.right > innerWidth + 2 || b.top < -2 || b.bottom > innerHeight + 2)
            )
          })
          .map((e) => e.id || e.textContent),
      )
      if (clipped.length) console.log('Review', id, width, clipped)
    }
  }
  for (const scene of (process.env.FRONT || 'wild,camp,eggs').split(',')) {
    if (scene === 'eggs') save = createSave('fictional', 'Trail', Date.now(), () => 0)
    await p.setViewportSize({ width: 1366, height: 768 })
    const wild = scene === 'wild'
    await p.goto(base + (wild ? '/' : '/?view=camp'))
    await p.waitForSelector(wild ? '#explore' : scene === 'eggs' ? '.clutch' : '#play')
    await inspect(scene)
    if (wild) {
      await p.click('#explore')
      await p.setViewportSize({ width: 390, height: 844 })
      await p.click('#wMap')
      await p.waitForSelector('#atlas img')
      await p.waitForTimeout(760)
      await p.screenshot({ path: out + '/map.png' })
    } else if (scene === 'camp') {
      await p.setViewportSize({ width: 390, height: 844 })
      await p.click('#play')
      await p.waitForSelector('#nameForm')
      await p.waitForTimeout(450)
      await p.screenshot({ path: out + '/create.png' })
    }
    assert.deepEqual(errors, [])
  }
} finally {
  await b.close()
}
