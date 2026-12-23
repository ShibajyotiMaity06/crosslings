import { Color } from 'three'
import type { World } from './world'
import { vec, spin, studio, tau } from './artisan'

const X = vec(1),
  Y = vec(0, 1),
  Z = vec(0, 0, 1)
const patina = 0x547a70,
  gilt = 0xe2aa5a,
  copper = 0xa65d3b,
  gunmetal = 0x514436

// The old sundial in the Ashen Circle. The polar axis, equatorial bands,
// ecliptic and month divisions share one local frame.
export function armillary(w: World, x: number, z: number) {
  const { metal: m, glass: g, install, origin } = studio(w, x + 0.24, z - 10.5)
  const center = vec(0, 2.947, 0)
  const polar = vec(0.39, 0.83, 0.4).normalize(),
    east = polar.clone().cross(Z).normalize()
  const north = east.clone().cross(polar)
  const ecliptic = polar.clone().applyAxisAngle(east, 0.41)
  const tilt = east.clone().cross(ecliptic)
  m.sweep(
    [
      [0, -1.29, 0, 1.65],
      [0, 0.11, 0, 1.61],
      [0, 0.247, 0, 1.33],
      [0, 0.37, 0, 1.37],
      [0, 0.437, 0, 1.12],
      [0, 0.481, 0, 0.92],
      [0, 0.63, 0, 0.71],
      [0, 0.94, 0, 0.59],
      [0, 1.106, 0, 0.8],
      [0, 1.31, 0, 0.78],
      [0, 1.34, 0, 0.012],
    ],
    gunmetal,
    43,
    2,
  )
  for (const [r, h] of [
    [1.47, 0.157],
    [1.27, 0.366],
    [0.881, 0.552],
    [0.826, 1.138],
  ])
    m.ring(vec(0, h, 0), X, Z, r, 0.036, gilt)
  for (let i = 0; i < 18; i++) {
    const a = (tau * i) / 18
    m.stem(
      [spin(a, 0.86, 0.43), spin(a, 0.661, 0.65), spin(a, 0.61, 0.93), spin(a, 0.74, 1.117)],
      [0.069, 0.059, 0.033, 0.057],
      7,
      new Color(patina),
    )
  }
  m.ring(center, X, Y, 1.704, 0.069, gilt, 86)
  m.ring(center, X, Y, 1.594, 0.031, copper, 86)
  m.ring(center, Y, Z, 1.688, 0.049, patina, 86)
  m.ring(center, east, north, 1.434, 0.051, patina, 68)
  m.rod(
    center.clone().addScaledVector(polar, -1.871),
    center.clone().addScaledVector(polar, 1.853),
    0.058,
    gilt,
    0.66,
  )
  for (const sign of [-1, 1]) {
    const rod = center.clone().addScaledVector(polar, 1.73 * sign)
    m.ellipsoid(rod, 0.106, 0.107, 0.106, gilt, 16)
    m.rod(rod, rod.clone().addScaledVector(polar, sign * 0.622), 0.087, gilt, 0.021, 11)
    m.ring(center.clone().addScaledVector(polar, 0.879 * sign), east, north, 1.092, 0.029, gilt, 58)
    m.ring(center.clone().addScaledVector(ecliptic, 0.081 * sign), east, tilt, 1.541, 0.024, gilt, 76)
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 12
    const r = east.clone().applyAxisAngle(polar, a)
    m.ring(center, r, polar, 1.421, 0.014, copper, 57, 5)
  }
  for (let i = 0; i < 72; i++) {
    const a = (tau * i) / 72
    const d = east.clone().multiplyScalar(Math.sin(a)).addScaledVector(tilt, Math.cos(a))
    const q = center.clone().addScaledVector(d, 1.541)
    const span = i % 6 === 0 ? 0.171 : 0.066
    m.rod(
      q.clone().addScaledVector(ecliptic, -span),
      q.clone().addScaledVector(ecliptic, span),
      i % 6 === 0 ? 0.024 : 0.012,
      gilt,
    )
    if (i % 6 === 0) {
      const r = i % 18 === 0 ? 0.121 : 0.074
      g.ellipsoid(q, r, r, r, 0xffbb51, 10)
    }
  }
  const sun = vec(0, 2.945, 0)
  g.ellipsoid(sun, 0.334, 0.334, 0.334, 0xffc660, 28)
  m.ring(sun, X, Y, 0.369, 0.028, gilt)
  for (let j = 0; j < 23; j++) {
    const p = vec(Math.cos((j * tau) / 23), Math.sin((j * tau) / 23), 0)
    m.rod(
      sun.clone().addScaledVector(p, 0.32),
      sun.clone().addScaledVector(p, 0.46 + 0.23 * (j % 2)),
      0.044,
      gilt,
      0.014,
    )
  }
  w.maps.lamps.push({ position: origin.clone().addScaledVector(sun, 1.19), size: 1.64 })
  install(origin, 0.19, 1.19, 219)
}
