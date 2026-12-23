import test from 'node:test'
import assert from 'node:assert/strict'
import { transition } from '../shared/life'
import { day, festival as F, bridge } from '../shared/config'
import { weekend, nextHollow } from '../shared/hollow'
import { lineups } from '../shared/games'
import { advanceMeet } from '../shared/meet'
import { table, island, saturday as start } from './table'

test('weekend in UTC and weekday rehearsals', () => {
  assert(weekend(start) && weekend(start + day))
  assert.equal(nextHollow(start - day), start - day / 2)
  for (const practice of [true, false]) {
    const t = practice ? start - day : start
    let s = transition(island(0, t), { type: 'awaken' }, t)
    const old = s.stock
    const match = s.hollow!.id
    for (let pulse = 0; pulse < F.pulses; pulse++) {
      const opens = s.hollow!.opens
      const a = { type: 'strike' as const, match, pulse }
      assert.throws(() => transition(s, a, opens - 1))
      assert.throws(() => transition(s, a, opens + F.weakSpotMs))
      s = transition(s, a, opens)
      assert.throws(() => transition(s, a, opens + 1))
    }
    assert.equal(s.hollow!.phase, 'won')
    assert.equal(s.relics, practice ? undefined : 1)
    assert.deepEqual(s.stock, old)
  }
})
function invite(n = 3) {
  const room = table(n)
  const { state, send, ids } = room
  send(1, { type: 'inviteGame', kind: 'hollow', seats: ids })
  const match = state.party!.id
  assert.throws(() => send(0, { type: 'strike', match, pulse: 0 }))
  for (let i = 0; i < n; i++) if (i !== 1) send(i, { type: 'joinGame', match })
  return { ...room, match }
}
test('every screen strikes within exactly two seconds for a relic, once each', () => {
  for (const n of [3, 4]) {
    const { state, ids, all, match, send } = invite(n)
    for (let pulse = 0; pulse < F.pulses; pulse++) {
      const at = state.party!.hollow!.opens
      const a = { type: 'strike' as const, match, pulse }
      assert.throws(() => send(0, a, at - 1))
      send(0, a, at)
      assert.throws(() => send(0, a, at))
      for (let i = 1; i < n; i++) send(i, a, at + F.weakSpotMs)
      assert.throws(() => send(0, a, at + F.weakSpotMs))
    }
    assert.equal(state.party?.phase, 'won')
    for (const id of ids) assert.equal(all[id].relics, 1)
  }
})
test('late, interrupted and disconnected encounters leave custody and stock untouched', () => {
  for (const end of ['time', 'leave', 'drop']) {
    const { state, ids, all, match, send } = invite()
    const at = state.party!.hollow!.opens
    const strike = { type: 'strike' as const, match, pulse: 0 }
    send(1, strike, at)
    const before = ids.map((id) => structuredClone(all[id].stock))
    if (end === 'time') {
      assert.throws(() => send(2, strike, at + F.weakSpotMs + 1))
      assert.equal(state.party?.phase, 'lost')
    } else {
      send(0, { type: end === 'leave' ? 'leave' : 'hidden' }, at)
      advanceMeet(state, all, at + bridge.graceMs)
      assert.equal(state.party?.phase, end === 'leave' ? 'cancelled' : 'lost')
    }
    for (const [i, id] of ids.entries()) {
      assert.equal(all[id].relics, undefined)
      assert.equal(all[id].pets[0].location, id)
      assert.deepEqual(all[id].stock, before[i])
    }
  }
})
test('a host in the middle of a five-screen line can invite a contiguous group only', () => {
  const { state, send, ids, all } = table(5)
  const lines = lineups(state, ids[2], 'hollow')
  assert.equal(lines.length, 5)
  for (const seats of [ids, [ids[0], ids[1]], [ids[0], ids[2], ids[3]], [ids[1], ids[2], ids[2]]]) {
    assert.throws(() => send(2, { type: 'inviteGame', kind: 'hollow', seats }))
  }
  send(2, { type: 'inviteGame', kind: 'hollow', seats: lines[0] })
  assert.throws(() => send(4, { type: 'joinGame', match: state.party!.id }))
  assert.throws(() => send(2, { type: 'go', to: ids[1] }))
  advanceMeet(state, all, start + F.inviteMs)
  assert.equal(state.party?.phase, 'cancelled')
})
