import { test } from 'node:test'
import assert from 'node:assert/strict'
import { projectStep, bridgeStride } from '../shared/projection'
import { gait } from '../src/creature'

test('the receiving foot continues forward on all rotated seams and uneven screens', () => {
  for (const outgoing of [true, false]) {
    for (const end of [
      { x: 470, y: 0 },
      { x: -270, y: 0 },
      { x: 0, y: 710 },
      { x: 0, y: -999 },
    ]) {
      const at = (f: number) => projectStep({ x: 18, y: 60 }, end, f, outgoing)
      const a = at(0.498),
        b = at(0.5),
        c = at(0.502)
      assert.equal(b.x, end.x)
      assert.equal(b.y, end.y)
      assert.equal(Math.abs(b.step), 0)
      assert.equal(b.blend, 1)
      assert.ok(a.step < b.step && b.step < c.step)
      for (const scale of [0.7, 1, 1.55]) {
        const before = gait(bridgeStride(a.step, scale), 1)
        const after = gait(bridgeStride(c.step, scale), 1)
        assert.equal(before.lift + after.lift, 0)
        const d = (after.along - before.along) * scale
        assert.ok(Math.abs(c.x - a.x + d * c.dx) < 1e-6)
        assert.ok(Math.abs(c.y - a.y + d * c.dy) < 1e-6)
      }
    }
  }
})
