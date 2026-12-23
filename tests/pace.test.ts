import test from 'node:test'
import assert from 'node:assert/strict'
import { newRun, raceTime, validRun, record, trace } from '../src/wild/pace'
import { range as R } from '../shared/config'

test('The finish toast and the saved split use identical centisecond rounding', () => {
  assert.equal(raceTime(15274.7), '15.28 s')
  assert.equal(raceTime(15274.7), raceTime(15275))
  assert.equal(raceTime(15274.2), '15.27 s')
  assert.equal(raceTime(999.8), '1.00 s')
})
test('Each gate is recorded exactly even between ordinary samples. The final record stays compact.', () => {
  const run = newRun()
  let t = 0
  let x: number = R.spawn[0]
  let z: number = R.spawn[1]
  for (const [gx, gz] of R.run) {
    const dx = gx - x,
      dz = gz - z
    const steps = Math.ceil((60 * Math.hypot(dx, dz)) / R.walk)
    for (let k = 1; k <= steps; k++) {
      t += 1 / 60
      record(
        run,
        t,
        x + (dx * k) / steps,
        z + (dz * k) / steps,
        Math.atan2(-dx, -dz),
        R.walk,
        0,
        k === steps,
      )
    }
    x = gx
    z = gz
  }
  assert.equal(run.gates.length, R.run.length)
  assert(validRun(JSON.parse(JSON.stringify(run)), t))
  assert.equal(trace(run, run.gates[2] / 1000)?.x, R.run[2][0])
  assert.equal(trace(run, run.gates[5] / 1000)?.z, R.run[5][1])
  assert.equal(trace(run, t + 1), undefined)
  assert(JSON.stringify(run).length < 48000)
})

test('Pace interpolation takes the short angle and holds still across a pause', () => {
  const run = newRun()
  record(run, 0.2, 1, 299, 3.12, R.walk, 0.1)
  record(run, 0.3, 1.5, 298, -3.12, R.walk, 0.25)
  const mid = trace(run, 0.25)!
  assert.equal(mid.x, 1.25)
  assert(Math.abs(mid.heading - Math.PI) < 0.001)
  assert.equal(mid.height, 0.175)
  record(run, 30, 2, 297, 0, R.walk, 0)
  assert.equal(trace(run, 20)?.speed, 0)
  assert.equal(trace(run, 20)?.x, 1.5)
})

test('Missing, stale, damaged or out-of-bounds replays are ignored', () => {
  const run = newRun()
  assert(!validRun(undefined, 0))
  assert(!validRun(run, 10))
  for (const [i, [x, z]] of R.run.entries()) record(run, (i + 1) * 4, x, z, 0, 10, 0, true)
  const best = R.run.length * 4
  assert(validRun(run, best))
  assert(!validRun(run, best + 1))
  const stale = structuredClone(run)
  stale.path[3][2] += 1000
  assert(!validRun(stale, best))
  run.path[1][0] = run.path[2][0]
  assert(!validRun(run, best))
  run.path[1][2] = Infinity
  assert(!validRun(run, best))
})
