// Original woven compass and cloud brocade. Render the thread pattern before
// adding the diagonal twill and use the embroidery height for fine normals.
import sharp from 'sharp'
const w = 1024,
  h = 256
let ink = ''
function brush(d, stroke, width = 2, fill = 'none', extra = '') {
  ink +=
    '<path d="' +
    d +
    '" stroke="' +
    stroke +
    '" fill="' +
    fill +
    '" stroke-width="' +
    width +
    '" ' +
    extra +
    '/>'
}
function rose(x, y, r, bold) {
  ink += `<g transform="translate(${x} ${y}) scale(${r / 96})">`
  if (bold) {
    ink += '<circle r="56" fill="#0c485f" stroke="#f3ae52" stroke-width="4"/>'
    ink += '<circle r="46" fill="none" stroke="#fbe9b7" stroke-width="2" stroke-dasharray="3 7"/>'
  }
  for (let i = 0; i < 8; i++) {
    ink += `<g transform="rotate(${i * 45}) scale(1 ${i % 2 ? 0.68 : 1})">`
    brush('M -16 -15 Q -4 -31 0 -97 Q 6 -35 16 -15 L 0 0 Z', '#8c5427', 1, '#fab455')
    brush('M 0 -95 L 0 -2 L -16 -15 Q -6 -38 0 -95 Z', '#fff3bd', 1, '#ffefb3')
    ink += '</g>'
  }
  ink +=
    '<circle r="15" fill="#8b532a" stroke="#fbf2be" stroke-width="4"/><circle r="9" fill="#83f0e6"/>'
  ink += '</g>'
}
ink += '<rect width="1024" height="256" fill="#0f616b"/>'
for (let i = 0; i <= 4; i++) {
  const x = i * 256
  for (const sy of [-1, 1]) {
    ink += `<g transform="translate(${x} 128) scale(1 ${sy})">`
    brush(
      'M-4 53 C89 215 193 -18 110 11 C62 29 121 86 95 63 M252 53 C198 176 88 49 174 14 Q213 6 210 53 Q189 87 176 52 Q173 36 195 40',
      '#3f9490',
      4,
    )
    brush(
      'M-17 59 Q24 29 60 53 C77 63 63 79 57 78 Q44 76 52 70 M192 68 C244 104 209 33 235 29',
      '#259095',
      3,
    )
    ink += '</g>'
  }
}
for (const sy of [1, -1]) {
  ink += `<g transform="translate(0 ${sy === 1 ? 0 : 256}) scale(1 ${sy})">`
  brush('M0 16 H1024', '#14374d', 32)
  brush('M0 7 H1024', '#ffc561', 9)
  brush('M0 5 H1024', '#ffedbd', 2)
  brush('M0 26 H1024', '#ffc561', 3)
  brush('M0 32 H1024', '#80d3c5', 2)
  brush('M0 18 H1024', '#ffe8a3', 4, 'none', 'stroke-dasharray="4 12"')
  for (let i = 0; i < 16; i++) {
    ink += `<g transform="translate(${64 * i} 33)">`
    brush('M0 0 Q17 5 32 26 Q42 8 64 0 Q42 3 32 11 Q19 1 0 0 Z', '#4ebebb', 1, '#329792')
    ink += '</g>'
  }
  ink += '</g>'
}
for (const x of [256, 768]) {
  rose(x, 128, 93, true)
  for (const sign of [1, -1]) {
    ink += `<g transform="translate(${x} 128) scale(${sign} 1)">`
    brush(
      'M45 -18 C110 -14 126 -89 181 -50 C212 -28 169 7 157 -23 Q155 -41 174 -33 M60 27 C116 29 133 86 184 60 Q213 37 182 16 C146 2 147 42 168 35',
      '#eaa34f',
      5,
    )
    brush(
      'M45 -16 C110 -12 126 -87 181 -48 C211 -28 168 5 157 -23 M60 29 C116 31 133 88 184 62',
      '#fff1b8',
      2,
    )
    brush('M88 0 L141 -10 L157 0 L141 10 Z', '#fecc65', 3, '#ffe69b')
    brush(
      'M128 -42 Q117 -70 67 -73 Q94 -54 128 -42 M128 45 Q113 73 71 72 Q103 56 128 45',
      '#70d5b0',
      2,
      '#71be99',
    )
    ink += '</g>'
  }
}
for (const x of [0, 512, 1024]) rose(x, 128, 54, false)
const svg = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 1024 256" stroke-linecap="round" stroke-linejoin="round">${ink}</svg>`,
)
const pixels = await sharp(svg).resize(w, h).removeAlpha().raw().toBuffer()
const info = Buffer.alloc(w * h * 3)
const relief = new Float32Array(w * h)
let state = 38528
const rnd = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296 - 0.5
for (let y = 0; y < h; y++)
  for (let x = 0; x < w; x++) {
    const i = y * w + x
    const gold = Math.min(1, Math.max((pixels[3 * i] - 102) / 112, 0))
    const slope = Math.sin(x * Math.PI * 0.627 + y * Math.PI * 0.51 + Math.sin(x * 0.143) * 0.18)
    const a = Math.sin(x * 1.61 - y * 1.2 + 0.21 * slope)
    const ridge = slope * 0.32 + a * 0.53 + 0.82 * rnd()
    relief[i] = gold * 0.74 + ridge * (0.08 + 0.19 * gold)
    const sheen = 0.95 + 0.13 * ridge + 0.032 * Math.sin(x * 0.149) + 0.013 * Math.cos(y * 0.51)
    for (let k = 0; k < 3; k++) pixels[3 * i + k] = Math.min(255, Math.max(0, pixels[3 * i + k] * sheen))
    info[i * 3 + 2] = (1 - gold) * 106 + 79 + 23 * ridge
  }
const z = (x, y) => relief[((x + w) % w) + ((y + h) % h) * w]
for (let y = 0; y < h; y++)
  for (let x = 0; x < w; x++) {
    const i = 3 * (y * w + x)
    info[i] = 128 + (z(x - 1, y) - z(x + 1, y)) * 85
    info[i + 1] = 128 + (z(x, y + 1) - z(x, y - 1)) * 85
  }
for (const [buf, id] of [
  [pixels, ''],
  [info, '-nr'],
]) {
  await sharp(buf, { raw: { width: w, height: h, channels: 3 } })
    .webp({ quality: 91, effort: 6 })
    .toFile('public/wild/brocade' + id + '.webp')
}
