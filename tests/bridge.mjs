import { launch, base, phone, swipe } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const first = await phone(b)
  const second = await phone(b, 740, 360)
  await first.goto(base + '/?lab=bridge')
  await first.waitForFunction(() => document.querySelector('#prompt')?.textContent === 'Invite a friend')
  assert.match(await first.locator('#invite img').getAttribute('src'), /^data:image\/png/)
  await second.goto(first.url())
  await first.locator('[data-edge=right]').waitFor({ state: 'visible' })
  await swipe(first, [210, 280], [388, 280])
  await second.waitForFunction(() =>
    document.querySelector('#prompt')?.textContent?.includes('Swipe in'),
  )
  await swipe(second, [260, 2], [260, 130])
  await first.locator('#cross').waitFor({ state: 'visible' })
  const times = []
  for (let n = 1; n <= 20; n++) {
    const sender = n % 2 ? first : second
    const receiver = n % 2 ? second : first
    const start = Date.now()
    await sender.locator('#cross').click()
    await receiver.waitForFunction(
      (n) => document.querySelector('#count')?.textContent === n + ' crossings',
      n,
    )
    await receiver.locator('#cross').waitFor({ state: 'visible' })
    assert.equal(await sender.locator('#cross').isVisible(), false)
    times.push(Date.now() - start)
    if (n % 5 === 0) console.log(n, 'consecutive crossings')
  }
  await first.locator('#lift').click()
  await second.waitForFunction(() => document.querySelector('#prompt')?.textContent?.includes('breaks'))
  await first.locator('#lift').click()
  await second.waitForFunction(() => document.querySelector('#prompt')?.textContent?.includes('Waiting'))
  await second.locator('#lift').click()
  await first.locator('[data-edge=left]').waitFor({ state: 'visible' })
  console.log(
    'Restored, then broke after warning. Crossing range',
    Math.min(...times),
    Math.max(...times),
    'ms',
  )
} finally {
  await b.close()
}
