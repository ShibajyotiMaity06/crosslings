import { test } from 'node:test'
import assert from 'node:assert/strict'
import { empty, join, command, advanceMeet, type Company, type MeetAction } from '../shared/meet'
import { active, transition, createSave } from '../shared/life'
import { day, raid as R, bridge as B, rules } from '../shared/config'
import { attempts } from '../shared/raid'

function world(baby = false, opt = true) {
  const t = 6 * day + 30000
  const r = empty(t - 10000)
  const all: Company = {}
  let n = 0
  const act = (id: string, a: MeetAction, at = t) => command(r, all, id, a, at, String(++n))
  for (const id of ['a', 'b']) {
    const base = createSave(id, 'Player ' + id, 0)
    const s = (all[id] = transition(
      transition(base, { type: 'choose', egg: 0 }, 0),
      { type: 'hatch' },
      rules.warm,
    ))
    if (baby) active(s)!.born = t - 5000
    s.stock.shells = 14
    join(r, s, 'ROOMTEST')
    if (opt) act(id, { type: 'raidSwitch', enabled: true })
  }
  act('a', { type: 'exit', edge: 'right' })
  act('b', { type: 'enter', edge: 'left' })
  act('a', { type: 'go', to: 'b' }, t - 5000)
  advanceMeet(r, all, t)
  const raid = (at = t) => act('a', { type: 'steal', to: 'b', kind: 'shells' }, at)
  return { act, raid, r, t, all }
}
test('raids default off, require both consents, a real visit and young or adult age', () => {
  const { act, raid, r, t, all } = world(false, false)
  assert.throws(() => raid())
  act('a', { type: 'raidSwitch', enabled: true })
  assert.throws(() => raid())
  act('b', { type: 'raidSwitch', enabled: true })
  assert.throws(() => act('b', { type: 'steal', to: 'a', kind: 'berries' }))
  for (const kind of ['pet', 'egg', 'wood', 'paid', '__proto__'])
    assert.throws(() => act('a', { type: 'steal', to: 'b', kind } as MeetAction))
  assert.throws(() => world(true).raid())
  act('b', { type: 'raise' })
  advanceMeet(r, all, t + B.warningMs)
  assert.throws(() => raid(t + B.warningMs))
})
test('only ten shells held in transit, no payout until home, no repeated award', () => {
  const { all, raid, t, r } = world()
  raid()
  const chase = r.raids![0]
  assert.equal(all.b.stock.shells, 4)
  assert.equal(all.a.stock.shells, 14)
  assert.throws(() => raid())
  assert.ok(chase.end - t > B.walkMs)
  advanceMeet(r, all, chase.end - 1)
  assert.equal(all.a.stock.shells, 14)
  advanceMeet(r, all, chase.end)
  advanceMeet(r, all, chase.end + 1000)
  assert.equal(all.a.stock.shells, 24)
  assert.equal(active(all.a)!.location, 'a')
  assert.equal(r.raids!.length, 0)
})
test('coconut cooldown lasts five seconds; timed dodge, fence and trap affect the chase', () => {
  const { all, raid, r, act, t } = world()
  all.b.built = ['fence', 'trap']
  raid()
  const c = r.raids![0]
  assert.equal(c.start, t + R.packMs + R.fenceDelay)
  assert.equal(c.hits, R.trapDamage)
  act('a', { type: 'defend', move: 'dodge' })
  act('b', { type: 'defend', move: 'coconut' })
  assert.equal(c.hits, 1)
  assert.throws(() => act('b', { type: 'defend', move: 'coconut' }, t + 4999))
  act('b', { type: 'defend', move: 'coconut' }, t + 5000)
  act('b', { type: 'defend', move: 'tackle' }, t + 5120)
  assert.equal(all.b.stock.shells, 14)
  assert.equal(r.walks.length, 0)
  assert.equal(active(all.a)!.location, 'b')
})
test('a lift traps a thief and strands the defending visitor, shaking releases exactly one item', () => {
  const { all, raid, r, act, t } = world()
  act('b', { type: 'go', to: 'a' }, t - 3000)
  advanceMeet(r, all, t)
  raid()
  act('b', { type: 'raise' })
  advanceMeet(r, all, t + 5000)
  assert.ok(r.raids![0].trapped)
  assert.ok(active(all.a)!.visit?.guestAt)
  assert.ok(active(all.b)!.visit?.guestAt)
  assert.throws(() => act('a', { type: 'defend', move: 'shake' }, t + 5100))
  act('b', { type: 'defend', move: 'shake' }, t + 5100)
  act('b', { type: 'defend', move: 'shake' }, t + 5800)
  assert.equal(all.b.stock.shells, 14)
  assert.equal(all.a.stock.shells, 14)
  assert.equal(active(all.a)!.location, 'b')
  assert.equal(r.raids!.length, 0)
})
test('opt-out, disconnect, timeout and reconnection always release reserved loot', () => {
  for (const reason of ['leave', 'timeout', 'join', 'disable']) {
    const { raid, r, all, act, t } = world()
    raid()
    if (reason === 'leave') act('a', { type: 'leave' })
    else if (reason === 'disable') act('b', { type: 'raidSwitch', enabled: false })
    else {
      act('b', { type: 'raise' })
      advanceMeet(r, all, t + B.warningMs)
      if (reason === 'timeout') advanceMeet(r, all, t + B.warningMs + R.trapMs)
      else {
        act('a', { type: 'exit', edge: 'right' }, t + 5100)
        act('b', { type: 'enter', edge: 'left' }, t + 5300)
      }
    }
    assert.equal(r.raids!.length, 0)
    assert.equal(all.b.stock.shells, 14)
    assert.equal(all.a.stock.shells, 14)
  }
})
test('three attempts per pair in both directions combined, daily reset, decoration and wind', () => {
  const { act, all, r, t, raid } = world()
  for (let j = 0; j < 3; j++) {
    const at = t + j * 6500
    act('a', { type: 'steal', to: 'b', kind: 'decoration' }, at)
    assert.equal(all.b.decorations, 0)
    for (const move of ['wind', 'coconut', 'tackle'] as const)
      act('b', { type: 'defend', move }, at + 200)
    assert.equal(all.b.decorations, 1)
  }
  assert.equal(r.raids!.length, 0)
  assert.equal(attempts(all.b, 'a', t), 3)
  assert.equal(attempts(all.a, 'b', t), 3)
  assert.throws(() => raid(t + 30000))
  assert.equal(attempts(all.a, 'b', t + day), 0)
})
