import { day, festival as F } from './config'
import { postcard, requireRule, type Save } from './life'

export type Hollow = {
  id: string
  practice: boolean
  count: number
  opens: number
  until: number
  hits: string[]
  phase: 'playing' | 'won' | 'lost'
}

export function weekend(t: number) {
  return F.weekend.some((d) => new Date(t).getUTCDay() === d)
}
export function nextHollow(t: number) {
  const delta = (7 + F.weekendFirst - new Date(t).getUTCDay()) % 7
  return (Math.floor(t / day) + delta) * day
}
export function awaken(id: string, t: number, solo = false): Hollow {
  const opens = t + F.introMs
  return {
    id,
    practice: !weekend(t),
    count: 0,
    opens,
    until: opens + (solo ? F.weakSpotMs : F.openMs),
    hits: [],
    phase: 'playing',
  }
}

export type Strike = { type: 'strike'; match: string; pulse: number }

// Use only server arrival times. A delayed stroke can never land on a later
// pulse, and a second device logged into the same island cannot fill two seats.
export function strike(h: Hollow, team: Save[], s: Save, a: Strike, t: number) {
  requireRule(h.id === a.match && h.phase === 'playing' && a.pulse === h.count, 'That light has faded.')
  requireRule(team.includes(s) && !h.hits.includes(s.id), 'Wait for the next light.')
  requireRule(t >= h.opens && t < h.until, 'Strike while the light is open.')
  if (!h.hits.length) h.until = t + F.weakSpotMs + 1
  h.hits.push(s.id)
  if (h.hits.length !== team.length) return
  h.count++
  if (h.count === F.pulses) {
    h.phase = 'won'
    if (!h.practice)
      for (const winner of team) {
        winner.relics = (winner.relics || 0) + 1
        postcard(winner, t, 'The Hollow left a moonstone relic on your island.')
      }
    return
  }
  h.hits = []
  h.opens = t + F.nextPulseMs
  h.until = h.opens + (team.length === 1 ? F.weakSpotMs : F.openMs)
}
