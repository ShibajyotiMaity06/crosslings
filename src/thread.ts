import type { Thread } from '../shared/config'
import { canvas, type Ctx, gradient, oval, radial, line, glow, TAU } from './paint'

export const fabrics = {
  rose: { name: 'Wild rose', hues: ['#461028', '#941842', '#e33654', '#ff94a1', '#ec9d3b', '#ffec9c'] },
  lunar: { name: 'Moonrise', hues: ['#15153a', '#383787', '#8466d6', '#bca7ff', '#89ceff', '#e5f8ff'] },
  cedar: { name: 'Evergreen', hues: ['#082f32', '#085445', '#16a878', '#87e9b2', '#de8c36', '#fffaba'] },
}
function paint(c: Ctx, path: string, fill: string | CanvasGradient, edge?: string, width = 0.85) {
  const d = new Path2D(path)
  c.fillStyle = fill
  c.fill(d)
  if (edge) {
    c.strokeStyle = edge
    c.lineWidth = width
    c.stroke(d)
  }
}
function headpiece(id: Thread) {
  const c = canvas(400, 280)
  c.scale(4, 4)
  c.translate(50, 35)
  const [deep, dark, mid, bright, metal, light] = fabrics[id].hues
  const fold = gradient(c, -35, 1, 32, 3, deep, bright, dark, mid, dark, bright, dark)
  const trim = gradient(c, -31, 0, 37, 0, metal, light, metal, light, metal, light, metal)
  glow(c, 1, 7, 44, 26, '#332137ba')
  paint(
    c,
    'M-36 -11 Q-39 -18 -26 -22 Q-7 -18 7 -22 Q38 -27 36 -12 C43 4 23 11 8 15 Q-12 14 -30 5 Q-41 -2 -36 -11',
    fold,
    deep,
    1.7,
  )
  line(c, 2, trim, [-36, -6, -34, 5, 4, 13])
  line(c, 2, trim, [35, -10, 40, 2, 2, 14])
  line(c, 2.3, dark, [-36, -10, -34, -1, 4, 9])
  line(c, 2.8, deep, [-34, -12, 0, 10, 35, -14])
  line(c, 1.35, bright, [-33, -10, 0, 14, 33, -10])
  for (const s of [1, -1]) {
    c.save()
    c.scale(s, 1)
    for (let i = 0; i < 4; i++) oval(c, 13 + 5.7 * i, 5 - 2.3 * i, 0.83, 1.51, light, Math.PI * 0.15)
    paint(c, 'M14 -4 Q20 -9 27 -9 Q20 -5 14 -4', metal, light, 0.3)
    c.restore()
  }
  c.translate(0, 10)
  glow(c, 1, 2, 17, 18, '#210d12cd')
  line(c, 1.2, light, [0, 9, 0, 15])
  oval(c, 0, 16, 2, 3.56, metal)
  oval(c, 0, 16, 1.4, 2.52, bright)
  oval(c, -0.48, 15, 0.58, 0.9, light)
  oval(c, 0, 0, 11.6, 11.6, radial(c, -3, -5, 16, light, metal, light, deep))
  oval(c, 0, 0, 9.9, 9.9, radial(c, -3, -4, 16, mid, dark, deep))
  for (let i = 0; i < 24; i++)
    oval(c, Math.cos((i * TAU) / 24) * 10.4, Math.sin((i * TAU) / 24) * 10.4, 0.37, 0.44, light)
  if (id === 'rose') {
    for (let i = 0; i < 5; i++) {
      c.rotate(TAU / 5)
      paint(c, 'M0 0 C-7 -5 -2 -11 0 -8 C3 -11 6 -4 0 0', bright, light, 0.86)
      line(c, 0.63, light, [0, -1, 0, -5])
    }
    oval(c, 0, 0, 3.1, 3.1, light)
    oval(c, 0, 0, 2, 2, mid)
  } else if (id === 'lunar') {
    paint(c, 'M-2 -8 A8 8 0 1 0 8 2 A6 6 0 0 1 -2 -8', light, metal, 0.42)
    paint(c, 'M2 -7 Q2 -2 7 -2 Q2 -2 2 3 Q2 -2 -3 -2 Q2 -2 2 -7', light, light, 0.8)
  } else {
    paint(c, 'M0 -8 L4 -2 L2 -2 L6 2 L3 2 L7 5 L-7 5 L-3 2 L-6 2 L-2 -2 L-4 -2z', metal, light, 0.8)
    line(c, 1, light, [0, -6, 0, 7])
  }
  return c.canvas
}
function silkEnd(id: Thread) {
  const c = canvas(316, 144)
  c.scale(4, 4)
  c.translate(4, 18)
  const [deep, dark, mid, bright, metal, light] = fabrics[id].hues
  const satin = gradient(c, 0, 2, 70, -3, deep, mid, bright, dark, mid, dark, bright)
  paint(c, 'M0 -5 C22 -3 38 5 70 -12 L63 0 L74 6 Q43 19 0 5Z', satin, deep, 1.3)
  line(c, 1, metal, [0, 3, 40, 16, 71, 6])
  line(c, 1.45, light, [0, -4, 27, 1, 34, 5, 66, -8])
  line(c, 1, light, [53, -3, 58, 9])
  line(c, 1.12, metal, [51, -2, 56, 10])
  line(c, 1, light, [61, -4, 65, 7])
  for (let i = 0; i < 4; i++) oval(c, 15 + 9 * i, 4, 0.85, 1.25, light, -0.42)
  paint(c, 'M51 -2 L47 4 L43 5 L47 6 L55 6 L49 4z', light)
  return c.canvas
}
const cached = new Map<Thread, { neck: HTMLCanvasElement; end: HTMLCanvasElement }>()
export function dress(
  c: Ctx,
  id: Thread,
  x: number,
  y: number,
  time: number,
  pace: number,
  lookX: number,
  sleep: boolean,
) {
  let kit = cached.get(id)
  if (!kit) {
    kit = { neck: headpiece(id), end: silkEnd(id) }
    cached.set(id, kit)
  }
  c.save()
  c.translate(x + lookX * 2, y - (sleep ? 5 : 3))
  c.rotate(-0.025 + 0.039 * Math.sin(2.6 * time) + 0.051 * pace)
  if (sleep) c.scale(0.89, 0.62)
  for (let i = 0; i < 2; i++) {
    c.save()
    c.translate(23, -2)
    c.rotate((i ? 0.66 : 0.21) + 0.087 * Math.cos(time * 2.7 + i) + 0.1 * pace - lookX * 0.14)
    c.drawImage(kit.end, -4, -14, i ? 55 : 68, 27)
    c.restore()
  }
  c.drawImage(kit.neck, -50, -35, 100, 70)
  c.restore()
}
