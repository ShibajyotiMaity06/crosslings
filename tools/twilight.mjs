// Layered landscape for the short interval before WebGL or Pixi can draw.
// Run with node --import tsx tools/twilight.mjs.
import sharp from 'sharp'
import { seedRandom } from '../shared/genes.ts'
import { fbm, noise, clamp, mix, smooth } from '../src/wild/land.ts'

const rand = seedRandom(10403)
const w = 2210,
  h = 1410
const image = Buffer.alloc(w * h * 3)
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t))
const color = (n) => [n >> 16, (n >> 8) & 255, n & 255]
const top = color(0x06101d),
  light = color(0x327789),
  dawn = color(0xedbd7e)
const row = new Float32Array(w)
for (let y = 0; y < h; y++) {
  const f = y / h
  const sky = blend(top, light, smooth(0.08, 0.77, f))
  for (let x = 0; x < w; x++) {
    const u = x / w
    const cloud = fbm(4 * u, 13 * f, 5)
    const body = fbm(4 * u + cloud * 0.17, 18 * f + cloud * 0.91, 4)
    const star = rand() < 0.0006 ? rand() * 173 * (1 - smooth(0.1, 0.57, f)) : 0
    const glow = Math.exp(-3.9 * (u - 0.58) ** 2 - 19 * (f - 0.64) ** 2)
    const drift = cloud * 12 + body * 19 + rand() * 3 + (star > 0 ? star : 0)
    const at = (y * w + x) * 3
    for (let c = 0; c < 3; c++)
      image[at + c] = clamp(mix(sky[c], dawn[c], glow * 0.8) + drift * (0.5 + f), 0, 255)
  }
}
const ranges = [
  [0x4c6874, 0.561, 0.252, 0.032, 0],
  [0x324f5b, 0.629, 0.291, 0.099, 0.009],
  [0x244552, 0.668, 0.131, 0.081, 0.023],
  [0x173442, 0.721, 0.243, 0.086, 0.039],
  [0x0e2731, 0.78, 0.148, 0.107, 0.059],
  [0x091a25, 0.854, 0.254, 0.08, 0.152],
  [0x08151c, 0.948, 0.132, 0.114, 0.191],
]
for (const [layer, [hex, offset, edge, ripple, cover]] of ranges.entries()) {
  const shade = color(hex)
  for (let x = 0; x < w; x++) {
    const u = x / w
    const ridges = fbm(8 * u + layer * 19, layer + 1, 8)
    const dist = Math.abs(u - 0.54 - Math.sin(0.5 * layer) * 0.13)
    const altitude =
      offset +
      (0.137 * Math.sin(6.3 * u + layer * 3) - Math.abs(ridges)) * ripple * 1.91 -
      edge * dist * dist * 4
    row[x] = clamp(altitude) * h
  }
  const canopy = row.slice()
  for (let j = 0; j < cover * h && cover > 0; j += 0.052) {
    const at = Math.floor(w * rand())
    const height = cover * h * (0.113 + rand() ** 2.19)
    const radius = height * (0.112 + rand() * 0.087)
    const bow = height * 0.083 * (rand() - 0.5)
    const base = row[at] + 2
    for (let dy = 0; dy < height; dy++) {
      const k = dy / height,
        cx = at + bow * (1 - k)
      const stem =
        radius * Math.pow(k, 0.684) * (0.54 + rand() * 0.63) * (0.81 + 0.19 * Math.sin(43 * k))
      for (let side = -1; side <= 1; side += 2) {
        const reach = stem * (0.54 + 0.46 * rand())
        for (let i = 0; i <= reach; i++) {
          const x = Math.floor(cx + i * side)
          if (x < 0 || x >= w) continue
          const y = base - height + dy + i * 0.537 + rand() * 1.619
          if (y < canopy[x]) canopy[x] = y
        }
      }
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = Math.max(0, Math.floor(canopy[x])); y < h; y++) {
      const u = x / w,
        f = y / h
      const depth = Math.max(0, (y - row[x]) / h)
      const veil = smooth(0.0, 0.13, depth) * (1 - layer * 0.096)
      const a = noise(u * 17 + layer, 37 * f + u * 3)
      const fog = (1.37 + a * 0.64) * veil * (layer < 5 ? 23 : 7)
      const grain = rand() * 3.4 + a * (6.4 - layer)
      const at = (y * w + x) * 3
      for (let c = 0; c < 3; c++) image[at + c] = clamp(shade[c] + fog + grain, 0, 255)
    }
  }
}
await sharp(image, { raw: { width: w, height: h, channels: 3 } })
  .resize(1700)
  .webp({ quality: 83 })
  .toFile('public/art/twilight.webp')
