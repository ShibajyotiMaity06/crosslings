import * as T from 'three'
import { Timber, harbourMaterial } from './joinery'
import { vec } from './artisan'
import type { World } from './world'

type Vessel = [number, number, number, number]
const spar = 0xc08c55,
  rail = 0xedc994,
  rope = 0xa59071
const gild = 0xffc255,
  port = 0xb0482a
export const anchorages: Vessel[] = [
  [-9, 166, 0.17, 0.814],
  [-114, 43, -0.69, 1.08],
  [116, 178, 0.58, 0.73],
  [-217, 68, -0.32, 0.57],
  [-362, 966, -0.16, 1.18],
  [343, -978, 0.33, 0.89],
  [992, 36, 0.15, 1.43],
  [-991, -213, -0.4, 1.22],
]
const bear = 0x326e70

function hull(wood: Timber, rig: Timber, detailed: boolean) {
  // Faired stations grow from a narrow keel to a flared sheer line.
  // Raise both ends and cant the stern in towards the lower transom.
  const rails = [
    [-1.97, 0.095],
    [-1.21, 0.61],
    [-0.39, 0.892],
    [0.34, 0.973],
    [1.06, 1.02],
    [1.62, 1.04],
    [1.86, 1.098],
    [2.31, 1.023],
  ]
  const beam = (x: number) => 3.38 * (1 - 0.61 * Math.abs(x) ** 2.33 - 0.39 * Math.max(0, x) ** 2.8)
  const sheer = (x: number) => 1.33 * Math.abs(x) ** 3 + 0.59 * Math.max(0.0, -x) ** 3
  const at = (i: number, j: number, side: number) => {
    const [y, r] = rails[j]
    return vec(11.86 * i + 0.41 * y * i, y + sheer(i) * (0.52 + 0.45 * r), side * beam(i) * r)
  }
  const colors = [0x6c6054, 0x78675a, 0x712e20, 0x86432d, 0x966747, 0x282f31, 0x35898c]
  const n = detailed ? 28 : 17
  for (let i = 0; i < n; i++) {
    const a = (i * 2) / n - 1,
      b = ((i + 1) * 2) / n - 1
    for (const side of [-1, 1]) {
      for (let j = 1; j < rails.length; j++) {
        const c = colors[j - 1]
        const p = at(a, j - 1, side),
          q = at(b, j - 1, side),
          r = at(b, j, side),
          s = at(a, j, side)
        if (side > 0) wood.face(p, q, r, s, 12, c, 0.73)
        else wood.face(q, p, s, r, 12, c, 0.73)
      }
      const band = at(a, 6, side),
        belt = at(b, 6, side)
      wood.beam(band, belt, 0.069, gild, 13, 1, 4)
      const railA = at(a, 7, side),
        railB = at(b, 7, side)
      wood.beam(railA, railB, 0.118, rail, 6, 1, 5)
      if (Math.abs(a) > 0.66 || Math.abs(a) < 0.16) {
        const v = railA.clone().add(vec(0, 0.768, 0.046 * side))
        wood.beam(v, railA, 0.091, spar)
        wood.beam(v, railB.clone().add(vec(0, 0.768, 0.046 * side)), 0.083, rail)
      }
      if (!detailed) continue
      rig.beam(at(a, 4, side), at(b, 4, side), 0.041, rail)
      const portA = at(a, 6, side).add(vec(0.16, 0.061, side * 0.027))
      if (i % 4 === 0 && i > 0 && i < n - 1) {
        rig.box(portA.clone().add(vec(0, -0.41, 0)), 0.642, 0.578, 0.22, 6, 0x442e25)
        rig.beam(
          portA.clone().add(vec(-0.31, 0, 0)),
          portA.clone().add(vec(0.31, 0, 0)),
          0.083,
          gild,
          13,
        )
      }
    }
    wood.face(at(a, 7, 1), at(b, 7, 1), at(b, 7, -1), at(a, 7, -1), 12, 0xb18150)
  }
  for (let j = 1; j < rails.length; j++)
    wood.face(at(-1, j - 1, -1), at(-1, j - 1, 1), at(-1, j, 1), at(-1, j, -1), 12, 0x945033)
  wood.beam(vec(-12, 0.61, 0), vec(-12.71, 4.81, 0), 0.293, rail)
  wood.beam(vec(11.75, 1.2, 0), vec(13.26, 4.27, 0), 0.271, rail)
  wood.beam(vec(9.82, 3.18, 0), vec(18.47, 5.85, 0), 0.184, spar, 6, 0.47, 8)
  wood.beam(vec(11.71, 1.24, 0), vec(18.21, 5.76, 0), 0.048, rope)
  // Quarterdeck and captain's cabin, with arched windows and fascia.
  wood.box(vec(-8.46, 3.474, 0), 4.62, 2.28, 3.35, 6, 0x8e6752)
  for (const side of [-1, 1]) {
    const s = side * 1.688
    const p = (x: number, y: number) => vec(-8.46 + x * side, y, s)
    wood.face(p(-1.796, 2.78), p(1.796, 2.78), p(1.796, 4.51), p(-1.796, 4.51), 8, 0xd9a777)
    wood.beam(p(-2.27, 4.37), p(2.27, 4.37), 0.108, gild, 13)
    for (const off of [-1, 1]) wood.beam(p(off * 2.18, 2.64), p(off * 2.18, 4.61), 0.115, rail)
    const stern = vec(-10.89, 4.8, 1.41 * side)
    rig.profile(
      stern,
      [
        [0.14, 0.0, 0, 0],
        [0.07, 0.62, 13, rail],
        [0.266, 0.76, 13, gild],
        [0.264, 1.21, 14, 0xf8b454],
        [0.019, 1.46, 13, gild],
      ],
      6,
    )
  }
  wood.box(vec(-8.47, 4.74, 0), 5.26, 0.34, 3.91, 13, bear)
  for (const x of [-4.9, 5.81, 7.41]) {
    rig.box(vec(x, 2.56, 0), 1.15, 0.58, 1.86, 12, 0xc69975)
    for (const side of [-1, 1]) {
      const c = vec(x, 2.42, side * 1.94)
      rig.profile(
        c,
        [
          [0.36, 0, 0, 0],
          [0.49, 0.21, 13, rail],
          [0.5, 0.71, 12, painted],
          [0.43, 0.83, 13, rail],
          [0.006, 0.876, 6, painted],
        ],
        7,
      )
    }
  }
}
const painted = 0xe4bd8c
function rigging(wood: Timber, rig: Timber, detailed: boolean) {
  for (const [x, h, base] of [
    [-2.67, 23.6, 2.31],
    [5.62, 18.44, 2.59],
  ]) {
    wood.beam(vec(x, base, 0), vec(x - 0.49, h, 0), 0.289, spar, 6, 0.47, 10)
    for (const s of [-1, 1]) {
      const high = vec(x - 0.36, h * 0.736, 0)
      for (const j of [-1, 1]) {
        const foot = vec(x + j * 1.422, 2.41, s * (x > 4 ? 2.6 : 3.26))
        wood.beam(foot, high, 0.039, rope)
        if (detailed) rig.beam(foot, vec(x - 0.474, h - 0.54, 0), 0.029, rope)
      }
      if (detailed)
        for (let i = 0; i < 21; i++) {
          const a = i / 22,
            b = 1 - a
          const radius = b * 1.421
          const pt = (dx: number) =>
            vec(x + dx - 0.36 * a, 2.41 * b + a * h * 0.736, s * b * (x > 4 ? 2.61 : 3.26))
          rig.beam(pt(-radius), pt(radius), 0.027, rope)
        }
      wood.beam(vec(x - 0.36, h * 0.735, 0), vec(x - 5.64, 3.21, s * 1.49), 0.036, rope)
    }
    wood.profile(
      vec(x - 0.34, h * 0.737, 0),
      [
        [0.22, 0, 0, 0],
        [0.812, 0.52, 12, painted],
        [0.851, 0.62, 13, gild],
        [0.871, 1.05, 6, rail],
        [0.075, 1.09, 6, painted],
      ],
      9,
    )
    const left = x < 0 ? x - 5.57 : x - 4.6
    const right = x < 0 ? x + 4.71 : x + 4.39
    const tilt = x < 0 ? 0.28 : 0.14
    wood.beam(vec(left, h - 4.2, -1.24), vec(right, h - 4.2, 1.41), 0.142, rail, 6, 0.94, 7)
    for (const f of [-1, 1]) {
      wood.beam(vec(x - 0.46, h - 0.25, 0), vec(f < 0 ? left : right, h - 4.2, f * 1.25), 0.032, rope)
    }
    wood.beam(vec(left, 5.42, -0.83), vec(right, 5.83, 1.08), 0.13, spar)
    if (x < 0) wood.beam(vec(left, 7.84, -1.37), vec(x, h - 0.42, 0), 0.034, rope)
    rig.beam(vec(x - 1, h - 3.27, 0), vec(x + 1, h - 3.27, tilt), 0.08, rail)
  }
  wood.beam(vec(18.34, 5.71, 0), vec(5.11, 18.31, 0), 0.052, rope)
  wood.beam(vec(12.81, 4.11, 0), vec(5.12, 18.31, 0), 0.046, rope)
  wood.beam(vec(-3.16, 23.41, 0), vec(5.11, 18.37, 0), 0.042, rope)
  wood.beam(vec(-10.73, 5.22, 0), vec(-3.16, 23.43, 0), 0.044, rope)
}

function wings(detailed: boolean, dye: number) {
  const cloth = new Timber()
  const flex: number[] = []
  function panel(
    n: number,
    m: number,
    point: (u: number, v: number) => T.Vector3,
    weight: (u: number, v: number) => number,
    pigment: (u: number, v: number) => number,
    pattern: number,
  ) {
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          v = j / m,
          a = point(u, v)
        const k = cloth.corner(
          a,
          vec(0, 0, 1),
          pigment(u, v),
          11,
          u,
          v,
          0.957 + 0.069 * Math.cos(u * 31.4),
        )
        flex.push(weight(u, v), pattern)
        if (i && j) cloth.quad(k - n - 2, k - n - 1, k, k - 1)
      }
  }
  for (const [x, h] of [
    [-2.67, 23.6],
    [5.62, 18.44],
  ]) {
    const span = x < 0 ? 9.84 : 8.61
    const hem = x < 0 ? 5.61 : 5.95
    const slack = x < 0 ? 2.23 : 1.46
    const across = (u: number, v: number) => {
      const s = u - 0.5,
        arch = Math.sin(v * Math.PI)
      const belly = Math.sin(u * Math.PI) * arch
      return vec(
        x + s * span * (1 - 0.08 * arch) - 0.41 * v,
        hem + (h - hem - 4.28) * v + (0.38 * u + 0.97 * Math.sin(u * Math.PI)) * (1 - v),
        2.24 * s + 0.63 * arch + slack * belly + 0.069 * Math.sin(u * 14 * Math.PI) * arch,
      )
    }
    const n = detailed ? 22 : 12
    panel(
      n,
      detailed ? 29 : 13,
      across,
      (u, v) => Math.sin(v * Math.PI) * (0.41 + 0.59 * Math.sin(u * Math.PI)),
      (u, v) => (u === 0 || u === 1 || v < 0.031 ? dye : 0xfff5e5),
      x < 0 ? 1 : 0,
    )
    const pennant = (u: number, v: number) =>
      vec(
        x - 0.49 - u * (5.3 - 0.97 * Math.min(v, 1 - v) * 1.82),
        h - 1.39 + v * 1.24 - 0.61 * u + 0.33 * u * Math.sin(6.94 * u),
        0.95 * u * Math.sin(6.83 * u + 0.55),
      )
    panel(
      18,
      4,
      pennant,
      (u) => u * 1.73,
      (u) => (u < 0.072 ? gild : dye),
      0,
    )
  }
  const jib = (u: number, v: number) => {
    const width = 7.39 * (1 - v) + 0.014
    const arch = Math.sin(u * Math.PI)
    return vec(
      10.14 - 4.93 * v + u * width,
      5.03 + 1.31 * u * (1 - v) + 12.63 * v,
      arch * (1 - v) * 1.43 + 0.62 * Math.sin(v * Math.PI),
    )
  }
  panel(
    detailed ? 18 : 11,
    16,
    jib,
    (u, v) => Math.sin(u * Math.PI) * (1 - v),
    (_, v) => (v < 0.086 ? dye : 0xfff5dc),
    0,
  )
  const g = cloth.geometry()
  g.computeVertexNormals()
  g.setAttribute('flutter', new T.Float32BufferAttribute(flex, 2))
  return g
}

export function shipModel(detail = true, accent = port) {
  const ship = new Timber(),
    cord = new Timber()
  hull(ship, cord, detail)
  rigging(ship, cord, detail)
  return [ship.geometry(), cord.geometry(), wings(detail, accent)]
}

function canvas(w: World) {
  const sail = harbourMaterial(w)
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide })
  for (const m of [sail, depth]) {
    const apply = m.onBeforeCompile.bind(m)
    m.customProgramCacheKey = () => (m === depth ? 'sail-shadow' : 'sail')
    m.onBeforeCompile = (s, r) => {
      apply(s, r)
      s.uniforms.tideClock = w.maps.time
      s.uniforms.gust = w.maps.wind
      s.vertexShader =
        `
        attribute vec2 flutter;
        uniform float tideClock,gust;
        varying float coat;
      ` +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       coat=flutter.y;
       float billow=sin(1.91*tideClock+.87*position.x-.23*position.y);
       float gusting=sin(4.67*tideClock+2.08*position.x+1.27*position.y);
       transformed.z+=gust*flutter.x*(.221*billow+.078*gusting);
       transformed.y+=flutter.x*.096*billow;
      `,
        )
      if (m === depth) return
      s.fragmentShader =
        'varying float coat;\n' +
        s.fragmentShader.replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        vec2 sailTop=fract(vMapUv*4.);
        float cut=abs(sailTop.y-.49);
        float border=smoothstep(.38,.391,cut)-smoothstep(.402,.41,cut);
        vec2 d=(sailTop-.5)*vec2(.955,1.42);
        float r=length(d);
        float theta=atan(d.y,d.x);
        float north=pow(abs(cos(theta*2.)),11.)*.21;
        float points=.069+.098*pow(abs(cos(theta*4.)),8.)+north*.71;
        float rose=1.-smoothstep(points-.004,points+.004,r);
        float brass=1.-smoothstep(.006,.014,min(abs(r-.238),abs(r-.154)));
        float dye=clamp(border+coat*max(rose,brass),.0,1.);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.061,.39,.43),dye);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.89,.27,.089),coat*(1.-smoothstep(.032,.038,r)));
        diffuseColor.rgb*=.84+.16*smoothstep(.0,.145,.5-abs(sailTop.x-.5));
      `,
        )
    }
  }
  return { sail, depth }
}

export function anchorage(w: World, material: T.Material) {
  if (w.biome !== 'Ocean') return
  const { sail, depth } = canvas(w)
  const cutters = [shipModel(true, port), shipModel(false, bear)]
  for (const model of cutters) {
    for (const g of model)
      g.setAttribute(
        'irradianceUV',
        new T.BufferAttribute(new Float32Array(2 * g.attributes.position.count), 2),
      )
  }
  for (const [id, [x, z, yaw, scale]] of anchorages.entries()) {
    const model = cutters[id < 2 ? 0 : 1]
    const boat = new T.Group()
    boat.scale.setScalar(scale)
    boat.rotation.order = 'YXZ'
    const hull = new T.Mesh(model[0], material),
      cables = new T.Mesh(model[1], material),
      sails = new T.Mesh(model[2], sail)
    hull.name = 'Fishing schooner'
    cables.name = 'Shrouds and blocks'
    sails.name = 'Fore and aft sails'
    sails.customDepthMaterial = depth
    for (const m of [hull, cables, sails]) {
      m.castShadow = m.receiveShadow = true
      boat.add(m)
    }
    w.scene.add(boat)
    w.structures.push(hull)
    const phase = id * 1.619
    const anchor = vec(x, 0, z)
    // Yaw about a mooring buoy. Rotate the pitch and heel separately so
    // the rig travels in an arc, with the keel barely clearing the swell.
    w.detail.push((eye) => {
      const t = w.maps.time.value,
        a = t * 0.746 + phase
      const distance = eye.distanceToSquared(anchor)
      const drift = 0.094 * Math.sin(0.34 * a)
      const heading = yaw + drift
      const roll = 0.041 * Math.sin(1.86 * a) + 0.02 * Math.sin(2.97 * a)
      const pitch = 0.019 * Math.cos(1.26 * a)
      const px = x + 0.81 * Math.sin(a * 0.35),
        pz = z + Math.cos(0.29 * a) * 0.83
      boat.position.set(px, 0.09 * Math.sin(a * 1.92) + 0.047 * Math.sin(a * 2.93) - 0.17 * scale, pz)
      boat.rotation.set(roll, heading, pitch, 'YXZ')
      cables.visible = distance < 191 ** 2
      boat.visible = distance < (id < 4 ? 682 : 489) ** 2
      if (id < w.maps.anchors.length) w.maps.anchors[id].set(px, pz, heading, scale)
    })
  }
}
