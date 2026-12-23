import { seats } from './table-ui.mjs'
import { base } from './browser.mjs'
import { localSaves } from './local-islands.mjs'
import { meetup as M } from '../shared/config.ts'
import assert from 'node:assert/strict'
await seats(
  3,
  async ([a, b, c], people, { shot }) => {
    const [owner, peer1, peer2] = people
    const home = base + '/?view=camp'
    await a.goto(home)
    await a.tap('#bridge')
    await a.tap('#faraway')
    await a.tap('#makeTrip')
    await a.waitForSelector('#visitLink')
    const old = await a.inputValue('#visitLink')
    await a.tap('#makeTrip')
    await a.waitForFunction(
      (old) =>
        document.querySelector('#visitLink')?.value &&
        document.querySelector('#visitLink').value !== old,
      old,
    )
    const link = await a.inputValue('#visitLink')
    assert.equal(new URL(link).search, '?view=camp')
    assert.equal(new URL(link).hash.slice(0, 7), '#visit=')
    const rejected = await peer1.call('passage', { kind: 'check', link: old.split('#visit=')[1] }).then(
      () => false,
      () => true,
    )
    assert.ok(rejected)
    await Promise.all(
      [b, c].map(async (p) => {
        await p.goto(link)
        await p.waitForSelector('#acceptTrip')
        assert.equal(new URL(p.url()).hash, '')
      }),
    )
    const pre = (await owner.call('state')).save
    assert.equal(pre.pets[0].location, pre.id)
    await shot(b, 'passage')
    const replies = [b, c].map((p) => p.waitForResponse((r) => r.url() === base + '/api/passage'))
    await Promise.all([b, c].map((p) => p.tap('#acceptTrip')))
    const statuses = (await Promise.all(replies)).map((r) => r.status()).sort()
    assert.equal(statuses[0], 200)
    assert.ok([409, 422].includes(statuses[1]))
    await Promise.all(
      [b, c].map((p) =>
        p.waitForFunction(
          () =>
            !document.querySelector('#acceptTrip') ||
            document.querySelector('#error')?.textContent.length > 0,
        ),
      ),
    )
    const state = await Promise.all(people.map((u) => u.call('state').then((z) => z.save)))
    assert.equal(
      state.reduce((n, s) => n + (s.guests?.length || 0), 0),
      1,
    )
    const winner = state[1].guests?.length ? 1 : 2
    const host = winner === 1 ? b : c,
      other = winner === 2 ? b : c
    assert.ok((await other.innerText('#error')).length)
    assert.equal(state[0].pets[0].location, state[winner].id)
    assert.equal(state[0].trip, undefined)
    await host.tap('#bridge')
    await host.tap('[data-peer="0"]')
    await host.waitForSelector('#guestFeed')
    assert.equal(await host.locator('#steal,#family').count(), 0)
    await host.selectOption('#outfit', 'Blue bow')
    await host.waitForTimeout(750)
    await shot(host, 'faraway-guest')
    const guest = (await owner.call('state')).save.pets[0]
    assert.equal(guest.visit.outfit, 'Blue bow')
    await a.reload()
    await a.tap('#bridge')
    await a.tap('#faraway')
    await a.waitForSelector('#tripMail')
    await shot(a, 'faraway-owner')
    localSaves([owner], (s) => (s.pets[0].visit.guestAt = Date.now() - M.returnMs - 1))
    const back = (await owner.call('state')).save
    assert.equal(back.pets[0].location, back.id)
    assert.equal(back.pets.length, 1)
    assert.equal(back.pets[0].visit, undefined)
    const cleared = await people[winner].call('guests', {})
    assert.equal(cleared.guests.length, 0)
    console.log('Replaced invite, simultaneous accepts, care, owner view and day return passed')
  },
  undefined,
  { path: '/api/passage', count: 1, status: [409, 422] },
)
