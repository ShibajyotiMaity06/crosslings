import { launch, phone, base } from './browser.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const b = await launch()
const output = 'test-results/hudcheck/' + (process.env.ENGINE || 'chrome') + '/'
await mkdir(output, { recursive: true })
try {
  const p = await phone(b, 320, 568)
  p.setDefaultTimeout(46000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(base + '/?trail=swamp')
  await p.waitForSelector('#climateControl')
  await p.waitForSelector('#arrival', { state: 'detached' })
  const sizes = [
    [320, 568],
    [390, 844],
    [568, 320],
    [740, 360],
    [844, 390],
    [768, 1024],
    [1280, 720],
  ]
  const examine = async (sel) => {
    const missed = await p.evaluate(
      (sel) =>
        Array.from(document.querySelectorAll(sel)).flatMap((b) => {
          const r = b.getBoundingClientRect()
          const target = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          return !r.width || !r.height
            ? []
            : !b.contains(target) ||
                r.x < 0 ||
                r.y < 0 ||
                r.right > innerWidth + 1 ||
                r.bottom > innerHeight + 1
              ? [b.id || b.dataset.lens]
              : []
        }),
      sel,
    )
    if (missed.length) errors.push(JSON.stringify([p.viewportSize(), missed]))
  }
  for (const [w, h] of sizes) {
    await p.setViewportSize({ width: w, height: h })
    await p.waitForTimeout(520)
    await examine('.wHud button,#stick')
    await p.screenshot({ path: output + w + '.jpg', quality: 90 })
    await p.tap('#lensStart')
    await p.waitForTimeout(250)
    await examine('#tripod button,#lensSetting')
    await p.tap('#exitPhoto')
    await p.tap('#wMenu')
    await p.tap('#bestTrail')
    await p.waitForTimeout(320)
    const fits = await p.locator('#dialog').evaluate((q) => q.scrollWidth <= q.clientWidth + 1)
    if (!fits) errors.push('Overflow ' + w)
    await p.tap('#dismiss')
    console.log(w, h, 'HUD, lens and race controls checked')
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
