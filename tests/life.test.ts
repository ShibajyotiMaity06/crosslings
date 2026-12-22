import test from 'node:test'
import assert from 'node:assert/strict'
import { day, rules as R, needs, buildings } from '../shared/config'
import {
  validNick,
  createSave,
  transition,
  active,
  readMeters,
  stage,
  settle,
  weather,
  lighting,
} from '../shared/life'
const start = () => createSave('a', 'Sky', 0, () => 0)
function baby() {
  const s = transition(start(), { type: 'choose', egg: 0 }, 0)
  return transition(s, { type: 'hatch' }, R.warm, () => 0.5)
}
test('only one first egg hatches, after thirty seconds', () => {
  const s = transition(start(), { type: 'choose', egg: 2 }, 0)
  assert.throws(() => transition(s, { type: 'choose', egg: 1 }, 1))
  assert.throws(() => transition(s, { type: 'hatch' }, R.warm - 1))
  const first = transition(s, { type: 'hatch' }, R.warm)
  assert.equal(first.pets.length, 1)
  assert.throws(() => transition(first, { type: 'hatch' }, day))
})
test('foraging cooldowns, fair spending and unique buildings', () => {
  const s = transition(baby(), { type: 'gather', kind: 'wood' }, R.warm)
  assert.equal(s.stock.wood, 3)
  assert.throws(() => transition(s, { type: 'gather', kind: 'wood' }, R.warm + R.regrow.wood - 1))
  const next = transition(s, { type: 'build', kind: 'nest' }, R.warm)
  assert.equal(next.stock.wood, 1)
  assert.equal(next.stock.stone, 0)
  assert.equal(s.stock.wood, 3)
  assert.throws(() => transition(next, { type: 'build', kind: 'pond' }, day))
  next.stock = { berries: 50, wood: 50, stone: 50, shells: 50 }
  assert.throws(() => transition(next, { type: 'build', kind: 'nest' }, day))
  const village = buildings
    .slice(1)
    .reduce((a, kind) => transition(a, { type: 'build', kind }, day), next)
  assert.deepEqual(village.built, buildings)
})
test('needs decay, neglect never kills, food and patience restore trust', () => {
  const s = baby(),
    t = day * 200
  settle(s, t)
  assert.equal(active(s)?.hidden, true)
  assert.ok(needs.every((k) => active(s)!.meters[k] === 0))
  assert.throws(() => transition(s, { type: 'play' }, t))
  const fed = transition(s, { type: 'feed' }, t)
  settle(fed, t + R.patienceMs - 1)
  assert.equal(active(fed)?.hidden, true)
  settle(fed, t + R.patienceMs)
  assert.equal(active(fed)?.hidden, false)
  assert.equal(active(fed)?.id, active(s)?.id)
})
test('sleep restores energy, age and weather advance at day boundaries', () => {
  const s = baby()
  const sleep = transition(s, { type: 'sleep' }, R.warm)
  const p = active(sleep)!
  assert.ok(readMeters(p, R.warm + 10000, []).Energy > p.meters.Energy)
  assert.equal(stage(p, p.born + day - 1), 'Baby')
  assert.equal(stage(p, p.born + day), 'Young')
  assert.equal(stage(p, p.born + day * 3), 'Adult')
  assert.notEqual(weather(s, 0), weather(s, day))
  assert.equal(lighting(new Date(2026, 1, 1, 13)), 0)
  assert.equal(lighting(new Date(2026, 1, 1, 23)), 1)
})
test('nickname guard rejects unsafe or identifying formats', () => {
  assert.equal(validNick('  Zoë   Pond '), 'Zoë Pond')
  assert.equal(validNick('अमित'), 'अमित')
  for (const n of ['X', '123456', 'hi@place.org', '<b>Sky</b>', 'a d m i n', 'f u c k'])
    assert.throws(() => validNick(n))
})
