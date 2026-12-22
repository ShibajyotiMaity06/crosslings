import * as T from 'three'
import { type Genes, mascot, seedRandom } from '../../shared/genes'
import { mix, clamp } from './land'

type Ring = [number, number, number, number] // longitudinal position, height, width, depth
const coats = [
  0xd06625, 0x8f8874, 0x695658, 0xdf9153, 0x696761, 0xc59047, 0x323440, 0x76432e, 0xd6cfc3, 0xa63d21,
  0x776348, 0x926c58,
]
const snow = 0xf3e3c5,
  boot = 0x241c19
export function companion(g: Genes = mascot) {
  const rand = seedRandom(4545 + g.coat)
  const fox = new T.Group(),
    body = new T.Group(),
    head = new T.Group(),
    tail = new T.Group()
  fox.add(body)
  body.add(head, tail)
  const hair = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  hair.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
 float edge=1.-abs(dot(normal,normalize(vViewPosition)));
 outgoingLight+=pow(edge,3.)*(.13+diffuseColor.rgb*.54)*vec3(1.,.76,.49);
 #include <opaque_fragment>`,
    )
  }

  const fur = new T.Color(coats[g.coat])
  const white = new T.Color(snow),
    black = new T.Color(boot)
  const dark = fur.clone().lerp(black, 0.67)
  const mesh = (p: T.Object3D, shape: T.BufferGeometry, m: T.Material) => {
    const child = new T.Mesh(shape, m)
    child.castShadow = true
    child.receiveShadow = true
    p.add(child)
    return child
  }
  function ball(
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    c: number | T.Color,
    gloss = 0,
  ) {
    const a = mesh(
      parent,
      new T.SphereGeometry(1, 16, 12),
      new T.MeshPhongMaterial({
        color: c,
        shininess: gloss || 3,
        specular: gloss ? 0x797164 : 0x060605,
      }),
    )
    a.scale.set(w, h, l)
    a.position.set(x, y, z)
    return a
  }
  // Loft the anatomy from elliptical sections. The same parameterisation
  // supplies tangents and normals for individual, swept guard hairs.
  function pelt(
    parent: T.Group,
    rings: Ring[],
    length: number,
    density: number,
    paint: (p: T.Vector3, k: number, n: T.Vector3) => T.Color,
  ) {
    const vertices: number[] = [],
      normals: number[] = [],
      colors: number[] = [],
      idx: number[] = []
    function add(p: T.Vector3, n: T.Vector3, c: T.Color) {
      vertices.push(p.x, p.y, p.z)
      normals.push(n.x, n.y, n.z)
      colors.push(c.r, c.g, c.b)
      return vertices.length / 3 - 1
    }
    function point(u: number, a: number) {
      const k = clamp(u, 0, 0.99999) * (rings.length - 1),
        i = Math.floor(k),
        f = k - i
      function value(j: number) {
        const m = rings[Math.max(i - 1, 0)][j],
          l = rings[i][j],
          r = rings[i + 1][j],
          h = rings[Math.min(i + 2, rings.length - 1)][j]
        return l + 0.5 * f * (r - m + f * (2 * m - 5 * l + 4 * r - h + f * (3 * l - 3 * r + h - m)))
      }
      return new T.Vector3(value(2) * Math.cos(a), value(1) + value(3) * Math.sin(a), value(0))
    }
    function surface(u: number, a: number) {
      const p = point(u, a),
        right = point(u, a + 0.01)
          .sub(point(u, a - 0.01))
          .normalize()
      const forward = point(u + 0.002, a)
        .sub(point(u - 0.002, a))
        .normalize()
      const n = new T.Vector3().crossVectors(right, forward).normalize()
      const c = paint(p, u, n)
        .clone()
        .multiplyScalar(0.83 + rand() * 0.28)
      return { p, right, forward, n, c }
    }
    for (let j = 0; j <= 32; j++)
      for (let i = 0; i <= 32; i++) {
        const { p, n, c } = surface(j / 32, (i * Math.PI) / 16)
        const a = add(p, n, c.multiplyScalar(0.86))
        if (i && j) idx.push(a - 34, a - 33, a, a - 34, a, a - 1)
      }
    for (let i = 0; i < density; i++) {
      const k = rand(),
        a = rand() * Math.PI * 2,
        { p, right, forward, n, c } = surface(k, a)
      const len = length * (0.37 + rand() * 0.72),
        w = len * (0.045 + rand() * 0.082)
      const h = p.clone().addScaledVector(n, -0.002)
      const tip = p
        .clone()
        .addScaledVector(forward, len)
        .addScaledVector(n, len * (0.16 + rand() * 0.41))
        .addScaledVector(right, len * (rand() - 0.5) * 0.45)
      tip.y -= 0.18 * len
      c.multiplyScalar(0.53 + rand() * 0.8)
      const start = add(h.clone().addScaledVector(right, -w), n, c)
      add(h.addScaledVector(right, w), n, c)
      add(tip, n, c.clone().multiplyScalar(1.31))
      idx.push(start, start + 1, start + 2)
    }
    const b = new T.BufferGeometry()
    b.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    b.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    b.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    b.setIndex(idx)
    mesh(parent, b, hair)
  }
  pelt(
    body,
    [
      [-0.61, 0.87, 0.01, 0.01],
      [-0.54, 0.83, 0.155, 0.176],
      [-0.43, 0.748, 0.2, 0.28],
      [-0.29, 0.698, 0.22, 0.292],
      [-0.15, 0.687, 0.217, 0.282],
      [0.11, 0.711, 0.169, 0.217],
      [0.32, 0.712, 0.204, 0.237],
      [0.46, 0.698, 0.183, 0.203],
      [0.555, 0.7, 0.015, 0.016],
    ],
    0.072,
    13500,
    (p, k, n) => {
      if (n.y < -0.6 || (k < 0.39 && p.y < 0.89 && p.z < -0.407)) return white
      if (n.y > 0.8) return fur.clone().lerp(dark, 0.4 + 0.16 * Math.sin(k * 18))
      if (g.pattern === 2 && Math.sin(34 * k + p.y * 6) > 0.66 && n.y > -0.2) return dark
      if (g.pattern === 1 && Math.sin(62 * p.z) * Math.cos(53 * p.y) > 0.77) return white
      return fur
    },
  )
  head.position.set(0, 0.927, -0.493)
  pelt(
    head,
    [
      [-0.428, -0.064, 0.033, 0.031],
      [-0.337, -0.071, 0.078, 0.063],
      [-0.244, -0.046, 0.104, 0.092],
      [-0.169, 0.008, 0.147, 0.14],
      [-0.071, 0.019, 0.177, 0.174],
      [0.021, 0.014, 0.185, 0.172],
      [0.12, -0.042, 0.161, 0.143],
      [0.174, -0.051, 0.034, 0.027],
    ],
    0.038,
    9400,
    (p, k, n) => {
      if (p.y < -0.058 - 0.04 * n.y && p.z < -0.28) return white
      if (p.y < -0.03 + 0.022 * Math.cos(10 * p.z) && p.z > -0.29) return white
      if (k < 0.37 && n.y < 0.2) return dark
      if (g.pattern === 0 && Math.abs(p.x) < 0.017 && p.y > 0.07) return white
      if (g.pattern === 3 && p.y < 0.065) return dark
      return fur
    },
  )
  ball(head, 0, -0.05, -0.42, 0.055, 0.04, 0.043, 0x171513, 23)
  ball(head, 0, -0.103, -0.326, 0.078, 0.023, 0.092, 0x301813)
  ball(head, 0, -0.12, -0.322, 0.069, 0.022, 0.084, snow)
  const ears: T.Group[] = [],
    legs: { upper: T.Group; lower: T.Group; foot: T.Group; side: number; rear: boolean }[] = []
  for (const side of [1, -1]) {
    const eye = ball(head, side * 0.106, 0.037, -0.208, 0.03, 0.023, 0.036, 0x17100b, 60)
    eye.rotation.y = -side * 0.51
    eye.rotation.z = side * 0.22
    ball(
      head,
      side * 0.117,
      0.035,
      -0.23,
      0.018,
      0.019,
      0.02,
      [0xc17725, 0x939356, 0x879ea4, 0xe4a634, 0x979384][g.eyes],
      42,
    )
    ball(head, side * 0.124, 0.036, -0.24, 0.012, 0.017, 0.013, 0x100d0b, 82)
    ball(head, side * 0.129, 0.046, -0.25, 0.004, 0.005, 0.005, 0xffffff)
    const ear = new T.Group()
    ear.position.set(side * 0.113, 0.132, -0.037)
    head.add(ear)
    ears.push(ear)
    ear.rotation.z = -side * 0.29
    ear.rotation.x = -0.1
    const h = [0.233, 0.329, 0.158, 0.254, 0.183, 0.17][g.ears]
    const pinna = new T.Group()
    ear.add(pinna)
    pinna.rotation.x = -Math.PI / 2
    pelt(
      pinna,
      [
        [0, 0, 0.092, 0.053],
        [h * 0.32, 0, 0.085, 0.046],
        [h * 0.68, 0, 0.055, 0.034],
        [h * 0.96, 0, 0.018, 0.017],
        [h, 0, 0.003, 0.002],
      ],
      0.019,
      800,
      (p, k, n) => (k > 0.66 ? black : n.y > 0.28 ? white : dark),
    )
    const patch = ball(ear, 0, h * 0.4, -0.042, 0.045, h * 0.34, 0.012, 0x694335)
    patch.rotation.x = 0.08
    for (const rear of [false, true]) {
      const upper = new T.Group(),
        lower = new T.Group(),
        foot = new T.Group()
      upper.position.set(side * 0.122, 0.667, rear ? 0.348 : -0.315)
      body.add(upper)
      upper.add(lower)
      lower.add(foot)
      legs.push({ upper, lower, foot, side, rear })
      const sleeve = new T.Group()
      upper.add(sleeve)
      sleeve.rotation.x = Math.PI / 2
      const d = rear ? 1 : -0.38
      pelt(
        sleeve,
        [
          [-0.21, 0, 0.058, 0.084],
          [-0.1, 0, 0.097, rear ? 0.133 : 0.095],
          [0.04, 0.019 * d, 0.112, rear ? 0.137 : 0.107],
          [0.159, 0.061 * d, 0.096, rear ? 0.122 : 0.089],
          [0.248, 0.08 * d, 0.076, 0.085],
          [0.34, 0.07 * d, 0.051, 0.054],
        ],
        0.034,
        1900,
        (p, k) => (k > 0.86 ? dark : fur),
      )

      lower.position.set(0, -0.298, rear ? -0.07 : 0.03)
      const ankle = rear ? 0.17 : -0.02
      const footfur = new T.Group()
      lower.add(footfur)
      footfur.rotation.x = Math.PI / 2
      pelt(
        footfur,
        [
          [-0.034, 0, 0.056, 0.059],
          [0.04, 0.17 * ankle, 0.059, 0.063],
          [0.095, ankle * 0.61, 0.051, 0.055],
          [0.17, ankle, 0.044, 0.056],
          [0.26, ankle, 0.034, 0.042],
          [0.33, ankle - 0.016, 0.039, 0.047],
        ],
        0.024,
        1000,
        (p, k) => (k > 0.28 ? black : dark),
      )

      foot.position.set(0, -0.323, ankle - 0.031)
      ball(foot, 0, 0, 0, 0.056, 0.049, 0.089, boot)
      for (let n = -1; n <= 1; n++) ball(foot, 0.03 * n, -0.014, -0.064, 0.021, 0.024, 0.034, 0x281d18)
    }
  }
  tail.position.set(0, 0.745, 0.44)
  const brush = [1, 0.57, 1.13, 0.9][g.tail]
  tail.scale.set(1, 1, brush)
  pelt(
    tail,
    [
      [0, 0, 0.059, 0.063],
      [0.16, -0.081, 0.097, 0.112],
      [0.33, -0.235, 0.125, 0.146],
      [0.5, -0.38, 0.149, 0.146],
      [0.68, -0.424, 0.137, 0.13],
      [0.81, -0.43, 0.09, 0.092],
      [0.968, -0.398, 0.009, 0.01],
    ],
    0.084,
    6800,
    (p, k, n) => {
      if (k > 0.718 + rand() * 0.052) return white
      if (g.tail === 3 && Math.cos(25 * k) > 0.31) return black
      if (n.y < -0.56 || k > 0.6) return dark
      return fur
    },
  )
  const shade = document.createElement('canvas')
  shade.width = shade.height = 96
  const ctx = shade.getContext('2d')!,
    grad = ctx.createRadialGradient(48, 48, 1, 48, 48, 48)
  grad.addColorStop(0, 'rgba(11,7,5,.76)')
  grad.addColorStop(1, 'rgba(11,7,5,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 96, 96)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1, 1.95),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(shade), transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.035
  fox.add(shadow)
  let phase = 0,
    last = 0
  function animate(time: number, speed: number, air: number, rest = false) {
    const f = clamp(speed / 3),
      running = clamp(speed / 10)
    phase += (time - last) * (0.8 + f * 9 + running * 7)
    last = time
    const breathe = Math.sin(time * 2.21)
    body.position.y = rest ? -0.36 : -0.006 + 0.006 * breathe + f * 0.045 * Math.sin(phase * 2 - 0.8)
    body.rotation.x = f * running * 0.059 * Math.cos(phase)
    head.rotation.y = rest ? 0.85 : 0.28 * Math.sin(time * 0.75) * (1 - f)
    head.rotation.x = rest ? -0.39 : 0.038 * breathe - 0.021
    ears[0].rotation.x = -0.14 + 0.16 * Math.max(0, Math.cos(time * 1.7)) ** 14
    ears[1].rotation.x = -0.09 + 0.18 * Math.max(0, Math.cos(time * 1.3)) ** 14
    tail.rotation.y = 0.145 * Math.sin(time * 2.4) + 0.11 + Math.sin(phase) * f * 0.24
    tail.rotation.x = rest ? -0.36 : -0.057 - 0.04 * breathe - 0.43 * f
    for (const leg of legs) {
      const p = phase + (leg.side < 0 ? Math.PI : 0) + (leg.rear ? Math.PI : 0)
      const lift = Math.max(0, Math.sin(p)) * f
      leg.upper.rotation.x = rest
        ? leg.rear
          ? 0.85
          : -1.16
        : f * 0.64 * Math.cos(p) + 0.114 * leg.side * (leg.rear ? 1 : -1)
      leg.lower.rotation.x = rest ? (leg.rear ? -1.8 : 1.7) : (leg.rear ? 1 : -1) * lift * 0.66
      leg.foot.rotation.x = -leg.upper.rotation.x - leg.lower.rotation.x
    }
    shadow.visible = air < 0.24
  }
  return { fox, animate, head, tail, body }
}
