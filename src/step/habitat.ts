import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seedRandom } from '../../shared/coat'
import type { Surfaces } from '../wild/terrain'
import type { Land } from './landscape'
import { clearSight } from '../wild/sight'
const tau = Math.PI * 2
const leaf = (points: number[], colors: number[], v: number[], rgb: number[], tone = 1) => {
  points.push(...v)
  colors.push(...rgb.map((a) => a * tone))
}
function tuft(flower: boolean) {
  const xyz: number[] = [],
    colors: number[] = [],
    rand = seedRandom(7345)
  for (let i = 0; i < (flower ? 5 : 16); i++) {
    const a = rand() * tau,
      x = rand() * 0.33 - 0.165,
      z = rand() * 0.33 - 0.165
    const dx = Math.sin(a) * 0.012,
      dz = Math.cos(a) * 0.012,
      h = 0.18 + 0.33 * rand()
    const base = [0.14, 0.16, 0.11],
      mid = [0.7, 0.82, 0.54],
      top = [1, 1.21, 0.94]
    const k = flower ? 0.23 : 1
    const A = [x - dx * k, 0, z + dz * k],
      B = [x + dx * k, 0, z - dz * k],
      C = [x + dz * 3 * k, h * 0.66, z + dx * 3 * k],
      D = [x + dz * 7 * k, h, z + dx * 7 * k]
    leaf(xyz, colors, A, base)
    leaf(xyz, colors, B, base)
    leaf(xyz, colors, C, mid)
    leaf(xyz, colors, C, mid)
    leaf(xyz, colors, B, base)
    leaf(xyz, colors, D, top)
    if (flower) {
      for (let j = 0; j < 6; j++) {
        const rad = (j * tau) / 6,
          r = 0.044
        leaf(xyz, colors, D, [0.94, 0.59, 0.1], 1.4)
        for (const side of [-0.58, 0.58])
          leaf(
            xyz,
            colors,
            [
              D[0] + Math.sin(rad + side) * r,
              h + 0.012 + rand() * 0.025,
              D[2] + Math.cos(rad + side) * r,
            ],
            [1, 1, 1],
            1.6,
          )
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute(
    'normal',
    new T.Float32BufferAttribute(
      xyz.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  )
  return g
}
function field(scene: T.Scene, maps: Surfaces, land: Land, compact: boolean) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.onBeforeCompile = (s) => {
    s.uniforms.epoch = maps.time
    s.uniforms.paw = maps.eyeTarget
    s.vertexShader =
      'uniform float epoch;uniform vec3 paw;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
   vec3 root=instanceMatrix[3].xyz;
   vec2 off=root.xz-paw.xz;
   float bend=.18*sin(dot(root.xz,vec2(.64,1.3))+epoch*2.2)+.22*sin(root.z*.48+epoch*1.6);
   vec3 transformed=position;transformed.x+=bend*position.y*position.y;
   transformed.y*=smoothstep(.29,.84,length(off))*(1.-smoothstep(17.,28.,length(off)));
  `,
      )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal*=faceDirection;',
    )
  }
  const batch = [
    new T.InstancedMesh(tuft(false), mat, compact ? 6400 : 14900),
    new T.InstancedMesh(tuft(true), mat, compact ? 1700 : 4000),
  ]
  const temp = new T.Object3D(),
    color = new T.Color()
  batch.forEach((m) => {
    m.frustumCulled = false
    m.receiveShadow = true
    scene.add(m)
  })
  let ox = Infinity,
    oz = Infinity
  return (x: number, z: number, force: boolean) => {
    if (!force && Math.hypot(x - ox, z - oz) < 3) return
    ox = x
    oz = z
    for (const m of batch) m.count = 0
    for (let i = Math.floor(x / 6) - 5; i <= Math.floor(x / 6) + 5; i++)
      for (let j = Math.floor(z / 6) - 5; j <= Math.floor(z / 6) + 5; j++) {
        if (Math.hypot(i * 6 + 3 - x, j * 6 + 3 - z) > 31) continue
        const rand = seedRandom((i * 7919 + j * 2357 + 134581) >>> 0)
        for (let n = 0; n < (compact ? 94 : 196); n++) {
          const X = (i + rand()) * 6,
            Z = (j + rand()) * 6
          const l = land.sample(X, Z),
            b = l.bio
          if (l.y < 0.04 || l.trail > 0.2 + rand() * 0.27 || rand() < l.cold * 0.995 + l.sand * 0.985)
            continue
          const flower = rand() < [0.16, 0.03, 0, 0.1, 0.015, 0.26, 0.04, 0.54][b]
          const m = batch[+flower]
          if (m.count >= m.instanceMatrix.count) continue
          const h = 0.32 + rand() ** 2 * 0.98
          temp.position.set(X, l.y - 0.048, Z)
          temp.rotation.y = rand() * tau
          temp.scale.set(1, h, 1)
          temp.updateMatrix()
          m.setMatrixAt(m.count, temp.matrix)
          color.setHex(
            flower
              ? b === 7
                ? 0xa974f9
                : b === 0
                  ? rand() < 0.6
                    ? 0xff8ead
                    : 0xffefd2
                  : rand() < 0.45
                    ? 0xffbd25
                    : rand() < 0.5
                      ? 0xfffff2
                      : 0x858aff
              : b === 4
                ? 0x559c60
                : rand() < 0.55
                  ? 0x85b433
                  : 0xb5c052,
          )
          m.setColorAt(m.count++, color.multiplyScalar(0.52 + 0.6 * rand()))
        }
      }
    for (const m of batch) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  }
}
function stream(scene: T.Scene, t: Surfaces) {
  const ocean = { value: 0 }
  const mat = new T.ShaderMaterial({
    uniforms: { seconds: t.time, night: t.dusk, noiseMap: { value: t.weather }, ocean },
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec3 loc;void main(){loc=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(loc,1.);}`,
    fragmentShader: `varying vec3 loc;uniform sampler2D noiseMap;uniform float seconds,night,ocean;
   void main(){
    vec2 uv=loc.xz;vec2 q=uv*.064;
    vec2 w=texture2D(noiseMap,q+seconds*vec2(.014,.036)).rg+texture2D(noiseMap,q*2.31-seconds*vec2(.023,.027)).bg-1.;
    vec3 n=normalize(vec3(w.x*.32,1.,w.y*.34));
    vec3 v=normalize(cameraPosition-loc);
    float f=pow(1.-abs(dot(n,v)),4.);
    float sun=pow(max(dot(reflect(-v,n),normalize(vec3(.37,.35,-.81))),0.),86.);
    vec3 water=mix(vec3(.012,.245,.237),vec3(.026,.69,.74),ocean);
    vec3 sky=mix(vec3(.082,.33,.42),vec3(.08,.68,.83),ocean);
    float bar=sin(uv.x*1.7+seconds*2.+w.x*1.45+sin(uv.y*.81)*.6);
    float foam=smoothstep(.81,1.,bar)*smoothstep(-.11,.46,w.y)*ocean;
    vec3 light=mix(water*(.8+.48*w.y),sky,f)+foam+sun*2.6;
    gl_FragColor=vec4(light*mix(vec3(1.),vec3(.084,.14,.32),night),.65+.31*f+.29*foam);
   }`,
  })
  const m = new T.Mesh(new T.PlaneGeometry(820, 820).rotateX(-Math.PI / 2), mat)
  m.renderOrder = 1
  scene.add(m)
  return (x: number, z: number, b: number) => {
    m.position.set(x, 0, z)
    ocean.value = b === 3 ? 1 : 0.08
  }
}
function columns(scene: T.Scene, t: Surfaces, land: Land) {
  const g = []
  for (let i = 0; i < 12; i++) {
    const r = 0.096 - i * 0.004
    g.push(
      new T.CylinderGeometry(r - 0.005, r, 0.94, 9).translate(0, i + 0.47, 0),
      new T.CylinderGeometry(r + 0.002, r + 0.003, 0.06, 9).translate(0, i + 0.97, 0),
    )
  }
  const mat = new T.MeshStandardMaterial({ color: 0x819242, map: t.bark, roughness: 0.71 })
  clearSight(mat, t, true)
  const bamboo = new T.InstancedMesh(mergeGeometries(g), mat, 840)
  const tops = new T.InstancedMesh(
    tuft(false),
    new T.MeshLambertMaterial({ vertexColors: true, color: 0x598b3b, side: T.DoubleSide }),
    840 * 5,
  )
  const stones = new T.InstancedMesh(
    new T.CylinderGeometry(0.56, 0.68, 0.26, 11),
    new T.MeshStandardMaterial({ map: t.bark }),
    56,
  )
  for (const m of [bamboo, tops, stones]) {
    scene.add(m)
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
  }
  const tmp = new T.Object3D()
  function put(m: T.InstancedMesh) {
    tmp.updateMatrix()
    m.setMatrixAt(m.count++, tmp.matrix)
  }
  return (x: number, z: number) => {
    bamboo.count = tops.count = stones.count = 0
    for (let i = Math.floor(x / 4) - 11; i <= Math.floor(x / 4) + 11; i++)
      for (let j = Math.floor(z / 4) - 11; j <= Math.floor(z / 4) + 11; j++) {
        const rand = seedRandom((i * 67 + j * 7079 + 18421) >>> 0)
        for (let c = 0; c < 2; c++) {
          const X = i * 4 + rand() * 4,
            Z = j * 4 + rand() * 4,
            h = land.sample(X, Z)
          if (h.bio !== 4 || h.y < 0.1 || h.trail > 0.1 || bamboo.count >= 840) continue
          tmp.position.set(X, h.y - 0.1, Z)
          const a = rand() * 0.19 - 0.095,
            l = 0.57 + rand() * 0.58
          tmp.scale.set(1, l, 1)
          tmp.rotation.set(0, 0, a)
          put(bamboo)
          for (let n = 1; n <= 5; n++) {
            const y = l * (4 + n * 1.5)
            tmp.position.set(X - y * a, h.y + y, Z)
            tmp.scale.set(1, 3, 1)
            tmp.rotation.set(0.2, rand() * tau, 1.12)
            put(tops)
          }
        }
      }
    for (let j = Math.floor(z) - 27; j <= Math.floor(z) + 27; j++) {
      const X = land.trail(j)
      if (land.biome(X, j) !== 4) continue
      tmp.position.set(X, Math.max(0.09, land.height(X, j)), j)
      tmp.rotation.set(0, j, 0)
      tmp.scale.set(1, 0.92, 0.91)
      put(stones)
    }
    for (const m of [bamboo, tops, stones]) m.instanceMatrix.needsUpdate = true
  }
}
export function habitat(scene: T.Scene, t: Surfaces, land: Land, compact: boolean) {
  const grass = field(scene, t, land, compact),
    water = stream(scene, t),
    bamboo = columns(scene, t, land)
  const rand = seedRandom(8721)
  const lanterns = new T.Group(),
    slabs = []
  for (const [y, top, bottom, height] of [
    [0, 0.48, 0.58, 0.23],
    [0.6, 0.16, 0.25, 1.12],
    [1.21, 0.52, 0.31, 0.25],
    [1.93, 0.27, 0.72, 0.29],
    [2.19, 0.03, 0.23, 0.33],
  ]) {
    slabs.push(new T.CylinderGeometry(top, bottom, height, 6).translate(0, y, 0))
  }
  for (let i = 0; i < 6; i++)
    slabs.push(
      new T.CylinderGeometry(0.036, 0.045, 0.61, 5).translate(
        0.34 * Math.sin((tau * i) / 6),
        1.56,
        0.34 * Math.cos((tau * i) / 6),
      ),
    )
  const lantern = new T.Mesh(
    mergeGeometries(slabs),
    new T.MeshStandardMaterial({ map: t.rock, color: 0x8e8187 }),
  )
  lantern.castShadow = lantern.receiveShadow = true
  const window = new T.Mesh(
    new T.CylinderGeometry(0.321, 0.325, 0.54, 6),
    new T.MeshBasicMaterial({ color: new T.Color(4, 1.54, 0.34) }),
  )
  window.position.y = 1.56
  lantern.add(window)
  for (let i = 0; i < 10; i++) lanterns.add(lantern.clone())
  scene.add(lanterns)
  const koi = Array.from({ length: 10 }, (_, i) => {
    const fish = new T.Mesh(
      new T.SphereGeometry(1, 14, 8),
      new T.MeshStandardMaterial({ color: i % 2 ? 0xf75511 : 0xffd059 }),
    )
    fish.scale.set(0.106, 0.085, 0.34)
    const tail = new T.Mesh(new T.ConeGeometry(0.78, 1, 4), new T.MeshBasicMaterial({ color: 0xffeaa1 }))
    tail.rotation.x = -Math.PI / 2
    tail.position.z = 1.1
    fish.add(tail)
    scene.add(fish)
    return fish
  })
  const flutter = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ color: 0xffb7d2 }),
    compact ? 280 : 570,
  )
  flutter.frustumCulled = false
  scene.add(flutter)
  const motes = Array.from({ length: flutter.count }, () => [
    rand() * 22,
    rand() * 13,
    rand() * 22,
    rand() * 6,
  ])
  let px = Infinity,
    pz = Infinity
  const dummy = new T.Object3D()
  return (x: number, z: number, b: number, sec: number, force: boolean) => {
    water(x, z, b)
    grass(x, z, force)
    if (force || Math.hypot(x - px, z - pz) > 8) {
      px = x
      pz = z
      bamboo(x, z)
      lanterns.children.forEach((o, i) => {
        const Z = (Math.round(z / 9) + i - 5) * 9 - 3,
          X = land.trail(Z) + (i % 2 ? 2.4 : -2.7)
        o.position.set(X, land.height(X, Z), Z)
        o.visible = land.biome(X, Z) === 0 && o.position.y > 0.06
      })
    }
    koi.forEach((o, i) => {
      o.visible = b === 0
      const Z = z + Math.sin(sec * 0.21 + i * 57) * 6
      o.position.set(land.bank(Z) + Math.sin(sec * 0.42 + i) * 1.15, -0.18, Z)
      o.rotation.y = Math.cos(sec * 0.21 + i * 57) > 0 ? Math.PI : 0.27 * Math.sin(sec * 3 + i)
    })
    flutter.visible = [0, 1, 2, 7].includes(b)
    if (!flutter.visible) return
    flutter.material.color
      .setHex([0xffb0d2, 0xf3fbff, 0xffbd63, 0, 0, 0, 0, 0xffdb95][b])
      .multiplyScalar(b === 1 ? 0.79 : 1.55)
    motes.forEach(([a, h, c, v], i) => {
      const X = (a + sec * (b === 2 ? 4 : 0.65) + Math.sin(sec + v) * 0.57 - x) % 22
      dummy.position.set(
        x + ((X + 22) % 22) - 11,
        (((h - sec * 0.72) % 13) + 13) % 13,
        z + ((c - (z % 22) + 22) % 22) - 11,
      )
      dummy.scale.set(b === 0 ? 0.043 : 0.023, 0.006, 0.022)
      dummy.rotation.set(sec * 1.7 + v, sec + v, sec * 0.6 + a)
      dummy.updateMatrix()
      flutter.setMatrixAt(i, dummy.matrix)
    })
    flutter.instanceMatrix.needsUpdate = true
  }
}
