import test from 'node:test'
import assert from 'node:assert/strict'
import { festival } from '../shared/config'
import { advanceMeet, nextDeadline } from '../shared/meet'
import { progress, rhythm, podium, type Sprint } from '../shared/race'
import { table } from './table'
const F = festival.race
function play(n = 5) {
  const r = table(n),
    { state, ids, send } = r
  send(0, { type: 'inviteGame', kind: 'race', seats: ids })
  const match = state.party!.id
  for (let i = 1; i < n; i++) send(i, { type: 'joinGame', match })
  const race = state.party!.race!
  const tap = (beat = 0): Sprint => ({ type: 'boost', match, beat })
  return { ...r, match, race, tap }
}
test('a five-screen track has one lane per pet, an exact crossing and one win', () => {
  const { send, tap, race, state, all } = play()
  assert.equal(race.runners.length, 5)
  const t = race.start + F.beatMs * 0.5
  const goal = race.end
  assert.equal(progress(race, race.runners[2], race.start - 1), 0)
  assert.equal(rhythm(race, t).strength, 1)
  assert.throws(() => send(0, tap(), race.start))
  const before = progress(race, race.runners[2], t)
  send(2, tap(), t)
  assert.throws(() => send(2, tap(), t))
  assert.throws(() => send(2, tap(4), t))
  assert.equal(progress(race, race.runners[2], t), before)
  send(1, tap(), t + F.beatMs * F.window * 0.5)
  assert.equal(race.end, goal - F.bonusMs)
  assert.equal(nextDeadline(state), race.end)
  assert.equal(podium(race)[0].i, 2)
  assert.equal(progress(race, race.runners[2], race.end), 1)
  advanceMeet(state, all, race.end)
  assert.equal(state.party?.phase, 'won')
  assert.throws(() => send(0, tap(), race.end))
})
test('a late sprint cannot rewind time or finish before the burst reaches the line', () => {
  const { send, tap, race } = play(2)
  const beat = Math.floor(race.length / F.beatMs)
  const t = Math.min(race.end - 1, race.start + F.beatMs * (beat + 0.5))
  assert.equal(rhythm(race, t).open, true)
  {
    send(0, tap(beat), t)
    assert(race.end > t)
    assert(progress(race, race.runners[0], race.end - 1) < 1)
    assert.equal(progress(race, race.runners[0], race.end), 1)
  }
})
test('ties stay ties, and lifting a middle phone ends the run with all pets home', () => {
  const { race, send, state, all, ids, pet } = play(4)
  assert.equal(podium(race).filter((i) => i.finish === race.end).length, 4)
  send(1, { type: 'raise' }, race.start)
  advanceMeet(state, all, race.end)
  assert.equal(state.party?.phase, 'cancelled')
  for (const [i, id] of ids.entries()) assert.equal(pet(i).location, id)
})
