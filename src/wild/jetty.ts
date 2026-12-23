import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import type { World } from './world'
import { vec, studio, Cast } from './artisan'
import { stoneMaterial } from './stone'
import { plume } from './plume'

const X = vec(1),
  Y = vec(0, 1),
  Z = vec(0, 0, 1)
const tar = 0x584535,
  cedar = 0xb39773,
  brass = 0xc99452

// The long axis of every board follows the grain. Bevels along the sawn
// edges pick up light independently of the broad face.
export class Joinery extends Cast {
  plank(a: T.Vector3, b: T.Vector3, width: number, depth: number, ref: T.Vector3, col: number) {
    const axis = b.clone().sub(a)
    const length = axis.length()
    const left = ref.clone().cross(axis).normalize()
    const up = axis.clone().cross(left).normalize()
    const c = new T.Color(col)
    const w = width * 0.5,
      h = depth * 0.5,
      r = Math.min(0.019, width * 0.11, depth * 0.21)
    const path = [
      [-w, -h + r],
      [-w + r, -h],
      [w - r, -h],
      [w, -h + r],
      [w, h - r],
      [w - r, h],
      [-w + r, h],
      [-w, h - r],
    ]
    for (let j = 0; j < 8; j++) {
      const p = path[j],
        q = path[(j + 1) % 8]
      const normal = up
        .clone()
        .multiplyScalar(p[0] - q[0])
        .addScaledVector(left, q[1] - p[1])
        .normalize()
      const shade = c.clone().multiplyScalar(0.79 + 0.18 * normal.y)
      const u = a.clone().addScaledVector(left, p[0]).addScaledVector(up, p[1])
      const v = a.clone().addScaledVector(left, q[0]).addScaledVector(up, q[1])
      const k = this.vertex(u, normal, shade, 0, p[0])
      this.vertex(v, normal, shade, 0, q[0])
      this.vertex(v.clone().add(axis), normal, shade, length, q[0])
      this.vertex(u.clone().add(axis), normal, shade, length, p[0])
      this.quad(k, k + 1, k + 2, k + 3)
    }
    for (const side of [-1, 1]) {
      const base = side < 0 ? a : b
      const normal = axis.clone().normalize().multiplyScalar(side)
      const shade = c.clone().multiplyScalar(0.59)
      const k = this.vertex(
        base
          .clone()
          .addScaledVector(left, -w + r)
          .addScaledVector(up, -h + r),
        normal,
        shade,
        0,
        0,
      )
      this.vertex(
        base
          .clone()
          .addScaledVector(left, w - r)
          .addScaledVector(up, -h + r),
        normal,
        shade,
        width,
        0,
      )
      this.vertex(
        base
          .clone()
          .addScaledVector(left, w - r)
          .addScaledVector(up, h - r),
        normal,
        shade,
        width,
        depth,
      )
      this.vertex(
        base
          .clone()
          .addScaledVector(left, -w + r)
          .addScaledVector(up, h - r),
        normal,
        shade,
        0,
        depth,
      )
      if (side === 1) this.quad(k, k + 1, k + 2, k + 3)
      else this.quad(k, k + 3, k + 2, k + 1)
    }
  }
}

export function grain(w: World) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.77, side: T.DoubleSide })
  m.onBeforeCompile = (s) => {
    s.uniforms.salt = { value: w.maps.weather }
    s.uniforms.wet = w.maps.wetness
    s.vertexShader =
      'varying vec2 plank;varying vec3 woodPoint;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nplank=uv;woodPoint=position;',
      )
    s.fragmentShader =
      'uniform sampler2D salt;uniform float wet;varying vec2 plank;varying vec3 woodPoint;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
     vec2 panel=plank*vec2(.087,.78);
     vec2 large=woodPoint.xy*.034+woodPoint.z*.061;
     vec3 stain=texture2D(salt,large).rgb;
     float grain=texture2D(salt,panel+stain.gb*.081).r;
     float ring=sin(68.*grain+panel.y*138.)*(1.-smoothstep(.011,.076,fwidth(grain)));
     float saltLine=smoothstep(.57,.81,stain.g+grain*.23);
     float fibre=1.-smoothstep(.01,.16,abs(ring-.78));
     diffuseColor.rgb*=.52+.71*grain+.085*ring-.24*fibre;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.37,.345,.29),saltLine*.36);
     diffuseColor.rgb*=.64+.36*smoothstep(-.47,.91,woodPoint.y);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          'normal=normalize(normal+vec3(.023*ring,.19*(grain-.41),.061*fibre));',
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=.69+.13*grain-wet*.39;')
  }
  return m
}

export function lastShelter(w: World, x: number, z: number) {
  const maker = studio(w, x - 2.82, z - 10.4)
  const { origin, metal, glass, timber, place, install } = maker
  const hull = new Joinery(),
    stone = new Joinery(),
    tiles = new Cast()
  const r = seedRandom(55052)
  const yaw = 0.32
  const light = (a: T.Vector3, size: number) =>
    w.maps.lamps.push({ position: a.clone().applyAxisAngle(Y, yaw).add(origin), size })
  const rope = (points: T.Vector3[], radius = 0.023) => {
    const curve = new T.CatmullRomCurve3(points)
    const seg = curve.getPoints(18)
    hull.stem(
      seg,
      seg.map(() => radius),
      5,
      new T.Color(0xb39a65),
    )
  }
  const wood = [0xae8359, 0xa57b51, 0x8e6b51, 0x886c52, 0xb3946e]
  const colour = () => wood[Math.floor(r() * wood.length)]
  // Raised flooring with skids, short porch and worn steps.
  for (const a of [-3.32, -0.82, 0.74, 3.32]) {
    for (const b of [-1.92, 2, 3.37]) {
      timber.rod(vec(a, -2.39, b), vec(a, 0.64, b), 0.188, cedar)
      metal.ring(vec(a, 0.26, b), X, Z, 0.189, 0.026, brass)
    }
  }
  for (let j = 0; j < 24; j++) {
    const a = -3.8 + j * 0.328
    hull.plank(vec(a, 0.62, -2.44), vec(a, 0.62, 3.62), 0.321, 0.172, Y, colour())
  }
  for (let j = 0; j < 4; j++) {
    const a = 0.57 - j * 0.145,
      b = 3.66 + j * 0.32
    hull.plank(vec(-1.02, a, b), vec(1.02, a, b), 0.345, 0.171, Y, colour())
  }
  for (const s of [-1, 1]) {
    hull.plank(vec(0.84 * s, 0.549, 3.21), vec(0.84 * s, -0.32, 5.04), 0.266, 0.163, X, tar)
    hull.plank(vec(0.83 * s, 0.08, 4.52), vec(0.83 * s, -1.13, 4.52), 0.216, 0.207, X, tar)
    hull.plank(vec(0.86 * s, -0.17, 3.39), vec(3.38 * s, 0.48, 3.39), 0.14, 0.171, Z, tar)
    hull.plank(vec(3.33 * s, -0.41, 2.01), vec(3.33 * s, 0.48, 3.4), 0.149, 0.162, X, tar)
  }
  for (let j = 0; j < 2; j++)
    hull.plank(
      vec(-3.96, 0.43 - 0.219 * j, 3.61),
      vec(3.96, 0.43 - 0.219 * j, 3.61),
      0.218,
      0.121,
      Z,
      tar,
    )
  // Staggered siding, vertical posts and cross braces.
  for (const s of [-1, 1]) {
    for (let j = 0; j < 14; j++) {
      const h = 0.796 + j * 0.19
      for (const t of [-1, 1]) {
        if (s < 0 || h > 2.77)
          hull.plank(vec(0, h, s * 2.1), vec(t * 3.53, h, s * 2.1), 0.204, 0.137, Z, colour())
        else hull.plank(vec(t * 0.72, h, s * 2.1), vec(t * 3.53, h, s * 2.1), 0.204, 0.137, Z, colour())
      }
      hull.plank(vec(s * 3.52, h, -2.14), vec(s * 3.52, h, 2.14), 0.202, 0.13, X, colour())
    }
    for (let i = 0; i < 11; i++) {
      const h = 3.39 + 0.196 * i,
        span = 3.54 * (1 - i / 11)
      hull.plank(vec(-span, h, s * 2.11), vec(span, h, s * 2.11), 0.21, 0.136, Z, colour())
    }
    for (const b of [-2.18, 2.18]) {
      hull.plank(vec(s * 3.51, 0.32, b), vec(s * 3.51, 3.56, b), 0.207, 0.233, Z, tar)
      hull.plank(vec(0, 5.75, b), vec(s * 4.16, 3.06, b), 0.242, 0.211, Z, tar)
      hull.plank(vec(s * 3.58, 3.29, b), vec(0, 3.29, b), 0.214, 0.195, Z, tar)
    }
    hull.plank(vec(s * 3.63, 0.74, -2.17), vec(s * 3.63, 3.29, 2.12), 0.153, 0.101, X, tar)
    hull.plank(vec(s * 3.48, 0.49, 2.18), vec(s * 3.48, 3.22, 3.39), 0.195, 0.211, Z, tar)
  }
  // Split slate roof. Each overlapping shingle has an irregular lower edge,
  // a narrow bevel and its own exposure tint.
  for (const side of [-1, 1]) {
    const down = vec(side, -0.646, 0)
    const normal = vec(0.646 * side, 1, 0).normalize()
    for (let j = 0; j < 14; j++) {
      const x = j * 0.311
      for (let k = 0; k < 15; k++) {
        const z = -2.91 + k * 0.398 + (j % 2) * 0.114
        const p = vec(0, 5.9, z).addScaledVector(down, x)
        const shade = new T.Color(0x43525d).lerp(new T.Color(0x5a817e), r() * 0.64)
        for (let m = 0; m <= 3; m++) {
          const f = [0, 0.318, 0.393, 0.402][m]
          for (let i = 0; i < 3; i++) {
            const point = p
              .clone()
              .addScaledVector(Z, (i - 1) * 0.213)
              .addScaledVector(down, f - (i === 1 ? 0 : (0.052 * m) / 3))
            point.addScaledVector(normal, [0, 0.065, 0.078, 0.021][m] + r() * 0.016)
            const n = normal
              .clone()
              .addScaledVector(down, m === 3 ? 1.34 : 0)
              .normalize()
            const id = tiles.vertex(
              point,
              n,
              shade.clone().multiplyScalar(m === 3 ? 0.42 : m === 2 ? 1.29 : 0.88),
              i / 2,
              f,
            )
            if (i && m) {
              if (side > 0) tiles.quad(id - 4, id - 3, id, id - 1)
              else tiles.quad(id - 4, id - 1, id, id - 3)
            }
          }
        }
      }
    }
    hull.plank(vec(side * 4.29, 3.03, -3.25), vec(side * 4.29, 3.03, 3.32), 0.229, 0.169, X, tar)
    const top = vec(0.0, 5.914, 3.057)
    const tip = vec(side * 4.33, 3.11, 3.057)
    hull.plank(top, tip, 0.241, 0.193, Z, cedar)
    hull.plank(vec(side * 3.54, 0.69, 3.38), vec(side * 3.54, 3.61, 3.38), 0.198, 0.21, Z, cedar)
    hull.plank(vec(side * 3.54, 2.39, 3.4), vec(side * 2.49, 3.55, 3.4), 0.128, 0.147, Z, tar)
    rope([vec(side * 3.52, 2.99, 3.37), vec(side * 1.41, 3.1, 3.31), vec(0, 3.98, 3.122)], 0.033)
  }
  timber.rod(vec(0, 5.938, -3.22), vec(0, 5.938, 3.36), 0.18, 0x9b7556)
  // Exposed masonry stack.
  for (let i = 0; i < 13; i++) {
    const x = 2.23 + 0.023 * r()
    const z = -0.75 + r() * 0.023
    const k = i % 2 ? X : Z
    const p = vec(x, 3.83 + i * 0.219, z)
    stone.plank(
      p.clone().addScaledVector(k, -0.422),
      p.clone().addScaledVector(k, 0.422),
      0.78,
      0.219,
      Y,
      0xad9985,
    )
  }
  // Heavy doors, strap hinges, cross-sashed amber lights, and brass porthole.
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.21
    hull.plank(vec(x, 0.69, 2.128), vec(x, 2.83, 2.128), 0.207, 0.132, Z, 0x486060)
  }
  hull.plank(vec(-0.64, 0.92, 2.216), vec(0.64, 2.46, 2.216), 0.138, 0.094, Z, tar)
  for (const sign of [-1, 1]) {
    hull.plank(vec(0.754 * sign, 0.69, 2.211), vec(0.754 * sign, 2.938, 2.211), 0.134, 0.225, Z, cedar)
    const a = 1.79 + 0.819 * sign
    metal.rod(vec(-0.781, a, 2.32), vec(-0.12, a, 2.32), 0.056, 0x4f453d, 0.47)
    metal.ellipsoid(vec(-0.656, a, 2.35), 0.035, 0.034, 0.033, brass)
    const x = sign * 2.1
    const center = vec(x, 2.09, 2.179)
    glass.ellipsoid(center, 0.571, 0.619, 0.027, 0xe89a45, 20)
    light(center.clone().add(vec(0, 0, 0.42)), 0.91)
    metal.ring(center.clone().add(vec(0, 0, 0.048)), X, Y, 0.589, 0.089, brass)
    for (const u of [-1, 1]) {
      metal.rod(vec(x - 0.42, 2.09 - 0.42 * u, 2.241), vec(x + 0.42, 2.09 + 0.42 * u, 2.241), 0.024, tar)
      for (let j = 0; j < 5; j++) {
        const y = 1.58 + j * 0.256
        hull.plank(vec(x + u * 0.63, y, 2.24), vec(x + u * 1.024, y, 2.24), 0.239, 0.104, Z, 0x577675)
      }
    }
    hull.plank(vec(x - 1.11, 1.382, 2.3), vec(x + 1.11, 1.382, 2.3), 0.168, 0.322, Z, cedar)
  }
  metal.ring(vec(0.47, 1.69, 2.351), X, Y, 0.094, 0.024, brass)
  metal.ellipsoid(vec(0.47, 1.78, 2.303), 0.038, 0.05, 0.093, brass)
  // Suspended net, lead weights, and the oars stored below it.
  for (let j = 0; j < 15; j++) {
    const f = j / 14
    const q = vec(-3.43 + 2.37 * f, 3.076 + 0.231 * f, 3.42)
    const h = 0.43 + 0.79 * Math.sin(f * Math.PI)
    const end = q.clone().add(vec(0.18 * f, -h, 0.077))
    rope(
      [
        q,
        q
          .clone()
          .lerp(end, 0.57)
          .add(vec(0.056, 0, 0.12)),
        end,
      ],
      0.011,
    )
    if (j % 2 === 1) metal.ellipsoid(end, 0.041, 0.063, 0.047, brass, 7)
  }
  for (let j = 1; j < 10; j++) {
    const f = j / 9
    rope(
      [
        vec(-3.43, 3.076 - f * 0.43, 3.42),
        vec(-2.18, 3.19 - f * 1.22, 3.52),
        vec(-0.87, 3.31 - f * 0.43, 3.42),
      ],
      0.01,
    )
  }
  for (let j = 0; j < 2; j++) {
    const x = 1.53 + j * 0.53
    hull.sweep(
      [
        [x, 0.74, 3.36, 0.116, 0.036],
        [x + 0.13, 1.31, 3.36, 0.12, 0.049],
        [x + 0.21, 1.47, 3.36, 0.043],
        [x + 0.5, 3.48, 3.36, 0.04],
        [x + 0.52, 3.57, 3.36, 0.055],
      ],
      0xc39869,
      8,
      2,
    )
  }
  // Barrel staves and hoops.
  for (let j = 0; j < 2; j++) {
    const pos = vec(-2.27 - j * 1.19, 0.68, 2.99 + j * 0.16)
    hull.sweep(
      [
        [pos.x, pos.y, pos.z, 0.34],
        [pos.x, pos.y + 0.43, pos.z, 0.41],
        [pos.x, pos.y + 0.91, pos.z, 0.34],
        [pos.x, pos.y + 0.923, pos.z, 0.006],
      ],
      0xa27856,
      15,
      1,
    )
    for (const f of [0.12, 0.74])
      metal.ring(pos.clone().addScaledVector(Y, f), X, Z, 0.369, 0.034, 0x584f44)
  }
  const slate = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.68 })
  const granite = stoneMaterial(w.maps, 0.48)
  granite.vertexColors = true
  granite.side = T.DoubleSide
  place(tiles, slate, origin, yaw, 1, 294)
  place(hull, grain(w), origin, yaw, 1, 293)
  place(stone, granite, origin, yaw, 1, 283)
  install(origin, yaw, 1, 274)
  plume(w, vec(2.24, 6.38, -0.74).applyAxisAngle(Y, yaw).add(origin), 'flue', 5.48, 0.98)
}
