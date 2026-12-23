import { Sprite, Texture } from 'pixi.js'
import type { Genes } from '../shared/genes'
import { type Biome, strideLength } from '../shared/config'
import { canvas, clamp, TAU, type Ctx, oval, glow, line, gradient, radial } from './paint'
import { glassEye, plush, palette, place, type Patch } from './fur'

export type Mood = 'idle' | 'happy' | 'sleep' | 'sulk' | 'eat' | 'play' | 'surprised'
export type Pose = {
  time: number
  step?: number
  dx?: number
  dy?: number
  lookX?: number
  lookY?: number
  mood?: Mood
  cold?: boolean
  outfit?: string
  native?: Biome
  changes?: ReturnType<typeof import('../shared/memory').growth>
}
type Point = { x: number; y: number }

// Closed form two-link leg. The knee bends towards the outside of each foot.
export function knee(hip: Point, foot: Point, length: number, side: number): Point {
  const x = foot.x - hip.x,
    y = foot.y - hip.y
  const d = Math.max(0.01, Math.hypot(x, y))
  const reach = Math.sqrt(Math.max(0, length * length - (d * d) / 4))
  return { x: hip.x + x / 2 + (side * y * reach) / d, y: hip.y + y / 2 - (side * x * reach) / d }
}
export function gait(distance: number, side: number) {
  const stride = strideLength
  const cycle = (((distance / stride + (side < 0 ? 0.5 : 0)) % 1) + 1) % 1
  // The planted half of each stride exactly cancels ground motion.
  if (cycle < 0.5) return { along: (0.25 - cycle) * stride, lift: 0 }
  const t = (cycle - 0.5) * 2
  return { along: (-0.25 + 0.5 * t * t * (3 - 2 * t)) * stride, lift: Math.sin(t * Math.PI) * 15 }
}

export class Critter {
  readonly coat: string[]
  private face: Patch
  private belly: Patch
  private ear: Patch
  private paw: Patch
  private foot: Patch
  private tail: Patch
  private eye: Patch
  private tuft: Patch
  constructor(
    readonly g: Genes,
    d = 1.6,
  ) {
    this.coat = palette(g)
    const bake = (part: Parameters<typeof plush>[1], x: number, y: number, t = 0) =>
      plush(g, part, x, y, d, t)
    this.face = bake('face', [48, 43, 49, 44][g.body], [43, 46, 40, 41][g.body], 0.071)
    this.belly = bake('body', [36, 29, 35, 42][g.body], [42, 46, 40, 43][g.body], 0.07)
    this.ear = bake(
      'ear',
      [21, 15, 21, 14, 18, 24][g.ears],
      [31, 39, 20, 30, 34, 24][g.ears],
      [0.58, 0.17, 0.02, -0.28, -0.28, 0.03][g.ears],
    )
    this.tail = bake(
      'tail',
      [21, 23, 14, 17][g.tail],
      [43, 23, 47, 46][g.tail],
      [-0.21, 0, -0.32, 0.07][g.tail],
    )
    this.paw = bake('paw', 9.3, 24, 0.066)
    this.foot = bake('foot', 12, 8.5)
    this.eye = glassEye(g, d)
    this.tuft = bake('fluff', 7, 14, 0.35)
  }
  draw(c: Ctx, p: Pose) {
    const { g, coat } = this,
      [base, shade, cream] = coat
    const t = p.time,
      walk = p.step !== undefined
    const { dx = 0, dy = 0, mood = 'idle' } = p
    const asleep = mood === 'sleep',
      happy = mood === 'happy' || mood === 'play',
      sad = mood === 'sulk',
      eat = mood === 'eat'
    const stride = p.step ?? 0
    const f = walk ? Math.sin((stride * TAU) / strideLength) : 0
    const lift = walk ? Math.abs(f) * 6 : happy ? Math.max(0, Math.sin(t * 9)) * 14 : 0
    const breathe = Math.sin(t * (asleep ? 1.6 : 2.72) + g.voice)
    const up = lift + breathe * 1.65
    const bodyH = (asleep ? 25 : 56 + g.legs * 3.45) + up
    const headH =
      (asleep ? 51 : bodyH + 52) +
      (sad ? -12 : 0) +
      (eat ? 5 * Math.sin(13 * t) - 6 : 0) +
      breathe * 0.68
    const lookX = asleep ? 0 : clamp((p.lookX ?? Math.sin(t * 0.84) * 0.26) + dx * 0.47, -1, 1)
    const lookY = asleep ? 0.75 : clamp((p.lookY ?? 0) + dy * 0.33, -1, 1)
    const bob = walk ? f * 3 : Math.sin(t * 1.89) * 1.2
    const squash = asleep ? 0.79 : 1 + 0.015 * breathe + (walk ? 0.04 * Math.abs(f) : 0)
    const cold = p.cold && !asleep && Math.sin(t * 1.56) > 0.4 ? Math.sin(t * 60) * 1.6 : 0
    c.save()
    c.translate(cold, -(happy ? lift : 0))
    const bx = bob + 0.8 * lookX
    const hy = -headH + (happy ? lift : 0),
      by = -bodyH + (happy ? lift : 0)
    const wag = Math.sin(t * (happy ? 13 : 3.3) + 0.4)
    const change = p.changes
    if (change?.glow)
      glow(
        c,
        bx,
        by - 30,
        117,
        113,
        '#ffed86' +
          Math.round(215 * change.glow)
            .toString(16)
            .padStart(2, '0'),
      )
    for (const s of [-1, 1]) {
      if (change?.wings) {
        c.save()
        c.translate(bx + s * 30, by - 2)
        c.scale(s, 1)
        c.rotate(Math.sin(t * 5) * 0.14)
        for (let j = 0; j < 4; j++) {
          const w = change.wings
          oval(
            c,
            10 + 25 * w,
            8 - j * 7,
            12 + w * (12 + j * 3),
            8,
            gradient(c, 0, -22, 0, 16, '#fffdeb', '#b8edfa', '#73adc9'),
            -0.28 - j * 0.13,
          )
        }
        c.restore()
      }
      if (change?.moss)
        for (let j = 0; j < 6; j++)
          oval(
            c,
            bx + s * (40 + change.belly * 14 + 4 * Math.sin(j)),
            by - 12 + j * 4,
            4 + change.moss * 10,
            7,
            j % 2 ? '#77b234' : '#b7d941',
          )
    }
    // Tail socket pivots behind the hip.
    c.save()
    c.translate(-24 + bx, by + 16)
    c.rotate(-1.06 + wag * 0.18 - (asleep ? 0.39 : 0))
    place(c, this.tail, 0, -36, 0.166, 0.96, asleep ? 0.69 : 1.16)
    c.restore()
    for (const s of [-1, 1]) {
      const step = walk ? gait(stride, s) : { along: 0, lift: 0 }
      const hip = { x: bx + 14 * s, y: by + 16 }
      const foot = { x: 18 * s + step.along * dx, y: -9 + step.along * dy - step.lift }
      const mid = knee(hip, foot, 17 + g.legs * 1.8, s)
      if (!asleep) {
        const grad = gradient(c, hip.x, hip.y, foot.x, foot.y, shade, base, cream)
        line(c, 16, grad, [hip.x, hip.y, mid.x, mid.y])
        line(c, 15, grad, [mid.x, mid.y, foot.x, foot.y])
      }
      place(c, this.foot, foot.x, foot.y, s * -0.09 - step.lift * dx * 0.02)
      for (const u of [-3.4, 3.4])
        line(c, 0.81, '#472c2099', [foot.x + u, foot.y + 7, foot.x + u * 0.86, foot.y + 2])
    }
    place(
      c,
      this.belly,
      bx,
      by,
      0,
      1 + 0.018 * breathe + 0.35 * (change?.belly || 0),
      squash + 0.1 * (change?.belly || 0),
    )
    glow(c, bx + 6, by - 3, 44, 25, '#55223766')
    for (const s of [-1, 1]) {
      const center = bx + s * (g.body === 1 ? 23 : 28)
      const angle = s * (happy ? 1.86 : eat ? -0.83 : asleep ? -0.61 : -0.243) + f * 0.41
      glow(c, center + 2, by + 5, 16, 20, '#58243378')
      const joint = by + (eat ? -4 : happy ? -10 : asleep ? -6 : 4) - s * f * 6
      place(c, this.paw, center, joint, -angle)
      const px = center + 18 * Math.sin(angle),
        py = joint + 18 * Math.cos(angle)
      place(c, this.foot, px, py, -angle, 0.69, 0.93)
      for (const u of [-2, 2]) {
        const x = px + u * Math.cos(angle),
          y = py - u * Math.sin(angle)
        line(c, 0.89, '#412e269c', [
          x + 0.42 * Math.sin(angle),
          y + 0.42 * Math.cos(angle),
          x + 5.7 * Math.sin(angle),
          y + 5.7 * Math.cos(angle),
        ])
      }
    }
    c.translate(bx + lookX * 5, hy + lookY * 3)
    c.rotate(0.033 * Math.sin(t * 2.5) + f * 0.058 + lookX * 0.075 + (sad ? 0.12 : 0))
    c.scale(1 / Math.sqrt(squash), squash)
    const twitch = Math.max(0, Math.sin(t * 2.3 + 0.5)) ** 12 * 0.2
    for (const s of [-1, 1]) {
      const flop = g.ears === 4
      c.save()
      c.translate(s * (flop ? 39 : 28), flop ? -23 : -24)
      c.rotate(
        s *
          ([0.334, 0.229, 0.64, 0.87, 2.74, 0.72][g.ears] +
            (asleep ? 0.54 : sad ? 0.38 : 0) +
            0.055 * Math.sin(t * 3.6) +
            f * 0.14 +
            (s < 0 ? twitch : 0)),
      )
      const reach = [19, 28, 16, 22, 21, 19][g.ears]
      place(c, this.ear, 0, -reach, 0, 1, flop ? 1 : 1 + breathe * 0.022)
      if (g.ears === 3) {
        place(c, this.ear, 11 * s, 2, s * 1.13, 0.66, 0.6)
      }
      c.restore()
    }
    if (g.ears === 2 || g.ears === 5) place(c, this.tuft, 2, -41, 0.68)
    glow(c, 1, 39, 46, 26, '#47142195')
    place(c, this.face, 0, 0)
    if (change?.horns)
      for (const s of [-1, 1]) {
        c.save()
        c.translate(s * 27, -38)
        c.scale(s, 1)
        const h = 12 + 30 * change.horns
        c.beginPath()
        c.moveTo(-9, 0)
        c.quadraticCurveTo(-12, -h * 0.7, 9, -h)
        c.quadraticCurveTo(4, -h * 0.55, 10, 0)
        c.quadraticCurveTo(0, 7, -9, 0)
        c.fillStyle = gradient(c, -7, 0, 9, 0, '#9d603c', '#ffedb0', '#f1b66b', '#a96435')
        c.fill()
        c.restore()
      }
    if (p.native && !['Sun hat', 'Flower crown'].includes(p.outfit || '')) trait(c, p.native, t)
    if (p.outfit === 'Sun hat') {
      oval(c, 0, -44, 66, 11, gradient(c, 0, -55, 0, -30, '#fff784', '#dc8121', '#82431c'))
      oval(c, 0, -52, 39, 24, gradient(c, 0, -76, 0, -34, '#fffcc2', '#ffcd46', '#bd6222'))
      line(c, 8, '#e85432', [-37, -51, 0, -41, 37, -51])
      line(c, 3, '#fff9bd', [-56, -44, -30, -37, 16, -38])
    }
    if (p.outfit === 'Blue bow') {
      for (const sign of [-1, 1])
        oval(
          c,
          sign * 12,
          49,
          16,
          11,
          radial(c, sign * 14, 44, 19, '#88f9ff', '#1586e7', '#253985'),
          -sign * 0.37,
        )
      oval(c, 0, 49, 8, 8, '#56c9ff')
    }
    if (p.outfit === 'Flower crown') {
      line(c, 6, '#4b951c', [-53, -28, -5, -68, 53, -29])
      for (let i = -3; i <= 3; i++) {
        const x = i * 15,
          y = -48 + i * i * 1.8
        for (let a = 0; a < 5; a++)
          oval(
            c,
            x + Math.cos((a * TAU) / 5) * 6,
            y + Math.sin((a * TAU) / 5) * 6,
            5.4,
            5.5,
            i % 2 ? '#ff716e' : '#fff6da',
          )
        oval(c, x, y, 4, 4, '#ffc818')
      }
    }
    c.translate(lookX * 8, lookY * 6)
    const blinkPhase = (t * 1000 + g.voice * 280) % (3100 + g.voice * 41)
    const blink = p.time === -1 ? 1 : asleep || happy ? 0 : clamp((Math.abs(blinkPhase - 95) - 23) / 72)
    const a = g.body === 1 ? 17.9 : 20.46
    const ey = -3.28
    for (const s of [-1, 1]) {
      const x = s * a + lookX * 2
      const half = 1 - s * lookX * 0.12
      glow(c, x, ey - 3, 16, 12, '#321c16a8')
      line(c, 1.96, '#311c199b', [x - s * 6, ey + 5, x - s * 9, ey + 8, x - s * 12, ey + 14])
      line(c, 1.49, '#f8ebd1b5', [x + s * 11, ey + 1, x + s * 3, ey + 9, x - s * 5, ey + 6])
      if (blink < 0.54) {
        const fold = happy ? -10 : 8
        line(c, 2.61, '#2a1f1e', [x - 9, ey + 3, x, ey + fold, x + 9, ey + 3])
      } else {
        c.save()
        c.beginPath()
        c.translate(x, ey)
        c.rotate(-s * 0.084)
        c.moveTo(-11.8, 0.24)
        c.bezierCurveTo(-7, -11.89 * blink, 6, -11.72 * blink, 11.8, 0.2)
        c.bezierCurveTo(4.6, 10.6 * blink, -6, 9.2 * blink, -11.8, 0.24)
        c.closePath()
        c.clip()
        const scale = mood === 'surprised' ? 1.14 : g.personality === 5 ? 0.9 : 1
        place(c, this.eye, 0, 0, 0, 0.912 * half * scale, 0.922 * scale)
        c.restore()
      }
      if (!asleep) {
        const y = -18.8 + (happy ? -1 : 0) + (sad ? s * lookX : 0)
        line(c, 2.94, cream + '54', [x - s * 6, y + (sad ? -3 : 0), x, y - 5, x + s * 10, y])
        line(c, 0.93, shade + 'aa', [x - s * 6, y + 2, x, y - 1, x + s * 13, y + 3])
      }
    }
    // The muzzle projects forward when the creature follows a fingertip.
    c.translate(lookX * 3.57, lookY * 1.49)
    glow(c, 0, 22, 21.4, 14.4, '#43211999')
    for (const s of [-1, 1]) {
      const pads = radial(c, 5 * s - 2, 14, 17, cream, cream + 'f6', cream + '00')
      oval(c, 7.1 * s, 16, 16, 13, pads, -s * 0.35)
      for (let j = 0; j < 3; j++) {
        const x = s * (12 + (j % 2) * 3.7),
          y = 15.4 + j * 3.2
        oval(c, x, y, 0.97, 0.81, '#46342ac2')
        line(c, 0.73, '#f7efd5cb', [
          x,
          y,
          s * 32,
          y - 9 + j * 3.7,
          s * (54 - j * 1.44),
          y + j * 4.7 - 3.6,
        ])
      }
    }
    c.translate(lookX * 2.5, 15 + lookY * 1.6)
    glow(c, 0, 3, 13, 8, '#99413555')
    const mouth = '#3d202c'
    if (happy || eat || mood === 'surprised') {
      const mh = happy ? 8 : eat ? 4 + Math.sin(t * 13) * 3 : 6
      oval(c, 0, 8, 6.4, mh, mouth)
      oval(c, 0, 8 + mh * 0.46, 4.6, mh * 0.45, '#ff8f92')
    } else if (!asleep) {
      for (const s of [-1, 1]) line(c, 2.25, mouth, [0, 1, 2 * s, sad ? 5 : 10, 7 * s, sad ? 8 : 4])
    }
    if (g.pattern === 5 && g.coat === 6) oval(c, 0, -0.5, 6.6, 4.7, '#f9dbffd0')
    c.beginPath()
    c.moveTo(0, 3.8)
    c.bezierCurveTo(-4.2, 2.7, -11, -4.3, -4.6, -5.91)
    c.quadraticCurveTo(0, -7.11, 4.6, -5.91)
    c.bezierCurveTo(11, -4.3, 4.2, 2.7, 0, 3.8)
    c.fillStyle = radial(c, -2.6, -4.3, 7.48, '#695751', '#2b2321', '#130f12')
    c.fill()
    for (const side of [-1, 1]) oval(c, side * 4.04, -1.1, 1.97, 1.23, '#09080a', -0.64 * side)
    oval(c, -1.5, -2.6, 1.55, 0.78, '#ffdace9c')
    c.restore()
  }
}

export function portrait(g: Genes, size = 260, pose: Pose = { time: -1 }) {
  const c = canvas(size)
  c.scale(size / 235, size / 235)
  c.translate(117.5, 218)
  glow(c, 0, -1, 76, 13, '#341d2a65')
  new Critter(g, clamp(size / 210, 1, 3)).draw(c, pose)
  return c.canvas
}
export class Actor {
  sprite: Sprite
  rig: Critter
  private c: Ctx
  constructor(g: Genes, size = 360) {
    this.rig = new Critter(g, size / 232)
    this.c = canvas(size)
    this.sprite = new Sprite(Texture.from(this.c.canvas))
    this.sprite.anchor.set(0.5, 220 / 244)
    this.render({ time: 1 })
  }
  render(p: Pose) {
    const { c } = this,
      w = c.canvas.width
    c.clearRect(0, 0, w, w)
    c.save()
    c.scale(w / 244, w / 244)
    c.translate(122, 220)
    this.rig.draw(c, p)
    c.restore()
    this.sprite.texture.source.update()
  }
  destroy() {
    this.sprite.destroy({ texture: true, textureSource: true })
  }
}

function trait(c: Ctx, type: Biome, t: number) {
  c.save()
  c.translate(18, -44)
  c.rotate(0.24 + Math.sin(t * 3) * 0.055)
  glow(c, 0, 1, 18, 9, '#6e344579')
  switch (type) {
    case 'Jungle':
      for (const s of [-1, 1]) {
        oval(c, 8 * s, -8, 7, 14, gradient(c, 0, -19, 0, 2, '#dfff5f', '#7ecc26', '#278c34'), s * 0.79)
        line(c, 1.17, '#eaff96', [0, 1, s * 11, -11])
      }
      break
    case 'Snow':
      for (let i = 0; i < 6; i++) {
        c.rotate(TAU / 6)
        for (const [k, col] of [
          [5, '#5998dd'],
          [2.5, '#f0ffff'],
        ] as const) {
          line(c, k, col, [0, 0, 0, -14])
          for (const s of [-1, 1]) line(c, k, col, [0, -6, 4 * s, -10])
        }
      }
      break
    case 'Desert':
      for (let i = 0; i < 9; i++)
        oval(
          c,
          Math.cos((i * TAU) / 9) * 10,
          Math.sin((i * TAU) / 9) * 10,
          6,
          3.8,
          '#fff028',
          (i * TAU) / 9,
        )
      oval(c, 0, 0, 8, 8, radial(c, -1, -4, 10, '#ffe164', '#ea7e08', '#c14606'))
      break
    case 'Ocean':
      for (let i = -3; i <= 3; i++) oval(c, i * 3.5, -6, 4, 11, i % 2 ? '#ff9782' : '#ffdbc6', i * 0.31)
      oval(c, 0, 0, 6.7, 6.5, radial(c, -2, -3, 9, '#fff', '#e1ffff', '#8cbade'))
      break
    case 'Volcano':
      for (let i = -1; i <= 1; i++)
        oval(
          c,
          i * 7,
          -8,
          6,
          14 - Math.abs(i) * 4,
          gradient(c, 0, -19, 0, 7, '#f65013', '#ff9619', '#ffe869'),
          i * 0.49,
        )
      break
    case 'Mushroom':
      oval(c, 0, -4, 5, 10, '#fff7da')
      oval(c, 0, -12, 14, 9, gradient(c, 0, -20, 0, -5, '#ff9276', '#f4342a', '#b93b13'))
      oval(c, -5, -14, 3, 2.8, '#fffcde')
      oval(c, 6, -12, 2, 2, '#fffceb')
      break
    case 'Swamp':
      oval(c, 0, 0, 16, 7, '#58bf46')
      for (let i = -1; i <= 1; i++)
        oval(c, i * 6, -7, 6, 11, gradient(c, 0, -17, 0, 2, '#fffbde', '#ff9ba8', '#f4557e'), i * 0.78)
      break
    case 'Sky':
      for (let i = -1; i <= 1; i++)
        oval(
          c,
          i * 9,
          -6 + Math.abs(i) * 3,
          9,
          12 - Math.abs(i) * 5,
          gradient(c, 0, -15, 0, 3, '#ffffff', '#fff6fc', '#bbbbed'),
        )
      break
  }
  c.restore()
}
