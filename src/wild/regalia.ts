import * as T from 'three'
import type { Thread } from '../../shared/config'
import { signet } from './signet'
import { Cast, tau, vec } from './artisan'
import { Surface } from './branch'
import { pbr, type Surfaces } from './terrain'
import { clamp, smooth } from './land'

// Coat hardware and double-wrapped silk. These all follow the breast bone,
// so turning the head leaves the knot and the swinging pendant in place.
function compass() {
  const plate = new Cast()
  const brass = 0xffbe61,
    cream = 0xffedaf,
    patina = 0x634123
  const up = vec(0, 1, 0),
    across = vec(1, 0, 0)
  const origin = vec(0, -0.076, 0)
  plate.ring(vec(0, -0.011, 0), up, vec(0, 0, 1), 0.017, 0.005, brass, 16, 6)
  plate.ring(vec(0, -0.023, 0), up, across, 0.012, 0.004, cream, 16, 6)
  plate.ellipsoid(origin, 0.067, 0.067, 0.013, 0x155051, 28)
  for (const r of [0.062, 0.049])
    plate.ring(origin.clone().setZ(-0.009), up, across, r, r > 0.06 ? 0.0049 : 0.0021, brass, 36, 6)
  const alpha = 8
  const pt = (a: number, r: number, z: number) => vec(Math.cos(a) * r, Math.sin(a) * r, z).add(origin)
  for (let i = 0; i < alpha; i++) {
    const a = (tau * i) / alpha
    const v = pt(a, i % 2 ? 0.041 : 0.073, -0.014)
    for (const side of [-1, 1]) {
      const q = pt(a + 0.51 * side, 0.018, -0.012)
      const top = pt(a, 0.011, -0.027)
      const n = top.clone().sub(v).cross(q.clone().sub(v)).normalize().multiplyScalar(side)
      const tint = new T.Color(side < 0 ? cream : brass)
      const k = plate.vertex(v, n, tint, 0, 0)
      plate.vertex(q, n, tint, 1, 0)
      plate.vertex(top, n, tint, 1, 1)
      plate.index.push(k, k + 1, k + 2)
    }
    plate.ellipsoid(pt(a + tau / 16, 0.055, -0.013), 0.0039, 0.0039, 0.0028, patina, 6)
  }
  plate.ring(origin.clone().setZ(-0.025), up, across, 0.017, 0.0039, brass, 20, 6)
  plate.ellipsoid(origin.clone().setZ(-0.026), 0.015, 0.015, 0.009, 0x1bdabf, 12)
  return plate.geometry()
}
function shoulder() {
  const s = new Surface()
  for (let i = 0; i <= 80; i++) {
    const a = (tau * i) / 80,
      c = Math.cos(a),
      sn = Math.sin(a)
    const front = Math.max(0, -sn),
      back = Math.max(0, sn)
    const bottom = 0.846 + 0.122 * sn - 0.033 * front ** 2 + 0.027 * Math.sin(a * 3)
    const top = 1.018 + 0.083 * sn - 0.044 * front + 0.012 * Math.cos(2 * a)
    for (let k = 0; k <= 18; k++) {
      const f = k / 18
      const fold = Math.sin(f * 14 + 0.98 * Math.sin(a * 2) + 0.54 * Math.cos(a * 3))
      const rolled = 0.011 * fold + 0.006 * Math.sin(f * 26 - 1.82 * a) + 0.013 * Math.sin(Math.PI * f)
      const edge = Math.pow(Math.abs(f - 0.5) * 2, 10)
      const r = 0.196 + 0.046 * (1 - f) + rolled - 0.012 * edge
      const x = c * r
      const z = -0.386 - 0.114 * f + sn * (r + 0.024 * front + 0.025 * back)
      const y = bottom + (top - bottom) * f + 0.008 * fold
      const tint = new T.Color(0xffffff).multiplyScalar(0.77 + 0.25 * fold + 0.12 * f)
      const k1 = s.vertex(vec(x, y, z), vec(c, 0, sn), tint, i / 40 + 0.25, f)
      if (i && k) s.quad(k1 - 20, k1 - 1, k1, k1 - 19)
    }
  }
  const g = s.geometry()
  g.computeVertexNormals()
  return g
}

// The trailing strips share a dynamic buffer with the shadow pass. Each
// row rotates around a curved centre line before receiving edge ripples.
function ribbons() {
  const s = new Surface()
  const rows = 32,
    cols = 8
  for (let strand = 0; strand < 2; strand++) {
    for (let i = 0; i <= rows; i++) {
      const f = i / rows
      for (let j = 0; j <= cols; j++) {
        const v = j / cols
        const tint = new T.Color(0xffffff).multiplyScalar(
          0.65 + 0.55 * smooth(0, 0.36, f) - 0.13 * Math.cos(v * tau),
        )
        const k = s.vertex(vec(0, 0, 0), vec(1, 0, 0), tint, 0.12 + f * (strand ? 1.1 : 1.33), v)
        if (i && j) s.quad(k - cols - 2, k - cols - 1, k, k - 1)
      }
    }
  }
  const g = s.geometry()
  const p = g.attributes.position as T.BufferAttribute
  p.setUsage(T.DynamicDrawUsage)
  ;(g.attributes.normal as T.BufferAttribute).setUsage(T.DynamicDrawUsage)
  g.boundingSphere = new T.Sphere(vec(-0.33, 1, 0.18), 1.1)
  function update(
    time: number,
    moving: number,
    gallop: number,
    wind: number,
    damp: number,
    shift: number,
    air: number,
    rest: boolean,
  ) {
    const phase = 2.9 * time
    const rush = 0.62 * moving + 0.38 * gallop
    let key = 0
    for (let strand = 0; strand < 2; strand++) {
      const length = strand ? 0.62 : 0.846
      for (let i = 0; i <= rows; i++) {
        const t = i / rows
        const wave = phase - 6.85 * t + 0.86 * strand
        const flutter = 0.69 * Math.sin(wave) + 0.31 * Math.sin(1.92 * wave + 0.81)
        const twist = 0.48 * Math.sin(t * 6.11 - 1.92 * time) + 0.36 * Math.cos(3.11 * t + time)
        const weight = 1 - Number(rest) * 0.83
        const drift = t * (1 - 0.62 * damp) * weight
        const span = 0.47 * t - 0.22 * t * t
        const x =
          -0.145 - span * (strand ? 0.74 : 1.08) + t * 0.034 * rush + 0.071 * drift * flutter * wind
        const drop = (strand ? 0.466 : 0.347) + 0.123 * damp + 0.106 * Number(rest)
        const sag = drop * t ** 1.23
        const lift = drift * (0.36 * rush + 0.126 * air + 0.067 * wind * flutter + 0.068 * shift * rush)
        const y = 1.065 + 0.037 * Math.sin(t * 5.1) - sag + lift - 0.027 * strand
        const z = -0.246 + length * (t + 0.106 * t * (1 - t)) - 0.072 * (1 - rush) * t * t
        const pitch =
          (strand ? 0.37 : -0.12) + 0.84 * twist * t + 0.21 * Math.sin(4.53 * t + 1.73 * time)
        const width = (strand ? 0.055 : 0.075) * (0.37 + 0.63 * smooth(0, 0.23, t)) * (1 - 0.28 * t)
        for (let j = 0; j <= cols; j++) {
          const v = (j / cols) * 2 - 1
          const wrinkle = 0.013 * Math.sin(v * 4.8 + 2.1 * t) + 0.006 * Math.sin(7 * v - 3 * t + wave)
          const across = width * v
          const u = across * Math.sin(pitch) + Math.cos(pitch) * wrinkle
          const end = 0.059 * Math.abs(v) * smooth(0.86, 1, t)
          p.setXYZ(
            key++,
            x + u,
            y + across * Math.cos(pitch) - Math.sin(pitch) * wrinkle - 0.16 * end,
            z + end + 0.034 * v * t,
          )
        }
      }
    }
    p.needsUpdate = true
    g.computeVertexNormals()
  }
  return { geometry: g, update }
}
export type DrapeMaps = Pick<Surfaces, 'brocade' | 'brocadeNR' | 'wetness'>
export function regalia(body: T.Group, maps?: DrapeMaps) {
  const relief = { value: maps?.brocadeNR }
  const silk = maps
    ? pbr(maps.brocade, maps.brocadeNR, 0xffffff, 0.54)
    : new T.MeshStandardMaterial({ color: 0x227477 })
  silk.vertexColors = true
  silk.side = T.DoubleSide
  if (maps) {
    const apply = silk.onBeforeCompile.bind(silk)
    silk.customProgramCacheKey = () => 'crosslings-silk'
    silk.onBeforeCompile = (s, r) => {
      apply(s, r)
      s.uniforms.packedSurface = relief
      s.uniforms.moist = maps.wetness
      s.fragmentShader =
        'uniform float moist;\n' +
        s.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
         #include <map_fragment>
         diffuseColor.rgb*=1.-.32*moist;
       `,
          )
          .replace(
            '#include <opaque_fragment>',
            `
          float grazing=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.4);
          float gold=smoothstep(.12,.61,diffuseColor.r);
          outgoingLight+=diffuseColor.rgb*(.118+.44*grazing+.22*gold);
          outgoingLight+=vec3(.014,.088,.121)*grazing;
          #include <opaque_fragment>
       `,
          )
    }
  }
  const brass = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    metalness: 0.54,
    roughness: 0.27,
  })
  brass.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 shine=reflect(-normalize(vViewPosition),normal);
      float glint=pow(max(.0,dot(shine,normalize(vec3(-.21,.64,.59)))),22.);
      outgoingLight+=diffuseColor.rgb*(.33+.33*shine.y+.83*glint);
      #include <opaque_fragment>
    `,
    )
  }
  function add(name: string, g: T.BufferGeometry, m: T.Material) {
    const part = new T.Mesh(g, m)
    part.name = name
    part.castShadow = part.receiveShadow = true
    body.add(part)
    return part
  }
  const drape = ribbons()
  drape.update(0, 0, 0, 1, 0, 0, 0, false)
  add('Silk cowl', shoulder(), silk)
  add('Fishtail ribbons', drape.geometry, silk)
  const knot = new Cast(),
    gilt = 0xffc663
  const clasp = vec(-0.155, 1.029, -0.209)
  knot.ellipsoid(clasp, 0.057, 0.055, 0.051, 0x12616e, 18)
  knot.ring(clasp, vec(0.71, 0, 0.705), vec(0, 1, 0), 0.057, 0.008, gilt, 22, 7)
  for (const lift of [-0.016, 0.016]) {
    knot.ring(
      clasp.clone().add(vec(-lift, 0, lift)),
      vec(0.71, 0, 0.705),
      vec(0, 1, 0),
      0.049,
      0.0038,
      gilt,
      22,
      6,
    )
  }
  add('Braided clasp', knot.geometry(), brass)
  const original = compass()
  const badge = add('Mariner compass', original, brass)
  badge.position.set(0, 0.776, -0.687)
  let selected: Thread | undefined
  let version = 0
  // Leave the default brocade resident for immediate expiry or cancellation.
  // A late texture response cannot re-equip a style that was already removed.
  async function wear(thread?: Thread) {
    if (thread === selected || !maps) return
    const request = ++version
    selected = thread
    if (silk.map !== maps.brocade) {
      silk.map?.dispose()
      silk.map = maps.brocade
      relief.value?.dispose()
      relief.value = maps.brocadeNR
      badge.geometry.dispose()
      badge.geometry = original
      silk.name = 'Explorer'
    }
    if (!thread) return
    const loader = new T.TextureLoader()
    const result = await Promise.allSettled(
      ['', '-nr'].map((suffix) => loader.loadAsync('/wild/cloth/' + thread + suffix + '.webp')),
    )
    if (request !== version || result[0].status !== 'fulfilled' || result[1].status !== 'fulfilled') {
      for (const r of result) if (r.status === 'fulfilled') r.value.dispose()
      if (request === version) selected = undefined
      return
    }
    for (const t of [result[0].value, result[1].value]) {
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 4
    }
    result[0].value.colorSpace = T.SRGBColorSpace
    silk.map = result[0].value
    relief.value = result[1].value
    badge.geometry = signet(thread)
    silk.name = thread
  }
  function step(...a: Parameters<typeof drape.update>) {
    const [time, pace, , wind, , shift] = a
    badge.rotation.z = 0.088 * Math.sin(time * 1.7) * wind + 0.21 * pace * shift
    badge.rotation.x = -0.194 + 0.075 * Math.sin(time * 2.3) + pace * (0.13 * shift + 0.219)
    silk.color.setScalar(0.955 - 0.26 * clamp(a[4]))
    drape.update(...a)
  }
  return { step, wear }
}
