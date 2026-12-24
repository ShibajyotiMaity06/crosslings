import { base, phone, launch } from './browser.mjs'
import assert from 'node:assert/strict'
const browser = await launch(),
  errors = []
try {
  const page = await phone(browser)
  page.setDefaultTimeout(65000)
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto(base)
  await page.waitForSelector('#arrival', { state: 'detached' })
  const click = (a) =>
    page
      .locator('[data-do="' + a + '"]')
      .first()
      .click()
  await click('spawn-5')
  await click('pet-1')
  await click('avatar-1')
  await click('enter')
  await click('run')
  await click('trails')
  await click('record')
  await page.keyboard.down('w')
  await page.waitForFunction(
    () => parseInt(document.querySelector('#info')?.textContent.split('·')[2]) > 16,
  )
  await page.keyboard.up('w')
  await page.keyboard.down('s')
  await page.waitForFunction(
    () => parseInt(document.querySelector('#info')?.textContent.split('·')[2]) < 5,
  )
  await page.keyboard.up('s')
  await click('trails')
  await click('finish')
  await click('ghost-0')
  await page.waitForFunction(() => document.querySelector('#info').textContent.includes('Ghost'))
  await page.waitForTimeout(750)
  await page.screenshot({ path: '.cache/ghost.jpg' })
  await click('trails')
  await click('cancel')
  const data = await page.evaluate(() => JSON.parse(localStorage.getItem('wildstep.save.1')))
  assert.equal(data.p.avatar, 1)
  assert.equal(data.p.animal, 1)
  assert.equal(data.routes.length, 1)
  assert.ok(data.prints.length > 10)
  assert.deepEqual(errors, [])
  console.log(
    'Recorded and replayed',
    Math.floor(data.routes[0].length),
    'm loop with',
    data.prints.length,
    'prints',
  )
} finally {
  await browser.close()
}
