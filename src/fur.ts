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
  ['d67637', '80301c', 'f7e7cf', 'c88477'],
  ['7fc6af', '1a585c', 'f1e4cc', 'b87d6c'],
  ['9389ce', '48335e', 'eadfeb', 'ca9089'],
  ['df8568', '883d2e', 'ffead4', 'd8845a'],
  ['679ec1', '263651', 'ebf6eb', 'ba8275'],
  ['d6973e', '683a1e', 'fff0cb', 'd08765'],
  ['454e68', '161b2e', 'd0c3bc', 'b77d7a'],
  ['99624b', '3f2522', 'efd5b5', 'b78069'],
  ['edeadd', '87685d', 'f8f6f0', 'd6997a'],
  ['b25249', '57202a', 'f6e0ca', 'd98668'],
  ['829853', '275342', 'ede4bf', 'ca9279'],
  ['ae79ac', '603a62', 'f5dfeb', 'd38876'],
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
  const margin = part === 'face' || part === 'tail' ? 13 : 8
  const w = (rx + margin) * 2,
    h = (ry + margin) * 2
  const ctx = canvas(w * d, h * d)
  const iw = ctx.canvas.width,
    ih = ctx.canvas.height
  const pixels = ctx.createImageData(iw, ih)
  const data = pixels.data
  const cold = rgb('77829b'),
    sun = rgb('fff7dc')
  const edge = part === 'face' ? 2.42 : part === 'tail' ? 2.27 : 1.43
  const face = part === 'face'
  const profile = (v: number) => {
    const r = 1 + taper * v
    if (face) return r * (1 + 0.076 * Math.exp(-((v - 0.18) ** 2) * 17) - 0.26 * clamp((v - 0.3) / 0.57))
    if (part === 'ear' && g.ears === 0) return r * (0.886 + 0.17 * v)
    if (part === 'body') return r * (1.03 - 0.17 * v + 0.069 * Math.sin(5.8 * v))
    if (part === 'paw') return r * (1 - 0.14 * v + 0.23 * Math.cos(5 * v + 2.19))
    return r
  }
  for (let j = 0; j < ih; j++) {
    const y = (j / d - h * 0.5) / ry
    const scaled = rx * profile(y)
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
        const border = 0.285 + 0.12 * Math.cos(u * 6.7) - 0.108 * a + 0.053 * Math.sin(15 * a + 3 * v)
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
        if (a > 0.75 && v < 0.3) paint = lerp(shade, rgb('19191b'), 0.35)
        const inner = (x / 0.69) ** 2 + ((y - 0.09) / 0.76) ** 2
        if (inner < 1) {
          paint = lerp(pink, shade, 0.53 * inner + 0.14 * clamp(-y))
          if (y > 0.24 + 0.1 * Math.cos(x * 12)) paint = lerp(cream, pink, 0.24)
        }
      }
      if (part === 'tail') {
        if (v < -0.32 + 0.07 * Math.sin(6 * x) + 0.093 * Math.sin(x * 11 + v * 4) + scatter * 0.15)
          paint = cream
        else if (0.51 * a + 0.17 * Math.sin(v * 12) > 0.391) paint = lerp(base, shade, 0.46)
        if (g.tail === 3 && Math.sin(v * 12) > 0 && v > -0.34) paint = shade
      }
      if (
        (part === 'body' && (x * x) / 0.52 + (v - 0.04) ** 2 / 0.79 < 1) ||
        part === 'foot' ||
        part === 'fluff'
      )
        paint = cream
      if (part === 'paw') {
        paint = y > 0.72 ? cream : lerp(base, shade, clamp(0.47 + 0.79 * y))
      }
      if (part === 'foot') paint = lerp(shade, cream, clamp(0.84 + y * 0.36))
      const dot = clamp(-x * 0.46 - y * 0.75 + z * 0.49)
      const bounce = (0.25 + 0.75 * z) * (0.5 - 0.5 * x)
      const diffuse = 0.51 + 0.485 * dot + 0.158 * bounce
      const fuzz = (1 - z) ** 2 * (0.76 - 0.2 * y)
      const spec = 0.086 * dot ** 7 + 0.26 * fuzz
      let occ = 1
      if (part === 'ear') occ = 1 - 0.5 * clamp((y + 0.06) * 1.1)
      if (part === 'body') occ = 1 - 0.46 * clamp(0.36 - y) - 0.19 * clamp(a * 3 - 1) * clamp(0.8 - y)
      if (face) {
        const socket = Math.exp(-((a - 0.42) ** 2 * 21 + (y + 0.066) ** 2 * 37))
        const cheek = Math.exp(-((a - 0.61) ** 2 * 15 + (y - 0.24) ** 2 * 15))
        const brow = Math.exp(-((a - 0.44) ** 2 * 19 + (y + 0.34) ** 2 * 58))
        occ = 1 - 0.136 * clamp(y + 0.26) - 0.44 * socket + 0.16 * cheek + 0.1 * brow
        if (Math.abs(a - 0.517 - 0.51 * y) < 0.063 && y < -0.086 && y > -0.35)
          paint = lerp(paint, cream, 0.36)
        if (y > 0.06 && y < 0.34 && Math.abs(0.35 - y * 0.51 - a) < 0.054)
          paint = lerp(paint, shade, 0.61)
      }
      if (part === 'foot' || part === 'paw')
        occ -= 0.26 * clamp(2 * y) * Math.exp(-((a - 0.297) ** 2) * 74)
      const idx = 4 * (j * iw + i)
      for (let k = 0; k < 3; k++) {
        const ambient = cold[k] * 0.17 * clamp(y * 0.6 + x * 0.3 + 0.32)
        const floor = (k === 0 ? 34 : k === 1 ? 22 : 10) * clamp(y * 0.94 + 0.03)
        const lit = paint[k] * diffuse * occ + ambient + floor
        data[idx + k] = lit * (1 - spec) + sun[k] * spec + scatter * 22 + fuzz * 36
      }
      data[idx + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  ctx.scale(d, d)
  const count = Math.ceil((rx * ry * (face ? 0.87 : 0.61) + rx * 4) * Math.min(d, 2))
  ctx.lineCap = 'round'
  for (let k = 0; k < count; k++) {
    const a = TAU * rand(),
      r = k < count * 0.22 ? 0.955 + 0.044 * rand() : Math.sqrt(rand()) * 0.978
    const ny = r * Math.sin(a),
      nx = r * Math.cos(a)
    const x = w / 2 + rx * nx * profile(ny),
      y = h / 2 + ry * ny
    const ptr = 4 * (Math.floor(y * d) * iw + Math.floor(x * d))
    if (data[ptr + 3] < 100) continue
    const bright = (rand() - 0.412) * 64
    ctx.strokeStyle = color([data[ptr] + bright, data[ptr + 1] + bright, data[ptr + 2] + bright])
    ctx.globalAlpha = r > 0.91 ? 0.78 : 0.47
    ctx.lineWidth = 0.21 + 0.72 * rand()
    const cheek = face ? Math.exp(-((ny - 0.22) ** 2) * 13) : 0
    const len = edge * (0.56 + 1.86 * rand()) * (1 + 0.71 * cheek)
    const dx = (face ? 1.09 + 0.38 * cheek : 1) * nx + 0.39 * (rand() - 0.5)
    const dy =
      (face ? ny + 0.14 * cheek + 0.094 * Math.sin(12 * nx) : ny + 0.47 * (1 - r)) +
      0.31 * (rand() - 0.5)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + dx * len * 0.57, y + dy * len * 0.38, x + dx * len, y + dy * len)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  return { img: ctx.canvas, w, h }
}
export function glassEye(g: Genes, d: number): Patch {
  const ctx = canvas(42 * d, 46 * d)
  ctx.scale(d, d)
  ctx.translate(21, 23)
  const iris = ['#97562c', '#459b73', '#3d8bc6', '#de8a22', '#8662b9'][g.eyes]
  // Dark lid with a narrow lower waterline, radiating fibres and a pair
  // of reflections from the sky and the distant horizon.
  glow(ctx, 0, -1, 19, 18, '#271710b5')
  oval(ctx, 0, 0, 12.4, 10.7, '#211911')
  oval(ctx, 0, 0.61, 10.5, 9.43, gradient(ctx, 0, -7, 0, 11, '#191921', iris, '#ffc97a'))
  const rand = seedRandom(g.eyes * 319 + 8)
  for (let i = 0; i < 74; i++) {
    const a = (i * TAU) / 74,
      l = rand() * 2.05
    oval(
      ctx,
      Math.cos(a) * (8 - l * 0.44),
      Math.sin(a) * (7.56 - l * 0.45),
      1.38 + l,
      0.18,
      i % 3 ? '#ffd58455' : '#281e2a94',
      a,
    )
  }
  oval(ctx, 0, -0.42, 5.88, 7.84, '#0d0d13')
  oval(ctx, -0.13, -3.94, 9.31, 5.15, gradient(ctx, 0, -10, 0, 2, '#a6c6e88a', '#222a3900'))
  oval(ctx, -3.44, -4.38, 2.49, 1.85, '#fffcee', -0.25)
  oval(ctx, -0.33, -5.06, 0.81, 0.69, '#ffffffb0')
  oval(ctx, 4.91, 4.36, 1.22, 0.62, '#fff4d8a8')
  return { img: ctx.canvas, w: 42, h: 46 }
}
