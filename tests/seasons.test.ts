import test from 'node:test'
import assert from 'node:assert/strict'
import { island } from './table'
import { almanac as A, day, rules } from '../shared/config'
import { season, fruitLeft } from '../shared/seasons'
import { transition, weather, active } from '../shared/life'
const t = A.epoch
test('season pages roll at 28 days UTC, weather still changes daily and cycles include earlier dates', () => {
  assert.equal(season(t - 1).index, 3)
  assert.equal(season(t - 1).number, 28)
  const s = island(0, t)
  for (let i = 0; i < 12; i++) {
    const start = t + i * A.length
    assert.equal(season(start).number, 1)
    assert.equal(season(start).index, i % 4)
    assert.equal(season(start + 28 * day - 1).number, 28)
    assert.equal(weather(s, start), A.colors[i % 4].climate)
    for (let d = 0; d < 28; d++)
      assert.notEqual(weather(s, start + d * day), weather(s, start + (d + 1) * day))
  }
})
test('one crop per UTC day, stale requests do nothing and an old page survives the turn', () => {
  const a = island(0, t),
    pick = { type: 'pickFruit' as const, cycle: 0 }
  assert.throws(() => transition(a, { ...pick, cycle: 1 }, t))
  let s = transition(a, pick, t)
  assert.equal(s.yearbook?.pages[0].weather, t)
  assert.equal(fruitLeft(s, t), A.supply)
  assert.throws(() => transition(s, pick, t + day - 1))
  const food = active(s)!.meters.Food
  s = transition(s, { type: 'giveFruit', cycle: 0 }, t)
  assert.equal(active(s)!.meters.Food, food + A.feeds)
  assert.equal(s.yearbook?.pages[0].shared, 1)
  assert.throws(() => transition(s, { type: 'giveFruit', cycle: 0 }, t + rules.feedCooldown))
  s = transition(s, pick, t + day)
  assert.equal(fruitLeft(s, t + A.length), 0)
  assert.throws(() => transition(s, pick, t + A.length))
  s = transition(s, { ...pick, cycle: 1 }, t + A.length)
  assert.equal(s.yearbook?.pages[0].picked, A.supply * 2)
  assert.equal(s.yearbook?.pages[1].picked, A.supply)
  assert.equal(s.yearbook?.fruit, A.supply)
  assert.equal(s.stock.berries, a.stock.berries)
})
test('food cannot be given remotely or while asleep', () => {
  const s = transition(island(1, t), { type: 'pickFruit', cycle: 0 }, t)
  const give = { type: 'giveFruit' as const, cycle: 0 }
  active(s)!.sleeping = true
  assert.throws(() => transition(s, give, t))
  active(s)!.sleeping = false
  active(s)!.location = 'other'
  assert.throws(() => transition(s, give, t))
})
