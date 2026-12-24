import test from 'node:test'
import assert from 'node:assert/strict'
import { W } from '../shared/config'
import {
  traveler,
  settle,
  move,
  rest,
  pack,
  displacement,
  grid,
  gait,
  addMark,
  replay,
  loop,
  endHunt,
  encounter,
  hunterHP,
  type Trail,
} from '../shared/step'
import { act, duel, advance } from '../shared/duel'
import { available, cleanPlayer, cleanTrail, validName } from '../shared/party'
import { Land } from '../src/step/landscape'
import { read, save, fresh } from '../src/step/save'
const create = () => traveler('River', 0, 1, 0, 0)
test('pace thresholds and direct walk/run costs', () => {
  assert.deepEqual([0, 1.49, 1.5, 7, 7.01].map(gait), ['idle', 'idle', 'walking', 'walking', 'running'])
  const p = create()
  move(p, { x: 0, z: -1 }, 6, 60, 60000, true, true)
  assert.equal(p.z, -180)
  assert.equal(p.hp, 99)
  assert.equal(p.distance, 100)
  assert.equal(p.night, 100)
  assert.equal(p.nature, 60)
  move(p, { x: 1, z: 0 }, 9, 60, 120000, false, false)
  assert.equal(p.hp, 97)
  assert.equal(p.x, 270)
})
test('camp recovers real elapsed hours, no walking until exactly 60s after packing', () => {
  const p = create()
  p.hp = 22
  rest(p, 0)
  settle(p, 3600000)
  settle(p, 3600000)
  assert.equal(p.hp, 24)
  pack(p, 3600000)
  assert.equal(move(p, { x: 1, z: 0 }, 10, 1, 3659999, false, false), 0)
  assert.equal(move(p, { x: 1, z: 0 }, 10, 1, 3660000, false, false), 5)
  rest(p, 3800000)
  settle(p, 864000000)
  assert.equal(p.hp, 100)
})
test('GPS scales local displacement, rejects drift, implausible jumps and poor fixes', () => {
  const a = { longitude: 8, latitude: 41, accuracy: 3, speed: null, time: 0 }
  assert.equal(grid(a).cell, grid({ ...a, time: 1000 }).cell)
  const b = { ...a, latitude: 41 + 1 / 111320, time: 1000 }
  const m = displacement(a, b)!
  assert.ok(Math.abs(m.speed - 3.6) < 0.001)
  assert.equal(m.z, -1)
  assert.equal(displacement(a, { ...b, accuracy: 60 }), null)
  assert.equal(displacement(a, { ...b, latitude: 42 }), null)
  assert.equal(displacement(a, { ...b, speed: 0 })?.speed, 0)
})
test('hunter requires solo rest and respects cooldown and HP', () => {
  const p = create()
  for (const m of ['nearby', 'duo', 'group'] as const) assert.equal(encounter(p, m, 90000), false)
  assert.equal(encounter(p, 'solo', 38000), true)
  p.phase = 'walking'
  assert.equal(encounter(p, 'solo', 50000), false)
  endHunt(p, 64, true, 100000)
  assert.equal(p.hp, 64)
  assert.equal(hunterHP(1), 90)
  assert.equal(encounter(p, 'solo', 100000 + W.victoryWait - 1), false)
  assert.equal(encounter(p, 'solo', 100000 + W.victoryWait), true)
  endHunt(p, -12, false, 100000 + W.victoryWait)
  assert.equal(p.hp, 0)
})
test('strikes have range, startup, knockback and stagger', () => {
  const d = duel()
  act(d, 0, 'punch')
  advance(d, 14)
  assert.equal(d.units[1].hp, 100)
  advance(d, 40)
  const at = d.units[1].x
  act(d, 0, 'kick')
  advance(d, 49)
  assert.equal(d.units[1].hp, 100)
  advance(d, 50)
  assert.equal(d.units[1].hp, 85)
  assert.ok(d.units[1].x > at)
  assert.equal(act(d, 1, 'punch'), false)
})
test('rolling and blocking protect and unlock a counter. No player spear.', () => {
  const d = duel()
  advance(d, 42)
  assert.equal(act(d, 0, 'spear'), false)
  assert.equal(act(d, 1, 'counter'), false)
  for (const a of ['block', 'roll'] as const) {
    act(d, 0, 'kick')
    act(d, 1, a)
    advance(d, d.clock + 40)
  }
  assert.equal(d.units[1].hp, 100)
  assert.equal(act(d, 1, 'counter'), true)
  advance(d, d.clock + 12)
  assert.equal(d.units[0].hp, 72)
})
test('solo AI resolves without frame rate dependency', () => {
  const slow = duel(100, 75, true),
    fast = duel(100, 75, true)
  for (let n = 1; n <= W.round * W.fightRate; n++) advance(slow, n)
  advance(fast, W.round * W.fightRate)
  assert.deepEqual(fast, slow)
  assert.equal(fast.winner, 1)
})
test('recorded loops race at the correct timestamps and validate at the room boundary', () => {
  const t: Trail = { points: [], length: 0, seed: 0, by: 'fake' }
  for (const [i, x] of [0, 10, 20, 9, 0].entries()) addMark(t, { x, z: 0 }, i * 1000)
  assert.equal(loop(t, t.points.at(-1)!), true)
  assert.equal(replay(t, 500).x, 5)
  assert.equal(replay(t, 4000).x, 0)
  assert.equal(cleanTrail(t, 'River')!.by, 'River')
  t.points[2].ms = 500
  assert.equal(cleanTrail(t, 'River'), null)
})
test('eight continuous deterministic geographic bands and five starting points', () => {
  const a = new Land(),
    b = new Land()
  for (let i = 0; i < 8; i++) {
    const z = -i * W.span
    assert.equal(a.biome(0, z), i)
    assert.deepEqual(a.sample(20, z), b.sample(20, z))
    assert.ok(Math.abs(a.height(18 - 0.0001, z) - a.height(18 + 0.0001, z)) < 0.01)
  }
  a.seed = 781
  assert.notEqual(a.height(33, 10), b.height(33, 10))
  assert.equal(W.spawns.length, 5)
})
test('presence payload is limited and rejects spoofed fields and duplicate names', () => {
  const p = create(),
    clean = cleanPlayer(p)!
  assert.ok(!('hp' in clean))
  assert.equal(cleanPlayer({ ...p, x: NaN }), null)
  assert.equal(available('duo', [p], 'river'), false)
  assert.equal(available('duo', [p, p], 'Sky'), false)
  assert.equal(validName('<img onerror=>'), false)
})
test('device saves restore camp but never credit offline walking', () => {
  let slot = ''
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => slot, setItem: (_: string, v: string) => (slot = v) },
  })
  const d = fresh()
  d.p.hp = 60
  d.p.updated = Date.now() - 3600000
  rest(d.p, d.p.updated)
  save(d)
  assert.equal(Math.floor(read()!.p.hp), 62)
  d.p.phase = 'running'
  save(d)
  assert.equal(read()?.p.hp, 60)
  slot = '{'
  assert.equal(read(), null)
  Reflect.deleteProperty(globalThis, 'localStorage')
})
