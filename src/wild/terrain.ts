import * as T from 'three'
import { range as R } from '../../shared/config'
import { ground, noise, path } from './land'

export async function surfaces() {
  const loader = new T.TextureLoader()
  async function load(name: string) {
    const t = await loader.loadAsync('/wild/' + name + '.jpg')
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 4
    return t
  }
  const [rock, grass, soil, bark, sand, snow, sky] = await Promise.all(
    [
      'rock_face_03',
      'aerial_grass_rock',
      'brown_mud_leaves_01',
      'pine_bark',
      'coast_sand_01',
      'snow_02',
      'sky',
    ].map(load),
  )
  return { rock, grass, soil, bark, sand, snow, sky }
}
export type Surfaces = Awaited<ReturnType<typeof surfaces>>
function landMat(t: Surfaces) {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide })
  const snowline = { value: 147 }
  const tint = { value: new T.Color(0xf5fcad) }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      cliff: { value: t.rock },
      grassy: { value: t.grass },
      road: { value: t.soil },
      shore: { value: t.sand },
      ice: { value: t.snow },
      snowline,
      tint,
    })
    const vary = 'varying vec3 p; varying vec3 n; varying vec2 info;\n'
    s.vertexShader =
      vary +
      'attribute vec2 land;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\np=position; n=normal; info=land;',
      )
    s.fragmentShader =
      vary +
      'uniform sampler2D cliff,grassy,road,shore,ice; uniform float snowline; uniform vec3 tint;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
    vec2 at=p.xz; vec3 weights=pow(abs(normalize(n)),vec3(4.));
    weights/=max(.00001,dot(weights,vec3(1.)));
    vec3 face=texture2D(cliff,p.zy*.086).rgb*weights.x+texture2D(cliff,p.xy*.086).rgb*weights.z+texture2D(cliff,at*.086).rgb*weights.y;
    vec3 turf=texture2D(grassy,at*.107).rgb;
    vec3 mud=texture2D(road,at*.254).rgb;
    vec3 sand=texture2D(shore,at*.172).rgb;
    float breakup=texture2D(grassy,at*.026).r;
    vec3 meadow=mix(turf*tint*1.42,mud*.75,smoothstep(.11,.4,breakup)*.85);
    float bank=1.-smoothstep(.65,3.4,p.y+breakup*5.);
    vec3 base=mix(meadow,sand*.85,bank);
    float crag=1.-smoothstep(.53,.94,n.y+.21*(breakup-.16));
    base=mix(base,face*vec3(1.17,1.13,1.1),crag);
    float snow=smoothstep(snowline-18.,snowline+29.,p.y+breakup*34.-crag*59.);
    base=mix(base,texture2D(ice,at*.105).rgb,snow);
    float edge=info.x+clamp((turf.r-.12)*2.8,-.25,.85)+breakup*.85;
    float track=1.-smoothstep(.62,1.21,edge);
    base=mix(base,mix(mud*1.14,sand,.19),track*(1.-.62*snow));
    float damp=.52+.48*smoothstep(-.08,.64,p.y+breakup*.5);
    diffuseColor.rgb=base*damp*info.y;
  `,
      )
  }
  return { m, snowline, tint }
}

// A moving band of fine terrain, with edge skirts between resolution levels.
function tile(x: number, z: number, size: number, step: number) {
  const N = size / step,
    W = N + 1,
    positions = [],
    normals = [],
    attr = [],
    idx = []
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const u = x + i * step,
        v = z + j * step,
        y = ground(u, v)
      positions.push(u, y, v)
      const d = Math.min(2, step * 0.75)
      const nx = ground(u - d, v) - ground(u + d, v),
        nz = ground(u, v - d) - ground(u, v + d)
      const k = 1 / Math.hypot(nx, 2 * d, nz)
      normals.push(k * nx, 2 * d * k, k * nz)
      const ao = 0.84 + 0.35 * noise(u / 24, v / 27) + 0.13 * noise(v / 7, u / 7)
      attr.push(Math.min(10, path(u, v) / R.trailWidth), ao)
      const a = j * W + i
      if (i && j) idx.push(a - W - 1, a - 1, a - W, a - 1, a, a - W)
    }
  for (const [first, stride] of [
    [0, 1],
    [0, W],
    [N, W],
    [N * W, 1],
  ]) {
    for (let i = 0; i <= N; i++) {
      const a = first + stride * i,
        b = positions.length / 3
      positions.push(positions[3 * a], positions[3 * a + 1] - step * 2, positions[3 * a + 2])
      normals.push(normals[3 * a], normals[3 * a + 1], normals[3 * a + 2])
      attr.push(attr[2 * a], attr[2 * a + 1])
      if (i) idx.push(a - stride, a, b, b, b - 1, a - stride)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  g.setAttribute('land', new T.Float32BufferAttribute(attr, 2))
  g.setIndex(idx)
  return g
}
export function terrain(world: T.Scene, t: Surfaces) {
  const { m, snowline, tint } = landMat(t)
  const tiles: { x: number; z: number; step: number; mesh: T.Mesh }[] = []
  const span = 128
  for (let z = -R.edge; z < R.edge; z += span)
    for (let x = -R.edge; x < R.edge; x += span) {
      if (Math.hypot(x + 64, z + 64) > 1100) continue
      const mesh = new T.Mesh(new T.BufferGeometry(), m)
      mesh.receiveShadow = true
      world.add(mesh)
      tiles.push({ x, z, step: 0, mesh })
    }
  function update(x: number, z: number) {
    for (const a of tiles) {
      const d = Math.max(0, Math.hypot(a.x + 64 - x, a.z + 64 - z) - 90)
      const step = d < 38 ? 1 : d < 103 ? 2 : d < 358 ? 4 : 8
      if (a.step === step) continue
      a.mesh.geometry.dispose()
      a.mesh.geometry = tile(a.x, a.z, span, step)
      a.step = step
    }
  }
  return { update, snowline, tint }
}
