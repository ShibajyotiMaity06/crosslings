import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { launch, base } from './browser.mjs'
import { biomes, range as R } from '../shared/config.ts'

const browser = await launch()
const folder = 'test-results/routes/' + (process.env.ENGINE || 'chrome') + '/'
await mkdir(folder, { recursive: true })
const trails = process.env.BIOMES ? process.env.BIOMES.split(',') : biomes
const log = []
try {
  const ctx = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1.5,
    serviceWorkers: 'block',
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(65000)
  p.on('pageerror', (e) => {
    log.push(e.message)
    console.log(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      console.log('Console error', p.url(), m.location(), m.text().slice(0, 180))
      log.push(m.text().slice(0, 180))
    }
  })
  p.on('requestfailed', (r) =>
    console.log('Unfinished request', p.url(), r.url().slice(0, 128), r.failure()?.errorText),
  )
  const requests = []
  p.on('request', (q) => {
    const u = new URL(q.url())
    if (u.pathname.startsWith('/api/')) requests.push(u.pathname)
  })
  async function picture(key) {
    await p.waitForTimeout(680)
    await p.screenshot({ path: folder + key + '.jpg', quality: 92 })
  }
  if (!process.env.NO_HOME) {
    await p.goto(base)
    await p.waitForSelector('#sightsee')
    await p.waitForSelector('#arrival', { state: 'detached' })
    await picture('title')
    await p.tap('#sightsee')
    assert.equal(await p.locator('[data-region]').count(), biomes.length)
    assert(!(await p.locator('#travelPrint').isVisible()))
    await picture('book')
    await p.tap('[data-region=' + trails[0] + ']')
  } else await p.goto(base + '/?trail=' + trails[0].toLowerCase())
  requests.length = 0
  for (const [i, trail] of trails.entries()) {
    if (i) {
      await p.tap('#chooseTrail')
      await p.tap('[data-region=' + trail + ']')
    }
    await p.waitForURL(base + '/?trail=' + trail.toLowerCase())
    await p.waitForSelector('#scenicTools')
    await p.waitForSelector('#arrival', { state: 'detached' })
    await p.waitForTimeout(1900)
    await picture(trail)
    let zone = await p.textContent('#wArea')
    const suggested = await p.textContent('#bearing')
    assert(suggested.includes(R.places[R.overlooks[trail].aim][0]))
    await p.tap('#lensStart')
    await p.tap('#captureLens')
    await p.waitForSelector('#downloadShot[href]')
    await p.tap('#pinShot:enabled')
    await p.waitForFunction(() => document.querySelector('#pinShot')?.textContent.includes('Kept'))
    await p.tap('#dismiss')
    await p.tap('#exitPhoto')
    await p.setViewportSize({ width: 844, height: 390 })
    await p.waitForTimeout(680)
    await picture(trail + '-wide')
    await p.tap('#climateControl')
    if (!i) await picture('weather')
    await p.tap('[data-dark="1"]')
    await p.tap('[data-weather="Breezy"]')
    await p.tap('#applyLight')
    await picture(trail + '-night')
    await p.evaluate(() => {
      const gl = document.querySelector('#range').getContext('webgl2')
      if (!gl || gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
        throw Error('Landscape WebGL error')
    })
    await p.tap('#wMap')
    assert.equal(
      await p.getAttribute('#atlas img', 'src'),
      '/wild/charts/' + trail.toLowerCase() + '.webp',
    )
    await p.tap('#dismiss')
    await p.setViewportSize({ width: 390, height: 844 })
    if (!i) {
      await p.tap('#wMenu')
      await p.tap('#otherTrails')
      await p.tap('[data-region=' + trail + ']')
      await p.waitForSelector('#dialog', { state: 'hidden' })
    }
    console.log(trail, zone, suggested)
  }
  await p.reload()
  await p.waitForSelector('#chooseTrail')
  await p.waitForSelector('#arrival', { state: 'detached' })
  await p.tap('#chooseTrail')
  await p.waitForSelector('#travelPrint:visible')
  assert.equal(await p.locator('.country em').count(), trails.length)
  assert.equal(await p.locator('.country img[src^="blob:"]').count(), trails.length)
  assert((await p.textContent('#travelPrint b')).includes(trails.length + ' / ' + biomes.length))
  await picture('trip')
  await p.tap('#travelPrint')
  await p.waitForSelector('#downloadShot[href]')
  await picture('stamps')
  await p.tap('#frameShot')
  await p.waitForSelector('#frameShot[aria-pressed=false]')
  await p.waitForSelector('#downloadShot[href]')
  const file = p.waitForEvent('download')
  await p.tap('#downloadShot')
  const destination = folder + 'postage.png'
  await (await file).saveAs(destination)
  const { width, height } = await sharp(destination).metadata()
  assert.equal(width, 1712)
  assert.equal(height, 1236)
  for (let i = 0; i < biomes.length; i++) {
    const crop = await sharp(destination)
      .extract({
        left: 120 + 394 * (i % 4),
        top: 270 + 478 * Math.floor(i / 4),
        width: 286,
        height: 300,
      })
      .toBuffer()
    const stats = await sharp(crop).stats()
    if (trails.length === biomes.length) assert(stats.channels[0].stdev > 6, 'Blank card ' + i)
  }
  console.log('Local collection', trails.length, 'of', biomes.length, 'downloaded', width, height)
  assert.deepEqual(log, [])
  assert.deepEqual(requests, [])
  console.log('Tested ' + trails.length + ' climates. No account or API access.')
} finally {
  await browser.close()
}
