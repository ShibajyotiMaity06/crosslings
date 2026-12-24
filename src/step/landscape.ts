import * as T from 'three'
import { W } from '../../shared/config'
import { seedRandom } from '../../shared/coat'
import { smooth, fbm, noise, mix } from '../wild/land'
import { canopy, type Tree } from '../wild/canopy'
import { outcrop, stoneMaterial } from '../wild/stone'
import { palettes } from '../wild/palette'
import type { Surfaces } from '../wild/terrain'

const { tile, span } = W
const wraps = (v: number) => ((v % 8) + 8) % 8
export class Land {
  seed = 0
  zone(x: number, z: number) {
    const k = (-z + Math.sin(x * 0.011) * 32 + x * 0.27 + 16 * noise(x * 0.012, z * 0.01)) / span
    return {
      a: wraps(Math.floor(k)),
      b: wraps(Math.floor(k) + 1),
      f: smooth(0.29, 0.71, k - Math.floor(k)),
    }
  }
  biome(x: number, z: number) {
    const { a, b, f } = this.zone(x, z)
    return f < 0.5 ? a : b
  }
  bank(z: number) {
    return -7 + 4 * Math.sin(0.088 * z) + Math.sin(0.037 * z) * 5 + Math.sin(z * 0.172) * 0.95
  }
  trail(z: number) {
    return 2 * Math.sin(z * 0.067) + 2.6 * Math.sin(z * 0.023)
  }
  sample(x: number, z: number) {
    const { a, b, f } = this.zone(x, z),
      w = (i: number) => (a === i ? 1 - f : b === i ? f : 0)
    const px = x + this.seed,
      pz = z - this.seed * 0.31
    const path = Math.abs(
      x - this.trail(z) - 0.61 * Math.sin(0.31 * z) - 0.54 * noise(px * 0.26, pz * 0.18),
    )
    const river = x - this.bank(z)
    const dist = Math.abs(river)
    const edge =
      dist - (2.1 + w(2) * 4 + 1.3 * noise(px * 0.027, pz * 0.044) + 0.2 * noise(px * 0.27, pz * 0.16))
    const dunes = w(2),
      sea = w(3),
      cold = w(1)
    const shore = mix(edge, river - 3 + Math.sin(z * 0.16), sea)
    const trail = 1 - smooth(0.42, 1.38, path)
    const hills = fbm(px * 0.027 + 32, pz * 0.031, 4)
    const ridges = Math.sin(x * 0.17 + z * 0.08 + hills * 4)
    const relief =
      (2.8 + 5 * w(7) + 4 * w(5)) * (0.62 + hills) + dunes * (3.8 + ridges * 3.4) + hills * 2
    const floor =
      0.36 +
      0.42 * noise(px * 0.05, pz * 0.05) +
      0.12 * noise(px * 0.37, pz * 0.37) +
      0.04 * noise(px * 1.5, pz * 1.5)
    const y = mix(
      -0.71,
      Math.max(0.12, floor + 0.35) +
        smooth(2, 24, shore) * (1 - 0.92 * sea) * Math.max(-0.07, relief) * smooth(1, 14, Math.abs(x)),
      smooth(-2.4, 3.4, shore),
    )
    const sand = Math.max(dunes, sea, (1 - smooth(-0.42, 1.1, y)) * 0.8 * (1 - cold))
    return { y, sand, cold, trail, shore, bio: f < 0.5 ? a : b, color: w(7), forest: w(4) + w(6) }
  }
  height = (x: number, z: number) => this.sample(x, z).y
}
function floorMaterial(t: Surfaces) {
  const m = new T.MeshStandardMaterial({
    map: t.grass,
    normalMap: t.grassNR,
    roughness: 0.94,
    vertexColors: true,
  })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      pet: t.eyeTarget,
      soil: { value: t.soil },
      snow: { value: t.snow },
      sand: { value: t.sand },
      soilN: { value: t.soilNR },
      sandN: { value: t.sandNR },
      snowN: { value: t.snowNR },
    })
    s.vertexShader =
      'attribute vec3 region;varying vec3 zone; varying vec3 pos;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        'pos=position;zone=region;\n#include <begin_vertex>',
      )
    s.fragmentShader =
      'uniform vec3 pet;varying vec3 pos;uniform sampler2D soil,snow,sand,soilN,sandN,snowN;varying vec3 zone;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
    vec2 q=vMapUv;
    float trail=smoothstep(.18,.9,zone.x+.62*(texture2D(soil,q*1.41).r-.17));
    vec3 lawn=texture2D(map,q).rgb*vec3(.83,1.52,.72);
    vec3 dirt=texture2D(soil,q*.86).rgb*vec3(1.55,1.38,1.23);
    vec3 earth=mix(lawn,dirt,trail*.87);
    earth=mix(earth,texture2D(sand,q*.69).rgb*vec3(2.16,1.48,.79),zone.y);
    earth=mix(earth,texture2D(snow,q*.87).rgb*mix(vec3(1.12),vec3(.75,.83,.95),trail),zone.z);
    float contact=length(pos.xz-pet.xz);diffuseColor.rgb*=earth*(.25+.75*smoothstep(.12,.99,contact));
  `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    vec2 d=mix(texture2D(normalMap,q).xy,texture2D(soilN,q*.86).xy,trail);
    d=mix(d,texture2D(sandN,q*.69).xy,zone.y);
    d=mix(d,texture2D(snowN,q*.87).xy,zone.z)-.5;
    normal=normalize(tbn*vec3(d*1.28,1.));
  `,
        )
  }
  return m
}
function patch(land: Land, u: number, v: number) {
  const g = new T.PlaneGeometry(tile, tile, 36, 36)
    .rotateX(-Math.PI / 2)
    .translate(u * tile, 0, v * tile)
  const p = g.attributes.position,
    c = [],
    weights = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      h = land.sample(x, z)
    p.setY(i, h.y)
    g.attributes.uv.setXY(i, x * 0.27, z * 0.27)
    const light = 1.12 + 0.23 * noise(x * 0.19, z * 0.19) - h.forest * 0.22
    c.push(light * (1 + 0.22 * h.color), light * (1 - 0.4 * h.color), light * (1 + 0.54 * h.color))
    weights.push(h.trail, h.sand, h.cold)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  g.setAttribute('region', new T.Float32BufferAttribute(weights, 3))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}
function mountains(scene: T.Scene, t: Surfaces) {
  const g = new T.PlaneGeometry(1, 1, 360, 76),
    p = g.attributes.position,
    c = []
  for (let i = 0; i < p.count; i++) {
    const a = ((i % 361) * Math.PI) / 180,
      v = Math.floor(i / 361) / 76
    const r = 87 + v * 440,
      x = r * Math.sin(a),
      z = -r * Math.cos(a)
    const fold = 1 - Math.abs(fbm(x * 0.014, z * 0.014, 6))
    const ridge = 0.52 + 0.49 * Math.sin(a * 7 + 0.6) + 0.21 * Math.sin(a * 23) + 0.17 * Math.cos(a * 37)
    const h = 10 + 99 * ridge * fold ** 2 + 23 * fbm(x * 0.033, z * 0.033)
    p.setXYZ(i, x, -6 + smooth(0, 0.54, v) * Math.max(12, h) + v * 37, z)
    c.push(0.71, 0.81, 0.93)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  g.computeVertexNormals()
  const mat = stoneMaterial({ ...t, palette: { ...t.palette, snow: 72 } }, 0.04)
  mat.side = T.DoubleSide
  const mesh = new T.Mesh(g, mat)
  mesh.frustumCulled = false
  scene.add(mesh)
  return mesh
}
const kinds = ['Sky', 'Snow', 'Ocean', 'Range'] as const
export async function landscape(scene: T.Scene, t: Surfaces, land: Land, compact: boolean) {
  const ridge = mountains(scene, t)
  const floor = floorMaterial(t)
  const reach = compact ? 3 : 4
  const loader = new T.TextureLoader()
  const atlas = await Promise.all(
    kinds.map((k) =>
      k === 'Sky' ? t.treeAtlas : loader.loadAsync('/wild/trees/' + palettes[k].species + '.webp'),
    ),
  )
  const blank = { x: 1e7, y: 0, z: 0, h: 0, w: 0, baseWidth: 0, yaw: 0, variant: 0, shade: 0 }
  const groves = kinds.map((k, i) => {
    const trees = Array<Tree>(1450).fill(blank)
    const palette = { ...palettes[k] }
    if (!i) {
      palette.leaves = 0xd65182
      palette.leafLight = 0xffcedc
    }
    atlas[i].colorSpace = T.SRGBColorSpace
    const pool = canopy(scene, { ...t, region: k, palette, treeAtlas: atlas[i] }, trees)
    return { trees, pool }
  })
  const stones = [0, 1, 2].map((i) => {
    const m = new T.InstancedMesh(outcrop(i, 2), stoneMaterial(t), 580)
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
    scene.add(m)
    return m
  })
  const cells = new Map<string, T.Mesh>()
  const dummy = new T.Object3D()
  let cx = Infinity,
    cz = Infinity,
    px = Infinity,
    pz = Infinity,
    seed = Infinity
  const centers = (x: number, z: number, force = false) => {
    const u = Math.round(x / tile),
      v = Math.round(z / tile)
    const reset = seed !== land.seed
    if (force || cx !== u || cz !== v || reset) {
      cx = u
      cz = v
      seed = land.seed
      const alive = new Set<string>(),
        count = [0, 0, 0, 0]
      for (const s of stones) s.count = 0
      for (const g of groves) g.trees.fill(blank)
      for (let j = v - reach; j <= v + reach; j++)
        for (let i = u - reach; i <= u + reach; i++) {
          const key = i + ',' + j
          alive.add(key)
          if (reset || !cells.has(key)) {
            const old = cells.get(key)
            if (old) {
              old.geometry.dispose()
              scene.remove(old)
            }
            const mesh = new T.Mesh(patch(land, i, j), floor)
            mesh.receiveShadow = true
            scene.add(mesh)
            cells.set(key, mesh)
          }
          const rand = seedRandom((i * 1483 + j * 18979 + seed * 153 + 15385) >>> 0)
          for (let b = 0; b < 44; b++) {
            const X = (i + rand() - 0.5) * tile,
              Z = (j + rand() - 0.5) * tile
            const { bio, y, trail, shore } = land.sample(X, Z)
            const hero = Math.abs(X) < 4.4 && Math.abs(Z - Math.round(Z / span) * span) < 6.5
            if (y < -0.2 || hero || trail > 0.18) continue
            if (b < 24) {
              const k = bio === 0 ? 0 : bio === 1 ? 1 : bio === 2 || bio === 3 ? 2 : 3
              if (
                (Math.abs(X) < (bio === 0 ? 5.8 : 4.8) && Math.abs(Z % span) < 58) ||
                shore < 1 ||
                rand() > [0.41, 0.33, 0.065, 0.21, 0, 0.21, 0.59, 0.12][bio] ||
                count[k] >= 1450
              )
                continue
              if (bio === 2 && shore > 9) continue
              const h = [8, 11, 9, 10, 0, 12, 28, 9][bio] * (0.64 + 0.65 * rand())
              groves[k].trees[count[k]++] = {
                x: X,
                y: y - 0.19,
                z: Z,
                h,
                w: h * (bio === 6 ? 0.19 : k === 0 ? 0.44 : 0.35),
                variant: rand() > 0.5 ? 1 : 0,
                baseWidth: 0.3,
                shade: 0.75 + 0.53 * rand(),
                yaw: rand() * 6.28,
              }
            } else {
              const s = stones[b % 3]
              if (s.count >= 580) continue
              const w = 0.08 + rand() ** 4 * (shore < 2 ? 1.4 : bio === 5 ? 2 : 1.1)
              dummy.position.set(X, y - 0.08, Z)
              dummy.scale.set(w * 1.21, w * (0.46 + 0.68 * rand()), w)
              dummy.rotation.set(0.21 * rand(), rand() * 6.28, 0.32 * rand())
              dummy.updateMatrix()
              s.setMatrixAt(s.count++, dummy.matrix)
            }
          }
        }
      // Frame each starting clearing on both sides of the valley.
      for (const b of W.spawns) {
        const k = b === 0 ? 0 : b === 1 ? 1 : b === 5 ? 3 : 2
        for (const [X, Z, h] of [
          [-5, -4, 8.3],
          [5.8, -2.7, 8.8],
          [7, -9, 7.7],
          [-14, -8, 9],
          [6.5, -17, 11],
          [-16, -1, 11],
        ]) {
          const z0 = Z - b * span,
            y = land.height(X, z0)
          if (y < 0 || Math.abs(z0 - z) > 168 || count[k] >= 1450) continue
          groves[k].trees[count[k]++] = {
            x: X,
            y: y - 0.09,
            z: z0,
            h,
            w: h * (k === 0 ? 0.51 : 0.35),
            variant: 1,
            baseWidth: 0.33,
            yaw: X,
            shade: 1.13,
          }
        }
      }
      for (const s of stones) {
        s.instanceMatrix.needsUpdate = true
        s.computeBoundingSphere()
      }
      for (const [key, m] of cells)
        if (!alive.has(key)) {
          m.geometry.dispose()
          scene.remove(m)
          cells.delete(key)
        }
      force = true
    }
    if (force || Math.hypot(px - x, pz - z) > 3.5) {
      for (const g of groves) g.pool.update(x, z)
      px = x
      pz = z
    }
    ridge.position.set(x, 0, z)
  }
  return {
    centers,
    visible(camera: T.PerspectiveCamera, dark: number) {
      for (const g of groves) {
        g.pool.visible(camera)
        g.pool.light(dark)
      }
    },
  }
}
