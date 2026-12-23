import { training as T } from './config'
import { type Save, type Pet, requireRule } from './life'

export type Skill = 'spin' | 'come'
export type Learned = { spin: number; come: number; last: number }
export type Teach = { type: 'teach'; skill: 'come' } | { type: 'teach'; skill: 'spin'; path: number[] }

// A bounded, normalized drawing. Winding rejects a line scribbled back
// and forth. Radial error rejects long ellipses and open spirals.
export function circle(path: number[]) {
  if (
    !Array.isArray(path) ||
    path.length % 2 !== 0 ||
    path.length < T.minimum * 2 ||
    path.length > T.points * 2 ||
    !path.every((x) => Number.isInteger(x) && x >= 0 && x <= T.grid)
  )
    return false
  const xs = path.filter((_, i) => !(i % 2)),
    ys = path.filter((_, i) => i % 2)
  const w = Math.max(...xs) - Math.min(...xs),
    h = Math.max(...ys) - Math.min(...ys)
  if (Math.min(w, h) < T.grid * T.minSpan || Math.min(w, h) < Math.max(w, h) * T.roundness) return false
  const cx = Math.min(...xs) + w * 0.5,
    cy = Math.min(...ys) + h * 0.5,
    r = (w + h) * 0.25
  let error = 0,
    angle = 0,
    travel = 0,
    prev = 0
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i] - cx,
      y = ys[i] - cy
    const d = Math.hypot(x, y) / r
    error += Math.abs(1 - d)
    const a = Math.atan2(y, x)
    if (i) {
      const turn = Math.atan2(Math.sin(a - prev), Math.cos(a - prev))
      angle += turn
      travel += Math.abs(turn)
    }
    prev = a
  }
  const wind = Math.abs(angle) / (2 * Math.PI)
  return (
    wind >= T.coverage &&
    wind <= 2 - T.coverage &&
    error / xs.length < T.maxDrift &&
    Math.abs(angle) >= travel * T.roundness &&
    Math.hypot(xs[0] - xs.at(-1)!, ys[0] - ys.at(-1)!) <= r * 0.87
  )
}
export function train(s: Save, p: Pet | undefined, a: Teach, t: number) {
  requireRule(
    p && p.location === s.id && !p.sleeping && !p.hidden && !s.travelling,
    'Bring your friend home and wake them up before practice.',
  )
  requireRule(a.skill === 'spin' || a.skill === 'come', 'Choose a trick.')
  const tricks = (p.tricks ??= { spin: 0, come: 0, last: -T.pauseMs })
  requireRule(t - tricks.last >= T.pauseMs, 'Give your friend a moment to catch up.')
  requireRule(tricks[a.skill] < T.repeats, 'Your friend knows that trick.')
  if (a.skill === 'spin') {
    requireRule(circle(a.path), 'Draw one complete circle.')
    requireRule(s.stock.berries >= T.price, 'Gather a berry for the reward.')
    s.stock.berries -= T.price
  }
  tricks[a.skill]++
  tricks.last = t
}

// Input is a transient on-device spectrum. A clear, sustained tonal peak
// distinguishes a whistle from a clap or wind. Only the cue crosses the wire.
export function whistleLevel(spectrum: Uint8Array, sampleRate: number) {
  const step = sampleRate / (spectrum.length * 2)
  let loudest = 0,
    bin = 0
  for (let i = 0; i < spectrum.length; i++)
    if (spectrum[i] > loudest) {
      loudest = spectrum[i]
      bin = i
    }
  if (loudest < T.peak || bin * step < T.minHz || bin * step > T.maxHz) return false
  for (let i = 0; i < spectrum.length; i++)
    if (Math.abs(i - bin) > 3 && spectrum[i] > loudest - T.contrast) return false
  return true
}
