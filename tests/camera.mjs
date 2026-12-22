import { launch, base, phone } from './browser.mjs'
import { createSave, transition } from '../shared/life.ts'
import { rules } from '../shared/config.ts'
import { seedRandom } from '../shared/genes.ts'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const p = await phone(b),
    fail = []
  const now = Date.now(),
    start = now - rules.warm
  const s = createSave('River', 'River', start, () => 0.02)
  const game = transition(
    transition(s, { type: 'choose', egg: 0 }, start),
    { type: 'hatch' },
    now,
    seedRandom(17),
  )
  game.built = ['nest', 'garden']
  p.on('pageerror', (e) => fail.push(e.message))
  await p.route('**/api/state', (r) => r.fulfill({ json: { save: game, now } }))
  await p.route('**/api/action', async (r) => {
    const { action } = r.request().postDataJSON()
    fail.push('Unintended action ' + action.type)
    await r.fulfill({ json: { save: game, now } })
  })
  await p.goto(base + '/?view=camp')
  await p.waitForSelector('#focusView', { timeout: 25000 })
  const button = p.locator('#focusView')
  const check = async (zoom) =>
    assert.equal(await button.getAttribute('aria-label'), zoom ? 'Show whole island' : 'Look closer')
  await p.waitForTimeout(550)
  await check(false)
  await button.tap()
  await check(true)
  await p.waitForTimeout(720)
  await p.screenshot({ path: 'test-results/camera-near.png' })
  await p.mouse.move(195, 430)
  await p.mouse.down()
  await p.mouse.move(70, 345, { steps: 7 })
  await p.mouse.up()
  await p.waitForTimeout(400)
  await p.screenshot({ path: 'test-results/camera-drag.png' })
  await button.tap()
  await check(false)
  await p.waitForTimeout(520)
  const cdp = await p.context().newCDPSession(p)
  async function touch(type, w) {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        w === 0
          ? []
          : [
              { x: 195 - w, y: 410, id: 1 },
              { x: 195 + w, y: 410, id: 2 },
            ],
    })
  }
  await touch('touchStart', 40)
  for (let i = 1; i <= 5; i++) await touch('touchMove', 40 + i * 12)
  await touch('touchEnd', 0)
  await p.waitForTimeout(620)
  await check(true)
  await p.screenshot({ path: 'test-results/camera-pinch.png' })
  await p.setViewportSize({ width: 830, height: 390 })
  await p.waitForTimeout(550)
  await check(false)
  await p.mouse.move(416, 201)
  await p.mouse.wheel(0, -240)
  await p.waitForTimeout(500)
  await check(true)
  await p.keyboard.press('Escape')
  await check(false)
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [440, 512],
    [500, 390],
    [620, 360],
    [750, 760],
    [768, 1024],
    [1024, 768],
    [1536, 864],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(400)
    const covered = await p.evaluate(() =>
      [...document.querySelectorAll('.hud button')]
        .filter((b) => {
          const { x, y, width, height } = b.getBoundingClientRect()
          return (
            width > 0 &&
            height > 0 &&
            !b.contains(document.elementFromPoint(x + width / 2, y + height / 2))
          )
        })
        .map((b) => b.id || b.dataset.stock),
    )
    if (covered.length) fail.push([width, height, covered])
  }
  assert.deepEqual(fail, [])
  console.log(
    'Mouse, pinch, pan and orientation passed. All visible controls reachable in ten viewports.',
  )
} finally {
  await b.close()
}
