import { launch, base, phone, swipe } from './browser.mjs'
import { batch } from './fixtures.mjs'
import assert from 'node:assert/strict'
const group = await batch(2)
const b = await launch()
try {
  const pages = [await phone(b), await phone(b, 414, 896)]
  const [first, second] = pages
  for (let i = 0; i < 2; i++) {
    const p = pages[i]
    p.setDefaultTimeout(22000)
    const [name, value] = group[i].cookie.split('=')
    await p.context().addCookies([{ url: base, name, value, httpOnly: true }])
    p.on('pageerror', (e) => console.error(e))
  }
  await first.goto(base)
  await first.click('#bridge')
  await first.click('#inviteFriends')
  await first.waitForSelector('#qr[src]')
  const code = await first.locator('.code').innerText()
  assert.equal(code.length, 8)
  await second.goto(base + '/?join=' + code)
  await first.waitForSelector('[data-match=right]')
  await second.waitForSelector('[data-match=bottom]')
  await swipe(first, [255, 230], [388, 230])
  await second.waitForFunction(() =>
    document.querySelector('.seamTip')?.textContent.includes('Swipe in'),
  )
  await swipe(second, [120, 2], [120, 260])
  await first.waitForSelector('#go')
  console.log('Joined right-to-top via swipe')
  await first.click('#go')
  await first.waitForFunction(() => document.querySelector('#go')?.textContent.includes('Run home'))
  await second.waitForTimeout(1200)
  await second.screenshot({ path: 'test-results/visitor.png' })
  await second.click('#bridge')
  await second.click('[data-peer]')
  await second.click('[data-social=greet]')
  await second.waitForTimeout(500)
  await first.click('#bridge')
  await first.click('[data-peer]')
  await first.click('#trade')
  await first.click('#offer')
  await second.click('#accept')
  await first.waitForFunction(() => document.querySelector('#stock-wood').textContent === '2')
  console.log('Confirmed exchange')
  await second.click('#raise')
  await first.waitForSelector('#warning:not(:empty)')
  await second.waitForSelector('#connectEdges')
  await second.waitForTimeout(1200)
  await second.click('#bridge')
  await second.click('[data-peer]')
  await second.selectOption('#outfit', 'Flower crown')
  await second.waitForTimeout(1150)
  await second.screenshot({ path: 'test-results/guest.png' })
  const capture = second.waitForEvent('download')
  await second.click('#photo')
  const file = await capture
  console.log('Snapshot', file.suggestedFilename())
  assert.equal(await file.failure(), null)
  await second.click('#dismiss')
  await first.click('#connectEdges')
  await second.click('#connectEdges')
  await first.click('[data-match="right"]')
  await second.waitForFunction(() =>
    document.querySelector('.seamTip')?.textContent.includes('Swipe in'),
  )
  await second.click('[data-match="bottom"]')
  await first.waitForSelector('#go')
  await first.click('#mail')
  assert.match(await first.locator('.messages').innerText(), /souvenir/)
  console.log('Handoff, outfit, snapshot and guest return passed through UI')
} finally {
  await b.close()
}
