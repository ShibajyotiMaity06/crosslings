import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { Surface } from './branch'
import { vec } from './artisan'
import { channelWorks } from './channelworks'
import { spillway } from './spillway'
import { clearSight } from './sight'
import { pbr } from './terrain'
import { ground } from './land'
import type { World } from './world'

const cream = 0xffedca,
  sand = 0xe0cda9,
  stone = 0xc2c3a5,
  shade = 0x8a8879
type Corners = [T.Vector3, T.Vector3, T.Vector3, T.Vector3]
const archFoot = (i: number) => {
  const x = -232 + 34 * i
  return vec(x, 0, -76 - 0.0036 * (x + 79) ** 2)
}

// The square cuts, splayed piers and wedge stones share one wall atlas.
// Project the grain in the plane of each cut, including the inside of a vault.
class Quarry extends Surface {
  random = seedRandom(43200)
  face(corners: Corners, tint: number, light = 1) {
    const [p, q, , s] = corners
    const right = q.clone().sub(p)
    const n = right.clone().cross(s.clone().sub(p))
    if (n.lengthSq() < 1e-7) return
    n.normalize()
    right.normalize()
    const up = n.clone().cross(right)
    const colour = new T.Color(tint).multiplyScalar(light)
    const first = this.vertices.length / 3
    for (const v of corners) this.vertex(v, n, colour, v.dot(right) * 0.181, v.dot(up) * 0.181)
    this.quad(first, first + 1, first + 2, first + 3)
  }
  piece(front: Corners, back: Corners, col: number) {
    const k = 0.79 + this.random() * 0.41
    this.face(front, col, k)
    this.face([back[1], back[0], back[3], back[2]], col, k)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      this.face(
        [front[j], front[i], back[i], back[j]],
        col,
        k * (i === 0 ? 0.57 : i === 2 ? 1.12 : 0.85),
      )
    }
  }
}

function coordinates(a: T.Vector3, b: T.Vector3) {
  const axis = b.clone().sub(a).normalize(),
    side = vec(-axis.z, 0, axis.x)
  const point = (x: number, y: number, z: number) => {
    const p = a.clone().addScaledVector(axis, x).addScaledVector(side, z)
    p.y = y
    return p
  }
  return { point, length: a.distanceTo(b), axis, side }
}
type Local = ReturnType<typeof coordinates>['point']
function stonework(q: Quarry, point: Local) {
  // A normal at the join bisects adjacent spans so there are no cracks on bends.
  function course(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    flare = 0,
  ) {
    if (h <= 0) return
    function plane(sign: number): Corners {
      const lo = z + sign * (d / 2 + flare),
        hi = z + (sign * d) / 2
      return [
        point(x - w / 2 - flare, y, lo),
        point(x + w / 2 + flare, y, lo),
        point(x + w / 2, y + h, hi),
        point(x - w / 2, y + h, hi),
      ]
    }
    q.piece(plane(1), plane(-1), c)
  }
  function vault(
    center: number,
    start: number,
    r: number,
    cap: number,
    depth: number,
    band: number,
    count: number,
    breach = false,
  ) {
    const position = (f: number, k: number, z: number) =>
      point(center - Math.cos(f) * k, start + Math.sin(f) * k, z)
    for (let i = 0; i < count; i++) {
      // Short remnants still cantilever out over the broken central reach.
      if (breach && i >= 4 && i < count - 3) continue
      const a = (Math.PI * i) / count,
        b = (Math.PI * (i + 1)) / count
      const key = i === Math.floor(count / 2)
      const thickness = band * (key ? 1.4 : 0.95 + 0.11 * q.random())
      const half = depth * 0.5 + band * (key ? 0.43 : 0.17) + q.random() * 0.091
      function wedge(z: number): Corners {
        const inset = key ? 0.24 * band : 0
        return [
          position(a - 0.00017, r - inset, z),
          position(b + 0.00017, r - inset, z),
          position(b + 0.00017, r + thickness, z),
          position(a - 0.00017, r + thickness, z),
        ]
      }
      q.piece(wedge(half), wedge(-half), key ? cream : q.random() > 0.65 ? sand : stone)
      const broken = breach && (i === 3 || i === count - 3)
      const top = cap - (broken ? 3.8 : 0)
      function fill(z: number): Corners {
        const l = position(a, r + 0.16 * band, z),
          end = position(b, r + 0.16 * band, z)
        return [l, end, point(center - r * Math.cos(b), top, z), point(center - r * Math.cos(a), top, z)]
      }
      q.piece(fill(depth * 0.5), fill(-depth * 0.5), i % 5 ? stone : sand)
    }
  }
  return { course, vault }
}
function colonnade(q: Quarry, i: number) {
  const { point, length: d } = coordinates(archFoot(i), archFoot(i + 1))
  const { course, vault } = stonework(q, point)
  const broken = i === 4
  vault(d / 2, 27.8, d / 2 - 3.84, 46.4, 7.86, 1.77, 23, broken)
  if (broken) return
  const n = d > 40 ? 4 : 3
  const span = d / n
  course(d / 2, 46.2, 0, d + 0.8, 0.72, 8.4, shade)
  course(d / 2, 46.85, 0, d + 1, 0.85, 9.34, cream)
  course(d / 2, 47.63, 0, d + 1.2, 0.53, 8.33, stone)
  for (let j = 0; j < n; j++) {
    const x0 = j * span
    course(x0, 48.06, 0, 2.27, 5.16, 6.49, sand, 0.21)
    course(x0, 52.3, 0, 2.84, 0.72, 7.34, cream)
    vault(x0 + span / 2, 52.86, span / 2 - 1.02, 59.12, 6.31, 0.71, 11)
  }
  course(d / 2, 59, 0, d + 0.76, 0.86, 7.2, shade)
  course(d / 2, 59.79, 0, d + 0.86, 0.95, 8.07, sand)
  for (const s of [-1, 1]) {
    course(d / 2, 60.7, s * 3.32, d + 0.86, 1, 1.16, stone)
    const n = Math.ceil(d / 3.3)
    for (let j = 0; j < n; j++) {
      if (q.random() < 0.1) continue
      course(((j + 0.5) * d) / n, 61.6, 3.32 * s, d / n - 0.045, 0.3 + q.random() * 0.29, 1.55, cream)
    }
  }
}

function pier(q: Quarry, i: number) {
  const base = archFoot(i),
    tangent = archFoot(i + 1).sub(archFoot(i - 1))
  const { point } = coordinates(base, base.clone().add(tangent))
  const { course } = stonework(q, point)
  const g = ground(base.x, base.z)
  let rock = g
  for (const x of [-6, 0, 6])
    for (const z of [-8, 0, 8]) {
      const toe = point(x, 0, z)
      rock = Math.min(rock, ground(toe.x, toe.z))
    }
  const foot = Math.max(-3.2, Math.min(rock - 0.4, 20))
  const h = 28 - foot
  course(0, foot - 5, 0, 10.8, 7, 14.5, shade, 1.3)
  course(0, foot + 2, 0, 12, 1.5, 15.3, sand, 0.47)
  course(0, foot + 3.5, 0, 8.2, h - 3, 11.64, stone, 0.97)
  course(0, 26.3, 0, 9, 1.17, 12.38, shade, -0.48)
  course(0, 27.4, 0, 10.43, 0.72, 13.14, cream)
  course(0, 28.11, 0, 8.14, 18.3, 9.1, stone)
  for (const sign of [-1, 1]) {
    // Projecting buttresses, drip moulds and tall blind niches.
    course(0, foot + 0.55, sign * 5.26, 2.82, h - 0.65, 2.16, stone, 1.21)
    course(0, 27.52, sign * 4.6, 2.89, 17.42, 1.92, sand, 0.1)
    course(0, 42.26, sign * 5.58, 2.42, 2.97, 0.52, shade, -0.37)
    for (const side of [-1, 1]) course(1.07 * side, 28.7, sign * 5.53, 0.47, 13.96, 0.7, cream)
    course(0, 45.09, sign * 5.03, 3.52, 1.31, 2.69, cream, -0.41)
    course(0, 47.1, sign * 4.51, 2.5, 11.99, 1.56, stone, 0.48)
    course(0, 57.1, sign * 4.4, 3.31, 1.89, 2.62, sand, -0.4)
  }
  course(0, 46.2, 0, 5.36, 1.8, 10.65, sand)
  course(0, 47.8, 0, 3.31, 11.6, 8.13, stone)
  course(0, 58.81, 0, 4.31, 1.42, 10.53, cream, -0.4)
  course(0, 60, 0, 4.93, 1.09, 10.89, stone)
  for (const s of [-1, 1]) course(0, 61, s * 4.25, 3.64, 1.73, 2.61, sand)
  if (i === 4 || i === 5) {
    const sign = i === 4 ? 1 : -1
    course(sign * 2.7, 45.1, 0, 5.22, 1.91, 8.32, shade)
    course(sign * 2.3, 46.95, 0, 6.3, 1.48, 8.14, stone)
    course(sign * 2.35, 54.6, 0, 4.65, 5.67, 7.8, sand, -0.97)
    course(sign * 2.92, 59.4, 0, 6.15, 1.36, 8.97, cream)
    for (const s of [-1, 1]) {
      course(sign * 2.87, 60.4, s * 3.34, 5.8, 1.26, 1.49, stone)
      for (let j = 0; j < 2; j++)
        course(sign * (j * 1.93 + 1.79), 48.3, s * 2.63, 1.47, 6.38, 1.55, stone, 0.28)
    }
  }
  return point
}

function channelStone(w: World) {
  const m = pbr(w.maps.wall, w.maps.wallNR, 0xffffff, 0.94)
  m.vertexColors = true
  m.side = T.DoubleSide
  const old = m.onBeforeCompile.bind(m)
  m.customProgramCacheKey = () => 'aqueduct-weather'
  m.onBeforeCompile = (s, r) => {
    old(s, r)
    s.uniforms.seepage = { value: w.maps.weather }
    s.uniforms.lichen = { value: new T.Color(w.maps.palette.fern) }
    s.vertexShader =
      'varying vec3 blockPos;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nblockPos=position;')
    s.fragmentShader =
      'varying vec3 blockPos; uniform sampler2D seepage; uniform vec3 lichen;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
       vec2 q=vec2(blockPos.x+blockPos.z*.7,blockPos.y+.21*blockPos.z);
       vec3 minerals=texture2D(seepage,q*vec2(.009,.003)).rgb;
       vec3 streaks=texture2D(seepage,q*vec2(.063,.004)).rgb;
       vec3 fleck=texture2D(seepage,(blockPos.xy+.66*blockPos.zy)*.092).rgb;
       float moss=smoothstep(.61,.88,.42*minerals.r+.23*streaks.r+.39*fleck.b+.12*minerals.g);
       float wet=1.-smoothstep(.48,3.7,.17*streaks.r+blockPos.y);
       diffuseColor.rgb=mix(diffuseColor.rgb*(1.94-.88*streaks.b)+vec3(.123,.115,.093)*vColor.rgb,lichen*(.66+.42*minerals.b),moss);
       diffuseColor.rgb*=1.-.58*wet;
       diffuseColor.rgb*=1.19+.41*smoothstep(25.,60.,blockPos.y);
      `,
      )
  }
  return m
}
export function arcade() {
  const quarry = new Quarry()
  for (let i = 1; i <= 8; i++) colonnade(quarry, i)
  for (let i = 2; i <= 8; i++) pier(quarry, i)
  return quarry
}

export function aqueduct(w: World) {
  const masonry = arcade()
  for (let i = 2; i <= 8; i++) {
    const base = archFoot(i),
      edge = archFoot(i + 1).sub(archFoot(i - 1))
    w.barriers.pier(base.x, base.z, 10.8, 14.5, Math.atan2(-edge.z, edge.x))
  }
  const stone = channelStone(w)
  clearSight(stone, w.maps)
  const building = new T.Mesh(masonry.geometry(), stone)
  building.castShadow = building.receiveShadow = true
  building.name = 'The high channel'
  w.scene.add(building)
  w.structures.push(building)
  channelWorks(w, archFoot)
  spillway(w)
}
