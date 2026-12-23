import { festival } from './config'
import { requireRule } from './life'
const F = festival.hide
export type HideMove = { type: 'hide' | 'search'; match: string; island: number; spot: number }
export type Place = { island: number; spot: number }
export type Hint = 'near' | 'far' | 'here' | 'found'
export type Hide = {
  stage: 'hiding' | 'seeking' | 'found' | 'escaped' | 'late'
  answer?: Place
  clues: (Place & { by: string; hint: Hint; at: number })[]
  start: number
  end: number
  attempts: number
}
export const hiding = (n: number, t: number): Hide => ({
  stage: 'hiding',
  clues: [],
  start: t,
  end: t + F.chooseMs,
  attempts: n + F.extraTries,
})
export function hideTimeout(s: Hide) {
  s.stage = s.stage === 'hiding' ? 'late' : 'escaped'
}
export function hideMove(s: Hide, isHost: boolean, count: number, by: string, a: HideMove, t: number) {
  requireRule(t < s.end, 'Time is up.')
  const { island, spot } = a
  requireRule(
    Number.isInteger(island) &&
      island >= 0 &&
      island < count &&
      Number.isInteger(spot) &&
      spot >= 0 &&
      spot < F.spots.length,
    'Choose a hiding place.',
  )
  if (a.type === 'hide') {
    requireRule(isHost && s.stage === 'hiding', 'Let the leader hide first.')
    s.answer = { island, spot }
    s.stage = 'seeking'
    s.start = t
    s.end = t + F.seekMs
    return
  }
  requireRule(!isHost && s.stage === 'seeking' && s.answer, 'Wait for the search.')
  requireRule(!s.clues.some((q) => q.island === island && q.spot === spot), 'Already checked.')
  requireRule(!s.clues.some((q) => q.by === by && t - q.at < F.pauseMs), 'Let the trail settle.')
  const distance = Math.abs(s.answer.island - island)
  const hint: Hint =
    distance > 1 ? 'far' : distance === 1 ? 'near' : s.answer.spot === spot ? 'found' : 'here'
  s.clues.push({ island, spot, by, at: t, hint })
  if (hint === 'found') s.stage = 'found'
  else if (s.clues.length >= s.attempts) s.stage = 'escaped'
}
