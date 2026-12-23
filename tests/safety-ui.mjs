import { base } from './browser.mjs'
import { seats } from './table-ui.mjs'
import assert from 'node:assert/strict'
await seats(2, async ([a, b], [source, peer], { link, shot }) => {
  const state = async (user) => (await user.call('state')).save
  const safety = async (p) => {
    await p.tap('#options')
    await p.tap('#privacy')
    await p.waitForSelector('#people')
  }
  const photo = async (p, key) => {
    await p.waitForTimeout(410)
    await shot(p, key)
  }
  await link()
  await a.tap('#bridge')
  await a.tap('[data-peer="0"]')
  await a.tap('#playerSafety')
  await a.tap('#report')
  await photo(a, 'report')
  await a.tap('#sendReport')
  await a.waitForSelector('#stopPlayer')
  assert.equal((await state(peer)).blocked, undefined)
  await a.tap('#stopPlayer')
  await photo(a, 'block')
  await a.tap('#confirmBlock')
  await a.waitForSelector('#confirmBlock', { state: 'detached' })
  await b.waitForSelector('#go', { state: 'detached' })
  const mine = await state(source)
  assert.equal(mine.blocked[0].id, peer.id)
  assert.equal(mine.meeting, undefined)
  assert.equal((await state(peer)).blocked, undefined)
  console.log('Bridge report and block saved. Private list only on blocker.')
  await safety(a)
  await photo(a, 'privacy')
  const pagePromise = a.context().waitForEvent('page')
  await a.tap('a[href="/privacy"]')
  const page = await pagePromise
  await page.waitForSelector('h1')
  assert.match(await page.innerText('h1'), /Privacy/)
  await page.screenshot({ path: 'test-results/table/privacy-page.png' })
  await page.close()
  await a.tap('[data-contact="0"]')
  await a.tap('#stopPlayer')
  await a.tap('#confirmBlock')
  await a.waitForSelector('#confirmBlock', { state: 'detached' })
  assert.equal((await state(source)).blocked.length, 0)
  await b.tap('#bridge')
  await b.tap('#leave')
  await b.waitForTimeout(1450)
  const invited = await source.call('passage', {
    kind: 'issue',
    revision: (await state(source)).revision,
  })
  await b.goto(base + '/?view=camp#visit=' + invited.link)
  await b.tap('#acceptTrip')
  await b.waitForSelector('#acceptTrip', { state: 'detached' })
  assert.equal((await state(source)).pets[0].location, peer.id)
  await safety(b)
  await b.tap('#deleteAccount')
  await b.tap('#keepAccount')
  assert.equal((await state(peer)).id, peer.id)
  await safety(b)
  await b.tap('#deleteAccount')
  await photo(b, 'erase')
  await b.tap('#erase')
  await b.waitForSelector('#dialogTitle:text("Island deleted")')
  assert.equal(await state(peer), null)
  const home = await state(source)
  assert.equal(home.pets.length, 1)
  assert.equal(home.pets[0].location, source.id)
  assert.equal(home.pets[0].visit, undefined)
  await assert.rejects(peer.call('recover', { code: peer.code }), /404/)
  console.log(
    'Unblock, faraway visit, cancel deletion, delete host, safe return and code revocation passed',
  )
})
