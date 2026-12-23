import { base } from './browser.mjs'
import { seats } from './table-ui.mjs'
import { meetup as M } from '../shared/config.ts'
import assert from 'node:assert/strict'

await seats(2, async ([a, b], [owner, host], { shot }) => {
  const state = async (u) => (await u.call('state')).save
  const guest = async () => {
    const source = await state(owner)
    const recipient = await state(host)
    const { link } = await owner.call('passage', { kind: 'issue', revision: source.revision })
    await host.call('passage', { kind: 'accept', link, revision: recipient.revision })
  }
  await guest()
  await Promise.all([a, b].map((p) => p.goto(base + '/?view=camp')))
  await a.waitForSelector('#checkVisit')
  assert(!(await a.locator('#feed').isVisible()))
  await a.waitForTimeout(650)
  await shot(a, 'return-check')
  await b.tap('#bridge')
  if (!(await b.locator('[data-peer]').count())) {
    await b.tap('#dismiss')
    await b.waitForTimeout(1200)
    await b.tap('#bridge')
  }
  await b.tap('[data-peer="0"]')
  await b.waitForSelector('#guestFeed')
  await b.tap('#playerSafety')
  await b.tap('#stopPlayer')
  await b.tap('#confirmBlock')
  await b.waitForSelector('#confirmBlock', { state: 'detached' })
  if (!process.env.POLL) await a.tap('#checkVisit')
  await a.waitForSelector('#feed', { timeout: M.guestPollMs + 15000 })
  assert(!(await a.locator('#checkVisit').isVisible()))
  await a.waitForTimeout(600)
  const before = await state(owner)
  assert.equal(before.pets[0].location, owner.id)
  assert.equal((await state(host)).blocked[0].id, owner.id)
  await a.tap('#feed')
  await a.waitForFunction(() => document.querySelector('#stock-berries')?.innerText === '1')
  console.log('Faraway host blocked guest, owner resumed feeding without reload')
  await b.tap('#options')
  await b.tap('#privacy')
  await b.tap('[data-contact="0"]')
  await b.tap('#stopPlayer')
  await b.tap('#confirmBlock')
  await b.waitForSelector('#confirmBlock', { state: 'detached' })
  await guest()
  await b.reload()
  await b.waitForSelector('#options')
  await b.waitForTimeout(1400)
  await b.tap('#bridge')
  await b.tap('[data-peer="0"]')
  await b.waitForSelector('#guestFeed')
  await owner.call('safety', {
    kind: 'delete',
    confirm: owner.id,
    revision: (await state(owner)).revision,
  })
  await b.waitForSelector('#guestFeed', { state: 'detached', timeout: M.guestPollMs + 12000 })
  assert.equal((await state(host)).guests.length, 0)
  console.log('Deleted visitor disappeared from open guest screen without reload')
  await host.call('safety', { kind: 'delete', confirm: host.id, revision: (await state(host)).revision })
})
