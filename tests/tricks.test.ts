import test from 'node:test'
import assert from 'node:assert/strict'
import { circle, whistleLevel } from '../shared/tricks'
import { transition } from '../shared/life'
import { training as F } from '../shared/config'
import { island, saturday } from './table'
const drawing = (span = 1, flat = false) =>
  Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2 * span
    return [Math.round(124 + 90 * Math.cos(a)), Math.round(113 + (flat ? 28 : 82) * Math.sin(a))]
  }).flat()
test('circle validation rejects a line, gaps, excess points, invalid coordinates and spirals', () => {
  assert(circle(drawing()))
  assert(circle(drawing(-1)))
  assert(!circle(drawing(0.5)))
  assert(!circle(drawing(2)))
  assert(!circle(drawing(1, true)))
  assert(!circle([NaN, ...drawing().slice(1)]))
  assert(!circle(Array(500).fill(1)))
  assert(!circle([]))
})
test('practice is per creature, rate limited and cannot spend a reward twice', () => {
  let s = island(0)
  const reward = { type: 'teach' as const, skill: 'spin' as const, path: drawing() }
  const cue = { type: 'teach' as const, skill: 'come' as const }
  s.stock.berries = F.repeats * F.price
  assert.throws(() => transition(s, { ...reward, path: drawing(0.4) }, saturday))
  assert.throws(() => transition({ ...s, stock: { ...s.stock, berries: 0 } }, reward, saturday))
  for (let i = 0; i < F.repeats; i++) {
    const t = saturday + i * 2 * F.pauseMs
    s = transition(s, reward, t)
    assert.throws(() => transition(s, reward, t))
    s = transition(s, cue, t + F.pauseMs)
  }
  assert.equal(s.stock.berries, 0)
  assert.equal(s.pets[0].tricks?.spin, F.repeats)
  assert.equal(s.pets[0].tricks?.come, F.repeats)
  assert.throws(() => transition(s, cue, saturday + 90000))
  const nap = island(1)
  nap.pets[0].sleeping = true
  assert.throws(() => transition(nap, cue, saturday))
})
test('whistle detection ignores noise, low hum and silence', () => {
  const bins = new Uint8Array(F.fft / 2)
  assert(!whistleLevel(bins, 48000))
  bins[10] = 190
  assert(!whistleLevel(bins, 48000))
  bins[10] = 0
  bins[64] = 210
  assert(whistleLevel(bins, 48000))
  bins[104] = 200
  assert(!whistleLevel(bins, 48000))
  bins.fill(148)
  assert(!whistleLevel(bins, 48000))
})
