import { range as R } from '../../shared/config'

// Local trail record. Values are quantised to milliseconds, centimetres
// and milliradians. Nothing refers to the handset's physical position.
type Sample = [ms: number, x: number, z: number, heading: number, speed: number, height: number]
export interface TrailRecord {
  path: Sample[]
  gates: number[]
}
export interface Runner {
  x: number
  z: number
  heading: number
  speed: number
  height: number
}
// Round once from the same integer millisecond clock as the gate table.
// Otherwise a 15.2747 s finish can display as 15.27 and 15.28 together.
export function raceTime(ms: number) {
  return (Math.round(Math.round(ms) / 10) / 100).toFixed(2) + ' s'
}
const maxTime = R.trailTime * 1000
const { sampleMs } = R.pace
export function newRun(): TrailRecord {
  return { path: [[0, R.spawn[0] * 100, R.spawn[1] * 100, 0, 0, 0]], gates: [] }
}
export function record(
  run: TrailRecord,
  elapsed: number,
  x: number,
  z: number,
  heading: number,
  speed: number,
  height: number,
  gate = false,
) {
  const last = run.path.at(-1)![0]
  const time = Math.round(elapsed * 1000)
  if (time <= last || time > maxTime || (!gate && time - last < sampleMs)) return
  run.path.push([
    time,
    Math.round(x * 100),
    Math.round(z * 100),
    Math.round(Math.atan2(Math.sin(heading), Math.cos(heading)) * 1000),
    Math.round(speed * 100),
    Math.round(height * 100),
  ])
  if (gate) run.gates.push(time)
}

// Ignore old or partial data while preserving any earlier best time. Bounds
// are also used before interpolating the route into the scene.
export function validRun(run: TrailRecord | undefined, best: number): boolean {
  if (!run || !Array.isArray(run.path) || !Array.isArray(run.gates)) return false
  if (
    run.gates.length !== R.run.length ||
    run.path.length <= R.run.length ||
    run.path.length > Math.ceil(maxTime / sampleMs) + R.run.length + 1
  )
    return false
  let previous = -1
  let gate = 0
  for (const point of run.path) {
    if (!Array.isArray(point) || point.length !== 6 || !point.every(Number.isSafeInteger)) return false
    const [time, x, z, yaw, speed, air] = point
    if (
      time <= previous ||
      time > maxTime ||
      Math.max(Math.abs(x), Math.abs(z)) > R.edge * 100 ||
      Math.abs(yaw) > Math.round(Math.PI * 1000) ||
      speed < 0 ||
      speed > R.sprint * 100 ||
      air < 0 ||
      air > R.jump * 100
    )
      return false
    if (previous < 0 && (time !== 0 || x !== R.spawn[0] * 100 || z !== R.spawn[1] * 100)) return false
    if (time === run.gates[gate]) {
      const [gx, gz] = R.run[gate]
      if (Math.hypot(x / 100 - gx, z / 100 - gz) > R.trailWidth + 0.01) return false
      gate++
    }
    previous = time
  }
  return gate === R.run.length && previous === run.gates.at(-1) && previous === Math.round(best * 1000)
}

export function trace(run: TrailRecord, elapsed: number): Runner | undefined {
  const t = elapsed * 1000
  const q = run.path
  if (q.length < 2 || t < 0 || t > q[q.length - 1][0]) return
  let lower = 0,
    upper = q.length - 1
  while (lower + 1 < upper) {
    const i = (lower + upper) >>> 1
    if (q[i][0] <= t) lower = i
    else upper = i
  }
  const a = q[lower],
    b = q[upper]
  // A pause or tab switch leaves the fox where it was. Interpolate only
  // at the end of that gap so it never slowly slides down the trail.
  const f = Math.max(0, 1 - (b[0] - t) / Math.min(b[0] - a[0], sampleMs * 2))
  const mix = (i: number) => (a[i] + (b[i] - a[i]) * f) / 100
  const delta = (b[3] - a[3]) * 0.001
  return {
    x: mix(1),
    z: mix(2),
    heading: a[3] * 0.001 + Math.atan2(Math.sin(delta), Math.cos(delta)) * f,
    speed: f === 0 && b[0] - t > sampleMs * 2 ? 0 : mix(4),
    height: mix(5),
  }
}
