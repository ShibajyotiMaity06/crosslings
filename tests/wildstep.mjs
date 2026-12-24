import { launch, base, phone } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
const errors = []
try {
  for (const mobile of [false, true]) {
    const p = mobile ? await phone(b) : await b.newPage({ viewport: { width: 1440, height: 870 } })
    p.setDefaultTimeout(70000)
    p.on('pageerror', (e) => {
      console.error(e)
      errors.push(e.message)
    })
    p.on('console', (s) => {
      if (s.type() === 'error') console.error(s.text().slice(-480))
    })
    await p.goto(base)
    await p.waitForSelector('#arrival', { state: 'detached' })
    const shot = async (name) => {
      await p.screenshot({ path: '.cache/' + (mobile ? 'm' : 'd') + name + '.jpg', quality: 92 })
      console.log(name)
    }
    const click = async (a) =>
      p
        .locator('[data-do="' + a + '"]')
        .first()
        .evaluate((b) => b.click())
    await shot('open')
    if (mobile) {
      await click('spawn-1')
      await click('pet-2')
      await p.waitForTimeout(1600)
      await shot('tundra')
    }
    await click('enter')
    await p.waitForSelector('#stick')
    await shot('game')
    await p.keyboard.down('w')
    await p.waitForTimeout(2600)
    await p.keyboard.up('w')
    await click('camp')
    await click('rest')
    await p.waitForSelector('#context [data-do="camp"]')
    await shot('sleep')
    await click('camp')
    await click('pack')
    await p.waitForFunction(() => document.querySelector('#context').textContent.includes('Packing'))
    await click('photo')
    await p.waitForSelector('[data-do="capture"]')
    await click('back')
    await click('social')
    await click('new-duo')
    await p.waitForSelector('code', { timeout: 20000 })
    console.log('joined')
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
