import * as T from 'three'
import { studio, vec, tau } from './artisan'
import { Joinery, grain } from './jetty'
import { seedRandom } from '../../shared/genes'
import type { World } from './world'

const X = vec(1),
  Y = vec(0, 1),
  Z = vec(0, 0, 1)
const copper = 0xb18d55,
  gold = 0xe1b36b,
  dark = 0x544338,
  rope = 0xcead7a
// Eastwatch's silent alarm. The lip turns back into the mouth to keep the
// inner wall and the clapper visible from under the roof.
export function belfry(w: World, x: number, z: number) {
  const { origin, metal, place, install } = studio(w, x - 2.55, z - 5.76)
  const timbers = new Joinery()
  const r = seedRandom(77)
  const yaw = 0.43
  const shade = () => new T.Color(0x705642).lerp(new T.Color(0xc1a673), r()).getHex()
  const timber = (a: T.Vector3, b: T.Vector3, width: number, depth: number, ref = Z) =>
    timbers.plank(a, b, width, depth, ref, shade())
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const base = vec(s * 1.72, -0.65, t * 0.862)
      const joint = vec(s * 1.37, 3.63, t * 0.69)
      timber(base, joint, 0.266, 0.315)
      timber(vec(s * 1.53, 1.35, t * 0.78), vec(s * 1.58, -0.242, t * 1.61), 0.196, 0.21, X)
      timber(vec(s * 1.43, 2.57, t * 0.66), vec(s * 0.726, 3.39, t * 0.66), 0.193, 0.167)
      for (const h of [0.51, 2.764, 3.28]) {
        const p = base.clone().lerp(joint, (h + 0.65) / 4.28)
        metal.ellipsoid(p.addScaledVector(Z, t * 0.155), 0.048, 0.048, 0.031, copper, 8)
      }
    }
    timber(vec(-1.987, 3.54, s * 0.709), vec(1.963, 3.54, s * 0.709), 0.298, 0.292)
    timber(vec(s * 1.49, 0.373, -1.521), vec(s * 1.49, 0.373, 1.521), 0.219, 0.185, X)
    timber(vec(s * 1.45, 3.456, -1.15), vec(s * 1.45, 3.456, 1.15), 0.31, 0.33, X)
    for (const end of [-1, 1]) {
      timber(vec(end * 1.518, 3.49, s * 1.36), vec(end * 1.518, 4.68, 0), 0.221, 0.191, X)
    }
    for (let k = 0; k < 15; k++) {
      if ((s > 0 && [1, 4, 5, 10].includes(k)) || (s < 0 && k === 12)) continue
      const dx = k * 0.272 - 1.906
      const end = r() > 0.866 ? 0.59 + r() * 0.21 : 1
      timber(
        vec(dx, 4.751, 0),
        vec(dx, 4.783 - end * 1.223, s * 1.534 * end),
        0.27,
        0.114,
        X.clone().cross(vec(0, -1.22, s * 1.534)),
      )
    }
  }
  timber(vec(-2.12, 4.74, 0), vec(2.13, 4.74, 0), 0.21, 0.227, Y)
  timber(vec(-1.448, 3.37, 0), vec(1.46, 3.37, 0), 0.27, 0.31)
  metal.ring(vec(0, 3.196, 0), X, Y, 0.239, 0.076, dark)
  metal.rod(vec(0, 2.971, 0), vec(0, 1.311, 0), 0.048, dark)
  metal.ellipsoid(vec(0, 1.455, 0), 0.153, 0.213, 0.153, dark, 16)
  const profile = [
    [0.001, 3.046],
    [0.196, 3.03],
    [0.229, 2.931],
    [0.441, 2.889],
    [0.528, 2.813],
    [0.62, 2.721],
    [0.651, 2.632],
    [0.66, 2.535],
    [0.686, 2.316],
    [0.733, 2.11],
    [0.818, 1.943],
    [0.925, 1.813],
    [1.016, 1.747],
    [1.027, 1.692],
    [1.006, 1.668],
    [0.899, 1.683],
    [0.773, 1.808],
    [0.629, 2.092],
    [0.514, 2.602],
    [0.001, 2.809],
  ]
  for (const [j, [radius, y]] of profile.entries()) {
    const [rp, yp] = profile[Math.max(0, j - 1)],
      [rn, yn] = profile[Math.min(profile.length - 1, j + 1)]
    for (let k = 0; k <= 64; k++) {
      const a = (k / 64) * tau
      const radial = vec(Math.sin(a), 0, Math.cos(a))
      const normal = radial
        .clone()
        .multiplyScalar(yp - yn)
        .addScaledVector(Y, rn - rp)
        .normalize()
      const pos = radial.clone().multiplyScalar(radius).addScaledVector(Y, y)
      pos.y += Math.sin(a * 8.0) * 0.006
      const col = new T.Color(j > 14 ? dark : j === 12 ? gold : copper)
      const i = metal.vertex(pos, normal, col, k / 64, y)
      if (k && j) metal.quad(i - 66, i - 1, i, i - 65)
    }
  }
  for (const [h, radius, w] of [
    [2.775, 0.594, 0.029],
    [2.593, 0.655, 0.026],
    [2.514, 0.668, 0.019],
    [2.106, 0.727, 0.028],
    [2.047, 0.77, 0.019],
    [1.86, 0.906, 0.023],
    [1.766, 0.998, 0.02],
  ]) {
    metal.ring(vec(0, h, 0), X, Z, radius, w, gold, 40, 6)
  }
  for (let j = 0; j < 14; j++) {
    const a = (j * tau) / 14
    const radial = vec(Math.sin(a), 0, Math.cos(a)),
      tangent = vec(Math.cos(a), 0, -Math.sin(a))
    const center = radial.clone().multiplyScalar(0.703).addScaledVector(Y, 2.305)
    metal.ring(center, tangent, Y.clone().addScaledVector(radial, -0.16), 0.101, 0.014, gold, 14, 5)
    metal.ellipsoid(center, 0.038, 0.062, 0.039, gold, 7)
  }
  const ropePath = new T.CatmullRomCurve3([
    vec(0, 1.385, 0),
    vec(0.061, 0.633, 0.083),
    vec(0.263, 0.144, 0.212),
    vec(0.724, 0.099, 0.217),
    vec(1.216, 0.32, 0.17),
    vec(1.531, 0.472, 0.14),
  ]).getPoints(38)
  timbers.stem(
    ropePath,
    ropePath.map(() => 0.029),
    7,
    new T.Color(rope),
  )
  for (let j = 0; j < 3; j++) {
    metal.ring(vec(1.533, 0.432 + j * 0.072, 0.156), X, Z, 0.156, 0.039, rope, 14, 6)
  }
  for (let i = 0; i < 4; i++) {
    const p = vec(-1.75 - r() * 0.6, 0.077, r() * 2.62 - 2)
    timber(p, p.clone().add(vec(0.224, r() * 0.104, 1.519 + r() * 0.4)), 0.23, 0.093, Y)
  }
  place(timbers, grain(w), origin, yaw, 1, 142)
  install(origin, yaw, 1, 142)
}
