import { festival } from './config'
import { requireRule } from './life'

const F = festival.race
export type Sprint = { type: 'boost'; match: string; beat: number }
export type Runner = { beat: number; extra: number; last: number; burst: number; finish: number }
export type Race = { start: number; length: number; runners: Runner[]; end: number }

export function raceStart(count: number, t: number): Race {
  const length = (count - F.margin * 2) * F.screenMs,
    start = t + festival.introMs
  const end = start + length
  return {
    length,
    start,
    end,
    runners: Array.from({ length: count }, () => ({
      beat: -1,
      extra: 0,
      last: start,
      burst: 0,
      finish: end,
    })),
  }
}
export function rhythm(r: Race, t: number) {
  const elapsed = (t - r.start) / F.beatMs
  const beat = Math.floor(elapsed),
    phase = elapsed - beat
  const strength = Math.max(0, 1 - Math.abs(phase - 0.5) / F.window)
  return { beat, phase, strength, open: t >= r.start && t < r.end && strength > 0 }
}
// Runs advance on server time. Only a tap inside the beat changes a
// trajectory. Ease the boost over a short interval, never jump the seam.
export function progress(r: Race, b: Runner, t: number) {
  const dt = Math.min(t, r.end) - r.start
  const unspent = b.burst * Math.min(1, Math.max(0, 1 - (Math.min(t, r.end) - b.last) / F.burstMs))
  return Math.min(1, Math.max(0, (dt + b.extra - unspent) / r.length))
}
export function boost(r: Race, index: number, a: Sprint, t: number) {
  const b = r.runners[index]
  const { beat, strength, open } = rhythm(r, t)
  requireRule(b && open && beat === a.beat && b.beat < beat, 'Tap once as the marker reaches gold.')
  const bonus = Math.round(F.bonusMs * (0.34 + 0.66 * strength))
  // A last-moment tap can win during the burst itself. Integrate the two
  // linear speeds to schedule a single, exact finish alarm.
  const left = b.finish - t,
    fast = left / (1 + bonus / F.burstMs)
  b.finish = t + Math.ceil(fast <= F.burstMs ? fast : left - bonus)
  b.extra += bonus
  b.burst = bonus
  b.last = t
  b.beat = beat
  r.end = Math.min(r.end, b.finish)
}
export const podium = (r: Race) =>
  r.runners.map((b, i) => ({ i, finish: b.finish })).sort((a, b) => a.finish - b.finish)
