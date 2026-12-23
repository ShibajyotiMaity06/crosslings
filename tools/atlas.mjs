// Bake a relief engraving from the same terrain samples that the visitor
// walks on. Keeping this off the rendering thread also makes the atlas open
// instantly on phones.
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
import { range as R } from '../shared/config.ts'
import { ground, paths, clamp, noise, smooth, mix } from '../src/wild/land.ts'
import { seedRandom } from '../shared/genes.ts'

const size = R.edge * 2,
  N = size,
  H = R.edge
const field = new Float32Array(N * N),
  rgb = Buffer.alloc(N * N * 3)
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) field[i + j * N] = ground(i - H, j - H)
const h = (x, y) => field[clamp(x, 0, N - 1) + N * clamp(y, 0, N - 1)]
const interpolate = (a, b, k) => a.map((n, i) => mix(n, b[i], k))
const contrast = (a, k) => a.map((v) => v * k)
// The same coastlines, roads and heights are used for navigation in each
// region. Warm paper, ink, foil, sediment and vegetation vary by habitat.
const tones = {
  Range: ['183043', '427e86', 'd8d596', '538168', 'a88659', 'fff0bf', '263733', 'c9ddb0'],
  Jungle: ['112f37', '198582', 'cadc7c', '237650', '999440', 'ffddb2', '124931', 'cbeb7e'],
  Snow: ['152745', '4082a5', 'd3f0f5', '7e9cb5', 'a2bede', 'f9fbff', '304464', 'fff8dc'],
  Desert: ['2b373e', '279588', 'e7b95f', 'c3723b', 'a44623', 'ffcd7e', '753018', 'f9d79a'],
  Ocean: ['072b53', '1aafa8', 'e7cf82', '38ab76', '5e8163', 'f2ebc8', '075e59', 'ebff9c'],
  Swamp: ['173d3c', '416857', 'b5b56b', '4d795a', '71825a', 'e3bd84', '273925', 'bdcd7a'],
  Mushroom: ['221f42', '4758a2', 'b29aca', '806491', '6b5880', 'edd2cb', '472f55', 'fdb1ab'],
  Volcano: ['321f35', 'b7381b', '953c23', '613736', '483242', 'b65938', '331629', 'febe53'],
  Sky: ['2d3b5b', '657ec3', 'dacfe0', '91b5af', 'bc9fbc', 'fff7db', '5a4878', 'ffd0cd'],
}
const rgbOf = (v) => v.match(/../g).map((n) => Number.parseInt(n, 16))
const destination = process.env.CHARTS || 'public/wild'
await mkdir(destination + '/charts', { recursive: true })
for (const [name, theme] of Object.entries(tones)) {
  const [seaFloor, reef, grass, canopy, cliffs, snow] = theme.map(rgbOf)
  const rand = seedRandom(5781)
  const ink = '#' + theme[6],
    lit = '#' + theme[7]
  const dry = name === 'Desert'
  const cold = name === 'Snow'
  const ember = name === 'Volcano'
  const tropical = name === 'Ocean' || name === 'Jungle'
  const magic = name === 'Sky' || name === 'Mushroom'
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
        const sea = interpolate(seaFloor, reef, Math.exp(z * 0.17))
        const ink = Math.pow(0.5 + 0.5 * Math.cos(z * 2.81), 9) * 0.29
        color = interpolate(sea, [186, 211, 169], (ink + 0.47 * Math.exp(z * 1.15)) * smooth(-13, -2, z))
        if (z > -1.17) color = interpolate(color, [246, 222, 163], 0.66)
        else if (z < -8)
          color = contrast(color, 1 + 0.052 * Math.sin(y * 0.15 + fibre) * Math.sin(x * 0.048 + 21))
      } else {
        const hill = z + fibre * 14
        const low = interpolate(grass, canopy, smooth(5, 58, hill))
        const stone = interpolate(cliffs, snow, smooth(141, 268, hill))
        const land = interpolate(low, stone, smooth(55, 175, hill + steep * 4.6))
        const edge = Math.abs(z / 14 - Math.round(z / 14)) * 14
        const line = 1 - smooth(0.1, 0.23 + Math.min(1.35, steep * 0.39), edge)
        const occlusion = 1 - clamp((h(x - 21, y - 21) - z) * 0.019, 0, 0.32)
        const hatch = 0.5 + 0.5 * Math.sin(0.88 * x - 0.37 * y + z * 0.183 + fibre * 0.23)
        const relief = (cold || magic ? 0.73 : 0.84) + 0.47 * light + 0.058 * noise(x * 0.079, y * 0.066)
        const shade =
          relief * (1 - line * 0.24) * occlusion * (1 - 0.19 * Math.pow(hatch, 6) * smooth(3, 12, steep))
        color = contrast(land, shade)
        if (ember)
          color = interpolate(
            color,
            [233, 96, 39],
            smooth(0.78, 0.95, noise(0.03 * x, y * 0.34)) * smooth(0.43, 0.57, hill * 0.008),
          )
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
  // Freely placed engravings identify the terrain when the map is viewed
  // at phone size. Leave the trail, camp and landmark numbers clear.
  const engraved = seedRandom(5139)
  const masts = (x, y, r, direction = 1) => {
    svg.push(
      '<g transform="translate(' +
        x +
        ' ' +
        y +
        ') scale(' +
        r * direction +
        ' ' +
        r +
        ')" opacity=".81" stroke="#e6ca8c" fill="#122433" stroke-width="3.1" stroke-linejoin="round">',
    )
    path('M-62 13 Q-23 29 58 8 L75 -5 L62 17 L43 29 L-41 29Z')
    path('M0 22V-83M-31 19V-58M32 11L29 -51')
    path('M0 -68 Q30 -48 31 -4 L-7 0 Q3 -29 0 -68M-5 -54 Q-10 -23 -10 5 L-41 9Z')
    path('M-33 -42 Q-35 -15 -49 8 L-66 4Z M35 -40 L63 1 L38 8Z M1 -80 Q-12 -92 -29 -75 Q-12 -76 1 -69Z')
    svg.push('<g fill="none" opacity=".8">')
    path('M-82 43 Q-51 31 -18 42 T48 41 T94 40 M-49 54Q-21 46 0 54 T53 54')
    svg.push('</g></g>')
  }
  masts(196, 1790, 1.08)
  masts(1834, 1512, 0.55, -1)
  for (let i = 0; i < 14; i++) {
    const x = 1634 + engraved() * 232,
      y = 1653 + engraved() * 174
    const q = 6 + engraved() * 13
    svg.push(
      '<g transform="translate(' +
        x +
        ' ' +
        y +
        ') scale(' +
        q +
        ')" fill="none" stroke="#f1d69e" stroke-width=".18" opacity=".72">',
    )
    path('M-1 -.4Q-.43 -.46 0 0Q.34 -.47 .81 -.26')
    svg.push('</g>')
  }
  // Group the small crowns into groves along the underlying height contours.
  const silhouette =
    cold || name === 'Range'
      ? 'M0 -34L-8 -19L-4 -20L-11 -11L-6 -12L-15 0L12 0L6 -12L11 -11L4 -20L8 -19Z'
      : tropical
        ? 'M0 1Q-8 -6 0 -19Q-13 -18 -17 -9Q-17 -25 -4 -22Q-9 -30 -14 -26Q-7 -35 1 -24Q13 -36 19 -28Q10 -30 6 -21Q17 -24 18 -12Q12 -20 4 -18Q-2 -5 3 1Z'
        : dry
          ? 'M-5 1L-5 -7Q-16 -7 -13 -19L-10 -19L-9 -12L-5 -12L-5 -21Q-4 -28 1 -24L1 -15L5 -15L6 -22L10 -22L10 -14Q9 -10 1 -10L2 0Z'
          : name === 'Mushroom'
            ? 'M-4 1L-3 -15Q-26 -15 -13 -23Q0 -39 15 -22Q23 -14 3 -14L5 0Z'
            : 'M-3 0L-3 -7Q-21 -8 -11 -20Q-11 -29 -2 -27Q10 -30 13 -19Q21 -6 3 -7L3 0Z'
  const mark =
    cold || name === 'Range'
      ? 'M0 -32L-4 -20L-1 -20L-7 -10L-2 -12L-11 -2L1 -2Z'
      : tropical
        ? 'M1 -22Q-9 -24 -14 -14Q-7 -20 2 -18Z'
        : dry
          ? 'M-4 0L-3 -21L-2 -22L-1 0Z'
          : 'M-10 -15Q-12 -27 2 -26Q-5 -25 -10 -15Z'
  const offset = (x, y, scale) =>
    '<g transform="translate(' +
    x +
    ' ' +
    y +
    ') scale(' +
    scale.toFixed(2) +
    ')" fill="' +
    ink +
    '" stroke="' +
    ink +
    '" stroke-width="1.68" stroke-linejoin="round">'
  const pass = (x, y) =>
    paths.every((p) => {
      const u = x - H - p.x,
        v = y - H - p.z,
        k = clamp((u * p.dx + v * p.dz) / p.sq)
      return (u - k * p.dx) ** 2 + (v - k * p.dz) ** 2 > 51 ** 2
    })
  const stamps = []
  for (let j = 0; j < 215; j++) {
    const cx = H + (engraved() - 0.5) * 1820,
      cy = H + (engraved() - 0.5) * 1820
    if (ember || (dry && engraved() < 0.48)) continue
    const number = 3 + engraved() * (tropical ? 16 : 9)
    for (let k = 0; k < number; k++) {
      const x = Math.floor(cx + engraved() * 95 - 48),
        y = Math.floor(cy + engraved() * 66 - 33)
      const high = h(x, y)
      if (high < 4 || high > 97 || !pass(x, y)) continue
      if (stamps.some((s) => (s[0] - x) ** 2 + (s[1] - y) ** 2 < 19 ** 2)) continue
      stamps.push([x, y, 0.58 + engraved() * 0.67])
    }
  }
  svg.push('<g opacity=".59">')
  for (const [x, y, scale] of stamps.sort((a, b) => a[1] - b[1])) {
    svg.push(offset(x, y, scale))
    path(silhouette)
    svg.push('<path fill="' + lit + '" stroke="none" d="' + mark + '"/></g>')
  }
  svg.push('</g>')
  // Snow-loaded ridges, flat mesas and the illuminated caldera have separate
  // ink profiles. Position each tooth near a sampled local maximum.
  const ridges = []
  for (let j = 0; j < 3450; j++) {
    const x = Math.floor(engraved() * N),
      y = Math.floor(engraved() * N)
    const z = h(x, y)
    if (z < 86 || !pass(x, y)) continue
    if (z < Math.max(h(x - 48, y), h(x + 48, y), h(x, y - 48), h(x, y + 48))) continue
    if (ridges.some((s) => (s[0] - x) ** 2 + (s[1] - y) ** 2 < 70 ** 2)) continue
    ridges.push([x, y, 0.66 + engraved() * 0.51])
  }
  for (const [x, y, scale] of ridges.sort((a, b) => a[1] - b[1])) {
    svg.push('<g opacity=".71">' + offset(x, y, scale))
    const profile = dry
      ? 'M-58 18L-36 -13L-27 -44L-11 -48L9 -46L28 -42L33 -8L54 17L18 10L2 1L-21 16Z'
      : ember
        ? 'M-61 20L-22 -21L-14 -34L13 -30L24 -13L58 16L16 3L0 11L-17 0Z'
        : 'M-66 16L-37 -15L-30 -12L-6 -55L7 -39L20 -18L28 -22L55 16L23 6L9 11L-17 1L-36 12Z'
    path(profile)
    const side = dry
      ? 'M-53 13L-34 -11L-24 -41L7 -43L-15 -35L-19 -8L-8 -3L-26 1Z'
      : ember
        ? 'M-56 18L-18 -23L-14 -31L10 -28L-3 -19L3 -10L-15 -16L-23 -6L-19 -4Z'
        : 'M-56 11L-36 -12L-29 -7L-6 -49L0 -31L-7 -35L-4 -19L-9 -23L-18 -3L-20 -12Z'
    svg.push('<path fill="' + (ember ? '#ffb049' : '#ffe5b3') + '" stroke="none" d="' + side + '"/>')
    svg.push('<g fill="none" stroke="' + lit + '" stroke-width="1.9" opacity=".74">')
    for (let n = 0; n < 6; n++) path('M' + (7 + 4 * n) + ' ' + (-16 + n * 3) + 'l9 12')
    svg.push('</g></g></g>')
  }

  for (const [stroke, width, opacity] of [
    ['#401f24', 14, 0.74],
    ['#fff1bf', 7, 1],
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
  await sharp(full)
    .resize(1280)
    .webp({ quality: 90, effort: 5 })
    .toFile(destination + (name === 'Range' ? '/atlas.webp' : '/charts/' + name.toLowerCase() + '.webp'))
  console.log(name, stamps.length, 'trees', ridges.length, 'ridges')
}
