import { seedRandom, type Genes } from '../shared/genes'
import {
  TAU,
  rgb,
  type RGB,
  type Ctx,
  lerp,
  color,
  clamp,
  canvas,
  glow,
  oval,
  radial,
  gradient,
} from './paint'

// Sunlit coat, darker guard hairs, undercoat, ear lining. Palette order follows the genome.
const swatches = [
  ['ff9f32', 'b94419', 'fff0cc', 'ff8470'],
  ['6fe1bb', '167482', 'fff5dc', 'f99681'],
  ['b095fd', '5434a4', 'fff1fd', 'ff91b5'],
  ['ff9178', 'c43c58', 'fff1dd', 'ffbf80'],
  ['66d4ff', '2553bb', 'f0fff9', 'f99aa8'],
  ['ffcf46', 'bc641a', 'fff7e1', 'ff9077'],
  ['566193', '292040', 'efddff', 'fe8cad'],
  ['ae6b4b', '572c35', 'ffe5c2', 'ff9f7b'],
  ['fff5db', 'b4857f', 'fffefc', 'ff8c81'],
  ['f36172', 'a1124a', 'fff3df', 'ffae8b'],
  ['9dd74c', '277856', 'fff2cc', 'ff9472'],
  ['e091ef', '873898', 'fff4ff', 'ff93bb'],
]
export const palette = (g: Genes) => swatches[g.coat].map((v) => '#' + v)
export type Patch = { img: HTMLCanvasElement; w: number; h: number }
export function place(c: Ctx, p: Patch, x: number, y: number, angle = 0, sx = 1, sy = 1) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(sx, sy)
  c.drawImage(p.img, -p.w / 2, -p.h / 2, p.w, p.h)
  c.restore()
}

type Part = 'face' | 'body' | 'foot' | 'ear' | 'tail' | 'paw' | 'fluff'
// Bake a small material map once for each movable part. Soft key, cool bounce,
// forward-scattered light along the silhouette and short strokes of guard hair.
export function plush(g: Genes, part: Part, rx: number, ry: number, d: number, taper = 0): Patch {
  const rand = seedRandom(1731 + g.coat * 61 + g.ears)
  const [base, shade, cream, pink] = palette(g).map(rgb)
  const w = (rx + 6) * 2,
    h = (ry + 6) * 2
  const ctx = canvas(w * d, h * d)
  const iw = ctx.canvas.width,
    ih = ctx.canvas.height
  const pixels = ctx.createImageData(iw, ih)
  const data = pixels.data
  const cold = rgb('7760a3'),
    sun = rgb('fff7dc')
  const edge = part === 'face' ? 1.32 : 0.94
  for (let j = 0; j < ih; j++) {
    const y = (j / d - h * 0.5) / ry
    const scaled = rx * (1 + taper * y)
    for (let i = 0; i < iw; i++) {
      const x = (i / d - w * 0.5) / scaled
      const a = Math.abs(x)
      const dist = x * x + y * y
      if (dist > 1) continue
      const z = Math.sqrt(1 - dist)
      const scatter = rand() - 0.5
      const u = x + scatter * 0.018,
        v = y + (rand() - 0.5) * 0.024
      let paint: RGB = base
      if (part === 'face') {
        const border = 0.08 + 0.44 * Math.abs(u) ** 4 - 0.13 * Math.cos(u * 6 + Math.PI)
        if (v > border - 0.066) paint = cream
        switch (g.pattern) {
          case 0:
            if (Math.abs(u) < 0.112 + 0.22 * (v + 0.55) ** 2 + 0.04 * Math.sin(v * 5 + 1)) paint = cream
            if (a > 0.7 && v < 0 && v > -0.09 + 0.13 * Math.sin(10 * u)) paint = shade
            break
          case 1:
            if (
              (a - 0.62) ** 2 + (v + 0.47) ** 2 < 0.018 ||
              (a - 0.44) ** 2 + (v + 0.64) ** 2 < 0.006 ||
              u * u + (v + 0.53) ** 2 < 0.012
            )
              paint = cream
            break
          case 2:
            if (
              (a < 0.102 * (1 - v) && v < -0.38 - 2 * a) ||
              (Math.abs(a - 0.35 + 0.11 * v) < 0.1 && v < -0.54) ||
              (a > 0.68 + 0.15 * Math.cos(18 * v) && v < 0.2)
            )
              paint = shade
            break
          case 3:
            if (((a - 0.46) / 0.49) ** 2 + ((v + 0.04) / 0.38) ** 2 < 1) paint = shade
            if (a < 0.13 && v < 0.36) paint = cream
            break
          case 4:
            if (v > -0.07 - 0.34 * Math.sin(a * 4.9)) paint = cream
            break
          case 5:
            if (Math.abs(u) ** 0.54 + Math.abs((v + 0.5) * 0.8) ** 0.54 < 0.49) paint = cream
            if (a > 0.62 && Math.abs(v + 0.19 + 0.11 * Math.cos(23 * a)) < 0.05) paint = shade
            break
        }
      }
      if (part === 'ear') {
        if (v < -0.61 && g.ears !== 2) paint = g.coat % 2 === 0 ? shade : cream
        const inner = (x / 0.69) ** 2 + ((y - 0.09) / 0.76) ** 2
        if (inner < 1) {
          paint = lerp(pink, shade, 0.32 * inner + 0.27 * clamp(-y))
          if (y > 0.24 + 0.1 * Math.cos(x * 12)) paint = lerp(cream, pink, 0.24)
        }
      }
      if (part === 'tail') {
        if (v < -0.36 + 0.08 * Math.sin(5 * x)) paint = cream
        if (g.tail === 3 && Math.sin(v * 12) > 0 && v > -0.34) paint = shade
      }
      if (
        (part === 'body' && (x * x) / 0.52 + (v - 0.04) ** 2 / 0.79 < 1) ||
        part === 'foot' ||
        part === 'fluff'
      )
        paint = cream
      if (part === 'paw' && y > 0.34) paint = cream
      const dot = clamp(-x * 0.46 - y * 0.75 + z * 0.49)
      const bounce = (0.25 + 0.75 * z) * (0.5 - 0.5 * x)
      const diffuse = 0.65 + 0.33 * dot + 0.13 * bounce
      const fuzz = (1 - z) ** 2 * (0.76 - 0.2 * y)
      const spec = 0.19 * dot ** 5 + 0.38 * fuzz
      let occ = 1
      if (part === 'ear') occ = 1 - 0.5 * clamp((y + 0.06) * 1.1)
      if (part === 'body') occ = 1 - 0.57 * clamp(0.36 - y)
      if (part === 'face') occ = 1 - 0.085 * clamp(y + 0.1)
      const idx = 4 * (j * iw + i)
      for (let k = 0; k < 3; k++) {
        const ambient = cold[k] * 0.17 * clamp(y * 0.6 + x * 0.3 + 0.32)
        const floor = (k === 0 ? 34 : k === 1 ? 22 : 10) * clamp(y * 0.94 + 0.03)
        const lit = paint[k] * diffuse * occ + ambient + floor
        data[idx + k] = lit * (1 - spec) + sun[k] * spec + scatter * 13 + fuzz * 42
      }
      data[idx + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  ctx.scale(d, d)
  const count = Math.ceil((rx * ry * 0.56 + rx * 3) * Math.min(d, 2))
  ctx.lineCap = 'round'
  for (let k = 0; k < count; k++) {
    const a = TAU * rand(),
      r = k < count * 0.22 ? 0.955 + 0.044 * rand() : Math.sqrt(rand()) * 0.978
    const ny = r * Math.sin(a),
      nx = r * Math.cos(a)
    const x = w / 2 + rx * nx * (1 + taper * ny),
      y = h / 2 + ry * ny
    const ptr = 4 * (Math.floor(y * d) * iw + Math.floor(x * d))
    if (data[ptr + 3] < 100) continue
    const bright = (rand() - 0.48) * 42
    ctx.strokeStyle = color([data[ptr] + bright, data[ptr + 1] + bright, data[ptr + 2] + bright])
    ctx.globalAlpha = r > 0.91 ? 0.76 : 0.38
    ctx.lineWidth = 0.3 + 0.69 * rand()
    const len = edge * (0.8 + 1.6 * rand())
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(
      x + len * (nx + 0.32 * (rand() - 0.5)),
      y + len * (ny + 0.4 * (1 - r) + 0.45 * (rand() - 0.5)),
    )
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  return { img: ctx.canvas, w, h }
}
export function glassEye(g: Genes, d: number): Patch {
  const ctx = canvas(42 * d, 46 * d)
  ctx.scale(d, d)
  ctx.translate(21, 23)
  const iris = ['#bc672f', '#2eae8f', '#4196ee', '#f5ad30', '#a681f8'][g.eyes]
  glow(ctx, 0, -2, 20, 22, '#571b2788')
  oval(ctx, 0, 1, 12.2, 14, '#fff6ed')
  oval(ctx, 0, -0.3, 12, 13.45, '#281c2d')
  oval(ctx, 0, 0.2, 10.6, 12.15, gradient(ctx, 0, -5, 0, 13, '#1a1424', iris, '#ffdc9f'))
  for (let i = 0; i < 43; i++) {
    const a = (i / 43) * TAU
    oval(ctx, 8.9 * Math.cos(a), 9.9 * Math.sin(a), 1.6, 0.18, '#fff0bb44', a)
  }
  oval(ctx, 0, -1.6, 8.9, 10.5, '#110e1a')
  oval(ctx, -0.35, -5, 10, 7, gradient(ctx, 0, -13, 0, 0, '#afc7ea9e', '#3d425100'))
  oval(ctx, -3.8, -5.8, 3.6, 3.5, '#ffffff')
  oval(ctx, 4.5, 4.3, 1.55, 1.5, '#fff9eb')
  oval(ctx, 7.3, -4.6, 0.96, 0.96, '#ffffffaa')
  return { img: ctx.canvas, w: 42, h: 46 }
}
