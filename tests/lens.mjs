import { mkdir } from 'node:fs/promises'
import { launch, base, phone } from './browser.mjs'
import { range as R } from '../shared/config.ts'
import assert from 'node:assert/strict'
const out = 'test-results/routes/' + (process.env.ENGINE || 'chrome') + '/'
await mkdir(out, { recursive: true })
const browser = await launch()
const errors = [],
  requests = []
try {
  const p = await phone(browser, 390, 844)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200))
  })
  p.on('request', (q) => {
    if (new URL(q.url()).pathname.startsWith('/api/')) requests.push(q.url())
  })
  p.setDefaultTimeout(30000)
  const take = async (tag) => {
    await p.waitForTimeout(420)
    await p.screenshot({ path: out + tag + '.jpg', quality: 95 })
  }
  const buffer = () => p.locator('#range').evaluate((c) => [c.width, c.height])
  const ready = async () => {
    await p.waitForSelector('#lensStart', { timeout: 60000 })
    await p.waitForSelector('#arrival', { state: 'detached' })
    await p.waitForTimeout(725)
  }
  await p.goto(base + '/?trail=sky')
  await ready()
  const before = await buffer()
  await take('skybase')
  await p.tap('#lensStart')
  await p.waitForSelector('#tripod')
  assert(!(await p.locator('#wMenu').isVisible()))
  await take('lens')
  await p.tap('#ruleGrid')
  await p.tap('[data-lens=lens]')
  await p.tap('#moreLens')
  await p.tap('#moreLens')
  await p.tap('#moreLens')
  assert.match(await p.textContent('#lensValue'), /1\.15/)
  await p.tap('[data-lens=shift]')
  await p.locator('#lensSetting').evaluate((c) => {
    c.value = '0.22'
    c.dispatchEvent(new Event('input'))
  })
  await take('shift')
  await p.tap('#clearLens')
  assert(!(await p.locator('#captureLens').isVisible()))
  await take('composed')
  await p.tap('#showLens')
  await p.tap('#captureLens')
  await p.waitForSelector('#downloadShot[href]')
  await p.tap('#frameShot')
  await p.waitForSelector('#frameShot[aria-pressed=false]')
  await take('highres')
  const dimensions = await p.locator('#previewShot img').evaluate(async (i) => {
    await i.decode()
    return [i.naturalWidth, i.naturalHeight]
  })
  console.log('Buffer', before, 'photograph', dimensions, 'after', await buffer())
  assert(dimensions[0] > before[0] && dimensions[1] > before[1])
  assert(dimensions[0] * dimensions[1] <= R.photo.mobilePixels + 4000)
  await p.tap('#pinShot:enabled')
  await p.waitForFunction(() => document.querySelector('#pinShot')?.textContent.includes('Kept'))
  await p.tap('#dismiss')
  await p.tap('#showFox')
  assert.equal(await p.locator('#showFox').getAttribute('aria-pressed'), 'false')
  await p.setViewportSize({ width: 812, height: 375 })
  await take('wide')
  await p.tap('#clearLens')
  await take('empty')
  await p.tap('#showLens')
  await p.tap('#resetLens')
  await p.setViewportSize({ width: 320, height: 568 })
  await take('lens320')
  assert.equal(await p.locator('#showFox').getAttribute('aria-pressed'), 'true')
  await p.tap('#exitPhoto')
  await p.waitForSelector('#wMenu')
  await take('resume')
  await p.tap('#wMenu')
  await p.tap('#viewsBook')
  await p.waitForSelector('[data-vista="0"] img')
  await p.tap('#dismiss')
  await p.tap('#chooseTrail')
  await p.waitForSelector('[data-region="Sky"] em')
  await take('albums')
  await p.tap('[data-region="Desert"]')
  await ready()
  await p.tap('#wMenu')
  await p.tap('#viewsBook')
  await p.waitForSelector('[data-vista="0"]')
  assert.equal(await p.locator('[data-vista] img').count(), 0)
  await p.tap('#dismiss')
  await p.keyboard.press('c')
  await p.waitForSelector('#tripod')
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('Escape')
  await p.waitForSelector('#tripod', { state: 'detached' })
  await p.evaluate(() => {
    const gl = document.querySelector('#range').getContext('webgl2')
    if (!gl || gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('Photo renderer failed')
  })
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  console.log(
    'Touch and keyboard modes, high-resolution capture, camera reset and separate albums passed.',
  )
} finally {
  await browser.close()
}
