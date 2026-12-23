import test from 'node:test'
import assert from 'node:assert/strict'
import { festival } from '../shared/config'
import { advanceMeet, nextDeadline } from '../shared/meet'
import { lineups } from '../shared/games'
import { tackleOpens, canKick, ballPosition, laneX, type Kick } from '../shared/football'
import { table } from './table'

function play() {
  const r = table(3),
    { state, ids, send } = r
  const seats = ids.slice(0, 2)
  assert.deepEqual(lineups(state, ids[0], 'football'), [seats])
  send(0, { type: 'inviteGame', kind: 'football', seats })
  const match = state.party!.id
  send(1, { type: 'joinGame', match })
  const ball = state.party!.football!
  const stroke = (lane = 1, aim = 1): Kick => ({ type: 'kick', match, turn: ball.turn, lane, aim })
  return { ...r, match, ball, stroke }
}
test('shots cross the seam, a timed block returns the ball and a miss scores', () => {
  const { send, stroke, ball, state } = play()
  const first = stroke(2)
  assert.throws(() => send(2, first, ball.start))
  assert.throws(() => send(1, first, ball.start))
  assert.throws(() => send(0, stroke(9), ball.start))
  assert.throws(() => send(0, first, ball.start - 1))
  send(0, first, ball.start)
  assert.equal(ball.player, 1)
  assert.equal(nextDeadline(state), ball.end)
  assert.equal(ballPosition(ball, (ball.start + tackleOpens(ball)) / 2).y, 0.5)
  assert.equal(ballPosition(ball, tackleOpens(ball)).x, laneX(2))
  assert.throws(() => send(1, stroke(2), tackleOpens(ball) - 1))
  assert.throws(() => send(1, first, tackleOpens(ball)))
  send(1, stroke(2, 0), tackleOpens(ball))
  assert.equal(ball.streak, 1)
  assert.equal(ball.target, 0)
  send(0, stroke(2, 1), ball.end - 1)
  assert.deepEqual(ball.score, [0, 1])
  assert.equal(ball.stage, 'goal')
  assert(!canKick(ball, 0, ball.start))
})
test('late alarms finish an abandoned match in order, even with no more actions', () => {
  const { state, all, ball } = play()
  advanceMeet(state, all, ball.end + 100000)
  assert.equal(state.party?.phase, 'won')
  assert.deepEqual(ball.score, [0, festival.football.goals])
  assert.equal(ball.stage, 'full')
})
test('a long rally cannot remove the return window or give occupied islands a second game', () => {
  const { send, stroke, ball, ids } = play()
  assert.throws(() => send(2, { type: 'inviteGame', kind: 'football', seats: ids.slice(1) }))
  for (let i = 0; i < 75; i++) {
    send(ball.player, stroke(ball.target, i % 3), tackleOpens(ball))
    assert(ball.end - ball.start >= festival.football.minFlightMs)
  }
  assert.deepEqual(ball.score, [0, 0])
})
