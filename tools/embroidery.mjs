// Original woven compass and cloud brocade. Render the thread pattern before
// adding the diagonal twill and use the embroidery height for fine normals.
import { weave } from './brocade.mjs'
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
await weave(ink, 'brocade')
