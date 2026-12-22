// Local integration only. Advance the dates on the two newly created fixtures.
// The test never gives browsers an age or time override on a live game.
import { DatabaseSync } from 'node:sqlite'
import { readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { launch, phone, base } from './browser.mjs'
import { batch } from './fixtures.mjs'
import { day, rules } from '../shared/config.ts'

assert.match(base, /^http:\/\/localhost:(5173|4173)$/)
const dir = '.wrangler/state/v3/d1/miniflare-D1DatabaseObject'
const files = readdirSync(dir).filter((f) => /^[a-f0-9]{64}\.sqlite$/.test(f))
assert.equal(files.length, 1, 'Expected one isolated local database')
const group = await batch(2)
function advance(fn) {
  const db = new DatabaseSync(dir + '/' + files[0], { open: true })
  try {
    db.exec('PRAGMA busy_timeout=4000')
    db.exec('BEGIN IMMEDIATE')
    for (const u of group) {
      const row = db.prepare('SELECT state FROM account WHERE id=?').get(u.id)
      const save = JSON.parse(row.state)
      assert.equal(save.nick, u.nick)
      assert.equal(save.id, u.id)
      assert.ok(Math.abs(Date.now() - save.created) < 300000)
      fn(save)
      assert.equal(
        db
          .prepare('UPDATE account SET state=? WHERE id=? AND revision=?')
          .run(JSON.stringify(save), u.id, save.revision).changes,
        1,
      )
    }
    db.exec('COMMIT')
  } finally {
    db.close()
  }
}
advance((s) => (s.pets[0].born -= (rules.adultDay - 1) * day))
const b = await launch()
try {
  const errors = []
  const pages = [await phone(b), await phone(b, 416, 875)]
  const [a, h] = pages
  for (let i = 0; i < pages.length; i++) {
    const [name, value] = group[i].cookie.split('=')
    await pages[i].context().addCookies([{ url: base, name, value, httpOnly: true }])
    pages[i].on('pageerror', (e) => errors.push(e.message))
    pages[i].setDefaultTimeout(22000)
  }
  await a.goto(base + '/?view=camp')
  await a.click('#bridge')
  await a.click('#inviteFriends')
  await a.waitForSelector('#qr[src]')
  const code = await a.locator('.code').innerText()
  await h.goto(base + '/?join=' + code)
  await h.waitForSelector('[data-match=left]')
  await a.click('[data-match=right]')
  await h.waitForFunction(() => document.querySelector('.seamTip')?.textContent.includes('Swipe in'))
  await h.click('[data-match=left]')
  await a.click('#go')
  await a.waitForFunction(() => document.querySelector('#go')?.textContent.includes('Run home'))
  await h.waitForTimeout(700)
  const peer = async (p) => {
    await p.click('#bridge')
    await p.click('[data-peer]')
  }
  for (const p of pages) {
    await p.click('#bridge')
    await p.click('#raidSwitch')
    await p.click('#allowRaids')
    await p.waitForTimeout(450)
  }
  const steal = async (kind) => {
    await peer(a)
    await a.click('#startRaid')
    await a.click('[data-loot=' + kind + ']')
    await h.waitForSelector('#chase')
  }
  await steal('berries')
  await h.click('[data-move=coconut]')
  await h.waitForFunction(() => document.querySelector('#damage')?.textContent.includes('2 / 4'))
  await h.screenshot({ path: 'test-results/raid.png' })
  await h.click('[data-move=wind]')
  await h.click('[data-move=tackle]')
  await h.waitForSelector('#chase', { state: 'detached' })
  const host = async () => (await group[1].call('state')).save
  assert.equal((await host()).stock.berries, 2)
  console.log('Coconut, wind and tackle recovered the berry')
  await steal('decoration')
  await a.click('[data-move=dodge]')
  await a.waitForSelector('#chase', { state: 'detached' })
  const thief = async () => (await group[0].call('state')).save
  assert.equal((await thief()).decorations, 2)
  assert.equal((await host()).decorations, 0)
  assert.equal((await thief()).pets[0].location, group[0].id)
  assert.deepEqual(errors, [])
  console.log('Thief brought the free decoration home successfully.')
} finally {
  await b.close()
}
