import { chromium, webkit } from 'playwright'
import { base, phone, swipe } from './browser.mjs'
import { batch } from './fixtures.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Two independent engines share only the local game server. All arrivals
// are driven by the camp UI, with checks against the two persistent saves.
assert.match(base, /^http:\/\/localhost:(5173|4173)$/)
const out = 'test-results/mixed/'
await mkdir(out, { recursive: true })
const team = await batch(2)
const read = async () => Promise.all(team.map(async (t) => (await t.call('state')).save))
const start = await read()
const ids = start.map((s) => s.pets[0].id)
assert.notEqual(ids[0], ids[1])
const chrome = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  headless: true,
  args: [
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
let wk
try {
  wk = await webkit.launch({ headless: true })
  const a = await phone(chrome, 390, 844),
    b = await phone(wk, 812, 375)
  const pages = [a, b],
    errors = []
  for (const [i, p] of pages.entries()) {
    const [name, value] = team[i].cookie.split('=')
    await p.context().addCookies([{ url: base, name, value, httpOnly: true }])
    p.setDefaultTimeout(28000)
    p.on('pageerror', (e) => errors.push(e.message))
  }
  const capture = async (label) =>
    Promise.all(
      pages.map((p, i) =>
        p.screenshot({ path: out + label + '-' + (i ? 'webkit' : 'chrome') + '.jpg', quality: 93 }),
      ),
    )
  async function check(where, guest = false) {
    const saves = await read()
    assert.deepEqual(
      saves.flatMap((s) => s.pets.map((k) => k.id)),
      ids,
    )
    for (let i = 0; i < 2; i++) {
      const pet = saves[i].pets[0]
      assert.equal(pet.location, team[where[i]].id)
      assert(!saves[i].travelling)
      if (where[i] !== i) assert.equal(pet.visit.guestAt !== undefined, guest)
      else assert.equal(pet.visit, undefined)
    }
    return saves
  }
  const ready = async (p, word) => p.locator('#go:enabled', { hasText: word }).waitFor()
  await a.goto(base + '/?view=camp')
  await a.tap('#bridge')
  await a.tap('#inviteFriends')
  await a.waitForSelector('#qr[src]')
  const code = await a.innerText('.code')
  assert.equal(code.length, 8)
  await b.goto(base + '/?join=' + code)
  await a.waitForSelector('[data-match=right]')
  await b.waitForSelector('[data-match=top]')
  await swipe(a, [248, 238], [388, 238])
  await b.waitForFunction(() => document.querySelector('.seamTip')?.textContent.includes('Swipe in'))
  await swipe(b, [172, 2], [172, 187])
  await ready(a, 'Visit')
  await ready(b, 'Visit')
  console.log('Joined Chrome portrait to WebKit landscape by swiping right to top.')
  await capture('linked')
  for (let lap = 0; lap < 10; lap++) {
    const owner = lap % 2
    const driver = pages[owner]
    for (const visiting of [true, false]) {
      const n = lap * 2 + (visiting ? 1 : 2)
      await ready(driver, visiting ? 'Visit' : 'Run home')
      await driver.tap('#go')
      await driver.locator('#go:disabled', { hasText: 'Crossing' }).waitFor()
      if (n === 3 || n === 14) {
        const p = n === 3 ? a : b
        await p.context().setOffline(true)
        await p.waitForSelector('#offline')
        await p.waitForTimeout(3400)
        await p.context().setOffline(false)
        await p.waitForSelector('#offline', { state: 'detached' })
        console.log('Reconnected', n, n === 3 ? 'Chrome host' : 'WebKit host')
      }
      if (n === 6 || n === 11) {
        const portrait = n === 11
        await a.setViewportSize(portrait ? { width: 390, height: 844 } : { width: 844, height: 390 })
        await b.setViewportSize(portrait ? { width: 812, height: 375 } : { width: 375, height: 812 })
        console.log('Rotated both displays during crossing', n)
      }
      await ready(driver, visiting ? 'Run home' : 'Visit')
      const where = [0, 1]
      if (visiting) where[owner] = 1 - owner
      await check(where)
      if (n % 5 === 0) console.log(n, 'camp crossings verified')
      if (n === 9 || n === 20) await capture('crossing' + n)
    }
  }
  await a.tap('#go')
  await ready(a, 'Run home')
  await b.tap('#raise')
  await a.waitForSelector('#warning:not(:empty)')
  await b.waitForSelector('#connectEdges')
  await b.waitForTimeout(1450)
  await check([1, 1], true)
  await capture('guest')
  await a.tap('#connectEdges')
  await b.tap('#connectEdges')
  await a.tap('[data-match=right]')
  await b.waitForFunction(() => document.querySelector('.seamTip')?.textContent.includes('Swipe in'))
  await b.tap('[data-match=left]')
  await ready(a, 'Visit')
  const back = await check([0, 1])
  assert(back[0].souvenirs.includes(back[1].biome))
  assert.deepEqual(errors, [])
  console.log(
    'One stranded guest. Both original companions home, souvenir received and no runtime errors.',
  )
} finally {
  await Promise.all([chrome.close(), wk?.close()])
}
