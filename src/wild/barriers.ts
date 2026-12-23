import { range as R } from '../../shared/config'
type GroundPoint = { x: number; z: number }
type Resolve = (p: GroundPoint) => boolean
type Hull = {
  position: GroundPoint
  rotation: { y: number }
  scale: { x: number }
}
export const beam = (x: number) => 3.38 * (1 - 0.61 * Math.abs(x) ** 2.33 - 0.39 * Math.max(0, x) ** 2.8)
const margin = R.bodyRadius

// Outward facing planes of a schooner at the waterline. A separate
// transom keeps the stern blunt without adding a box around the bow.
const station = (i: number) => {
  const u = i / 12 - 1
  return [u * 11.95, beam(u) * 0.98]
}
const strakes = [
  [1, 0, 11.95],
  [-1, 0, 11.95],
]
for (let i = 0; i < 24; i++) {
  const [x, z] = station(i),
    [u, v] = station(i + 1)
  const len = Math.hypot(x - u, z - v)
  const a = (z - v) / len,
    b = (u - x) / len,
    d = a * x + b * z
  strakes.push([a, b, d], [a, -b, d])
}

export class Barriers {
  private fixed: Resolve[] = []
  private ships: Resolve[] = []
  post(x: number, z: number, radius: number) {
    const r = radius + margin
    this.fixed.push((p) => {
      const dx = p.x - x,
        dz = p.z - z
      const d = dx * dx + dz * dz
      if (d >= r * r) return false
      const k = d > 0 ? r / Math.sqrt(d) : 0
      p.x = x + (d === 0 ? r : dx * k)
      p.z = z + dz * k
      return true
    })
  }
  pier(x: number, z: number, width: number, depth: number, yaw: number) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const w = width / 2 + margin,
      h = depth / 2 + margin
    const extent = w * w + h * h
    this.fixed.push((p) => {
      const dx = p.x - x,
        dz = p.z - z
      if (dx * dx + dz * dz > extent) return false
      const u = dx * c - dz * s,
        v = dx * s + dz * c
      const a = w - Math.abs(u),
        b = h - Math.abs(v)
      if (a <= 0 || b <= 0) return false
      if (a < b) {
        const shift = u < 0 ? -a : a
        p.x += c * shift
        p.z -= s * shift
      } else {
        const shift = v < 0 ? -b : b
        p.x += s * shift
        p.z += c * shift
      }
      return true
    })
  }
  schooner(boat: Hull) {
    this.ships.push((p) => {
      const dx = p.x - boat.position.x,
        dz = p.z - boat.position.z,
        k = boat.scale.x
      if (dx * dx + dz * dz > (13 * k + margin) ** 2) return false
      const c = Math.cos(boat.rotation.y),
        s = Math.sin(boat.rotation.y)
      const u = c * dx - s * dz,
        v = c * dz + s * dx
      let depth = Infinity,
        nx = 0,
        nz = 0
      for (const [a, b, d] of strakes) {
        const over = d * k + margin - a * u - b * v
        if (over <= 0) return false
        if (over < depth) {
          depth = over
          nx = a
          nz = b
        }
      }
      p.x += (nx * c + nz * s) * depth
      p.z += (nz * c - nx * s) * depth
      return true
    })
  }
  resolve(p: GroundPoint, moving = true) {
    // Resolve twice where a pier touches a wall. Only boats move relative
    // to a stationary swimmer. No scene raycasts or per-frame mesh copies.
    let pushed = false
    for (const test of this.ships) if (test(p)) pushed = true
    if (!moving && !pushed) return
    for (let i = 0; i < 2; i++) {
      let hit = false
      for (const test of this.fixed) if (test(p)) hit = true
      if (!hit) break
    }
  }
  move(p: GroundPoint, dx: number, dz: number) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / margin))
    for (let j = 0; j < steps; j++) {
      p.x += dx / steps
      p.z += dz / steps
      this.resolve(p)
    }
  }
}
