import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  empty,
  join,
  command,
  advanceMeet,
  guestAction,
  friendship,
  path,
  islandAt,
  view,
  type Company,
  type MeetAction,
} from '../shared/meet'
import { active, createSave, transition, settle } from '../shared/life'
import { day, rules as R, meetup as M, bridge as B } from '../shared/config'

function fixture() {
  const all: Company = {}
  const t = R.warm + 10000
  const r = empty(t)
  let n = 0
  const cmd = (i: string, a: MeetAction, at = t) => command(r, all, i, a, at, String(n++))
  for (const id of ['a', 'b', 'c', 'd', 'e']) {
    const s = transition(createSave(id, 'Pet ' + id, 0), { type: 'choose', egg: 1 }, 0)
    all[id] = transition(s, { type: 'hatch' }, R.warm)
    join(r, all[id], 'ABCDEFGH')
  }
  for (const [i, id] of ['a', 'b', 'c', 'd'].entries()) {
    cmd(id, { type: 'exit', edge: 'right' })
    cmd('bcde'[i], { type: 'enter', edge: 'left' })
  }
  return { r, all, t, cmd }
}
test('multi-hop path supports five, public view omits private inventory', () => {
  const { r, all, t, cmd } = fixture()
  assert.deepEqual(path(r.links, 'a', 'e'), ['a', 'b', 'c', 'd', 'e'])
  assert.throws(() => join(r, { ...all.a, id: 'f' }, 'ABCDEFGH'))
  assert.throws(() => cmd('a', { type: 'exit', edge: 'right' }))
  assert.ok(!('stock' in view(r, all).members[0]))
  cmd('a', { type: 'go', to: 'e' })
  const w = r.walks[0]
  assert.equal(islandAt(w, w.start + w.duration / 2), 'c')
  advanceMeet(r, all, t + 12000)
  assert.equal(active(all.a)?.location, 'e')
  assert.equal(all.e.pets.length, 1)
})
test('a split island keeps a single guest, postcards accrue and return is automatic after 24h', () => {
  const { r, all, t, cmd } = fixture()
  // Some pairs have already sent discovery postcards during setup.
  const before = all.a.postcards?.length ?? 0
  cmd('a', { type: 'go', to: 'e' })
  cmd('c', { type: 'raise' })
  advanceMeet(r, all, t + B.warningMs + 10)
  const owner = all.a,
    pet = active(owner)!,
    host = all[pet.location]
  assert.equal(host.id, 'c')
  assert.deepEqual(host.guests, ['a'])
  assert.equal(pet.visit?.guestAt, t + B.warningMs)
  assert.throws(() => guestAction(all.b, owner, { owner: 'a', kind: 'feed' }, t))
  assert.throws(() => guestAction(host, owner, { owner: 'a', kind: 'dress', outfit: 'other' as any }, t))
  guestAction(host, owner, { owner: 'a', kind: 'feed' }, t + 12345)
  assert.equal(host.stock.berries, 1)
  const at = t + B.warningMs
  settle(owner, at + M.postcardMs * 2)
  assert.equal(owner.postcards?.length, before + 3)
  assert.deepEqual(
    owner.postcards?.slice(0, 3).map((card) => card.at),
    [at + 2 * M.postcardMs, at + M.postcardMs, at],
  )
  settle(owner, at + M.returnMs - 1)
  assert.equal(pet.location, 'c')
  settle(owner, at + M.returnMs)
  assert.equal(pet.location, 'a')
  assert.equal(pet.visit, undefined)
  assert.equal(owner.pets.length, 1)
})
test('a bridge rescue carries a souvenir and restores owner custody', () => {
  const { r, all, t, cmd } = fixture()
  cmd('a', { type: 'go', to: 'b' })
  cmd('a', { type: 'raise' })
  advanceMeet(r, all, t + B.warningMs)
  const pet = active(all.a)!
  assert.equal(pet.location, 'b')
  cmd('a', { type: 'exit', edge: 'bottom' }, t + 5555)
  cmd('b', { type: 'enter', edge: 'top' }, t + 5777)
  assert.equal(pet.location, 'a')
  assert.equal(all.a.souvenirs?.[0], all.b.biome)
  assert.deepEqual(all.b.guests, [])
})
test('only both confirmations can change the stock', () => {
  const { all, r, cmd } = fixture()
  cmd('a', { type: 'offer', to: 'b', give: 'berries', take: 'wood' })
  const deal = r.deals[0].id
  assert.throws(() => cmd('a', { type: 'accept', deal }))
  assert.throws(() => cmd('c', { type: 'accept', deal }))
  assert.equal(all.a.stock.wood, 1)
  cmd('b', { type: 'accept', deal })
  assert.equal(all.a.stock.wood, 2)
  assert.equal(all.b.stock.wood, 0)
  assert.throws(() => cmd('b', { type: 'accept', deal }))
})
test('friendships earn two hearts per UTC day up to five', () => {
  const { all } = fixture()
  for (let d = 0; d < 5; d++) {
    for (let i = 0; i < 10; i++) friendship(all.a, all.b, d * day + i)
    assert.equal(Object.values(all.a.bonds!)[0].hearts, Math.min(5, (d + 1) * 2))
    assert.deepEqual(all.a.bonds, all.b.bonds)
  }
})
test('a call gets 20s and an early return preserves the route', () => {
  const { r, all, t, cmd } = fixture()
  cmd('a', { type: 'hidden' })
  advanceMeet(r, all, t + B.graceMs - 1)
  cmd('a', { type: 'visible' }, t + B.graceMs - 1)
  advanceMeet(r, all, t + B.graceMs + 1)
  assert.equal(r.links.length, 4)
})
