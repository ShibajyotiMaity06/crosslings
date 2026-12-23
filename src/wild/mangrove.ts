import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { Cast, spin, tau, vec } from './artisan'
import { frond, sapling, Surface } from './branch'
import { clearSight } from './sight'
import { pbr } from './terrain'
import type { World } from './world'

const roots = [
  [-119, 162, 24],
  [-68, 138, 31],
  [-166, 65, 39],
  [23, 193, 26],
  [57, 182, 14],
  [165, 86, 37],
  [-139, 101, 17],
  [-171, 88, 22],
]
// A root has deep longitudinal flutes and a taper, with the broadest ridges
// merging into the trunk. Carry an untwisted local frame along its centre.
function buttress(
  wood: Surface,
  points: T.Vector3[],
  bottom: number,
  top: number,
  sides: number,
  seed: number,
  tint: T.Color,
) {
  const dir = vec(),
    u = vec(),
    v = vec()
  let length = 0
  const repeats = Math.max(1, Math.round((bottom + top) * 1.87))
  for (const [i, p] of points.entries()) {
    const f = i / (points.length - 1)
    const before = points[Math.max(0, i - 1)],
      after = points[Math.min(points.length - 1, i + 1)]
    dir.subVectors(after, before).normalize()
    if (!i) u.crossVectors(dir, Math.abs(dir.y) > 0.93 ? vec(1) : vec(0, 1)).normalize()
    v.crossVectors(dir, u).normalize()
    u.crossVectors(v, dir).normalize()
    length += p.distanceTo(before)
    const taper = bottom + (top - bottom) * (0.49 * f + 0.51 * f * f)
    const base = taper * (1 + 0.063 * Math.sin(5.5 * f + seed) + 0.036 * Math.sin(f * 12 - 1.1 * seed))
    for (let j = 0; j <= sides; j++) {
      const a = (j * tau) / sides
      const roll = a + 0.27 * Math.sin(length * 0.36 + seed)
      const vein = Math.cos(5 * roll + seed) + 0.53 * Math.sin(3 * roll + seed * 0.81)
      const radius =
        (i === 0 || i === points.length - 1 ? 0.029 : 1) *
        base *
        (1 + 0.113 * vein + 0.036 * Math.cos(roll * 7 + length * 0.65))
      const normal = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a))
      const q = p.clone().addScaledVector(normal, radius)
      q.y += 0.29 * radius * normal.y
      const colour = tint
        .clone()
        .multiplyScalar(
          (0.77 + Math.min(0.42, 0.095 * q.y)) * (1 + 0.186 * vein + 0.089 * Math.cos(roll * 4.72)),
        )
      const k = wood.vertex(
        q,
        normal,
        colour,
        (j / sides) * repeats + 0.17 * seed,
        length * 0.53 + seed * 0.34,
      )
      if (i && j) wood.quad(k - sides - 2, k - sides - 1, k, k - 1)
    }
  }
}

// Epiphytic ferns root on the upper ridges. The two sides of each frond
// meet in a pale midrib, with small curled pinnae branching along it.
function fern(s: Surface, base: T.Vector3, r: number, rand: () => number, wet: boolean) {
  const center = new T.Color(wet ? 0x90bd59 : 0x99df4e)
  const lower = new T.Color(wet ? 0x40572b : 0x185335)
  const tips = new T.Color(wet ? 0xeec768 : 0xdefc92)
  const origin = rand() * tau
  for (let i = 0; i < 7; i++) {
    const a = origin + i * 2.4
    const l = r * (0.48 + rand() * 0.78),
      arc = 0.71 + 0.69 * rand()
    const width = spin(a + Math.PI * 0.5, 1)
    const bend = 0.22 * rand()
    const at = (k: number) =>
      base.clone().add(spin(a + bend * k, l * k, l * (0.29 * k + arc * (k - k * k) - 0.46 * k * k * k)))
    const n = spin(a, -0.31, 1).normalize()
    for (let j = 0; j <= 9; j++) {
      const k = j / 9,
        mid = at(k)
      const w = 0.014 * l * (1 - 0.81 * k)
      const t = s.vertex(mid.clone().addScaledVector(width, -w), n, center, 0, k)
      s.vertex(mid.clone().addScaledVector(width, w), n, tips, 1, k)
      if (j) s.quad(t - 2, t - 1, t + 1, t)
      if (j === 0 || j === 9) continue
      const lobe = l * (0.033 + 0.102 * Math.sin(Math.PI * k ** 0.68))
      for (const sign of [-1, 1]) {
        const q = at(k + 0.164).addScaledVector(width, sign * lobe)
        const a0 = q
          .clone()
          .lerp(mid, 0.45)
          .add(vec(0, l * 0.027))
        const along = spin(a, 0.053 * l)
        const tint = lower.clone().lerp(center, 0.2 + 0.81 * k)
        const shade = center.clone().lerp(tips, k * 0.61)
        const id = s.vertex(mid, n, tint, 0, k)
        s.vertex(a0.clone().sub(along), n, tint, 1, k)
        s.vertex(q, n, shade, 1, k + 0.084)
        s.vertex(a0.clone().add(along), n, shade, 0, k + 0.084)
        s.quad(id, id + 1, id + 2, id + 3)
      }
    }
  }
}

// Shelf fungi hug the shaded side of a knee in a succession of fans.
function bracket(s: Surface, base: T.Vector3, a: number, size: number, rand: () => number) {
  const dye = [0x703517, 0xcc6026, 0xffbd64, 0xffeca7, 0xe39a5a].map((v) => new T.Color(v))
  for (let i = 0; i < 4; i++) {
    const r = size * (0.5 + 0.63 * rand())
    const dir = a + i * 0.52
    const anchor = base.clone().add(spin(dir, 0.044, 0.1 * i + 0.031 * rand()))
    for (let j = 0; j <= 9; j++) {
      const angle = dir + (j / 9 - 0.5) * 3.49
      const curve = Math.sin((j / 9) * Math.PI) ** 0.54
      for (const [k, [width, lift]] of [
        [0.0, 0.03],
        [0.55, 0.13],
        [0.89, 0.12],
        [1, 0.071],
        [0.93, -0.035],
        [0.05, -0.13],
      ].entries()) {
        const q = anchor
          .clone()
          .add(spin(angle, r * width * (0.79 + 0.21 * curve), r * (lift + 0.13 * curve)))
        const n = spin(angle, width * 0.61, k < 3 ? 1 : -1).normalize()
        const id = s.vertex(q, n, dye[Math.min(4, k)], width, j / 9)
        if (j && k) s.quad(id - 7, id - 1, id, id - 6)
      }
    }
  }
}

// New roots drop out of the collar and twine together as they reach water.
function stilt(wood: Cast, h: number, rand: () => number, tint: T.Color) {
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4
    const length = 0.071 + 0.086 * rand()
    const step = rand() * 2 - 0.8
    const radius = 0.046 * h * Math.sqrt(rand())
    const pt = (u: number) =>
      spin(
        a + step * u + 0.092 * Math.cos(17 * u + a),
        radius * (0.68 + u * u * 0.59),
        h * (0.156 - u * length),
      )
    const axis = Array.from({ length: 15 }, (_, k) => pt(k / 14))
    const r = 0.0029 * h * (0.57 + rand())
    wood.stem(
      axis,
      axis.map((_, k) => r * (1.19 - k * 0.083 + 0.41 * Math.exp(-0.71 * k))),
      7,
      tint,
    )
    for (const s of [-1, 1]) {
      const origin = pt(0.46 + 0.16 * rand())
      const end = origin.clone().add(spin(a + s * 0.41, 0.32 * rand(), -0.81 - 0.79 * rand()))
      const joints = Array.from({ length: 6 }, (_, j) =>
        origin
          .clone()
          .lerp(end, j / 5)
          .add(spin(a + 0.32 * j, 0.047)),
      )
      wood.stem(joints, [0.039, 0.038, 0.035, 0.032, 0.024, 0.006], 4, tint)
    }
  }
}

// Pendant catenae of alternating, heart-shaped leaves. Face them both
// towards sky light and the open side of the water.
function climber(s: Cast, origin: T.Vector3, a: number, rand: () => number, wet: boolean) {
  const len = Math.min(origin.y - 0.019, 0.69 + rand() * 2.28)
  if (len < 0.58) return
  const style = rand() * tau
  const root = new T.Color(wet ? 0x394b19 : 0x19481d)
  const tip = new T.Color(wet ? 0xd3c94c : 0xacde5c)
  const rib = root.clone().lerp(tip, 0.48)
  const point = (k: number) =>
    origin
      .clone()
      .add(
        spin(
          a + 0.51 * Math.sin(9 * k + style),
          0.114 + 0.38 * k + 0.095 * Math.sin(style + 2.37 * k),
          -len * k,
        ),
      )
  const path = Array.from({ length: 10 }, (_, i) => point(i / 9))
  s.stem(
    path,
    path.map((_, j) => 0.014 - 0.0012 * j),
    4,
    root,
  )
  const count = Math.floor(11 * len)
  for (let i = 0; i < count; i++) {
    const f = i / count,
      base = point(f)
    const yaw = a + (i % 2 === 0 ? -1 : 1) * (0.61 + rand() * 0.67)
    const r = (0.19 + 0.223 * rand()) * (1 - 0.68 * f)
    const n = spin(yaw, 1, 0.31 + rand() * 0.58).normalize()
    const width = spin(yaw + Math.PI / 2, r * 0.57)
    const along = spin(yaw, r * 0.66, -r)
    const tint = root.clone().lerp(tip, 0.13 + 0.41 * rand() + 0.23 * f)
    for (const [j, [k, w, z]] of [
      [0, 0.06, 0],
      [0.13, 0.55, 0.32],
      [0.41, 0.49, 0.33],
      [0.87, 0.17, 0.13],
      [1, 0, 0],
    ].entries()) {
      const mid = base
        .clone()
        .addScaledVector(along, k)
        .addScaledVector(n, z * r)
      const id = s.vertex(
        mid
          .clone()
          .addScaledVector(width, -w)
          .addScaledVector(n, -w * r * 0.26),
        n,
        tint,
        0,
        k,
      )
      s.vertex(mid, n, rib, 0.5, k)
      s.vertex(
        mid
          .clone()
          .addScaledVector(width, w)
          .addScaledVector(n, -w * r * 0.24),
        n,
        tint,
        1,
        k,
      )
      if (j) {
        s.quad(id - 3, id - 2, id + 1, id)
        s.quad(id - 2, id - 1, id + 2, id + 1)
      }
    }
  }
}

export function rootstock(seed: number, h: number, wet: boolean) {
  const wood = new Cast(),
    buds = new Cast()
  const root = new T.Color(wet ? 0xd2c3a1 : 0xe3ceb4)
  const rand = seedRandom(seed)
  const leaves = seedRandom(seed + 478)
  const count = 8 + Math.floor(rand() * 4)
  stilt(wood, h, leaves, root)
  const collar = [
    vec(0, 0.127 * h, 0),
    vec(0.14, 0.161 * h, -0.11),
    vec(-0.042, 0.195 * h, -0.015),
    vec(0.039, 0.217 * h),
    vec(0, 0.257 * h),
  ]
  const trunk = new T.CatmullRomCurve3(collar)
  buttress(wood, trunk.getSpacedPoints(14), 0.059 * h, 0.026 * h, 23, seed, root)
  // Angle roots towards irregular knees in the inlet. Give each one its
  // own bend and distribute the finer aerial roots along the underside.
  for (let i = 0; i < count; i++) {
    const a = i * 2.399963 + rand() * 0.39
    const base = h * (0.102 + rand() * 0.26),
      twist = -0.71 + rand() * 1.21
    const start = h * (0.153 + rand() * 0.071)
    const knee = h * (0.059 + rand() * 0.103)
    const foot = spin(a, base, -0.54)
    const points = [
      foot.clone().setY(-1.55),
      foot,
      spin(a + twist * 0.18, base * (0.959 + 0.1 * rand()), knee * 0.52),
      spin(a + twist * 0.31, base * 0.808, knee),
      spin(a + twist * 0.64, base * 0.43, start * 0.78),
      spin(a + twist, base * 0.162, start * 0.97),
      spin(a + twist * 1.1, base * 0.036, start),
    ]
    const axis = new T.CatmullRomCurve3(points)
    const rings = axis.getPoints(30)
    const r = h * (0.019 + 0.006 * rand())
    const tint = root.clone().multiplyScalar(0.87 + 0.29 * rand())
    buttress(wood, rings, r * 0.291, r, 15, rand() * 41, tint)
    if (i % 3 === 1) {
      const j = 12 + Math.floor(rand() * 8)
      fern(buds, rings[j].clone().add(vec(0, 0.54 * r)), 0.75 + rand() * 1.09, rand, wet)
    } else if (i % 3 === 0) {
      const dir = a + 1.51
      bracket(buds, rings[12].clone().add(spin(dir, r * 0.409)), dir, 0.183 + 0.232 * rand(), rand)
    }
    const d = a + (i % 2 === 0 ? -1.47 : 1.51)
    const anchor = rings[14 + Math.floor(leaves() * 4)]
    for (let j = 0; j < 3; j++)
      climber(
        buds,
        anchor.clone().add(spin(d, r * (0.215 + leaves() * 0.19), 0.033 * j)),
        d + j * 0.63 - 0.46,
        leaves,
        wet,
      )
    // Oyster clusters mark the high tide.
    if (wet)
      for (let j = 0; j < 13; j++) {
        const u = 0.28 + rand() * 0.29
        const anchor = axis.getPoint(u).add(spin(a + rand() * 2.44 - 0.66, r * 0.352))
        if (anchor.y > 0.91) continue
        const size = 0.032 + 0.053 * rand()
        buds.ellipsoid(anchor, size, 0.73 * size, 1.19 * size, j % 2 ? 0xbab191 : 0x646861, 5)
      }
    const v = axis.getPoint(0.554 + 0.173 * rand())
    for (const side of i % 2 ? [-1, 1] : [1]) {
      const d = base * (1.14 + rand() * 0.36),
        angle = a + side * 0.34
      const near = new T.CatmullRomCurve3([
        spin(angle + 0.19, d * 1.08, -1.2),
        spin(angle + 0.123, d * 1.03, knee * 0.17),
        spin(angle, d * (0.94 + 0.11 * rand()), knee * 0.5),
        spin(angle - side * 0.024, d * 0.71, knee * 0.73),
        v,
      ])
      const lower = near.getPoints(20)
      buttress(wood, lower, r * 0.073, r * 0.328, 8, rand() * 33, tint)
      const offshoot = lower[12]
      const knot = spin(angle + side * 0.21, d * 0.74, knee * 0.24)
      const feeder = new T.CatmullRomCurve3([
        offshoot,
        offshoot
          .clone()
          .lerp(knot, 0.53)
          .add(vec(0.04, 0.21, -0.21)),
        knot,
        spin(angle + side * 0.26, d * 0.812, -0.81),
      ])
      buttress(wood, feeder.getPoints(12), 0.09, 0.019, 5, rand() * 36, tint)
    }
    for (let j = 0; j < 4; j++) {
      const anchor = rings[14 + ((rand() * 7) | 0)].clone()
      const drop = Math.min(anchor.y + 0.62, (0.31 + rand()) * 0.128 * h)
      const bend = rand() - 0.5
      const thread = Array.from({ length: 8 }, (_, k) =>
        anchor
          .clone()
          .add(vec(0.05 * Math.sin(k * 0.81) + bend * k * 0.07, (-drop * k) / 7, 0.067 * Math.cos(k))),
      )
      wood.stem(
        thread,
        thread.map((_, k) => 0.055 * (1 - 0.121 * k)),
        4,
        tint,
      )
    }
  }
  return { trunk: wood.geometry(), epiphytes: buds.geometry() }
}

function drapery(crown: T.BufferGeometry, seed: number, wet: boolean) {
  const rand = seedRandom(seed)
  const p = crown.getAttribute('position')
  const s = new Surface(),
    stems = new Surface()
  const low = new T.Color(wet ? 0x475036 : 0x22432a),
    bright = new T.Color(wet ? 0x9f9951 : 0x65ba55)
  const vine = new T.Color(0x908a57)
  const n = wet ? 79 : 39
  for (let i = 0; i < n; i++) {
    const pt = vec().fromBufferAttribute(p, Math.floor(rand() * p.count))
    const len = Math.min(pt.y + 0.85, 1.15 + rand() ** 1.31 * (wet ? 6 : 4))
    const slant = rand() - 0.5
    const way = (f: number) =>
      pt
        .clone()
        .add(vec(0.13 * Math.sin(6.11 * f) * f + slant * f * 0.62, -len * f, 0.082 * Math.sin(13.3 * f)))
    if (i % 4 === 0) {
      const points = Array.from({ length: 9 }, (_, k) => way(k / 8))
      stems.stem(
        points,
        points.map((_, k) => 0.048 - 0.0054 * k),
        4,
        vine,
      )
    }
    const a = rand() * tau
    const leaf = low.clone().lerp(bright, rand())
    const side = spin(a, 0.26 + rand() * 0.43)
    for (let j = 0; j <= 4; j++) {
      const f = j / 4
      const top = way(f)
      for (let k = 0; k < 2; k++) {
        const c = leaf.clone().multiplyScalar(0.49 + 0.57 * f)
        const b = top.clone().addScaledVector(side, (k - 0.5) * (1 - 0.49 * f))
        const v = s.vertex(b, vec(-side.z, 0.32, side.x).normalize(), c, k, f)
        if (j && k) s.quad(v - 3, v - 2, v, v - 1)
      }
    }
  }
  return { hanging: s.geometry(), liana: stems.geometry() }
}

export function mangal(w: World) {
  const wet = w.biome === 'Swamp'
  if (!wet && w.biome !== 'Jungle') return
  const m = w.maps
  const wood = pbr(m.bark, m.barkNR, 0xffffff, 1.29)
  wood.vertexColors = true
  wood.side = T.DoubleSide
  const base = wood.onBeforeCompile.bind(wood)
  wood.customProgramCacheKey = () => 'tidal-wood'
  wood.onBeforeCompile = (s, r) => {
    base(s, r)
    const channel = 'varying vec3 rootsAt; varying float upward;\n'
    s.vertexShader =
      channel +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
       #include <begin_vertex>
       rootsAt=(modelMatrix*vec4(position,1.)).xyz;
       upward=normalize(mat3(modelMatrix)*normal).y;
    `,
      )
    s.uniforms.stain = { value: m.weather }
    s.fragmentShader =
      channel +
      'uniform sampler2D stain;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
       #include <color_fragment>
       vec3 growth=texture2D(stain,rootsAt.xy*.031+rootsAt.zy*vec2(.029,.013)).rgb;
       float fine=texture2D(stain,vMapUv*vec2(.102,.174)).g;
       float moss=smoothstep(.51,.79,.42*growth.g+.31*growth.r+.26*fine+.23*upward);
       float tide=rootsAt.y+.64*growth.g-.24*growth.b+.18*fine;
       float wetLine=1.-smoothstep(.37,1.16,tide);
       vec3 lichen=mix(vec3(.049,.085,.026),vec3(.225,.299,.044),fine);
       float grain=clamp(dot(diffuseColor.rgb,vec3(2.,2.7,1.3)),.18,1.7);
       diffuseColor.rgb=mix(diffuseColor.rgb,lichen*(.21+grain),moss*.73);
       diffuseColor.rgb*=1.-.46*wetLine+.135*exp(-24.*abs(tide-1.12));
    `,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `
        #include <metalnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.28+.12*fine,wetLine);
    `,
        )
  }
  const mat = new T.MeshLambertMaterial({
    map: frond(m.palette.species),
    vertexColors: true,
    side: T.DoubleSide,
    alphaToCoverage: true,
    alphaTest: 0.324,
  })
  const depth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    side: T.DoubleSide,
    map: mat.map,
    alphaTest: 0.39,
  })
  for (const leaf of [mat, depth]) {
    leaf.onBeforeCompile = (s) => {
      s.uniforms.air = m.time
      s.uniforms.gust = m.wind
      s.vertexShader =
        'uniform float air,gust;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        float phase=air*1.33+dot(modelMatrix[3].xz,vec2(.077,.156));
        transformed.x+=gust*uv.y*(.057*sin(position.z+phase)+.029*sin(phase*3.191+position.y));
        transformed.z+=gust*uv.y*.059*sin(phase*1.77+position.x*.31);
      `,
        )
    }
  }
  const epiphyteMat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  clearSight(epiphyteMat, m, true)
  clearSight(wood, m)
  clearSight(mat, m, true)
  const variants = [261, 902, 463].map((seed) => {
    const tree = sapling(m.palette, seed, true, true)
    return { ...tree, ...drapery(tree.leaves, seed, wet) }
  })
  for (const [i, [x, z, h]] of roots.entries()) {
    if (!wet && i % 3 === 0) continue
    const v = variants[i % variants.length]
    const height = h * (wet ? 1 : 1.27)
    const model = rootstock(762 + i, height, wet)
    const skirt = new T.Mesh(model.trunk, wood)
    const plants = new T.Mesh(model.epiphytes, epiphyteMat)
    plants.receiveShadow = true
    skirt.add(plants)
    skirt.name = 'Prop roots'
    skirt.position.set(x, 0, z)
    skirt.castShadow = skirt.receiveShadow = true
    const trunk = new T.Mesh(v.stem, wood),
      fronds = new T.Mesh(v.leaves, mat)
    const hanging = new T.Mesh(v.hanging, mat),
      vines = new T.Mesh(v.liana, wood)
    const top = new T.Group()
    top.name = 'Tidal woodland'
    top.add(trunk, fronds, hanging, vines)
    top.position.set(x, height * 0.195, z)
    top.scale.setScalar(height * 0.1)
    top.rotation.y = i * 2.147
    fronds.customDepthMaterial = depth
    hanging.customDepthMaterial = depth
    for (const part of [trunk, fronds, hanging, vines]) part.receiveShadow = part.castShadow = true
    w.scene.add(skirt, top)
    w.structures.push(skirt, trunk)
    w.detail.push((eye) => {
      const d2 = eye.distanceToSquared(top.position)
      plants.visible = d2 < 85 ** 2
      hanging.visible = d2 < 266 ** 2
      vines.visible = d2 < 169 ** 2
      skirt.visible = top.visible = d2 < 568 ** 2
    })
  }
}
