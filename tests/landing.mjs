import { mkdir } from 'node:fs/promises'
import { launch, base } from './browser.mjs'
import assert from 'node:assert/strict'
const out = 'test-results/launch/' + (process.env.ENGINE || 'chrome') + '/'
await mkdir(out, { recursive: true })
const b = await launch()
try {
  const p = await b.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  })
  const errors = [],
    clips = [],
    calls = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('response', (r) => {
    if (!r.ok() && r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + r.url())
  })
  p.on('request', (r) => {
    const { origin, pathname } = new URL(r.url())
    if (origin !== base && origin !== 'null') errors.push('External request')
    if (pathname.endsWith('journey.mp4')) clips.push(r.url())
    if (pathname.startsWith('/api/')) calls.push(pathname)
  })
  await p.goto(base + '/about', { waitUntil: 'load' })
  await p.waitForSelector('#preview', { timeout: 12000 })
  await p.evaluate(async () => {
    const content = Array.from(document.images)
    for (const im of content) im.loading = 'eager'
    await Promise.all(content.map((im) => im.decode()))
    await document.fonts.ready
  })
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [768, 1024],
    [844, 390],
    [635, 325],
    [320, 568],
    [375, 667],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(180)
    const metrics = await p.evaluate(() => {
      const rect = (k) => document.querySelector(k).getBoundingClientRect()
      return [
        document.body.scrollWidth,
        rect('.hero').top - rect('header').bottom,
        rect('.folio').top - rect('.choices').bottom,
        rect('nav').left - rect('.logo').right,
      ]
    })
    console.log('Layout', width, metrics.map(Math.round))
    await p.screenshot({
      path: out + width + '.jpg',
      quality: 93,
      fullPage: [1440, 390].includes(width),
    })
    assert(metrics[0] <= width + 1 && metrics[1] >= -7 && metrics[2] > 0 && metrics[3] > 0)
  }
  const links = await p
    .locator('.coasts a')
    .evaluateAll((links) => links.map((a) => a.getAttribute('href')))
  assert.deepEqual(
    links,
    ['sky', 'mushroom', 'ocean', 'volcano', 'jungle', 'snow', 'desert', 'swamp'].map(
      (k) => '/?trail=' + k,
    ),
  )
  const n = p.locator('#next'),
    prev = p.locator('#previous')
  assert(await prev.isDisabled())
  await n.tap()
  await p.waitForTimeout(950)
  assert(await prev.isEnabled())
  await prev.tap()
  await p.waitForTimeout(850)
  assert(await prev.isDisabled())
  assert.equal(clips.length, 0)
  assert.equal(calls.length, 0)
  assert.equal(await p.locator('#reel').evaluate((v) => v.currentSrc), '')
  await p.tap('#preview')
  await p.waitForSelector('dialog[open]')
  const supported = await p.evaluate(() =>
    document.querySelector('video').canPlayType('video/mp4; codecs="avc1.64001f, mp4a.40.2"'),
  )
  if (supported) {
    await p.waitForFunction(() => document.querySelector('#reel').currentTime > 0.3, null, {
      timeout: 15000,
    })
    const state = await p.evaluate(() => {
      const v = document.querySelector('video')
      const state = [v.duration, v.videoWidth, v.videoHeight]
      v.currentTime = 11.3
      return state
    })
    console.log('Video state and media requests', state, clips.length)
    await p.waitForFunction(() => document.querySelector('video').currentTime >= 11.44)
    await p.screenshot({ path: out + 'reel.jpg', quality: 92 })
    // Windows WebKit may expose the presentation size here. Check the
    // encoded dimensions independently and validate actual rendered pixels.
    assert(state[1] >= 320 && Math.abs(state[1] / state[2] - 16 / 9) < 0.02)
    const colors = await p.evaluate(() => {
      const c = document.createElement('canvas')
      c.width = 64
      c.height = 36
      const ctx = c.getContext('2d')
      ctx.drawImage(document.querySelector('video'), 0, 0, 64, 36)
      const pix = ctx.getImageData(0, 0, 64, 36).data
      let high = 0,
        low = 255
      for (let i = 0; i < pix.length; i += 4) {
        high = Math.max(high, pix[i])
        low = Math.min(low, pix[i])
      }
      return high - low
    })
    assert(colors > 90, 'Decoded frame colour range ' + colors)
    assert(Math.abs(state[0] - 30) < 0.25)
    console.log('Local video seek and playback passed', state)
  } else {
    await p.waitForSelector('#direct:visible', { timeout: 8000 })
    console.log('No H.264/AAC in this browser, direct link fallback visible')
  }
  await p.tap('#stop')
  await p.waitForFunction(
    () => !document.querySelector('dialog').open && !document.querySelector('video').hasAttribute('src'),
  )
  await p.goto(base + '/about#support')
  await p.tap('#support .action')
  await p.waitForSelector('#play')
  assert.equal(new URL(p.url()).searchParams.get('support'), 'show')
  assert.deepEqual(errors, [])
  console.log('Gallery, no automatic video requests, support link and playback cleanup passed')
} finally {
  await b.close()
}
