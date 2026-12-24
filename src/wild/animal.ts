import * as T from 'three'
import { regalia, type DrapeMaps } from './regalia'
import { Surface } from './branch'
import { earLining, eye, snout } from './face'
import { type Coat, mascot, seedRandom } from '../../shared/coat'
import { mix, clamp, smooth } from './land'

type Ring = [number, number, number, number] // longitudinal position, height, width, depth
const coats = [
  0xc35119, 0x8f8874, 0x695658, 0xdf9153, 0x828796, 0xc59047, 0x323440, 0x76432e, 0xd6cfc3, 0xa63d21,
  0x776348, 0x926c58,
]
const snow = 0xffefd3,
  boot = 0x332725

// Four digits with a shorter outside pair. The raised pad, dorsal fur and
// curved nails share one draw call per foot, including the undersides.
function toes() {
  const shape = new Surface()
  const nail = new T.Color(0x796653),
    soot = new T.Color(0x1b1215)
  const russet = new T.Color(0x49352d)
  for (let j = 0; j < 4; j++) {
    const u = j - 1.5,
      side = Math.sign(u)
    const end = Math.abs(u) > 1 ? -0.084 : -0.105
    const width = Math.abs(u) > 1 ? 0.015 : 0.018
    for (let i = 0; i <= 8; i++) {
      const f = i / 8,
        a = f * Math.PI
      const x = u * (0.028 + 0.005 * f)
      const z = -0.026 + (end + 0.026) * f
      const y = -0.012 + 0.007 * Math.sin(a) - 0.01 * f
      for (let k = 0; k <= 12; k++) {
        const b = (k * Math.PI) / 6
        const n = new T.Vector3(Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a))
        const p = new T.Vector3(x + n.x * width, y + n.y * (n.y < 0 ? 0.025 : 0.031), z)
        p.y = Math.max(-0.039, p.y)
        const color = soot
          .clone()
          .lerp(russet, 0.16 + 0.58 * Math.max(0, n.y) + 0.043 * Math.sin(3.1 * k + i))
        const id = shape.vertex(p, n, color, k / 12, f)
        if (k && i) shape.quad(id - 14, id - 13, id, id - 1)
      }
    }
    const tip = new T.Vector3(0.032 * u, -0.019, end + 0.007)
    shape.stem(
      [
        tip,
        tip.clone().add(new T.Vector3(0.001 * side, -0.002, -0.011)),
        tip.clone().add(new T.Vector3(0.003 * side, -0.012, -0.018)),
      ],
      [0.0055, 0.0038, 0.0005],
      6,
      nail,
    )
  }
  return shape.geometry()
}
export function companion(
  g: Coat = mascot,
  maps?: DrapeMaps,
  silhouette = false,
  form = 0,
  ground: (x: number, z: number) => number = () => 0,
) {
  const capy = form === 1,
    panda = form === 2
  const rand = seedRandom(4545 + g.coat)
  const fox = new T.Group(),
    body = new T.Group(),
    head = new T.Group(),
    tail = new T.Group()
  fox.add(body)
  body.add(head, tail)
  const hair = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0,
    side: T.DoubleSide,
  })
  const time = { value: 0 },
    wet = { value: 0 },
    breeze = { value: 1 }
  const solar = { value: new T.Vector3(0.31, 0.41, -0.86) }
  hair.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { time, wet, breeze, solar })
    s.vertexShader =
      `
    attribute vec4 strand;
    uniform float time,wet,breeze;
    varying vec3 flow;
    varying float endWeight;
    ` +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      flow=normalMatrix*strand.xyz;
      endWeight=strand.w;
      float phase=dot(position,vec3(3.,5.,2.));
      float slip=breeze*(sin(2.4*time+phase)+.51*sin(4.7*time+8.1*phase));
      transformed.x+=strand.w*slip*.0041;
      transformed.y-=strand.w*(wet*.0065+.0017*slip);
      transformed-=objectNormal*wet*strand.w*.007;
    `,
      )
    s.fragmentShader =
      'uniform float wet;uniform vec3 solar;varying vec3 flow;varying float endWeight;\n' +
      s.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.81,.37,wet);')
        .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=1.-wet*.43;')
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal*=faceDirection;',
      )
      .replace(
        '#include <opaque_fragment>',
        `
 float edge=1.-abs(dot(normal,normalize(vViewPosition)));
 vec3 lightDir=normalize(mat3(viewMatrix)*solar);
 vec3 view=normalize(vViewPosition);
 float back=clamp(dot(-view,lightDir),.0,1.);
 vec3 halfV=normalize(view+lightDir);
 float slope=dot(normalize(flow+normal*.17),halfV);
 float sheen=pow(max(0.,1.-slope*slope),mix(15.,30.,wet));
 float reflected=clamp(dot(normal,lightDir)*.91+.12,0.,1.);
 outgoingLight+=sheen*reflected*(.036+wet*.066)*(.69+.49*endWeight)*vec3(1.,.87,.71);
 outgoingLight+=pow(edge,2.74)*(.074+diffuseColor.rgb*.71)*vec3(1.,.81,.49)*(.39+.58*back);
 outgoingLight*=.84+.19*smoothstep(-.3,.8,normal.y);
 #include <opaque_fragment>`,
      )
  }

  const fur = new T.Color(coats[g.coat])
  const white = new T.Color(snow),
    black = new T.Color(boot)
  const dark = fur.clone().lerp(black, 0.82)
  const autumn = fur.clone().lerp(new T.Color(0xffb460), 0.29)
  const cheek = new T.Color(0xfff4da)
  const chest = new T.Group()
  chest.name = 'Ruff'
  chest.position.set(0, 1.137, -0.535)
  chest.rotation.x = Math.PI * 0.5
  body.add(chest)
  const mesh = (p: T.Object3D, shape: T.BufferGeometry, m: T.Material) => {
    const child = new T.Mesh(shape, m)
    child.castShadow = true
    child.receiveShadow = true
    p.add(child)
    return child
  }
  let brushWeights: number[] = []
  // Loft the anatomy from elliptical sections. The same parameterisation
  // supplies tangents and normals for individual, swept guard hairs.
  function pelt(
    parent: T.Group,
    rings: Ring[],
    length: number,
    density: number,
    paint: (p: T.Vector3, k: number, n: T.Vector3) => T.Color,
    shape?: (p: T.Vector3, k: number, a: number) => T.Vector3,
  ) {
    if (parent === body && form)
      for (const r of rings) {
        r[2] *= capy ? 1.54 : 1.27
        r[3] *= capy ? 1.24 : 1.12
      }
    if (parent === head && capy)
      for (const r of rings) {
        if (r[0] < -0.27) {
          r[2] *= 1.75
          r[3] *= 1.65
        }
      }
    if (parent === tail && panda)
      for (const r of rings) {
        r[2] *= 1.25
        r[3] *= 1.23
      }
    if (silhouette) density = 0
    const vertices: number[] = [],
      normals: number[] = [],
      strands: number[] = [],
      direction = new T.Vector3(),
      colors: number[] = [],
      idx: number[] = []
    function add(p: T.Vector3, n: T.Vector3, c: T.Color, weight = 0) {
      strands.push(direction.x, direction.y, direction.z, weight)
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
      const point = new T.Vector3(value(2) * Math.cos(a), value(1) + value(3) * Math.sin(a), value(0))
      return shape ? shape(point, u, a) : point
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
      let pigment = paint(p, u, n)
      if (capy)
        pigment = fur.clone().lerp(black, parent === head && p.z < -0.21 ? 0.56 : 0.18 - 0.17 * n.y)
      if (panda) {
        if (parent === head) {
          const x = Math.abs(p.x)
          if (
            p.z < -0.24 ||
            Math.hypot((x - 0.096) / 0.057, (p.y - 0.093) / 0.033, (p.z + 0.15) / 0.092) < 1.15 ||
            (x > 0.138 && p.y < 0.065 + 0.27 * (p.z + 0.12))
          )
            pigment = white
          else if (p.y < 0.04 && p.z < -0.105 && x > 0.075) pigment = dark
        } else if (
          parent === chest ||
          (parent === body && p.y < 0.67) ||
          (![body, head, tail].includes(parent) && p.z < 0)
        )
          pigment = black
      }
      const c = pigment.clone().multiplyScalar(0.83 + rand() * 0.28)
      return { p, right, forward, n, c }
    }
    // A personal-best replay keeps the joint, paw and tail motion while
    // using only the underlying surface of the coat.
    const steps = silhouette ? 12 : 32
    for (let j = 0; j <= steps; j++)
      for (let i = 0; i <= steps; i++) {
        const { p, n, c, forward } = surface(j / steps, (i * 2 * Math.PI) / steps)
        direction.copy(forward)
        const a = add(p, n, c.multiplyScalar(0.86))
        const previous = a - steps - 1
        if (i && j) idx.push(previous - 1, previous, a, previous - 1, a, a - 1)
      }
    for (let i = 0; !silhouette && i < density; i++) {
      const k = rand(),
        a = rand() * Math.PI * 2,
        { p, right, forward, n, c } = surface(k, a)
      const guard =
        parent === head
          ? (1 - 0.76 * smooth(0.07, 0.13, -p.z) * smooth(-0.031, 0.024, p.y)) *
            (1 + 0.76 * smooth(0.126, 0.18, Math.abs(p.x)) * (1 - smooth(-0.03, 0.061, p.y))) *
            (1 - 0.49 * smooth(0.24, 0.329, -p.z))
          : 1
      const len = length * (0.35 + rand() * 0.83) * guard,
        w = len * (0.027 + rand() * 0.056)
      const h = p.clone().addScaledVector(n, -0.002)
      const tip = p
        .clone()
        .addScaledVector(forward, len)
        .addScaledVector(n, len * (0.16 + rand() * 0.41))
        .addScaledVector(right, len * (rand() - 0.5) * 0.45)
      tip.y -= (parent === chest ? 0.032 : 0.18) * len
      // Separate the longer cheek whiskers, chest tufts and the soft
      // undercoat, gathering adjacent hairs into wind-swept locks.
      const lock = 0.24 * Math.sin(27 * a + 4 * k) + 0.16 * Math.cos(14 * a - 2 * k)
      tip.addScaledVector(right, len * lock)
      if (parent === head) {
        const tuft = smooth(0.084, 0.173, Math.abs(p.x)) * (1 - smooth(-0.06, 0.04, p.y))
        tip.x += Math.sign(p.x) * tuft * len * 0.71
        tip.y -= tuft * len * (0.56 + 0.41 * Math.sin(13 * a))
        tip.z += tuft * len * 0.38
      }
      if (parent === chest) {
        tip.z += 0.41 * len
        tip.x += 0.28 * Math.sign(p.x) * len
      }
      c.multiplyScalar(0.76 + rand() * 0.42)
      direction.copy(tip).sub(h).normalize()
      const start = add(h.clone().addScaledVector(right, -w), n, c)
      add(h.addScaledVector(right, w), n, c)
      add(tip, n, c.clone().multiplyScalar(1.31), Math.min(1, len * 15))
      idx.push(start, start + 1, start + 2)
    }
    const b = new T.BufferGeometry()
    b.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    b.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    b.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    b.setAttribute('strand', new T.Float32BufferAttribute(strands, 4))
    b.setIndex(idx)
    if (parent === tail) {
      // A delayed sideways wave and an independent vertical curl. Bake
      // matching tip normals once, so the colour and depth passes deform
      // the long guard hairs together under a moving light.
      const position: T.BufferAttribute[] = [],
        normal: T.BufferAttribute[] = []
      for (const lateral of [true, false]) {
        const dp: number[] = [],
          dn: number[] = []
        for (let j = 0; j < vertices.length; j += 3) {
          const z = vertices[j + 2],
            k = clamp(z / 1.122)
          const angle = lateral ? 0.77 * k * k : 0.58 * k * k * k
          const v = lateral ? vertices[j] : vertices[j + 1] + 0.38 * k
          const bend = lateral ? 0.245 * k ** 2 : 0.182 * k ** 3
          dp.push(lateral ? bend : 0, lateral ? 0 : bend, -angle * v - 0.033 * k ** 3)
          const a = lateral ? normals[j] : normals[j + 1],
            d = normals[j + 2]
          const change = a * (Math.cos(angle) - 1) + d * Math.sin(angle)
          dn.push(
            lateral ? change : 0,
            lateral ? 0 : change,
            d * (Math.cos(angle) - 1) - a * Math.sin(angle),
          )
        }
        position.push(new T.Float32BufferAttribute(dp, 3))
        normal.push(new T.Float32BufferAttribute(dn, 3))
      }
      b.morphAttributes.position = position
      b.morphAttributes.normal = normal
      b.morphTargetsRelative = true
      brushWeights = mesh(parent, b, hair).morphTargetInfluences!
    } else mesh(parent, b, hair)
  }
  pelt(
    body,
    [
      [-0.637, 0.806, 0.01, 0.01],
      [-0.54, 0.769, 0.14, 0.193],
      [-0.43, 0.737, 0.187, 0.264],
      [-0.29, 0.696, 0.201, 0.286],
      [-0.15, 0.687, 0.203, 0.279],
      [0.11, 0.713, 0.163, 0.214],
      [0.32, 0.685, 0.199, 0.224],
      [0.46, 0.676, 0.165, 0.176],
      [0.583, 0.697, 0.015, 0.016],
    ],
    0.081,
    14600,
    (p, k, n) => {
      if (n.y < -0.62 || (k < 0.4 && p.y < 0.913 && p.z < -0.41)) return white.clone().lerp(fur, 0.04)
      if (n.y > 0.17) {
        const saddle = smooth(0.17, 0.87, n.y) * (0.47 + 0.42 * Math.sin(k * 6.91 - 1.54) ** 2)
        return fur
          .clone()
          .lerp(dark, saddle)
          .lerp(autumn, 0.11 + 0.064 * Math.cos(p.z * 94 + p.x * 38))
      }
      if (g.pattern === 2 && Math.sin(34 * k + p.y * 6) > 0.66 && n.y > -0.2) return dark
      if (g.pattern === 1 && Math.sin(62 * p.z) * Math.cos(53 * p.y) > 0.77) return white
      return fur.clone().lerp(autumn, smooth(0.01, 0.53, -n.y) * 0.88)
    },
  )
  pelt(
    chest,
    [
      [-0.053, -0.006, 0.052, 0.039],
      [0.027, 0.006, 0.14, 0.14],
      [0.112, 0.048, 0.163, 0.17],
      [0.181, 0.079, 0.177, 0.19],
      [0.292, 0.121, 0.206, 0.235],
      [0.399, 0.152, 0.211, 0.251],
      [0.52, 0.203, 0.171, 0.216],
      [0.672, 0.235, 0.038, 0.067],
    ],
    0.067,
    7250,
    (p, k, n) => {
      const bib = 1 - smooth(-0.13, 0.12, n.y + 0.13 * Math.sin(k * 14) + p.z * 0.45)
      const c = fur.clone().lerp(dark, smooth(0.21, 0.83, n.y) * 0.76)
      const shade =
        1 - 0.53 * smooth(0.06, 0.14, p.z + 0.11 * n.y) * (1 - smooth(0.31, 0.421, p.z + 0.11 * n.y))
      return c.lerp(cheek, bib).multiplyScalar((0.84 + 0.22 * Math.cos(k * 8.1) ** 2) * shade)
    },
  )
  head.position.set(0, 1.137, -0.541)
  head.scale.set(panda ? 1.39 : capy ? 1.16 : 1.1, panda ? 1.29 : 1.095, panda ? 0.75 : 1.035)
  if (capy) {
    head.position.y -= 0.097
    chest.visible = false
  }
  if (form) fox.scale.y = capy ? 0.72 : 0.85
  pelt(
    head,
    [
      [-0.393, -0.062, 0.039, 0.032],
      [-0.327, -0.059, 0.074, 0.053],
      [-0.249, -0.045, 0.114, 0.086],
      [-0.169, 0.008, 0.147, 0.14],
      [-0.071, 0.017, 0.197, 0.184],
      [0.021, 0.014, 0.207, 0.175],
      [0.12, -0.042, 0.161, 0.143],
      [0.174, -0.051, 0.034, 0.027],
    ],
    0.038,
    14800,
    (p, k, n) => {
      if (p.y < -0.058 - 0.04 * n.y && p.z < -0.28) return white
      if (p.y < -0.037 + 0.028 * Math.cos(10 * p.z) && p.z > -0.29) return cheek
      const whisker = Math.hypot((p.z + 0.32) / 0.078, (p.y + 0.059) / 0.025)
      if (whisker < 1.01 && p.y < -0.045) return white.clone().lerp(dark, 0.16 + 0.16 * whisker)
      const socket = Math.hypot(
        (Math.abs(p.x) - 0.111) / 0.067,
        (p.y - 0.033) / 0.041,
        (p.z + 0.209) / 0.073,
      )
      const tear = Math.hypot(
        (Math.abs(p.x) - 0.093) / 0.043,
        (p.y - 0.011) / 0.029,
        (p.z + 0.239) / 0.083,
      )
      const brow = Math.hypot(
        (Math.abs(p.x) - 0.107) / 0.059,
        (p.y - 0.083) / 0.021,
        (p.z + 0.171) / 0.059,
      )
      const blaze =
        g.pattern === 0
          ? 1 -
            smooth(
              0.004,
              0.018 + 0.014 * smooth(0.09, 0.17, p.y),
              Math.abs(p.x) + 0.004 * Math.cos(82 * p.z),
            )
          : 0
      if (socket < 1.44 || tear < 1.21 || brow < 1.22) {
        const shade = Math.max(1 - smooth(0.6, 1.44, socket), 0.91 * (1 - smooth(0.4, 1.21, tear)))
        const dye = fur.clone().lerp(black, shade * 0.98)
        dye.lerp(white, (1 - smooth(0.12, 1.22, brow)) * 0.49)
        return dye
      }
      if (blaze > 0.002 && p.y > 0.024) return fur.clone().lerp(white, blaze * smooth(0.026, 0.119, p.y))
      if (k < 0.37 && n.y < 0.2) return fur.clone().lerp(dark, smooth(0.18, -0.18, n.y))
      if (g.pattern === 3 && p.y < 0.065) return dark
      return fur
    },
    (p) => {
      const d = Math.hypot((Math.abs(p.x) - 0.109) / 0.049, (p.y - 0.036) / 0.029, (p.z + 0.207) / 0.051)
      // Recess the orbital area under the brow without cutting the cheek.
      const inset = 0.0064 * (1 - smooth(0.61, 1.52, d))
      p.x -= Math.sign(p.x) * inset
      p.z += inset * 0.47
      return p
    },
  )
  snout(head)
  const beforeJaw = head.children.length
  pelt(
    head,
    [
      [-0.376, -0.101, 0.014, 0.006],
      [-0.354, -0.107, 0.039, 0.015],
      [-0.31, -0.112, 0.063, 0.021],
      [-0.261, -0.117, 0.079, 0.031],
      [-0.218, -0.107, 0.091, 0.048],
      [-0.16, -0.071, 0.109, 0.074],
      [-0.132, -0.069, 0.043, 0.036],
    ],
    0.017,
    2100,
    (p, k, n) =>
      n.y > 0.69 && k < 0.49
        ? black
        : white.clone().lerp(fur, smooth(0.22, 0.075, Math.abs(p.x)) * 0.055),
  )
  const jaw = new T.Group()
  const lower = head.children.slice(beforeJaw)
  head.add(jaw)
  jaw.position.set(0, -0.085, -0.161)
  for (const part of lower) {
    part.position.sub(jaw.position)
    jaw.add(part)
  }
  const tongue = mesh(
    jaw,
    new T.SphereGeometry(1, 14, 8),
    new T.MeshStandardMaterial({ color: 0xa74a51, roughness: 0.56 }),
  )
  tongue.position.set(0, -0.004, -0.14)
  tongue.scale.set(0.04, 0.015, 0.069)
  const eyes: T.Group[] = []
  const digits = toes()
  const toeMat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.74 })
  const ears: T.Group[] = [],
    legs: { upper: T.Group; lower: T.Group; foot: T.Group; side: number; rear: boolean }[] = []
  for (const side of [1, -1]) {
    eyes.push(eye(head, side, g.eyes))
    const lip = new T.CatmullRomCurve3([
      new T.Vector3(side * 0.004, -0.097, -0.383),
      new T.Vector3(side * 0.042, -0.098, -0.355),
      new T.Vector3(side * 0.059, -0.102, -0.307),
      new T.Vector3(side * 0.086, -0.108, -0.254),
      new T.Vector3(side * 0.114, -0.099, -0.219),
    ])
    mesh(head, new T.TubeGeometry(lip, 21, 0.0031, 6), new T.MeshLambertMaterial({ color: 0x2a1612 }))
    for (let i = 0; i < 5; i++) {
      const y = -0.072 + i * 0.006
      const curve = new T.CatmullRomCurve3([
        new T.Vector3(side * 0.057, y, -0.335 + i * 0.012),
        new T.Vector3(side * 0.093, y + 0.008, -0.344 + i * 0.017),
        new T.Vector3(side * 0.146, y + 0.008 + i * 0.00071, -0.332 + i * 0.022),
        new T.Vector3(side * (0.191 + i * 0.012), y - 0.027 + i * 0.009, -0.302 + i * 0.038),
      ])
      mesh(
        head,
        new T.TubeGeometry(curve, 16, 0.00068, 4),
        new T.MeshLambertMaterial({ color: 0xffefd3 }),
      )
    }
    const ear = new T.Group()
    ear.position.set(side * 0.113, 0.132, -0.037)
    if (form) {
      ear.position.x *= 1.14
      ear.scale.setScalar(capy ? 0.58 : 1.03)
    }
    head.add(ear)
    ears.push(ear)
    ear.rotation.z = -side * 0.264
    ear.rotation.y = -side * 0.188
    ear.rotation.x = -0.1
    const h = [0.239, 0.327, 0.158, 0.245, 0.178, 0.166][g.ears]
    const pinna = new T.Group()
    ear.add(pinna)
    pinna.rotation.x = -Math.PI / 2
    pelt(
      pinna,
      [
        [0, 0, 0.092, 0.053],
        [h * 0.32, 0.012, 0.078, 0.045],
        [h * 0.68, 0.008, form ? 0.078 : 0.046, 0.027],
        [h * 0.96, 0, 0.018, 0.017],
        [h, 0, 0.003, 0.002],
      ],
      0.016,
      1660,
      (p, k, n) => {
        const here = p.z / h
        if (panda && k > 0.66) return white
        if (k > 0.675 || n.y < -0.16) return dark.clone().lerp(black, smooth(0.19, 0.75, k))
        const inner = 1 - smooth(0.01, 0.08, Math.abs(p.x) + here * 0.066)
        return n.y > 0.18
          ? white.clone().lerp(new T.Color(0x7f4638), inner)
          : fur.clone().lerp(black, 0.38)
      },
      (p, k, a) => {
        const pocket =
          0.061 * smooth(0, 0.37, k) * (1 - smooth(0.42, 0.7, k)) * Math.max(0, Math.sin(a)) ** 2
        p.y -= pocket
        p.x += side * 0.018 * Math.sin(k * 3.14)
        return p
      },
    )
    earLining(ear, h, side)
    for (const rear of [false, true]) {
      const upper = new T.Group(),
        lower = new T.Group(),
        foot = new T.Group()
      upper.position.set(side * 0.112, 0.65, rear ? 0.348 : -0.315)
      body.add(upper)
      upper.add(lower)
      lower.add(foot)
      legs.push({ upper, lower, foot, side, rear })
      const sleeve = new T.Group()
      upper.add(sleeve)
      sleeve.rotation.x = Math.PI / 2
      const d = rear ? -1 : 0.43
      pelt(
        sleeve,
        [
          [-0.21, 0, 0.024, 0.047],
          [-0.1, 0, 0.088, rear ? 0.142 : 0.098],
          [0.04, 0.019 * d, rear ? 0.116 : 0.086, rear ? 0.146 : 0.093],
          [0.159, 0.061 * d, rear ? 0.099 : 0.069, rear ? 0.12 : 0.076],
          [0.248, 0.08 * d, rear ? 0.074 : 0.054, rear ? 0.082 : 0.062],
          [0.34, 0.07 * d, 0.047, 0.049],
        ],
        0.034,
        1900,
        (_p, k) => fur.clone().lerp(dark, smooth(0.47, 1, k) * 0.94),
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
          [0.04, 0.17 * ankle, 0.05, 0.057],
          [0.095, ankle * 0.61, 0.051, 0.055],
          [0.17, ankle, 0.041, 0.046],
          [0.26, ankle, 0.033, 0.039],
          [0.33, ankle - 0.016, 0.04, 0.046],
        ],
        0.024,
        1000,
        (_p, k) => dark.clone().lerp(black, smooth(0.04, 0.61, k)),
      )

      foot.position.set(0, -0.323, ankle - 0.031)
      pelt(
        foot,
        [
          [-0.079, -0.014, 0.024, 0.018],
          [-0.053, -0.004, 0.052, 0.033],
          [-0.017, 0.001, 0.055, 0.041],
          [0.017, 0.011, 0.048, 0.047],
          [0.043, 0.018, 0.036, 0.036],
          [0.054, 0.02, 0.009, 0.013],
        ],
        0.014,
        390,
        (_p, k, n) => black.clone().lerp(dark, 0.24 * smooth(0.12, 0.74, k) * Math.max(0, n.y)),
      )
      mesh(foot, digits, toeMat)
    }
  }
  tail.position.set(0, 0.716, 0.44)
  tail.visible = !capy
  const brush = [1, 0.57, 1.13, 0.9][g.tail]
  tail.scale.set(1, 1, brush)
  pelt(
    tail,
    [
      [0, 0, 0.074, 0.082],
      [0.16, -0.135, 0.12, 0.129],
      [0.33, -0.28, 0.155, 0.162],
      [0.5, -0.383, 0.174, 0.18],
      [0.68, -0.421, 0.169, 0.174],
      [0.87, -0.393, 0.12, 0.139],
      [1.02, -0.322, 0.009, 0.01],
    ],
    0.124,
    12250,
    (_p, k, n) => {
      if (panda) return Math.cos(k * 31) > 0.09 ? new T.Color(0xffc183) : fur.clone().lerp(black, 0.28)
      if (k > 0.674 + rand() * 0.061 + 0.051 * n.y)
        return white.clone().lerp(autumn, 0.13 * smooth(0.85, 0.695, k))

      if (g.tail === 3 && Math.cos(25 * k) > 0.31) return black
      if (n.y < -0.44 || k > 0.51)
        return fur.clone().lerp(dark, Math.max(smooth(0.48, 0.67, k), smooth(0.44, 1, -n.y)))
      return fur
    },
  )
  const drape = regalia(body, maps)
  const planted = legs.map(() => false)
  const contacts = legs.map(() => new T.Vector3())
  const invBody = new T.Matrix4()
  const target = new T.Vector3()
  let phase = 0,
    last = 0,
    motion = 0
  function animate(
    clock: number,
    speed: number,
    air: number,
    rest = false,
    wind = 1,
    storm = 0,
    tired = false,
  ) {
    time.value = clock
    const swim = 1 - smooth(-0.44, -0.12, fox.position.y)
    breeze.value = wind
    wet.value = mix(
      wet.value,
      Math.max(swim, 0.64 * storm),
      1 - Math.exp(-Math.max(0, clock - last) * (swim > 0.3 ? 5 : 0.1)),
    )
    const dt = Math.min(0.1, Math.max(0, clock - last))
    last = clock
    const run = smooth(4.9, 11.8, speed)
    const hz = 2.67 + run * 1.03
    motion = mix(motion, clamp(speed / 2.6), 1 - Math.exp(-dt * 14))
    phase = (phase + dt * hz * motion) % 1
    const f = motion,
      breath = Math.sin(clock * 2.4),
      leap = clamp(air * 3.3)
    const weightShift = Math.cos(phase * Math.PI * 2)
    if (!silhouette) drape.step(clock, f, run, wind, wet.value, weightShift, leap, rest)
    const blink = 1 - 0.96 * Math.max(0, Math.sin(clock * 1.783 - 0.59)) ** 134
    const yawn = tired && !rest ? Math.max(0, Math.sin(clock * 0.81)) ** 8 : 0
    jaw.rotation.x = -0.41 * yawn
    tongue.visible = yawn > 0.18
    for (const eye of eyes) eye.scale.y = rest ? 0.04 : blink * 1.18 * (1 - 0.89 * yawn)
    body.position.y = rest
      ? -0.362
      : -0.018 +
        0.006 * breath +
        f * (0.035 * Math.cos(phase * Math.PI * 4) - 0.044) +
        0.044 * run * weightShift
    body.position.y += swim * (-0.118 + 0.027 * Math.sin(clock * 3.4))
    body.rotation.x = f * (0.042 + 0.069 * run) * weightShift + swim * 0.112
    body.rotation.z = 0.034 * f * Math.sin(phase * Math.PI * 2)
    head.rotation.y = rest ? 0.85 : 0.31 * Math.sin(clock * 0.75) * (1 - f)
    head.rotation.x = rest ? -0.39 : 0.038 * breath + 0.012 - 0.59 * body.rotation.x + swim * 0.113
    head.rotation.z =
      (1 - f) * (0.043 * Math.sin(clock * 0.68) - 0.11 * Math.max(0, Math.sin(clock * 0.73)) ** 6)
    ears[0].rotation.x =
      -0.14 + 0.16 * Math.max(0, Math.cos(clock * 1.7)) ** 14 - 0.38 * run - 0.3 * swim
    ears[1].rotation.x =
      -0.09 + 0.18 * Math.max(0, Math.cos(clock * 1.3)) ** 14 - 0.38 * run - 0.3 * swim
    const swish = clock * 1.95,
      turn = phase * Math.PI * 2
    tail.rotation.y = 0.156 * Math.sin(swish) + 0.13 + Math.sin(turn) * f * 0.156
    brushWeights[0] = rest
      ? 0.87
      : 0.57 * Math.sin(swish - 1.16) + 0.27 * Math.cos(swish * 0.58) + 0.26 * f * Math.sin(turn - 0.72)
    brushWeights[1] =
      0.14 + 0.41 * Math.cos(swish * 0.73 - 0.81) + 0.38 * f * Math.cos(turn - 0.94) + 0.24 * swim
    tail.rotation.x = mix(
      rest ? -0.36 : -0.008 - 0.047 * breath - 0.49 * f - run * 0.12 * weightShift,
      -0.172 + 0.047 * Math.cos(clock * 2.2),
      swim,
    )
    // During a swim the stern trails in the water and the head stays
    // above each swell. Roll the breast slightly on alternate strokes.
    body.rotation.z +=
      swim * (0.052 * f * Math.sin(phase * Math.PI * 2) + 0.026 * Math.sin(clock * 2.73))
    head.rotation.x += 0.069 * swim
    brushWeights[0] += swim * 0.25 * Math.cos(phase * Math.PI * 2 - 1.54) * f
    brushWeights[1] *= 1 - 0.78 * swim
    fox.updateMatrixWorld(true)
    invBody.copy(body.matrixWorld).invert()
    // Work in the sagittal plane with the actual upper and lower bone lengths.
    // First half of each cycle plants the foot, the recovery arc lifts the toes.
    for (const [i, leg] of legs.entries()) {
      const { upper, lower, foot, rear, side } = leg
      const t = (phase + (side > 0 ? 0 : mix(0.5, 0.127, run)) + (rear ? 0.5 : 0)) % 1
      const stance = mix(0.348, 0.21, run)
      planted[i] = t < stance && swim < 0.1 && air < 0.03 && !rest
      const sweep = clamp((t - stance) / (1 - stance))
      const u = t < stance ? t / stance - 0.5 : 0.5 - smooth(0, 1, sweep)
      const stride = Math.min(0.67, (speed * stance) / hz)
      const anchor = upper.position.z + (rear ? 0.07 : 0.006)
      const forward = anchor + u * stride + side * (rear ? 0.076 : 0.052) * (1 - f)
      const lift = Math.sin(Math.PI * sweep) * f * (0.156 + run * 0.091)
      target.set(upper.position.x, 0, forward).applyMatrix4(fox.matrixWorld)
      target.y = Math.max(-0.51, ground(target.x, target.z)) + air + 0.039 + lift + 0.094 * leap
      if (swim > 0.001) {
        const stroke = 2 * Math.PI * t
        const paddling = -0.47 + 0.083 * Math.sin(stroke - 0.9) * f + (rear ? -0.035 : 0.084)
        target.y = mix(target.y, paddling + air, swim)
      }
      target.applyMatrix4(invBody).sub(upper.position)
      const l1 = Math.hypot(lower.position.y, lower.position.z),
        l2 = Math.hypot(foot.position.y, foot.position.z)
      const distance = clamp(Math.hypot(target.y, target.z), 0.18, l1 + l2 - 0.001)
      const direction = Math.atan2(target.z, -target.y)
      const theta =
        direction +
        (rear ? -1 : 1) *
          Math.acos(clamp((l1 * l1 + distance * distance - l2 * l2) / (2 * l1 * distance), -1, 1))
      const shin = Math.atan2(
        Math.sin(direction) * distance - l1 * Math.sin(theta),
        Math.cos(direction) * distance - l1 * Math.cos(theta),
      )
      upper.rotation.x = rest
        ? rear
          ? 0.85
          : -1.16
        : Math.atan2(lower.position.z, -lower.position.y) - theta
      lower.rotation.x = rest
        ? rear
          ? -1.8
          : 1.7
        : Math.atan2(foot.position.z, -foot.position.y) - shin - upper.rotation.x
      foot.rotation.x = -upper.rotation.x - lower.rotation.x - lift * 1.9
      foot.getWorldPosition(contacts[i])
    }
  }
  // Keep the torso aligned before solving the four independent legs.
  function place(x: number, z: number, air: number) {
    fox.position.set(x, 0, z)
    const face = fox.rotation.y,
      dx = Math.sin(face) * 0.48,
      dz = Math.cos(face) * 0.48
    fox.rotation.order = 'YXZ'
    fox.position.y = Math.max(-0.51, ground(x, z)) + air
    const support = (u: number, v: number) => Math.max(-0.51, ground(u, v))
    fox.rotation.x = clamp(
      Math.atan2(support(x - dx, z - dz) - support(x + dx, z + dz), 0.96),
      -0.6,
      0.6,
    )
    fox.rotation.z = clamp(
      Math.atan2(support(x + dz, z - dx) - support(x - dz, z + dx), 0.96),
      -0.38,
      0.38,
    )
  }
  return { fox, place, animate, head, tail, body, contacts, planted, solar, wear: drape.wear }
}
