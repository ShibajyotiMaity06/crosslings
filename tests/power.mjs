import { launch, base } from './browser.mjs'
import { batch } from './fixtures.mjs'
import assert from 'node:assert/strict'
assert.match(base, /^http:\/\/localhost:(5173|4173)$/)
const [player] = await batch(1)
const browser = await launch()
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
  })
  p.setDefaultTimeout(60000)
  const [name, value] = player.cookie.split('=')
  await p.context().addCookies([{ url: base, name, value, httpOnly: true }])
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    let drew = false
    window.framesDrawn = 0
    // Count screen refreshes with actual WebGL work, including offscreen passes only once.
    function loop() {
      if (drew) window.framesDrawn++
      drew = false
      requestAnimationFrame(loop)
    }
    requestAnimationFrame(loop)
    for (const gl of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const clear = gl.prototype.clear
      gl.prototype.clear = function (...args) {
        if (['world', 'range'].includes(this.canvas.id)) drew = true
        return clear.apply(this, args)
      }
    }
  })
  async function sample(label) {
    await p.waitForTimeout(650)
    const s = await p.evaluate(async () => {
      const c = document.querySelector('#range,#world')
      const t = performance.now(),
        start = window.framesDrawn
      await new Promise((resolve) => setTimeout(resolve, 2800))
      return {
        fps: Math.round((10000 * (window.framesDrawn - start)) / (performance.now() - t)) / 10,
        pixels: c.width * c.height,
        width: c.width,
        height: c.height,
      }
    })
    console.log(label, s)
    assert(s.fps > 0)
    return s
  }
  await p.goto(base + '/?view=camp')
  await p.waitForSelector('#options')
  await p.waitForSelector('#arrival', { state: 'detached' })
  const full = await sample('camp')
  await p.tap('#options')
  const menu = await sample('covered')
  assert(menu.fps <= 16)
  await p.tap('#powerSave')
  await p.tap('#dismiss')
  const low = await sample('camp saver')
  assert(low.pixels < 0.53 * full.pixels && low.fps <= 31)
  await p.setViewportSize({ width: 844, height: 390 })
  await p.waitForTimeout(800)
  const box = await p.locator('#world').boundingBox()
  assert(Math.abs(box.width - 844) < 2)
  await p.setViewportSize({ width: 390, height: 844 })
  await p.goto(base + '/')
  await p.waitForSelector('#wMenu')
  await p.waitForSelector('#arrival', { state: 'detached' })
  const reduced = await sample('trail saver')
  assert(reduced.fps <= 31)
  await p.tap('#wMenu')
  assert.equal(await p.locator('#powerSave').getAttribute('aria-pressed'), 'true')
  assert((await sample('covered')).fps <= 13)
  await p.tap('#powerSave')
  await p.tap('#dismiss')
  assert((await sample('trail')).pixels > 1.2 * reduced.pixels)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
