import test from 'node:test'
import assert from 'node:assert/strict'
import { randomGenes, features, loci, seedRandom } from '../shared/genes'
import { knee, gait } from '../src/creature'
test('all generated anatomy and voice variants are in range', () => {
  const rng = seedRandom(17)
  const diversity = new Set()
  for (let i = 0; i < 500; i++) {
    const g = randomGenes(rng)
    for (const k of loci) assert.ok(g[k] >= 0 && g[k] < features[k])
    diversity.add(JSON.stringify(g))
  }
  assert.ok(diversity.size > 490)
})
test('planted foot stays at the same ground position', () => {
  for (const d of [0, 2, 8, 15, 21, 28]) {
    assert.ok(Math.abs(gait(d, 1).along + d - 14.5) < 1e-6)
    assert.equal(gait(d, 1).lift, 0)
  }
  assert.ok(gait(43, 1).lift > 13)
})
test('two-link IK reaches the target and handles an unreachable step', () => {
  const k = knee({ x: 0, y: 0 }, { x: 0, y: 30 }, 17, 1)
  assert.equal(Math.hypot(k.x, k.y), 17)
  assert.equal(Math.hypot(k.x, k.y - 30), 17)
  assert.deepEqual(knee({ x: 0, y: 0 }, { x: 0, y: 50 }, 17, 1), { x: 0, y: 25 })
})
