import * as T from 'three'
import { brushClearance } from './sight'
import { seedRandom } from '../../shared/genes'
import { groundSampler, noise, path, smooth } from './land'
import type { Region } from './palette'
import type { Surfaces } from './terrain'

// Indices into the sixteen sculpted specimens in tools/florist.py. Group
// plants into drifts with a few companion species at the edges of each.
const species = {
  lupine: 0,
  foxglove: 1,
  daisy: 2,
  poppy: 3,
  barley: 4,
  bell: 5,
  strelitzia: 6,
  fern: 7,
  aloe: 8,
  cotton: 9,
  lavender: 10,
  iris: 11,
  mycena: 12,
  capeGooseberry: 13,
  lily: 14,
  amanita: 15,
}
const {
  lupine,
  foxglove,
  daisy,
  poppy,
  barley,
  bell,
  strelitzia,
  fern,
  aloe,
  cotton,
  lavender,
  iris,
  mycena,
  capeGooseberry,
  lily,
  amanita,
} = species
type Field = { blooms: number[]; height: number; cover: number }
const beds: Record<Region, Field> = {
  Range: {
    blooms: [lupine, daisy, poppy, barley, foxglove, bell, lavender, fern],
    height: 1,
    cover: 0.68,
  },
  Jungle: {
    blooms: [strelitzia, fern, lily, fern, strelitzia, capeGooseberry, iris, fern],
    height: 1.45,
    cover: 0.87,
  },
  Ocean: {
    blooms: [strelitzia, lily, aloe, barley, lavender, iris, fern, lily],
    height: 1.16,
    cover: 0.53,
  },
  Snow: {
    blooms: [cotton, iris, cotton, barley, lily, capeGooseberry, cotton, iris],
    height: 0.73,
    cover: 0.23,
  },
  Swamp: {
    blooms: [iris, cotton, fern, foxglove, fern, amanita, bell, cotton],
    height: 1.05,
    cover: 0.82,
  },
  Sky: {
    blooms: [bell, lily, foxglove, cotton, lavender, iris, daisy, fern],
    height: 1.12,
    cover: 0.73,
  },
  Desert: {
    blooms: [aloe, barley, lavender, capeGooseberry, aloe, barley, barley, aloe],
    height: 0.85,
    cover: 0.25,
  },
  Volcano: {
    blooms: [poppy, barley, capeGooseberry, aloe, poppy, aloe, barley, amanita],
    height: 0.91,
    cover: 0.21,
  },
  Mushroom: {
    blooms: [mycena, foxglove, amanita, fern, bell, lily, mycena, lavender],
    height: 1.08,
    cover: 0.8,
  },
}
const extent = 47
const positions: Array<[number, number]> = []
for (let j = -extent; j <= extent; j += 2)
  for (let i = -extent; i <= extent; i += 2) if (i * i + j * j < extent * extent) positions.push([i, j])
positions.sort(([x, z], [u, v]) => x * x + z * z - u * u - v * v)
const trailside = [
  [-3.83, 299.19, 0.66, 0, 10, 0.95],
  [-3.11, 299.44, 0.72, 1, 7, 0.56],
  [-2.41, 298.83, 0.51, 2, 4, 0.53],
  [-2.41, 297.74, 0.53, 6, 5, 0.62],
  [-4.21, 301.31, 1.11, 5, 9, 1.07],
  [1.89, 297.55, 0.71, 1, 8, 0.67],
  [2.47, 298.1, 0.78, 4, 6, 0.79],
  [1.93, 296.57, 0.59, 3, 9, 0.95],
  [-5.51, 295.62, 1.31, 3, 11, 0.87],
  [4.01, 293.37, 1.3, 2, 11, 0.85],
  [1.04, 292.82, 1.03, 0, 7, 0.71],
  [-4.89, 300.12, 0.83, 1, 9, 0.47],
  [2.92, 302.75, 1.08, 6, 13, 0.81],
  [-4.47, 302.44, 0.66, 1, 9, 0.52],
]

function bendShader(m: T.Material, t: Surfaces, depth = false) {
  m.customProgramCacheKey = () => (depth ? 'undershrub-depth' : 'undershrub')
  m.onBeforeCompile = (s) => {
    s.uniforms.sway = t.time
    s.uniforms.flex = t.wind
    s.uniforms.petPosition = t.eyeTarget
    s.uniforms.airTint = t.horizon
    const varying = 'varying vec3 specimen;\n'
    s.vertexShader =
      varying +
      brushClearance +
      `uniform float sway,flex;
    attribute vec2 plate;
    uniform vec3 petPosition;
    ` +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    vec3 base=instanceMatrix[3].xyz;
    vec2 delta=base.xz-petPosition.xz;
    float dist=length(delta);
    float fold=(1.-smoothstep(.16,.84,dist))*(1.-smoothstep(.79,1.48,abs(base.y-petPosition.y)));
    float k=max(.0,position.y);
    float gust=sin(dot(base.xz,vec2(.37,.21))+sway*1.47);
    float tremor=sin(sway*3.+plate.y+position.y*4.3+position.x*2.6);
    vec2 wind=vec2(1.,.37)*(.132*gust+.039*tremor)*flex;
    vec2 push=wind+.91*delta*fold;
    transformed.x+=dot(instanceMatrix[0].xz,push)*k*k;
    transformed.z+=dot(instanceMatrix[2].xz,push)*k*k;
    float scale=1.-smoothstep(35.,44.,dist);
    transformed.y*=scale*(1.-.72*fold)*clearance(base,petPosition);
    vMapUv=(uv+vec2(mod(plate.x,4.),3.-floor(plate.x/4.)))*.25;
    specimen=vec3(plate.x,k,dist);
    `,
      )
    if (depth) return
    s.fragmentShader =
      varying +
      'uniform vec3 airTint;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float night=1.-smoothstep(.17,.84,airTint.b);
      float tip=smoothstep(.04,.88,specimen.y);
      vec3 source=diffuseColor.rgb;
      vec3 radiant=source*(.12+.52*tip)*(1.-.66*night);
      float cold=1.-step(.5,abs(specimen.x-12.));
      float warm=1.-step(.5,abs(specimen.x-13.));
      radiant+=source*(.95*cold+.61*warm)*tip*(.4+1.21*night);
      outgoingLight=outgoingLight*(.51+.59*tip)+radiant;
      #include <opaque_fragment>
      `,
      )
  }
}

export function botanical(scene: T.Scene, maps: Surfaces) {
  const field = beds[maps.region]
  const limit = 1190
  const geom = new T.PlaneGeometry(1, 1, 4, 3)
  const p = geom.getAttribute('position')
  // A cupped stem with a gently twisting crown. Each root has a fixed
  // orientation in the world, casting the same textured shape into the sun.
  for (let j = 0; j < p.count; j++) {
    const x = p.getX(j),
      y = p.getY(j) + 0.43
    p.setXYZ(
      j,
      x * (0.87 + 0.16 * y),
      y,
      -0.104 * Math.cos(x * 3.14) + 0.29 * x * y - 0.047 * Math.sin(6.2 * y),
    )
  }
  geom.computeVertexNormals()
  const data = new T.InstancedBufferAttribute(new Float32Array(limit * 2), 2)
  data.setUsage(T.DynamicDrawUsage)
  geom.setAttribute('plate', data)
  const params = { map: maps.botanical, side: T.DoubleSide, alphaTest: 0.27 } as const
  const material = new T.MeshLambertMaterial(params)
  const depth = new T.MeshDepthMaterial({ ...params, depthPacking: T.RGBADepthPacking })
  bendShader(material, maps)
  bendShader(depth, maps, true)
  const plants = new T.InstancedMesh(geom, material, limit)
  plants.name = 'Flowering understorey'
  plants.layers.set(1)
  plants.receiveShadow = true
  plants.castShadow = true
  plants.customDepthMaterial = depth
  plants.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const matrix = new T.Object3D(),
    tint = new T.Color()
  scene.add(plants)
  const sample = groundSampler()
  const fieldBounds = new T.Sphere()
  function paint(x: number, z: number, s: number, kind: number, angle: number, tone: number) {
    if (plants.count >= limit) return
    const y = sample(x, z)
    if (y < 0.24 || y > maps.palette.canopy + 4) return
    if (Math.abs(sample(x + 0.49, z) - y) + Math.abs(sample(x, z + 0.49) - y) > 0.41) return
    const index = plants.count++
    matrix.position.set(x, y - 0.044 * s - 0.018, z)
    matrix.rotation.set(0.09 * Math.sin(angle * 13), angle, 0.16 * Math.cos(angle * 3.1))
    matrix.scale.set(s * (0.96 + 0.15 * Math.cos(angle * 4)), s, s)
    matrix.updateMatrix()
    data.setXY(index, kind, angle)
    plants.setMatrixAt(index, matrix.matrix)
    plants.setColorAt(index, tint.setScalar(tone))
  }
  function update(x: number, z: number, frustum: T.Frustum) {
    plants.count = 0
    const { height, cover, blooms } = field
    if (x * x + (z - 300) ** 2 < 52 ** 2) {
      for (const [cx, cz, w, k, n, h] of trailside) {
        const rand = seedRandom(981277 + Math.floor(cx * 8473 + cz))
        for (let i = 0; i < Math.ceil(n * (0.64 + 0.47 * cover)); i++) {
          const angle = i * 2.39 + rand() * 0.21,
            radius = w * Math.sqrt(rand())
          const size = height * h * (0.56 + 0.57 * rand())
          paint(
            cx + radius * Math.cos(angle),
            cz + radius * Math.sin(angle),
            size,
            blooms[k],
            angle + 0.7 * rand(),
            0.94 + 0.42 * rand(),
          )
        }
      }
    }
    for (const [a, b] of positions) {
      const u = 2 * Math.floor(x * 0.5) + a,
        v = 2 * Math.floor(z * 0.5) + b
      const rand = seedRandom(31179 * u + 67 * v + 334)
      const px = u + rand() * 2 - 1,
        pz = v + rand() * 2 - 1
      const cluster = noise(px * 0.091 + 2.47, pz * 0.077 - 1.82)
      const dry = Math.hypot(px, pz - 300) < 5.87
      if (dry || cluster < -0.58 || rand() > cover * (0.64 + cluster * 0.65)) continue
      const y = sample(px, pz)
      if (y < 0.49 || y > maps.palette.canopy + 4) continue
      fieldBounds.center.set(px, y + height * 0.48, pz)
      fieldBounds.radius = 4.46 + Math.hypot(a, b) * 0.14
      if (!frustum.intersectsSphere(fieldBounds)) continue
      const distant = a * a + b * b > 22 ** 2
      const n = distant ? 2 : Math.floor(3 + 6 * rand() + cluster * 3)
      const kind = Math.floor(64 + 8 * noise(px * 0.048, pz * 0.052) + rand() * 0.88) % blooms.length
      for (let j = 0; j < n; j++) {
        const theta = j * 2.399 + rand() * 0.83
        const r = Math.sqrt(rand()) * (distant ? 1.83 : 1.34)
        const tx = px + Math.sin(theta) * r,
          tz = pz + Math.cos(theta) * r
        const border = smooth(1.27, 2.56, path(tx, tz))
        if (border < 0.26) continue
        const scale = (0.41 + 0.76 * rand()) * height * border * (distant ? 1.26 : 1)
        const id = rand() < 0.19 ? Math.floor(blooms.length * rand()) : kind
        paint(tx, tz, scale, blooms[id], theta + rand() * 0.9, 0.71 + 0.76 * rand())
      }
      if (plants.count === limit) break
    }
    data.needsUpdate = true
    plants.instanceMatrix.needsUpdate = true
    if (plants.instanceColor) plants.instanceColor.needsUpdate = true
    plants.computeBoundingSphere()
  }
  return { update, plants }
}
