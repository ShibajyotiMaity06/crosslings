// Bake a relief engraving from the same terrain samples that the visitor
// walks on. Keeping this off the rendering thread also makes the atlas open
// instantly on phones.
import sharp from 'sharp'
import { range as R } from '../shared/config.ts'
import { ground, paths, clamp, noise, smooth, mix } from '../src/wild/land.ts'
import { seedRandom } from '../shared/genes.ts'

const size = R.edge * 2,
  N = size,
  H = R.edge
const field = new Float32Array(N * N),
  rgb = Buffer.alloc(N * N * 3)
const rand = seedRandom(5781)
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) field[i + j * N] = ground(i - H, j - H)
const h = (x, y) => field[clamp(x, 0, N - 1) + N * clamp(y, 0, N - 1)]
const interpolate = (a, b, k) => a.map((n, i) => mix(n, b[i], k))
const contrast = (a, k) => a.map((v) => v * k)
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    const i = x + y * N,
      z = field[i]
    const fibre = noise(x * 0.036, y * 0.013) + 0.44 * noise(x * 0.014 + 38, y * 0.074 + 11)
    const grain = (rand() - 0.5) * 12 + fibre * 6
    const fade = 1 - Math.max(0, Math.hypot(x / H - 1, y / H - 1) - 0.45) * 0.17
    const dx = h(x + 2, y) - h(x - 2, y),
      dy = h(x, y + 2) - h(x, y - 2)
    const steep = Math.hypot(dx, dy)
    const light = (dx * 0.53 + dy * 0.58 + 4 * 0.62) / Math.hypot(dx, dy, 4)
    let color
    if (z <= 0) {
      const sea = interpolate([28, 56, 65], [78, 142, 139], Math.exp(z * 0.17))
      const ink = Math.pow(0.5 + 0.5 * Math.cos(z * 2.81), 9) * 0.29
      color = interpolate(sea, [186, 211, 169], (ink + 0.47 * Math.exp(z * 1.15)) * smooth(-13, -2, z))
      if (z > -1.17) color = interpolate(color, [246, 222, 163], 0.66)
      else if (z < -8)
        color = contrast(color, 1 + 0.052 * Math.sin(y * 0.15 + fibre) * Math.sin(x * 0.048 + 21))
    } else {
      const hill = z + fibre * 14
      const low = interpolate([191, 199, 148], [82, 126, 99], smooth(5, 58, hill))
      const stone = interpolate([179, 151, 102], [250, 236, 192], smooth(141, 268, hill))
      const land = interpolate(low, stone, smooth(55, 175, hill + steep * 4.6))
      const edge = Math.abs(z / 14 - Math.round(z / 14)) * 14
      const line = 1 - smooth(0.1, 0.23 + Math.min(1.35, steep * 0.39), edge)
      const occlusion = 1 - clamp((h(x - 21, y - 21) - z) * 0.019, 0, 0.32)
      const hatch = 0.5 + 0.5 * Math.sin(0.88 * x - 0.37 * y + z * 0.183 + fibre * 0.23)
      const relief = 0.88 + 0.41 * light + 0.058 * noise(x * 0.079, y * 0.066)
      const shade =
        relief * (1 - line * 0.24) * occlusion * (1 - 0.19 * Math.pow(hatch, 6) * smooth(3, 12, steep))
      color = contrast(land, shade)
      if (z < 2.3) color = interpolate(color, [214, 187, 125], 0.58)
    }
    for (let j = 0; j < 3; j++) rgb[i * 3 + j] = clamp((color[j] + grain) * fade, 0, 255)
  }
}
const svg = []
const path = (d) => svg.push('<path d="' + d + '"/>')
svg.push('<g fill="none" stroke="#ffe2b0" stroke-width="2" opacity=".15">')
for (let i = 128; i < N; i += 128) path(`M${i} 32V${N - 32}M32 ${i}H${N - 32}`)
svg.push('</g>')
for (const [stroke, width, opacity] of [
  ['#582f24', 11, 0.51],
  ['#ffe6ad', 6, 0.93],
]) {
  svg.push(
    `<g stroke="${stroke}" stroke-width="${width}" opacity="${opacity}" fill="none" stroke-linecap="round" stroke-dasharray="15,17">`,
  )
  for (const { x, z, dx, dz } of paths) path(`M${H + x} ${H + z}l${dx} ${dz}`)
  svg.push('</g>')
}
svg.push('<g fill="none" stroke="#f8d598">')
for (const margin of [19, 35])
  svg.push(
    `<rect x="${margin}" y="${margin}" width="${N - margin * 2}" height="${N - margin * 2}" stroke-width="${margin === 19 ? 5 : 2}"/>`,
  )
svg.push('<g stroke-width="3">')
for (let i = 64; i < N; i += 32) {
  const L = i % 128 ? 10 : 23
  path(`M${i} 20v${L}M${i} ${N - 20}v-${L}M20 ${i}h${L}M${N - 20} ${i}h-${L}`)
}
svg.push('</g></g>')
svg.push(`<g transform="translate(${N - 228},234)" stroke="#eac98e" fill="none">`)
for (const r of [75, 84, 103]) svg.push(`<circle r="${r}" stroke-width="${r === 84 ? 4 : 1.7}"/>`)
for (let i = 0; i < 32; i++) {
  svg.push(`<g transform="rotate(${i * 11.25})" stroke-width="2.1">`)
  path('M0 -85V-98')
  if (i % 4 === 0) {
    const y = i % 8 ? -79 : -126
    svg.push(
      `<path fill="#fae6b3" d="M0 ${y}L-18 -17L0 0Z"/><path fill="#814731" d="M0 ${y}L18 -17L0 0Z"/>`,
    )
  }
  svg.push('</g>')
}
svg.push(
  '<path d="M-13 -143v-36l26 36v-36" stroke-width="5" stroke-linejoin="round"/><circle r="8" fill="#ffdaa2"/></g>',
)
const markup = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${N} ${N}" width="${N}" height="${N}">${svg.join('')}</svg>`,
)
const full = await sharp(rgb, { raw: { width: N, height: N, channels: 3 } })
  .composite([{ input: markup }])
  .png()
  .toBuffer()
await sharp(full).resize(1280).webp({ quality: 90, effort: 5 }).toFile('public/wild/atlas.webp')
