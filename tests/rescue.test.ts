import test from 'node:test'
import assert from 'node:assert/strict'
import { table, saturday } from './table'
import { festival } from '../shared/config'
import { advanceMeet, nextDeadline } from '../shared/meet'
import { lineups } from '../shared/games'
import { cool, heatAt } from '../shared/rescue'
const F = festival.rescue

function prepare() {
  const r = table(3),
    { state, all, ids, send } = r
  const seats = ids.slice(0, 2)
  assert.deepEqual(lineups(state, ids[0], 'rescue'), [seats])
  send(0, { type: 'inviteGame', kind: 'rescue', seats })
  const match = state.party!.id
  send(1, { type: 'joinGame', match })
  function tap(i: number, offset: number, on = true) {
    send(i, { type: 'warm', match, on }, saturday + offset)
  }
  function run(offset: number) {
    advanceMeet(state, all, saturday + offset)
  }
  return { ...r, tap, run, egg: state.party!.rescue!, x: all[ids[0]], y: all[ids[1]] }
}
test('only actual overlap counts and two friends record one release, no new pets or family eggs', () => {
  const { state, all, ids, tap, run, egg, x, y } = prepare()
  assert.throws(() => tap(2, 0))
  tap(0, 0)
  assert.throws(() => tap(0, 100))
  tap(1, 1200)
  assert.equal(heatAt(egg, saturday + 1900), 700)
  tap(1, 2100, false)
  assert.equal(egg.heat, 900)
  tap(1, 3000)
  assert.equal(nextDeadline(state), saturday + 3000 + F.warm - 900)
  run(3000 + F.warm - 901)
  assert.deepEqual(Object.keys(x.rescues || {}), [])
  run(3000 + F.warm - 900)
  assert.equal(state.party?.phase, 'won')
  run(F.duration + 500)
  assert.equal(x.pets.length, 1)
  assert.equal(y.pets.length, 1)
  assert(!x.eggs?.length)
  assert.equal(x.rescues?.total, 1)
  assert.deepEqual(y.rescues, x.rescues)
  assert.deepEqual(y.rescues?.recent[0].genes, egg.animal.genes)
  assert.equal(all[ids[2]].rescues, undefined)
  assert.equal(lineups(state, x.id, 'rescue').length, 0)
})
test('an unattended egg cannot hatch, and late alarms do not award a partial rescue', () => {
  const { tap, run, state, x, egg } = prepare()
  tap(0, 0)
  tap(1, F.pulse + 170)
  run(F.duration)
  assert.equal(egg.heat, 0)
  assert.equal(x.rescues, undefined)
  assert.equal(state.party?.phase, 'lost')
})
test('a disconnect, screen lock or raised bridge immediately pauses the shared warmth', () => {
  for (const cause of ['offline', 'hidden', 'raise'] as const) {
    const { ids, send, state, x, egg, run, tap } = prepare()
    tap(0, 0)
    tap(1, 0)
    const stop = F.warm - 1
    if (cause === 'offline') cool(state.party, ids[0], saturday + stop)
    else send(0, { type: cause }, saturday + stop)
    assert.equal(egg.heat, stop)
    run(F.duration)
    assert.equal(x.rescues, undefined)
    assert.notEqual(state.party?.phase, 'won')
  }
})
