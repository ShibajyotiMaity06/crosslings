import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { Cast, spin, tau, vec } from './artisan'
import { ground } from './land'
import type { World } from './world'

const white = new T.Color(0xfff5d7),
  amber = new T.Color(0xff953e)
export function waterlily(petal: boolean, far = false) {
  const s = new Cast()
  if (!petal) {
    const sides = far ? 15 : 39,
      hoops = far ? 2 : 6
    for (let j = 0; j <= hoops; j++) {
      const f = j / hoops,
        r = Math.sin(f * 1.53)
      for (let i = 0; i <= sides; i++) {
        const t = i / sides,
          a = 0.068 + t * (tau - 0.136)
        const wave = Math.sin(4 * a + 0.11) + 0.42 * Math.cos(7 * a)
        const w =
          r * (0.934 + 0.063 * Math.sin(3 * a) + 0.021 * Math.sin(8 * a) + 0.016 * Math.cos(27 * a))
        const y = 0.011 + 0.028 * r + 0.034 * wave * r + 0.033 * f ** 8
        const p = vec(w * Math.cos(a), y, w * Math.sin(a) * 0.873 + 0.047 * r)
        const n = spin(a, -0.42 * f ** 3 - 0.061 * wave, 1).normalize()
        const k = s.vertex(
          p,
          n,
          new T.Color(0xffffff).multiplyScalar(0.68 + 0.26 * f + 0.16 * Math.cos(a * 9.0)),
          t,
          r,
        )
        if (i && j) s.quad(k - sides - 2, k - sides - 1, k, k - 1)
      }
    }
  } else {
    for (let layer = 0; layer < (far ? 2 : 3); layer++) {
      const count = (far ? 6 : 9) - layer,
        m = far ? 2 : 6,
        n = far ? 2 : 4
      const spread = 0.76 - 0.165 * layer
      for (let j = 0; j < count; j++) {
        const a = ((j + 0.46 * layer) * tau) / count + 0.049 * Math.cos(j * 35 + layer)
        for (let k = 0; k <= m; k++)
          for (let i = 0; i <= n; i++) {
            const t = k / m,
              u = (i / n) * 2 - 1
            const w = Math.pow(Math.sin(Math.PI * t), 0.59) * (0.22 - 0.027 * layer) + 0.008
            const p = spin(
              a,
              0.043 + spread * t * (0.94 + 0.12 * Math.cos(a * 17.71)),
              0.089 +
                (0.32 + 0.192 * layer) * t -
                0.13 * t * t +
                0.09 * Math.sin(a * 4.7) * t +
                w * 0.55 * u * u,
            )
            p.add(spin(a + Math.PI / 2, w * u))
            const c = white
              .clone()
              .lerp(amber, 0.82 * (1 - t) ** 2)
              .multiplyScalar(0.62 + 0.52 * t - 0.074 * Math.abs(u))
            const v = s.vertex(p, spin(a, -0.63 * t - 0.14 * layer, 1).normalize(), c, i / n, t)
            if (i && k) s.quad(v - n - 2, v - 1, v, v - n - 1)
          }
      }
    }
    s.ellipsoid(vec(0, 0.266, 0), 0.135, 0.213, 0.135, 0xffba4d, far ? 5 : 10)
    if (!far)
      for (let i = 0; i < 15; i++) {
        const a = (i * tau) / 15
        s.rod(
          spin(a, 0.083, 0.153),
          spin(a, 0.146, 0.438 + 0.049 * Math.sin(a * 5)),
          0.024,
          0xffb634,
          1.16,
          4,
        )
      }
  }
  const g = s.geometry()
  if (petal) g.computeVertexNormals()
  return g
}
function floatMaterial(w: World, flower: boolean) {
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: flower ? 0.56 : 0.521,
    side: T.DoubleSide,
  })
  m.customProgramCacheKey = () => 'lilies-' + Number(flower) + w.biome
  m.onBeforeCompile = (s) => {
    s.uniforms.riverTime = w.maps.time
    s.uniforms.night = w.sky.night
    s.uniforms.paddler = w.maps.eyeTarget
    s.uniforms.grain = { value: w.maps.weather }
    const shared = 'varying vec2 veins;\n'
    s.vertexShader =
      shared +
      'uniform float riverTime;uniform vec3 paddler;\n' +
      s.vertexShader
        .replace(
          '#include <project_vertex>',
          `
       veins=uv;
       vec3 leaf=(instanceMatrix*vec4(transformed,1.)).xyz;
       vec2 at=leaf.xz;
       float bob=.029*sin(dot(at,vec2(1.176,.797))-riverTime*3.73)
         +.016*sin(dot(at,vec2(1.118,-1.813))-riverTime*4.57);
       leaf.y+=bob;
       vec2 push=leaf.xz-paddler.xz;
       float wake=1.-smoothstep(.23,1.62,length(push));
       leaf.y-=wake*.18;
       leaf.xz+=push*wake*.36;
       vec4 mvPosition=modelViewMatrix*vec4(leaf,1.);
       gl_Position=projectionMatrix*mvPosition;
    `,
        )
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=modelMatrix*vec4(leaf,1.);')
    s.fragmentShader =
      shared +
      'uniform float night;uniform sampler2D grain;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 stipple=texture2D(grain,veins*vec2(.47,.112)).rgb;
      ${
        flower
          ? `
        float silk=.81+.21*veins.y+.13*sin(veins.x*31.41);
        diffuseColor.rgb*=silk*(.79+.42*stipple.r);
        totalEmissiveRadiance+=diffuseColor.rgb*(.086+night*${w.biome === 'Mushroom' ? '1.76' : '.042'});
      `
          : `
        // Raised veins catch a brighter, narrower reflection.
        float crease=abs(fract(veins.x*18.+.41*veins.y)-.5);
        float line=(1.-smoothstep(.012,.047,crease))*smoothstep(.16,.5,veins.y);
        float rib=1.-smoothstep(.0,.27,abs(fract(veins.y*17.+1.65*crease)-.5));
        diffuseColor.rgb*=.68+.57*stipple.b+.28*line+.13*rib;
        diffuseColor.rgb+=vec3(.039,.11,.017)*(line+.47*rib);
        float edge=smoothstep(.87,.98,veins.y+.14*(stipple.b-.5));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.6,1.16,.61),edge);
      `
      }
    `,
      )
    if (!flower)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.482+.151*stipple.g-.133*line-.071*rib,.34,.65);
    `,
      )
  }
  return m
}

export type Blossom = { x: number; z: number; size: number; side: number; tint: number; bloom: number }
export function lilypatches(fungus: boolean, delta: boolean) {
  const seed = seedRandom(73249)
  const list: Blossom[] = []
  // Staggered rosettes collect in the still water off Stag Point and in
  // pockets to either side of the old road. Keep leaves clear of the banks.
  const origins = [
    [-90, 169, 5],
    [-101, 164, 9],
    [-70, 168, 6],
    [-62, 172, 8],
    [-56, 156, 4],
    [-57, 179, 4],
    [-131, 179, 5],
    [-145, 183, 12],
    [-169, 184, 6],
    [-33, 175, 7],
    [-18, 191, 8],
    [-13, 215, 4],
    [-2, 229, 7],
    [15, 225, 9],
    [26, 227, 4],
    [3, 200, 7],
    [32, 195, 13],
    [-9, 174, 7],
    [-6, 157, 5],
    [-81, 128, 8],
    [-78, 119, 5],
    [-122, 68, 19],
    [-61, 13, 12],
    [-126, -27, 14],
    [-137, -39, 8],
    [174, 85, 15],
    [122, 187, 9],
    [151, 103, 9],
    [53, 165, 7],
    [118, 144, 8],
    [-193, 128, 16],
  ]
  for (const [x, z, r] of origins) {
    const offset = seed() * tau
    const n = Math.floor(r * (delta ? 5.6 : 3.7))
    for (let k = 0; k < n; k++) {
      const phase = k * 2.39996 + offset,
        dist = Math.sqrt(k / n) * r
      const a = x + dist * Math.cos(phase),
        b = z + 0.71 * dist * Math.sin(phase)
      const size = 0.22 + seed() ** 1.3 * (delta ? 0.746 : 0.58)
      const side = tau * seed()
      const bloom =
        seed() < 0.23
          ? fungus
            ? seed() > 0.38
              ? 0x28ded1
              : 0xf15cbc
            : seed() > 0.37
              ? 0xff95bd
              : 0xfff7f2
          : 0
      if (ground(a, b) > -0.54) continue
      const tint = fungus ? (seed() < 0.72 ? 0x368f99 : 0x6d69a4) : seed() > 0.48 ? 0x397d48 : 0x81a548
      list.push({ x: a, z: b, size, side, tint, bloom })
    }
  }
  return list
}

export function lagoon(w: World) {
  const fungus = w.biome === 'Mushroom',
    delta = w.biome === 'Swamp'
  if (!fungus && !delta && w.biome !== 'Jungle') return
  const specimens = lilypatches(fungus, delta)
  const dummy = new T.Object3D(),
    color = new T.Color()
  const tables: Array<{ bloom: boolean; far: boolean; mesh: T.InstancedMesh }> = []
  for (const bloom of [false, true]) {
    const mat = floatMaterial(w, bloom)
    for (const far of [false, true]) {
      const g = waterlily(bloom, far)
      const m = new T.InstancedMesh(g, mat, specimens.length)
      m.name = bloom ? 'Water lilies' : 'Floating pads'
      m.receiveShadow = true
      m.castShadow = bloom && !far
      m.count = 0
      w.scene.add(m)
      tables.push({ bloom, far, mesh: m })
    }
  }
  let u = 1e6,
    v = 1e6
  w.detail.push((eye) => {
    if ((u - eye.x) ** 2 + (v - eye.z) ** 2 < 6.2 ** 2) return
    u = eye.x
    v = eye.z
    for (const { mesh } of tables) mesh.count = 0
    for (const p of specimens) {
      const d2 = (p.x - u) ** 2 + (p.z - v) ** 2
      if (d2 > 104 ** 2) continue
      const far = d2 > 26 ** 2
      for (const table of tables) {
        if (far !== table.far || (!p.bloom && table.bloom)) continue
        const s = p.size * (table.bloom ? 0.47 + 0.097 * Math.sin(p.side) : 1)
        dummy.scale.setScalar(s)
        dummy.rotation.y = p.side
        dummy.position.set(p.x, table.bloom ? 0.079 : 0.022, p.z)
        dummy.updateMatrix()
        const m = table.mesh
        m.setMatrixAt(m.count, dummy.matrix)
        m.setColorAt(m.count++, color.set(table.bloom ? p.bloom : p.tint))
      }
    }
    for (const { mesh } of tables) {
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  })
}
