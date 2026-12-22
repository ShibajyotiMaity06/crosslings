// A continuous browser session with real regrowth timers. Uses a new local save.
import { base, launch, phone } from './browser.mjs'
import { batch } from './fixtures.mjs'
import { rules, resources, buildings } from '../shared/config.ts'
import { canBuild } from '../shared/life.ts'
import assert from 'node:assert/strict'
const [user] = await batch(1)
const browser = await launch()
try {
  const p = await phone(browser)
  p.setDefaultTimeout(23000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const [name, value] = user.cookie.split('=')
  await p.context().addCookies([{ url: base, name, value, httpOnly: true }])
  await p.goto(base + '/?view=camp')
  await p.waitForSelector('#profile')
  const started = Date.now()
  let current = (await user.call('state')).save
  const elapsed = () => Math.round((Date.now() - started) / 1000)
  console.log('Starting on', current.biome)
  const act = async (fn) => {
    const [response] = await Promise.all([
      p.waitForResponse((r) => r.url() === base + '/api/action'),
      fn(),
    ])
    const { save, error } = await response.json()
    assert.ok(response.ok(), error)
    current = save
    await p.waitForTimeout(430)
  }
  const spot = (x, y) => p.touchscreen.tap(195 + (390 * x) / 1080, 844 * 0.524 + (390 * y) / 1080)
  await act(() => p.tap('#feed'))
  await p.tap('#play')
  await act(() => spot(198, 60))
  let last = 0,
    rounds = 0
  while (elapsed() < 475) {
    if (current.built.length === buildings.length && elapsed() >= 300) break
    for (const k of resources) {
      if (current.regrow[k] > Date.now() - 170) continue
      const [x, y] = rules.spots[k]
      await act(() => spot(x, y - 20))
      assert.ok(current.regrow[k] > Date.now())
    }
    for (const k of buildings) {
      if (current.built.includes(k) || !canBuild(current, k)) continue
      await p.tap('#build')
      await act(() => p.tap('[data-plan=' + k + ']'))
      assert.ok(current.built.includes(k))
      console.log(elapsed() + 's', k, current.stock)
    }
    if (elapsed() - last > 45) {
      last = elapsed()
      rounds++
      await p.tap('#journal')
      await p.tap('#dismiss')
      if (rounds % 2 === 1) {
        await act(() => p.tap('#sleep'))
        await p.waitForTimeout(3900)
        await act(() => p.tap('#sleep'))
      } else {
        await p.tap('#play')
        await act(() => spot(rounds % 4 ? -211 : 211, 52))
      }
      if (rounds === 3) {
        await p.setViewportSize({ width: 844, height: 390 })
        await p.waitForTimeout(1200)
        await p.tap('#profile')
        await p.tap('#dismiss')
        await p.setViewportSize({ width: 390, height: 844 })
      }
    }
    await p.waitForTimeout(2200)
  }
  await p.reload()
  await p.waitForSelector('#journal')
  await p.waitForTimeout(1800)
  await p.screenshot({ path: 'test-results/town.png' })
  const { save } = await user.call('state')
  assert.deepEqual(new Set(save.built), new Set(buildings))
  assert.deepEqual(errors, [])
  console.log(
    'Completed all seven buildings in',
    elapsed(),
    'seconds. Reloaded',
    save.revision,
    'saved actions.',
  )
} finally {
  await browser.close()
}
