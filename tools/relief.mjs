// Offline horizon search on a 1 m elevation field. This frees the small
// dynamic shadow atlas for fur, trees and other nearby moving silhouettes.
import sharp from 'sharp'
import { range as R } from '../shared/config.ts'
import { ground, clamp } from '../src/wild/land.ts'
import { mkdir } from 'node:fs/promises'
const N = R.edge * 2,
  grid = new Float32Array(N * N)
const pack = Buffer.alloc(N * N * 3),
  shore = Buffer.alloc(N * N)
await mkdir('.cache/maps', { recursive: true })
for (let z = 0; z < N; z++)
  for (let x = 0; x < N; x++) {
    const id = z * N + x
    const h = (grid[id] = ground(x - R.edge, z - R.edge))
    // Inverse of shader decoding, including a neutral band above the water.
    shore[id] = Math.round(clamp((h + 20) / 32) * 255)
  }
await sharp(shore, { raw: { width: N, height: N, channels: 1 } })
  .greyscale()
  .png()
  .toFile('public/wild/lake-depth.png')
// Ambient occlusion integrates the projected hemisphere above the local
// horizon. The additional three north-east samples soften the key light.
const steps = [
  1.55, 2.5, 4, 6, 8, 11, 14, 18, 23, 29, 36, 44, 55, 69, 88, 113, 143, 180, 225, 280, 342, 420, 516,
  640, 789, 973, 1167, 1465,
]
const count = 32
const probes = Array.from({ length: count + 3 }, (_, i) => {
  const a = ((i >= count ? 18 + (i - count - 1) * 2 : (i * 360) / count) * Math.PI) / 180
  const dx = Math.sin(a),
    dz = -Math.cos(a)
  return { dx, dz, rays: steps.map((d) => [Math.round(dx * d), Math.round(dz * d), 1 / d]) }
})
const here = (x, z) => grid[clamp(x, 0, N - 1) + N * clamp(z, 0, N - 1)]
for (let z = 0; z < N; z++) {
  for (let x = 0; x < N; x++) {
    const id = z * N + x
    const h = grid[id],
      at = 3 * id
    if (h < -1) {
      pack[at] = 0
      pack[at + 1] = 255
      pack[at + 2] = 0
      continue
    }
    const ax = (here(x + 1, z) - here(x - 1, z)) * 0.5,
      az = (here(x, z + 1) - here(x, z - 1)) * 0.5
    let ambient = 0,
      solar = 0
    for (let j = 0; j < probes.length; j++) {
      const { dx, dz, rays } = probes[j]
      const s = ax * dx + az * dz
      let max = 0
      for (let k = 0; k < rays.length; k++) {
        const p = rays[k],
          u = x + p[0],
          v = z + p[1]
        if (u < 0 || v < 0 || u >= N || v >= N) break
        max = Math.max(max, (grid[u + v * N] - h - 0.27) * p[2])
      }
      if (j < count) {
        const p = Math.max(0, max - s)
        ambient += 1 / (1 + p * p)
      } else solar += Math.atan(max)
    }
    pack[at] = Math.round((255 * solar) / (1.5 * Math.PI))
    pack[at + 1] = Math.round((255 * ambient) / count)
    pack[at + 2] = Math.round(clamp((h + 16) / 512) * 255)
  }
  if (z % 256 === 0) console.log('Terrain rows', z)
}
await sharp(pack, { raw: { width: N, height: N, channels: 3 } })
  .webp({ quality: 94, smartSubsample: true, effort: 5 })
  .toFile('public/wild/relief.webp')
