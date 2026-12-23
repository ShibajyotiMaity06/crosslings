import { festival } from './config'
import { requireRule } from './life'
const F = festival.football
export type Kick = { type: 'kick'; match: string; turn: number; lane: number; aim: number }
export type Pitch = {
  stage: 'serve' | 'flight' | 'goal' | 'full'
  player: number
  lanes: number[]
  from: number
  target: number
  score: number[]
  turn: number
  streak: number
  start: number
  end: number
}
const centre = Math.floor(F.lanes / 2)
export function kickoff(t: number): Pitch {
  const start = t + festival.introMs
  return {
    stage: 'serve',
    player: 0,
    lanes: [centre, centre],
    from: centre,
    target: centre,
    score: [0, 0],
    turn: 0,
    streak: 0,
    start,
    end: start + F.serveMs,
  }
}
function goal(p: Pitch, t: number) {
  const scorer = 1 - p.player
  p.turn++
  p.score[scorer]++
  p.stage = p.score[scorer] >= F.goals ? 'full' : 'goal'
  p.start = t
  p.end = t + F.goalMs
}
// Only a shot, a goal and a serve change server state. Position and spin
// between those timestamps are reconstructed by each screen independently.
export function expireBall(p: Pitch, t: number) {
  if (p.stage === 'full' || p.end > t) return
  if (p.stage !== 'goal') {
    goal(p, p.end)
    return
  }
  const next = kickoff(p.end - festival.introMs)
  Object.assign(p, next, { player: p.player, turn: p.turn + 1, score: p.score })
}
export function tackleOpens(p: Pitch) {
  return p.stage === 'serve' ? p.start : p.end - F.tackleMs
}
export function canKick(p: Pitch, index: number, t: number) {
  return (
    (p.stage === 'serve' || p.stage === 'flight') &&
    index === p.player &&
    t >= tackleOpens(p) &&
    t < p.end
  )
}
export function kick(p: Pitch, index: number, a: Kick, t: number) {
  requireRule(p.turn === a.turn && canKick(p, index, t), 'Wait until the ball reaches your goal area.')
  requireRule(
    [a.lane, a.aim].every((k) => Number.isInteger(k) && k >= 0 && k < F.lanes),
    'Choose a lane.',
  )
  if (p.stage === 'flight') {
    p.lanes[index] = a.lane
    if (a.lane !== p.target) {
      goal(p, t)
      return
    }
    p.streak++
  }
  p.from = p.lanes[index]
  p.target = p.stage === 'serve' ? a.lane : a.aim
  p.player = 1 - index
  p.turn++
  p.stage = 'flight'
  p.start = t + F.returnDelayMs
  p.end = p.start + Math.max(F.minFlightMs, F.flightMs - p.streak * F.fasterMs)
}
export function laneX(i: number) {
  return (i + 0.5) / F.lanes
}
export function ballPosition(p: Pitch, t: number) {
  const f = Math.min(1, Math.max(0, (t - p.start) / (tackleOpens(p) - p.start)))
  const blend = f * f * (3 - 2 * f)
  const bend = 0.114 * Math.sin(Math.PI * f * 2) * (p.turn % 2 ? 1 : -1)
  const y = 0.15 + 0.7 * f
  return {
    x: laneX(p.from) * (1 - blend) + laneX(p.target) * blend + bend,
    y: p.player === 1 ? y : 1 - y,
    lift: Math.sin(Math.PI * f),
  }
}
