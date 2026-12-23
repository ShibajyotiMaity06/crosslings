import { base, phone, launch } from './browser.mjs'
import { batch } from './fixtures.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'
assert.match(base, /^http:\/\/localhost:(5173|4173)$/)
const [player] = await batch(1)
const b = await launch()
await mkdir('test-results/polish', { recursive: true })
try {
  const p = await phone(b, 390, 844)
  const errors = [],
    calls = []
  p.setDefaultTimeout(46000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    const url = new URL(r.url())
    if (url.pathname.startsWith('/api/') && r.method() === 'POST') calls.push(url.pathname)
  })
  const [name, value] = player.cookie.split('=')
  await p.context().addCookies([{ url: base, name, value, httpOnly: true }])
  // A local stand-in records payload metadata. Never open a real share sheet.
  await p.addInitScript(() => {
    window.shares = []
    Object.defineProperty(navigator, 'canShare', { value: (d) => d.files.length === 1 })
    Object.defineProperty(navigator, 'share', {
      value: async (d) => {
        const file = d.files[0]
        window.shares.push([Object.keys(d), file.name, file.type, file.size])
      },
    })
  })
  const shot = (label) => p.screenshot({ path: 'test-results/polish/' + label + '.jpg', quality: 91 })
  async function card(label) {
    await p.waitForSelector('#downloadShot[href]')
    await p.waitForTimeout(500)
    await shot(label)
    const old = await p.locator('#downloadShot').getAttribute('href')
    await p.tap('#shareShot')
    const share = await p.evaluate(() => window.shares[0])
    assert.deepEqual(share.slice(0, 3), [['files'], 'Crosslings.png', 'image/png'])
    assert(share[3] > 25000)
    await p.tap('#frameShot')
    await p.waitForFunction((old) => {
      const el = document.querySelector('#downloadShot')
      return el?.getAttribute('href') && el.getAttribute('href') !== old
    }, old)
    const dl = p.waitForEvent('download')
    await p.click('#downloadShot')
    const file = await dl
    const path = 'test-results/polish/' + label + '.png'
    await file.saveAs(path)
    const { channels } = await sharp(path).stats()
    assert(channels[0].stdev > 8, 'Expected real scenery')
    console.log(label, 'PNG saved, channel deviation', channels[0].stdev.toFixed(1))
    await p.tap('#dismiss')
  }
  await p.goto(base + '/?view=camp')
  await p.tap('#options')
  await p.tap('#islandShot')
  await card('camp-card')
  await p.tap('#options')
  await p.tap('#installGame')
  await p.waitForSelector('.howInstall')
  await shot('installation')
  await p.tap('#dismiss')
  await p.evaluate(() => {
    window.prompts = 0
    const e = new Event('beforeinstallprompt', { cancelable: true })
    Object.assign(e, {
      userChoice: Promise.resolve({ outcome: 'accepted' }),
      prompt: async () => window.prompts++,
    })
    window.dispatchEvent(e)
  })
  await p.tap('#options')
  await p.tap('#installGame')
  await p.waitForFunction(() => document.querySelector('#installGame').textContent.includes('requested'))
  assert.equal(await p.evaluate(() => window.prompts), 1)
  await p.goto(base + '/')
  await p.waitForSelector('#wMenu')
  await p.waitForSelector('#arrival', { state: 'detached' })
  await p.waitForTimeout(1200)
  await shot('trail-tips')
  await p.tap('#wMenu')
  await p.tap('#rangeShot')
  await card('range-card')
  await p.setViewportSize({ width: 844, height: 390 })
  await p.waitForTimeout(1300)
  await p.keyboard.press('p')
  await p.waitForSelector('#downloadShot[href]')
  await p.waitForTimeout(400)
  await shot('range-side')
  await p.tap('#dismiss')
  assert.deepEqual(calls, [])
  assert.deepEqual(errors, [])
  console.log(
    'Share metadata, local downloads, install prompt, instructions and 3D keyboard shortcut passed',
  )
} finally {
  await b.close()
}
