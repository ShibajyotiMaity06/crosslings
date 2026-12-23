import { Sprite, Texture } from 'pixi.js'
import { seedRandom } from '../shared/genes'
import { canvas, glow, gradient, line, oval, radial, TAU, type Ctx } from './paint'

// The design is drawn once at high resolution, then reduced by the renderer.
// Individual leaves and flowers follow the sag of the twine between posts.
export function garland(row: number) {
  const c = canvas(896, 260)
  c.scale(4, 4)
  c.translate(19, 22)
  const rand = seedRandom(5739 + row)
  const y = (x: number) => 14.7 * Math.abs(Math.sin((x * Math.PI) / 92))
  c.shadowColor = 'rgba(35,19,6,.75)'
  c.shadowBlur = 12
  c.shadowOffsetY = 9
  for (const x of [0, 92]) {
    line(c, 3.1, '#372610', [x, 0, x + 46, 29, x + 92, 0])
    line(c, 1.4, '#af8650', [x, 0.1, x + 46, 29, x + 92, 0.1])
  }
  c.shadowBlur = 5
  c.shadowOffsetY = 3
  function petal(length: number, width: number, front: string, back: string, highlight: string) {
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(-width * 0.7, -length * 0.33, -width, -length * 0.81, 0.2, -length)
    c.bezierCurveTo(width, -length * 0.73, width * 0.67, -length * 0.31, 0, 0)
    c.fillStyle = gradient(
      c,
      -width * 0.77,
      -length,
      width * 0.65,
      -length * 0.62,
      back,
      front,
      highlight,
      front,
    )
    c.fill()
    line(c, 0.33, highlight, [0, 0, -width * 0.17, -length * 0.5, 0, -length * 0.88])
  }
  for (let j = 0; j < 46; j++) {
    const x = j * 4.03
    const side = j % 2 ? 1 : -1
    c.save()
    c.translate(x, y(x))
    c.rotate(side * (rand() * 1.9 + 0.35) + (j % 5 === 0 ? Math.PI : 0))
    petal(6.1 + rand() * 8.1, 3.64 + rand(), '#517839', '#1d392b', '#97af64')
    c.restore()
  }
  for (let j = 0; j < 10; j++) {
    const x = 6 + j * 19
    const rose = (j + row) % 3 === 0
    c.save()
    c.translate(x, y(x) - 1.11)
    c.scale(0.88 + rand() * 0.36, 0.82 + rand() * 0.33)
    c.rotate(rand() * 3)
    for (let i = 0; i < 11; i++) {
      c.rotate(2.39996)
      const r = i < 6 ? 9.75 : 6.6
      petal(
        r * (0.77 + rand() * 0.33),
        r * 0.45,
        rose ? '#d15254' : '#f1d6a8',
        rose ? '#6e2427' : '#95594a',
        rose ? '#ffae8b' : '#fff7d9',
      )
    }
    oval(c, 0, 0, 2.8, 2.4, radial(c, -1, -1, 3, '#fff9ad', '#efad3d', '#9d4426'))
    for (let i = 0; i < 12; i++)
      oval(c, 2.3 * Math.sin((i * TAU) / 12), 1.9 * Math.cos((i * TAU) / 12), 0.51, 0.42, '#ffea7e')
    c.restore()
  }
  const sprite = new Sprite(Texture.from(c.canvas))
  sprite.setSize(224, 65)
  sprite.position.set(331, (row ? 27 : -36) - 22)
  return sprite
}

// A stack of translucent diffraction lobes gives the tiny resource glint
// a soft corona without a visible edge around its hit area.
export function glimmer() {
  const c = canvas(192)
  c.translate(96, 96)
  glow(c, 0, 0, 94, 94, '#fab42822')
  glow(c, 0, 0, 62, 62, '#feb32f58')
  glow(c, 0, 0, 36, 36, '#fff9999b')
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 26 : i % 4 === 0 ? 79 : 67
    glow(c, 0, 0, i % 2 ? 2.3 : 3.6, r, '#fffec796')
    c.rotate(Math.PI / 4)
  }
  oval(c, 0, 0, 11, 11, '#fffedf')
  return Texture.from(c.canvas)
}

// Weathered timber. Warp each annual ring around a different knot, then
// layer narrow longitudinal checks and darkened end grain under the pegs.
export function deckBoard(c: Ctx, rand: () => number, index: number, h: number) {
  const red = index % 4 === 0
  c.fillStyle = gradient(
    c,
    -16,
    0,
    16,
    0,
    '#cfaf7e',
    red ? '#b88053' : '#aa8056',
    red ? '#975c42' : '#876046',
    '#533726',
  )
  c.fillRect(-18, -h, 36, 2 * h)
  const x = rand() * 17 - 8.5,
    y = rand() * 72 - 36
  c.lineCap = 'round'
  for (let j = 0; j < 54; j++) {
    const a = j * 0.64 - 17 + 0.3 * rand()
    const side = a < x ? -1 : 1
    const start = -h + rand() * 21
    const bend = 0.63 + rand() * 0.83
    c.beginPath()
    for (let k = 0; k <= 35; k++) {
      const v = start + (h * 2.13 * k) / 35
      const d = (v - y) / 11
      const swirl = side * 4.8 * Math.exp(-Math.abs(a - x) * 0.139 - d * d)
      const u = a + swirl + 0.43 * Math.sin(bend + v * 0.082) * Math.cos(a * 0.031) + 0.28 * rand()
      if (k === 0) c.moveTo(u, v)
      else c.lineTo(u, v)
    }
    c.strokeStyle = j % 3 ? '#40241442' : '#f9dba44b'
    c.lineWidth = 0.26 + 0.61 * rand()
    c.stroke()
  }
  if (rand() > 0.22) {
    oval(c, x, y, 2.74, 5.31, radial(c, x - 0.4, y, 5.21, '#462516', '#614332', '#b2865e', '#62422b'))
    line(c, 0.44, '#35261e97', [x, y + 2, x + 1, y + 4, x + 0.45, y + 11])
  }
  c.fillStyle = gradient(c, 0, -h, 0, h, '#312219b9', '#291d0d0a', '#dcb77922', '#41241016', '#312319bd')
  c.fillRect(-17, -h, 34, h * 2)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const x = rand() * 26 - 13
      const y = side * h
      line(c, rand() + 0.31, '#452b1a99', [x, y, x + rand() * 2.43, y - side * (5 + rand() * 8)])
    }
    line(c, 0.89, '#f5cd8f59', [-15, side * (h - 1), 15, side * (h - 1)])
  }
}

export function mooring(c: Ctx, x: number, y: number, sign: number) {
  const bend = (u: number) => y - sign * 31 * u * (1 - u)
  const rope = [x, y, x + 66, y - sign * 15.5, x + 132, y]
  line(
    c,
    10.1,
    '#251b168c',
    rope.map((v, i) => (i % 2 ? v + 3 : v + 2)),
  )
  line(c, 7.7, '#493527', rope)
  line(c, 6.3, '#a17d53', rope)
  line(
    c,
    3.4,
    '#d5b37b',
    rope.map((v, i) => (i % 2 ? v - 1.25 : v)),
  )
  for (let j = 0; j < 31; j++) {
    const u = j / 31
    line(c, 1.71, '#523725a6', [x + 132 * u - 1.46, bend(u) + 2.96, x + 132 * u + 1.49, bend(u) - 3.14])
  }
  glow(c, x + 2, y + 5, 29, 25, '#2d2015cf')
  oval(c, x, y, 14.2, 14.3, '#493222')
  oval(
    c,
    x,
    y - 3,
    14.6,
    12.7,
    gradient(c, x - 14, y, x + 14, y, '#573929', '#ceaa6f', '#99784e', '#3d2c23'),
  )
  oval(c, x, y - 7, 14, 11.7, radial(c, x - 2, y - 7, 12, '#987143', '#c9a676', '#856344'))
  for (let j = 0; j < 4; j++) {
    c.beginPath()
    c.ellipse(x - 0.61, y - 7, 2.1 + j * 2.78, 1.62 + j * 2.17, -0.19, 0.21, TAU - 0.35)
    c.lineWidth = 0.81
    c.strokeStyle = '#633f2aa9'
    c.stroke()
  }
  line(c, 1.29, '#513421d8', [x - 6, y - 17.39, x - 4, y - 11, x - 5.3, y - 9])
}
