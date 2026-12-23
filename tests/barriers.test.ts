import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Barriers, beam } from '../src/wild/barriers'
import { range as R } from '../shared/config'

test('the approach to a tower stays outside even through a long step, and lets the player slide', () => {
  const building = new Barriers()
  building.post(8, -1, 4.2)
  const p = { x: 0, z: -1 }
  building.move(p, 15, 0)
  assert(Math.abs(p.x - (8 - 4.2 - R.bodyRadius)) < 0.0001)
  building.move(p, 2, 3)
  assert(p.z > 2)
  assert(Math.hypot(p.x - 8, p.z + 1) >= 4.2 + R.bodyRadius - 1e-6)
})
test('the arched crossing is open along its axis and solid at the jambs at any angle', () => {
  for (let i = 0; i < 40; i++) {
    const a = (i * Math.PI) / 20,
      s = Math.sin(a),
      c = Math.cos(a)
    const b = new Barriers()
    for (const k of [-1, 1]) b.pier(c * 3.2 * k, -s * 3.2 * k, 1.59, 2.15, a)
    for (const u of [-3.2, -0.95, 0.95, 3.2]) {
      const p = { x: c * u - 5 * s, z: -s * u - 5 * c }
      b.move(p, 10 * s, 10 * c)
      const v = p.x * s + p.z * c
      if (Math.abs(u) > 2) assert(v < -1.4)
      else assert(Math.abs(v - 5) < 1e-7)
    }
  }
})
test('boat collision follows drift, heading and scale on both sides and ends', () => {
  for (const k of [0.57, 1, 1.43]) {
    const boat = { position: { x: -20, z: 17 }, rotation: { y: 0 }, scale: { x: k } }
    const b = new Barriers()
    b.schooner(boat)
    for (const a of [0.64, -1.24, -2.8]) {
      boat.rotation.y = a
      const s = Math.sin(a),
        c = Math.cos(a)
      for (const side of [-1, 1]) {
        const p = { x: -20 + 12 * s * side, z: 17 + 12 * c * side }
        b.move(p, -12 * s * side, -12 * c * side)
        assert(Math.hypot(p.x + 20, p.z - 17) >= beam(0) * 0.97 * k)
        const bow = { x: -20 + 18 * c * side, z: 17 - 18 * s * side }
        b.move(bow, -10 * c * side, 10 * s * side)
        assert(Math.hypot(bow.x + 20, bow.z - 17) >= 11.9 * k)
      }
    }
    const p = { x: 0, z: 0 }
    b.resolve(p, false)
    assert.deepEqual(p, { x: 0, z: 0 })
    boat.position.x = boat.position.z = 0
    b.resolve(p, false)
    assert(Math.hypot(p.x, p.z) > k * 3)
  }
})
