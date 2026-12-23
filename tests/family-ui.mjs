// Local integration only. Advance the dates on the two newly created fixtures.
// The test never gives browsers an age or time override on a live game.
import { DatabaseSync } from 'node:sqlite'
import { readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { launch, phone, base } from './browser.mjs'
import { batch } from './fixtures.mjs'
import { day, inheritance, rules } from '../shared/config.ts'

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
  const activity = async (key, n) => {
    await peer(h)
    await h.click('[data-social=' + key + ']')
    await h.waitForFunction(
      (n) => document.querySelector('#toast')?.textContent.includes(n + ' / 5 hearts'),
      n,
    )
  }
  await activity('greet', 1)
  await activity('ball', 2)
  advance((s) => Object.values(s.bonds)[0].day--)
  await activity('share', 3)
  console.log('Two adults, three hearts, two day windows')
  await peer(a)
  await a.click('#familyAction')
  await a.click('#yesEgg')
  await h.waitForSelector('#accept')
  assert.equal((await group[0].call('state')).save.eggs?.length ?? 0, 0)
  await h.click('#accept')
  await Promise.all(pages.map((p) => p.waitForSelector('#journal.hasEgg')))
  const ticket = await Promise.all(group.map(async (u) => (await u.call('state')).save.eggs[0]))
  assert.notEqual(ticket[0].id, ticket[1].id)
  assert.deepEqual(ticket[0].parents, ticket[1].parents)
  assert.notDeepEqual(ticket[0].genome.genes, ticket[1].genome.genes)
  for (const p of pages) {
    await p.click('#journal')
    assert.match(await p.locator('#countdown0').innerText(), /8h 0m|7h 59m/)
    await p.click('#dismiss')
  }
  console.log('Separate siblings and both eight-hour nursery clocks verified')
  await a.click('#go')
  await a.waitForFunction(() => document.querySelector('#go')?.textContent.includes('Visit'))
  for (const p of pages) {
    await p.click('#bridge')
    await p.click('#leave')
    await p.waitForSelector('#focusView')
  }
  advance((s) => (s.eggs[0].ready -= inheritance.incubation))
  for (const [i, p] of pages.entries()) {
    await p.reload()
    // The invitation URL loses its join code after pairing. Reloading that
    // player's bare URL opens their 3D range. Use the field guide to return.
    await p.waitForSelector('#wMenu, #journal')
    if (await p.locator('#wMenu').isVisible()) {
      await p.click('#wMenu')
      await p.locator('.wLinks a[href="/?view=camp"]').click()
    }
    await p.click('#journal')
    await p.click('[data-friend="1"]')
    await p.click('#selectFriend')
    await p.waitForFunction(() => document.querySelector('#age')?.textContent.includes('Baby'))
    const { save } = await group[i].call('state')
    assert.equal(save.active, ticket[i].id)
    assert.equal(save.pets.length, 2)
    await p.click('#journal')
    await p.locator('#journalTabs button').nth(1).click()
    assert.equal(await p.locator('.parents [data-kin]').count(), 2)
    await p.waitForTimeout(300)
    await p.screenshot({ path: 'test-results/lineage-' + i + '.png' })
    await p.locator('#journalTabs button').first().click()
    await p.click('[data-friend="0"]')
    await p.click('#retire')
    await p.click('#confirmRetire')
    await p.waitForFunction(() => document.querySelectorAll('[data-friend]').length === 1)
    await p.locator('#journalTabs button').nth(1).click()
    assert.match(await p.locator('.parents').innerText(), /Wild/)
  }
  assert.deepEqual(errors, [])
  console.log('Both eggs hatched, selected both children, retired both test parents, kept both trees')
} finally {
  await b.close()
}
