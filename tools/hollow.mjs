// Carved spirit mask, overlapping vertebrae and the camp relic. Bake both
// colour and surface wear once so the game can animate the pieces at 30 Hz.
import sharp from 'sharp'
const ramp = (name, stops, x = 0, y = 1) =>
  '<linearGradient id="' +
  name +
  '" x1="0" y1="0" x2="' +
  x +
  '" y2="' +
  y +
  '">' +
  stops
    .split(' ')
    .map((c, i, all) => '<stop stop-color="#' + c + '" offset="' + i / (all.length - 1) + '"/>')
    .join('') +
  '</linearGradient>'
const colors = [
  ramp('shell', '081321 2e4160 536884 183755 18233c 040f23', 0.3, 1),
  ramp('edge', 'b5f8ef 638eb8 324569 0a2136 386a78 112644', 0.36, 1),
  ramp('gold', '9f612f f3d597 fff8c6 e7b963 7f4931 d4a45c fff2b0', 0.53, 0.86),
  ramp('antler', 'ffefb4 c79a58 383448 1c2437 473347', 0.1, 0.76),
  ramp('wing', 'e3fff4 74c9da 416598 203561 0e1f3b', 0.27, 0.81),
  ramp('moon', 'ffffe5 b0ffed 3dfcdd 149ac1 175376 061931', 0.68, 0.69),
  ramp('shadow', '050d20 111d31 1b203c 142842 091629', 0.1, 0.71),
  ramp('bone', 'ffffff eadabc c8b58d 514545 635247 dec898', 0.25, 0.87),
  '<radialGradient id="flare"><stop stop-color="#fffde6"/><stop offset=".28" stop-color="#28ffd9" stop-opacity=".89"/><stop offset="1" stop-color="#00c4c1" stop-opacity="0"/></radialGradient>',
  '<radialGradient id="cold"><stop stop-color="#fffdeb"/><stop offset=".19" stop-color="#8af7f2"/><stop offset=".63" stop-color="#236a79"/><stop offset="1" stop-color="#0b1c36"/></radialGradient>',
].join('')
const c = (v) => (v === 'none' || v[0] === '#' ? v : 'url(#' + v + ')')
const p = (d, f = 'none', s = 'none', w = 1, o = 1) =>
  '<path d="' +
  d +
  '" fill="' +
  c(f) +
  '" stroke="' +
  c(s) +
  '" stroke-width="' +
  w +
  '" opacity="' +
  o +
  '"/>'
const cir = (x, y, r, f, o = 1) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" opacity="' + o + '" fill="' + c(f) + '"/>'
const g = (tr, b) => '<g transform="' + tr + '">' + b + '</g>'
const symmetry = (b) => b + g('scale(-1 1)', b)
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const gem = (size = 1) =>
  g(
    'scale(' + size + ')',
    [
      p('M0-64 42-4 0 66-42-4Z', 'gold', '#120e16', 2.4),
      p('M0-55 34-4 0 54-34-4Z', 'shadow'),
      p('M0-46 28-4 0 40-28-4Z', 'moon'),
      p('M0-46 28-4 0 40 8-9Z', '#184873', 'none', 0, 0.7),
      p('M0-46-28-4-4-16 6-13Z', '#d2fff2'),
      p('M-28-4 0 40-5 7Z', '#3a91be'),
      p('M-28-4-5-15 8-9 28-4-6 7Z', '#b1fffc', 'none', 1, 0.44),
      cir(-6, -11, 23, 'flare', 0.8),
      p('M-9-5-5-24-3-5 11-3-3 0-5 23-8 0-22-3Z', '#fffef4'),
    ].join(''),
  )
function blade(n) {
  const vig = repeat(8, (i) =>
    p(
      'M' + (5 + 1.6 * i) + ' ' + (-18 - 15 * i) + 'q6 -31 ' + (-1.5 * i - 8) + ' -65',
      'none',
      '#a1edee',
      0.9,
      0.37,
    ),
  )
  return (
    p('M0 11Q-37-24-19-74T4-193Q46-113 28-40L10-9Z', 'shadow', '#101a28', 4) +
    p('M0 8Q-24-26-15-88Q7-138 4-191Q40-90 20-51Z', n % 3 === 0 ? 'edge' : 'wing', '#94ced1', 1.8) +
    p('M0 8Q9-98 4-191Q-4-100-16-81Z', '#0a1c36', 'none', 1, 0.68) +
    vig +
    p('M2-8Q-8-59 0-101L4-181', 'none', 'gold', 2.3, 0.92) +
    p('M-2-36 11-80 0-112-7-81Z', 'shadow', 'gold', 1.8) +
    p('M0-49 6-80 0-96-3-81Z', n % 3 === 1 ? 'moon' : 'gold')
  )
}
const mane = symmetry(
  repeat(15, (i) =>
    g(
      'translate(' +
        [106 + 47 * Math.sin(i * 0.37), i * 19 - 119] +
        ') rotate(' +
        (i * 9 + 29) +
        ') scale(' +
        (1.02 + 0.283 * Math.cos(i * 0.86)) +
        ')',
      blade(i),
    ),
  ),
)
const horns = symmetry(
  p(
    'M120-90Q124-149 223-202Q279-224 328-356Q326-281 291-232Q332-247 398-316Q382-257 321-223L281-197Q314-202 347-191Q295-183 251-167Q178-126 173-84Z',
    'antler',
    'gold',
    4,
  ) +
    p(
      'M122-135Q225-197 242-242T214-384Q248-359 259-286Q279-321 264-420Q294-386 281-314Q278-277 247-215L191-147Z',
      'antler',
      'gold',
      3.2,
    ) +
    p(
      'M146-127C220-205 262-152 373-285M135-115Q174-170 219-188Q282-226 311-290M215-195Q266-230 247-299',
      'none',
      '#fcd9a3',
      2.5,
      0.86,
    ) +
    repeat(7, (i) =>
      g(
        'translate(' + (168 + i * 7) + ',' + (-135 - i * 6) + ') rotate(-37)',
        p('M-3-21Q6 0-4 25L0 23Q15-3 1-24Z', 'gold'),
      ),
    ) +
    p('M184-134Q249-97 327-219M194-150Q292-66 358-252', 'none', 'gold', 2.2) +
    p('M318-200V-71M336-239V-126', 'none', 'gold', 1.5) +
    g('translate(318 -51)', gem(0.45)) +
    g('translate(336 -119)', gem(0.3)),
)
const eye =
  p('M22 30Q45-8 140-55Q152 26 69 72L26 76Z', '#040b19', '#0a1219', 6) +
  p('M33 41L116-13Q113 29 49 51Z', '#00c2ce', '#55fff5', 4) +
  cir(74, 22, 90, 'flare', 0.56) +
  p('M58 24L105-4 72 33 42 39Z', '#ebfff1') +
  p('M64 16 76 4 76 27 65 40Z', '#0a1a2b') +
  cir(79, 12, 5, '#ffffff') +
  p('M32 65Q105 51 134-8Q115 44 78 67L45 71Z', 'edge', 'gold', 2)
const armour = symmetry(
  p('M0-240C79-216 99-130 172-135Q217-100 196 13L142 125L59 193L0 236Z', 'shell', '#0c1426', 4) +
    eye +
    p(
      'M0-234Q83-206 107-115Q190-132 237-181Q225-67 145-17L96 5L18 48Q0 21 0-14Z',
      'shell',
      'gold',
      3.2,
    ) +
    p('M13 33Q23-39 199-112Q171-72 141-45Q138-66 133-61L127-37Z', 'edge', 'gold', 2.4) +
    p('M20-23Q73-103 124-105Q96-99 75-73ZM68-45Q157-104 169-101Q125-76 39-18Z', 'gold') +
    p('M89-109Q167-104 218-147Q180-95 137-95Z', 'wing') +
    p(
      'M141-14Q213-49 218-87Q230-40 203-2Q248-21 279-68Q240 44 121 94L63 111L80 69Z',
      'edge',
      'gold',
      3,
    ) +
    p('M130 39Q158 23 187-22Q155 41 109 73L88 77Z', 'gold') +
    p('M73 85Q223 60 249 17Q197 96 110 122L68 161L42 147Z', 'shell', 'gold', 3.5) +
    p('M48 96Q98 117 109 144L87 210L70 156L21 158Z', 'bone', 'gold', 3) +
    p('M62 167Q93 170 119 145Q57 229 53 207Z', 'antler', 'gold', 3) +
    p('M25 146Q108 34 191 107T351 99Q337 166 231 136', 'none', 'gold', 3.45) +
    p('M64 107C113 57 226 200 341 124', 'none', '#fffbe5', 1.9) +
    repeat(11, (i) => cir(121 + i * 8, 114 - 3.8 * i, 2.15, 'gold')),
)
const mask = [
  mane,
  horns,
  armour,
  p(
    'M0-312 78-128 22-11 28 72 65 136 38 164 0 197-38 164-65 136-28 72-22-11-78-128Z',
    'shell',
    'gold',
    3,
  ),
  symmetry(
    p('M0-314Q34-247 94-221L70-176L46-244L0-126Z', 'edge', 'gold', 2.7) +
      p('M0-229 12-110 0 18 40-58 58-138Z', 'gold') +
      p('M3 0Q36 28 9 87L45 122 6 103Z', 'edge', 'gold', 2) +
      p('M12 99Q34 101 45 116L40 136L11 110Z', 'bone') +
      p('M1 188L62 164 45 230 21 193 0 282Z', 'wing', 'gold', 1.3),
  ),
  g('translate(0 -123)', gem(1.02)),
  cir(0, -121, 88, 'flare', 0.34),
  p('M0 180Q-89 128-33 125Q0 116 33 125Q89 128 0 180Z', 'shadow', 'gold', 3),
  symmetry(p('M4 163Q9 130 44 136L22 142Z', 'gold')),
  p('M-62 176Q0 211 62 176Q20 211 0 220Q-20 211-62 176Z', 'gold'),
  g('translate(0 237)', gem(0.57)),
].join('')
const plate = [
  symmetry(
    p('M-3 95Q130 74 189-115L112-108L1-143Z', 'antler', 'gold', 3) +
      repeat(5, (i) =>
        g(
          'translate(' +
            (51 + i * 21) +
            ',-16) rotate(' +
            (13 + i * 9) +
            ') scale(' +
            (1 - i * 0.027) +
            ')',
          blade(i),
        ),
      ),
  ),
  p('M-124 71Q-165-6-61-112L0-129 61-112Q165-6 124 71L0 122Z', 'shell', 'gold', 3.4),
  symmetry(
    repeat(4, (i) =>
      g('translate(' + (114 - i * 23) + ',' + (37 - i * 17) + ') rotate(153) scale(.66)', blade(i + 2)),
    ),
  ),
  p('M0-117 53-29 12 91 0 108-12 91-53-29Z', 'edge', 'gold', 3.5),
  gem(0.8),
].join('')
const stone = [
  cir(0, 0, 166, 'cold'),
  repeat(16, (i) => g('rotate(' + i * 22.5 + ') translate(0 -144) scale(.41)', blade(i))),
  p('M0-156Q55-60 142 0Q55 60 0 156Q-55 60-142 0Q-55-60 0-156Z', 'shadow', 'gold', 6),
  gem(2),
  cir(0, 0, 99, 'flare', 0.23),
  symmetry(p('M63-73Q128 87 0 183Q53 110 63-73Z', 'gold')),
].join('')
for (const [key, body, width, view] of [
  ['hollow', mask, 1024, '-456 -453 912 882'],
  ['scale', plate, 492, '-362 -256 724 455'],
  ['moonstone', stone, 312, '-238 -238 476 476'],
]) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
    view +
    '" width="' +
    width * 2 +
    '" height="' +
    Math.round((width * 2 * view.split(' ')[3]) / view.split(' ')[2]) +
    '" stroke-linejoin="round" stroke-linecap="round"><defs>' +
    colors +
    '</defs>' +
    body +
    '</svg>'
  const { data, info } = await sharp(Buffer.from(svg))
    .resize(width)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  let seed = 532118
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue
    const x = (i / 4) % info.width,
      y = Math.floor(i / 4 / info.width)
    const light =
      4.2 * Math.sin(y * 0.71 + Math.sin(x * 0.14) * 3) +
      3 * Math.sin(x * 0.39 - y * 0.85) +
      2 * Math.cos(0.33 * y)
    const grain = light + (rnd() - 0.39) * 19
    for (let c = 0; c < 3; c++) data[i + c] = Math.min(255, Math.max(0, data[i + c] + grain))
  }
  await sharp(data, { raw: info })
    .webp({ quality: 92, effort: 5 })
    .toFile('public/art/' + key + '.webp')
}
