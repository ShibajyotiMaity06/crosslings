import { base, phone, launch } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch(),
  errors = []
try {
  const page = await phone(b)
  page.on('pageerror', (e) => errors.push(e.message))
  const click = (a) =>
    page
      .locator('[data-do="' + a + '"]')
      .first()
      .click({ timeout: 45000 })
  page.setDefaultTimeout(45000)
  const ctx = page.context()
  await ctx.grantPermissions(['geolocation'], { origin: base })
  await ctx.setGeolocation({ latitude: 40, longitude: -74, accuracy: 4 })
  await page.addInitScript(() => {
    let clock = Date.now.bind(Date)
    window.jump = 0
    Date.now = () => clock() + window.jump
  })
  await page.goto(base)
  await page.waitForSelector('#arrival', { state: 'detached' })
  await click('enter')
  await click('gps')
  await click('on')
  await page.waitForFunction(() => document.querySelector('#info')?.textContent.includes('GPS'))
  await page.waitForTimeout(1500)
  await ctx.setGeolocation({ latitude: 40.000035, longitude: -74, accuracy: 4 })
  await page.waitForFunction(() =>
    ['walking', 'running'].includes(document.querySelector('#state').textContent),
  )
  await page.waitForTimeout(2100)
  await click('gps')
  await click('off')
  console.log('GPS updates observed')
  await page.waitForFunction(() => document.querySelector('#state')?.textContent === 'idle')
  await page.evaluate(() => (window.jump += 41000))
  await click('monster')
  await click('summon')
  await page.waitForSelector('#battle')
  await page.waitForTimeout(2400)
  await page.screenshot({ path: '.cache/hunter.jpg' })
  for (let i = 0; i < 30; i++) {
    if (!(await page.locator('#battle').count())) break
    await page.keyboard.press('2')
    await page.waitForTimeout(380)
  }
  await page.waitForSelector('#battle', { state: 'detached' })
  await page.waitForTimeout(1800)
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('wildstep.save.1')))
  assert.ok(save.p.distance > 0)
  console.log('Solo hunt outcome', save.p.won, save.p.hp, save.p.next)
  await click('camp')
  await click('rest')
  await page.waitForTimeout(2100)
  await click('camp')
  await click('pack')
  await page.evaluate(() => (window.jump += 61000))
  await page.waitForFunction(() => document.querySelector('#state').textContent === 'idle')
  await click('photo')
  const download = page.waitForEvent('download')
  await click('capture')
  const file = await download
  await file.saveAs('.cache/snapshot.png')
  assert.equal(await file.failure(), null)
  assert.deepEqual(errors, [])
  console.log('Packed and downloaded a real snapshot')
} finally {
  await b.close()
}
