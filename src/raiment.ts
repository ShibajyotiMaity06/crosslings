import { seedRandom } from '../shared/genes'
import type { Biome } from '../shared/config'
import { canvas, TAU, type Ctx, oval, glow, line, gradient, radial } from './paint'
import { place, type Patch } from './fur'

// Separate cutouts keep leaves, jewels and silk sharp under rotation. Their
// dimensions are in rig units and independent of the size of the portrait.
const swatches = new Map<string, Patch>()
function cutout(name: string, w: number, h: number, paint: (c: Ctx) => void) {
  const prior = swatches.get(name)
  if (prior) return prior
  const c = canvas(w * 3, h * 3)
  c.scale(3, 3)
  c.translate(w / 2, h / 2)
  c.lineCap = c.lineJoin = 'round'
  paint(c)
  const patch = { img: c.canvas, w, h }
  swatches.set(name, patch)
  return patch
}
type Ink = string | CanvasGradient
function fill(c: Ctx, d: string, ink: Ink, edge?: Ink, width = 0.65) {
  const p = new Path2D(d)
  c.fillStyle = ink
  c.fill(p)
  if (edge) {
    c.lineWidth = width
    c.strokeStyle = edge
    c.stroke(p)
  }
  return p
}
function local(c: Ctx, x: number, y: number, angle: number, size: number, fn: (c: Ctx) => void) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, size)
  fn(c)
  c.restore()
}
function gold(c: Ctx, n: number) {
  return gradient(c, -n, -n, n, n, '#c17b39', '#fff1a5', '#d4934e', '#6e341b', '#ffdb83')
}
function pearl(c: Ctx, x: number, y: number, r: number, jade = false) {
  oval(c, x, y + 0.67, r * 1.2, r * 1.23, '#2813296f')
  oval(
    c,
    x,
    y,
    r * 1.15,
    r * 1.15,
    gradient(c, x - r, y - r, x + r, y + r, '#ffec98', '#9a4b23', '#f7c678'),
  )
  oval(
    c,
    x,
    y,
    r,
    r,
    jade
      ? radial(c, x + r * 0.3, y + r * 0.67, r * 1.52, '#c7ffeb', '#10c8b8', '#024554', '#121829')
      : radial(c, x - r * 0.48, y - r * 0.45, r * 1.51, '#ffffff', '#fff2d8', '#957897', '#bcdcfa'),
  )
  oval(c, x - r * 0.43, y - r * 0.52, r * 0.4, r * 0.24, '#ffffe5', -0.48)
}
function leaf(c: Ctx) {
  const d = fill(
    c,
    'M0 2 Q-3 -3 -5 -5 C-12 -12 -4 -18 1 -24 C2 -19 10 -14 6 -7 Q6 -4 0 2',
    gradient(c, -4, -22, 4, 1, '#ffec80', '#7dbe4a', '#087b65', '#173842'),
    '#28452e98',
  )
  c.save()
  c.clip(d)
  fill(c, 'M1 -24 C0 -16 2 -8 0 2 L-12 0 L-12 -24Z', '#f1f5963e')
  line(c, 1, '#efffc59c', [0, 3, 1, -10, 0.2, -16, 1, -23])
  for (let k = 0; k < 5; k++) {
    for (const s of [-1, 1])
      line(c, 0.46, '#def6af99', [0.3, -k * 3 - 3, 4 * s, -k * 3 - 6, 7 * s, -k * 3 - 9])
  }
  c.restore()
}
function lotus(c: Ctx, ice = false) {
  for (let layer = 0; layer < 2; layer++) {
    for (let i = -2 + layer; i <= 2 - layer; i++) {
      local(c, 0, 1 + layer, i * (0.66 + layer * 0.14), 1 - 0.26 * layer - Math.abs(i) * 0.1, (c) => {
        const pale = layer === 1
        const tone = ice
          ? gradient(c, -6, -18, 2, 1, '#ffffff', '#fffdd9', pale ? '#ebcda0' : '#8aaab1')
          : gradient(c, -4, -18, 2, 1, '#ffefd0', pale ? '#ff9272' : '#fd617d', '#a01e4e')
        fill(c, 'M0 1 C-9 -4 -5 -12 0 -18 C5 -11 8 -5 0 1', tone, '#ffeabcb0')
        line(c, 0.6, '#fff7c48e', [0, 0, -1, -9, 0, -16])
      })
    }
  }
  for (let i = -2; i <= 2; i++) {
    line(c, 0.68, '#f3a636', [0, 1, i * 1.9, -4 + Math.abs(i)])
    oval(c, i * 1.9, -4 + Math.abs(i), 0.82, 1.16, '#fff6a2')
  }
  pearl(c, 0, 0.4, 2.3)
}
function plume(c: Ctx) {
  const p = fill(
    c,
    'M-1 1 C-10 -3 -4 -17 0 -33 C1 -24 6 -20 5 -15 L2 -11 L5 -13 Q7 -6 -1 1',
    gradient(c, -5, -19, 5, -14, '#517e9d', '#afdbeb', '#fff8da', '#faffe4', '#9bbccb'),
    '#7794b799',
    0.5,
  )
  c.save()
  c.clip(p)
  for (let i = 0; i < 14; i++) {
    const y = -i * 1.91 - 1
    line(c, 0.52, '#527c965c', [0, y, -3, y - 2, -7, y - 7])
    line(c, 0.41, '#54609166', [0, y, 3, y - 3, 7, y - 9])
  }
  line(c, 0.64, '#fffdeb', [0, 0, -1, -13, 0, -32])
  c.restore()
}
function native(c: Ctx, b: Biome) {
  c.translate(0, 6)
  glow(c, 0, 1, 20, 10, '#351c2391')
  switch (b) {
    case 'Jungle':
      local(c, 0, 0, -0.81, 0.98, leaf)
      local(c, 0, 0, 0.7, 1, leaf)
      local(c, 0, 0, -0.15, 0.83, leaf)
      for (let j = 0; j < 2; j++) pearl(c, j * 4 - 2, -j * 3, 2.7, !j)
      break
    case 'Snow':
      for (let i = 0; i < 6; i++)
        local(c, 0, -4, (i * TAU) / 6, 1, (c) => {
          fill(
            c,
            'M0 0 L-2 -6 L-6 -10 L-5 -12 L-1.5 -9 L-2 -13 L0 -18 L2 -13 L1.5 -9 L5 -12 L6 -10 L2 -6 Z',
            gradient(c, -3, -15, 2, -3, '#fff9d5', '#bfeeff', '#3e91dc'),
            '#364a7777',
          )
          fill(c, 'M0 -18 L2 -13 L1.5 -9 L5 -12 L2 -6 L0 0Z', '#ffffff9a')
        })
      pearl(c, 0, -4, 4.2, true)
      break
    case 'Ocean':
      for (let j = -4; j <= 4; j++)
        local(c, 0, 0.3, j * 0.307, 1 - 0.05 * Math.abs(j), (c) => {
          fill(
            c,
            'M-1 0 Q-3 -10 -4 -17 Q-.5 -24 3.5 -18 L1 2Z',
            gradient(c, -4, 0, 4, -1, '#a74f3c', '#ee9276', '#fff7cb', '#df795b'),
            '#edb88c',
          )
          line(c, 0.6, '#f5986e', [0, -1, 1, -12, 0, -18])
        })
      pearl(c, 0, -2, 5.9)
      break
    case 'Desert':
      c.translate(0, -5)
      for (let i = 0; i < 14; i++)
        local(c, 0, 0, (i * TAU) / 14, i % 2 ? 0.78 : 1, (c) => {
          fill(
            c,
            'M0 1 Q-7 -9 1 -19 C-1 -12 11 -8 0 1',
            gradient(c, 0, -19, 0, -3, '#fff9a6', '#ffb63d', '#bc510d'),
            '#b7512d',
          )
          line(c, 0.72, '#ffefaa', [0, -4, 0.5, -11, 0, -13])
        })
      pearl(c, 0, 0, 6, true)
      break
    case 'Volcano':
      glow(c, 0, -8, 18, 19, '#ffa33899')
      fill(
        c,
        'M-1 5 Q-18 0 -12 -13 L-8 -8 Q-10 -18 -2 -26 Q-1 -17 6 -15 L9 -19 Q21 -1 -1 5',
        gradient(c, 0, -24, 0, 3, '#a62b26', '#fc4423', '#ffbe31', '#fff9a1'),
        '#ffdb83',
      )
      fill(
        c,
        'M-1 4 Q-9 -1 -3 -15 Q-2 -9 4 -8 L6 -10 Q9 -2 -1 4',
        gradient(c, 0, -15, 0, 3, '#ffaf03', '#fffabc'),
      )
      fill(c, 'M-13 -3 L-5 1 L-2 -2 L3 1 L12 -3 L7 3 L0 6 L-7 3Z', gold(c, 9), '#5e2926')
      break
    case 'Mushroom': {
      const parasol = (c: Ctx) => {
        fill(
          c,
          'M-5 2 Q0 -3 -2 -12 L3 -11 Q3 -4 6 2 Q0 6 -5 2Z',
          gradient(c, -3, -9, 5, -2, '#934853', '#fff3b3', '#fffae4', '#953e57'),
        )
        oval(c, 0, -9, 13, 3.8, radial(c, 0, -9, 12, '#661b43', '#ff966b', '#ffe7b3'))
        for (let i = -6; i <= 6; i++) line(c, 0.6, '#fff5c1a8', [0, -11, i * 1.7, -6 - (i / 4) ** 2])
        fill(
          c,
          'M-14 -9 C-11 -24 6 -29 14 -10 Q10 -13 0 -10 Q-8 -12 -14 -9Z',
          radial(c, -4, -18, 16, '#ff9886', '#c22644', '#57102a'),
          '#ffe1a7',
        )
        for (const [x, y, r] of [
          [-7, -15, 1.8],
          [3, -17, 1.7],
          [7, -13, 1.1],
          [-1, -12, 0.8],
          [-2, -20, 1.1],
        ])
          oval(c, x, y, r, r * 0.75, '#ffecc6', x * 0.095)
      }
      local(c, -2, 0, -0.36, 1, parasol)
      local(c, 5, 2, 0.52, 0.65, parasol)
      break
    }
    case 'Swamp':
      local(c, -1, 1, 1.53, 0.85, leaf)
      local(c, 0, 1, -1.48, 0.87, leaf)
      lotus(c)
      break
    case 'Sky':
      for (let i = 0; i < 5; i++) local(c, 0, 2, 1.22 - 0.42 * i, 0.48 + i * 0.076, plume)
      pearl(c, 1, -1, 3.65, true)
      break
  }
}
function hat(c: Ctx) {
  c.translate(0, 11)
  glow(c, 0, 9, 62, 18, '#42152bc5')
  const rand = seedRandom(275)
  const straw = (x: number) =>
    gradient(c, -x, 0, x, 0, '#bd7422', '#f8c765', '#ffebac', '#e69c38', '#8d4322')
  const brim = fill(
    c,
    'M-69 0 C-59 -15 -23 -9 -9 -11 C22 -12 62 -12 68 -3 C75 5 52 12 17 12 Q-49 14 -69 0',
    straw(65),
    '#774226',
  )
  c.save()
  c.clip(brim)
  for (let j = 1; j < 14; j++) {
    c.beginPath()
    c.ellipse(1, 0, 10 + j * 4.2, 1 + j * 0.85, -0.021, 0, TAU)
    c.lineWidth = j > 11 ? 1 : 0.57
    c.strokeStyle = j > 11 ? '#75300e' : '#7b360d99'
    c.stroke()
  }
  for (let j = 0; j < 185; j++) {
    const a = (j * TAU) / 185
    line(c, 0.56, j % 3 === 0 ? '#fff4b394' : '#ae6c287a', [
      Math.sin(a) * 33,
      Math.cos(a) * 4,
      Math.sin(a) * 70,
      Math.cos(a) * 14,
    ])
  }
  c.restore()
  glow(c, 5, -1, 52, 10, '#7c3614eb')
  const crown = fill(
    c,
    'M-41 -1 Q-37 -30 -25 -32 Q-12 -36 0 -34 C17 -34 32 -41 36 -24 L41 0 Q1 12 -41 -1',
    straw(41),
    '#7a3c29',
  )
  c.save()
  c.clip(crown)
  for (let y = -38; y <= 0; y += 1.43) {
    line(c, 0.64, '#ad581d9d', [-44, y, 0, y + 10, 44, y])
    for (let j = -15; j <= 15; j++) {
      const x = 44 * Math.sin((j + (Math.abs(Math.round(y / 1.43)) % 2) * 0.52) * 0.105)
      const k = y + 4.72 * (1 - (x * x) / 1920)
      line(c, 0.86, rand() > 0.25 ? '#fff6d295' : '#8f471a59', [x + 2, k + 0.56, x, k + 1.35])
    }
  }
  const sash = 'M-41 -15 Q-3 -4 40 -14 L44 -2 Q5 10 -43 -2Z'
  fill(c, sash, gradient(c, -40, 0, 40, -12, '#70212d', '#ff7355', '#c32d2d', '#711731'), '#621e1d')
  for (const y of [-12, -4]) line(c, 1.36, gold(c, 45), [-43, y, 2, y + 12, 43, y])
  c.restore()
  local(c, -28, 0.5, -1.1, 1.35, plume)
  local(c, -26, 0.5, -0.65, 1.2, plume)
  local(c, -28, -1, -0.54, 0.79, leaf)
  local(c, -25, 0, 0.33, 0.86, (c) => lotus(c, true))
  pearl(c, -25, -2, 3.6, true)
}
function wreath(c: Ctx) {
  glow(c, 0, 4, 55, 14, '#47142b97')
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    line(c, 4.1, '#435e30', [0, -4, 32, -3, 49, 15])
    line(c, 1.3, '#dbad52', [0, -5, 32, -4, 50, 14])
    for (let i = 0; i < 8; i++) {
      const x = 5 + i * 5.6,
        y = -5 + x * x * 0.0079
      local(c, x, y, 0.68 + i * 0.103, 0.64 + Math.sin(i) * 0.16, leaf)
      local(c, x, y, 2.2, 0.5, leaf)
      if (i % 2 === 0) pearl(c, x + 3, y + 4, 1.9)
    }
    for (let j = 2; j >= 0; j--) {
      const x = j * 15 + 13,
        y = -2 + x * x * 0.0082
      local(c, x, y, 0.32 + j * 0.23, 0.85 - 0.099 * j, (c) => lotus(c, j !== 1))
    }
    c.restore()
  }
  local(c, 0, 0, 0, 1.04, lotus)
  pearl(c, 0, 1, 3.05, true)
}
function bow(c: Ctx) {
  c.translate(0, -9)
  glow(c, 1, 9, 42, 24, '#401d2dbb')
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    const silk = gradient(
      c,
      4,
      7,
      20,
      -3,
      '#1a3651',
      '#126281',
      '#9bccde',
      '#239ac4',
      '#0a537e',
      '#102756',
    )
    fill(c, 'M2 1 Q11 3 20 26 L11 22 L8 30 Q8 13 -2 6Z', silk, '#123452')
    line(c, 1.23, gold(c, 10), [2, 4, 10, 9, 10, 24])
    fill(
      c,
      'M1 2 C12 -3 28 -24 31 -12 Q37 11 25 10 Q9 8 1 2',
      gradient(c, 0, -14, 3, 10, '#196286', '#9beaeb', '#187ebb', '#072452', '#498fc1'),
      '#13304f',
    )
    fill(
      c,
      'M0 2 Q18 -3 25 -10 Q34 3 29 7 Q25 -2 0 2',
      gradient(c, 14, -9, 19, 3, '#0c1c46', '#2583a0', '#52cccd', '#182747'),
    )
    line(c, 1.35, gold(c, 21), [23, -14, 29, -6, 28, 9])
    line(c, 0.72, '#cceaffbc', [4, 3, 18, 1, 22, 7])
    c.restore()
  }
  for (let i = 0; i < 8; i++)
    local(c, 0, 1, (i * TAU) / 8, i % 2 ? 0.71 : 1, (c) =>
      fill(c, 'M0 -13 L4 -3 L2 1 L-4 -3Z', gold(c, 6), '#894220'),
    )
  pearl(c, 0, 1, 5.6, true)
}
export function accessories(c: Ctx, b: Biome | undefined, outfit: string | undefined, t: number) {
  if (outfit === 'Sun hat') place(c, cutout('hat', 148, 90, hat), 0, -55, -0.055)
  else if (outfit === 'Flower crown') place(c, cutout('crown', 148, 68, wreath), 0, -43)
  else if (b)
    place(
      c,
      cutout(b, 56, 62, (c) => native(c, b)),
      18,
      -47,
      0.24 + Math.sin(t * 3) * 0.055,
    )
  if (outfit === 'Blue bow') place(c, cutout('bow', 86, 66, bow), 0, 57, 0.052 * Math.sin(t * 3.3))
}
function wing(c: Ctx) {
  c.translate(-33, 12)
  const random = seedRandom(728)
  for (let i = 0; i < 13; i++) {
    local(c, 2 + i * 2.44, 9 - i * 2.36, 2.14 - i * 0.094, 0.77 + i * 0.06 + random() * 0.21, plume)
  }
  for (let j = 0; j <= 2; j++)
    for (let i = 0; i < 9; i++) {
      local(
        c,
        i * 2.6 - j * 4,
        4 - i * 1.9 - j * 2,
        1.86 - i * 0.086,
        0.99 - j * 0.3 + random() * 0.21,
        plume,
      )
    }
  fill(
    c,
    'M-7 9 C0 -17 15 -10 46 -32 C30 -8 17 -13 1 5Z',
    gradient(c, 14, -24, 22, -7, '#f8ffda', '#bbdceb', '#54719b'),
  )
}
function antler(c: Ctx) {
  c.translate(-5, 20)
  glow(c, 0, 0, 14, 9, '#2811248d')
  const shade = gradient(
    c,
    -9,
    -24,
    12,
    -21,
    '#422337',
    '#9a553a',
    '#f2bd7b',
    '#ffe7b3',
    '#89412d',
    '#442336',
  )
  fill(
    c,
    'M-8 0 Q-14 -24 11 -43 Q4 -33 5 -21 Q14 -23 18 -33 Q18 -19 6 -14 Q5 -7 10 0 Q2 8 -8 0',
    shade,
    '#452629b3',
  )
  for (let j = 0; j < 7; j++) {
    const x = j < 4 ? -7 : -(7 - (j - 3) * 1.47)
    line(c, 1.34, '#401c2466', [x, -j * 3.07, 0, -j * 3.4 + 3, 6, -1 - j * 3.08])
    line(c, 0.87, '#fffbc76b', [x, -j * 3.07 - 1, 0, -j * 3.4 + 2, 6, -2 - j * 3.08])
  }
  line(c, 2.46, gold(c, 8), [-8, -2, 0, 2, 8, -2])
}
function lichens(c: Ctx) {
  const random = seedRandom(651)
  for (let i = 0; i < 25; i++) {
    const y = 13 * random() + 2,
      x = 12 * random() - 6
    local(c, x, y, random() * 2.5 - 1.5, 0.42 + random() * 0.38, leaf)
  }
  local(c, -5, 4, -0.6, 0.45, (c) => lotus(c, true))
}
export function mantle(
  c: Ctx,
  x: number,
  y: number,
  s: number,
  t: number,
  changes: { wings: number; moss: number; belly: number },
) {
  const { wings, moss, belly } = changes
  if (wings) {
    const k = 0.42 + wings * 0.58
    c.save()
    c.translate(x + s * 24, y - 4)
    c.rotate(s * (0.03 + Math.sin(t * 5) * 0.15))
    place(c, cutout('feathers', 110, 110, wing), 33 * k * s, -12 * k, 0, s * k, k)
    c.restore()
  }
  if (moss)
    place(
      c,
      cutout('moss', 64, 64, lichens),
      x + s * (36 + belly * 10),
      y - 6,
      0.4 * s,
      s * (0.42 + moss * 0.58),
      0.56 + moss * 0.44,
    )
}
export function horns(c: Ctx, amount: number) {
  const k = 0.38 + amount * 0.62
  for (const s of [-1, 1])
    place(c, cutout('horn', 42, 64, antler), s * (26 + 5 * k), -35 - 20 * k, 0, s * k, k)
}
