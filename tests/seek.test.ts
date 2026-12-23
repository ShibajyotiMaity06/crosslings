import test from 'node:test'
import assert from 'node:assert/strict'
import { table, saturday } from './table'
import { advanceMeet, view, nextDeadline } from '../shared/meet'
import { festival } from '../shared/config'
import { type HideMove } from '../shared/seek'
const F = festival.hide
function play(n = 5) {
  const r = table(n),
    { state, ids, send } = r
  send(0, { type: 'inviteGame', kind: 'hide', seats: ids })
  const match = state.party!.id
  for (let i = 1; i < n; i++) send(i, { type: 'joinGame', match })
  const hide = state.party!.hide!
  const move = (island: number, spot: number, type: HideMove['type'] = 'search'): HideMove => ({
    type,
    match,
    island,
    spot,
  })
  return { ...r, match, hide, move }
}
test('only the hider receives the answer until a correct search', () => {
  const { state, send, all, ids, move, hide } = play()
  assert.throws(() => send(2, move(3, 1)))
  assert.throws(() => send(1, move(2, 2, 'hide')))
  assert.throws(() => send(0, move(2, -1, 'hide')))
  assert.throws(() => send(0, move(7, 1, 'hide')))
  send(0, move(4, 2, 'hide'))
  assert.throws(() => send(0, move(1, 1, 'hide')))
  assert.throws(() => send(0, move(4, 2)))
  const json = (i?: string) => JSON.stringify(view(state, all, i))
  for (const i of ids.slice(1)) assert(!json(i).includes('"answer"'))
  assert(!json().includes('"answer"'))
  assert(json(ids[0]).includes('"answer"'))
  assert.equal(nextDeadline(state), hide.end)
  send(1, move(1, 1))
  assert.throws(() => send(1, move(3, 0)))
  assert.throws(() => send(3, move(1, 1)))
  send(2, move(3, 0))
  send(3, move(4, 0))
  assert.deepEqual(
    hide.clues.map((c) => c.hint),
    ['far', 'near', 'here'],
  )
  assert(!json(ids[4]).includes('"answer"'))
  send(4, move(4, 2))
  assert.equal(state.party?.phase, 'won')
  assert.equal(hide.stage, 'found')
  assert(json(ids[2]).includes('"answer"'))
  assert.throws(() => send(1, move(0, 0)))
})
test('time limits resolve picking and searching without a client timer', () => {
  for (const picked of [false, true]) {
    const { send, move, state, all, hide } = play(2)
    if (picked) send(0, move(1, 1, 'hide'))
    advanceMeet(state, all, hide.end)
    assert.equal(hide.stage, picked ? 'escaped' : 'late')
    assert.equal(state.party?.phase, picked ? 'won' : 'lost')
  }
})
test('the team shares a finite supply of searches', () => {
  const { send, move, hide } = play(2)
  send(0, move(1, 2, 'hide'))
  for (let i = 0; i < hide.attempts; i++)
    send(1, move(Math.floor(i / 3), i % 3), saturday + i * F.pauseMs)
  assert.equal(hide.stage, 'escaped')
})
