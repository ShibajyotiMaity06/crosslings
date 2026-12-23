import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const folder = 'test-results/showcase/' + (process.env.ENGINE || 'chrome') + '/'
await mkdir(folder, { recursive: true })
const b = await launch()
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 860 }, hasTouch: true, isMobile: true })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    if (r.url().startsWith('http')) errors.push('Nonlocal capture ' + r.url())
  })
  p.setDefaultTimeout(16000)
  await p.goto(pathToFileURL(resolve('test-results/Showcase.html')).href, {
    waitUntil: 'domcontentloaded',
    timeout: 32000,
  })
  await p.waitForLoadState('load')
  await p.waitForFunction(() => document.fonts.status === 'loaded')
  console.log('Gallery loaded', await p.title())
  await p.screenshot({ path: folder + 'opening.jpg', quality: 96 })
  const inspect = async (selector) =>
    p.locator(selector).evaluateAll((imgs) =>
      Promise.all(
        imgs.map(async (img) => {
          img.loading = 'eager'
          await img.decode()
          return img.naturalWidth
        }),
      ),
    )
  const locations = p.locator('nav button')
  assert.equal(await locations.count(), 8)
  for (const button of await locations.all()) {
    await button.click()
    const name = await button.textContent()
    assert.equal(await p.textContent('#place'), name)
    assert.equal(
      await p.getAttribute('#playRegion', 'href'),
      'http://localhost:5173/?trail=' + name.toLowerCase(),
    )
    for (const mode of await p.locator('#habitats .tabs button').all()) {
      await mode.click()
      assert((await inspect('#still'))[0] > 720)
    }
  }
  console.log('32 landscape and camp views, 8 local launch URLs')
  for (const [w, h] of [
    [1366, 860],
    [375, 812],
    [320, 568],
    [812, 375],
  ]) {
    await p.setViewportSize({ width: w, height: h })
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth))
    if (await p.locator('#divide').count()) {
      for (const choice of await p.locator('.compareModes button').all()) {
        await choice.click()
        const [a, b] = await inspect('#comparison img')
        assert.equal(a, b)
        assert(a > 1300)
      }
      await p.click('.compareModes button:first-child')
      await inspect('#comparison img')
      await p.locator('#compare').evaluate((e) => e.scrollIntoView())
      await p.waitForTimeout(200)
      const box = await p.locator('#divide').boundingBox()
      await p.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5)
      await p.mouse.down()
      await p.mouse.move(box.x + box.width * 0.29, box.y + box.height * 0.5, { steps: 5 })
      await p.mouse.up()
      let t = Number(await p.inputValue('#divide'))
      assert(t >= 22 && t <= 36)
      await p.locator('#divide').press('ArrowRight')
      assert.equal(Number(await p.inputValue('#divide')), t + 1)
      await p.screenshot({ path: folder + 'split' + w + '.jpg', quality: 96 })
      console.log('Comparisons, drag and keyboard', w, h)
    }
  }
  await inspect('.examples img')
  assert.equal(await p.locator('video').count(), 0)
  const films = await p.locator('a.film').all()
  assert.equal(films.length, 2)
  for (let i = 0; i < 2; i++) {
    const link = p.locator('a.film').first()
    const supported = await link.evaluate(
      (a) =>
        !!document
          .createElement('video')
          .canPlayType(a.href.endsWith('.webm') ? 'video/webm' : 'video/mp4'),
    )
    await link.click()
    const v = p.locator('video').nth(i)
    await v.waitFor()
    if (!supported) {
      console.log('Codec unavailable', i)
      continue
    }
    await p.waitForFunction((i) => document.querySelectorAll('video')[i].currentTime > 0.22, i)
    await v.evaluate((v) => {
      v.currentTime = 14
    })
    await p.waitForFunction((i) => document.querySelectorAll('video')[i].currentTime > 14.18, i)
    const duration = await v.evaluate((v) => {
      v.pause()
      return v.duration
    })
    assert(Math.abs(duration - [96, 30][i]) < 0.5)
    console.log('Video played', duration)
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
