export type Ctx = CanvasRenderingContext2D
export const TAU = Math.PI * 2
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function canvas(w: number, h = w, options?: CanvasRenderingContext2DSettings) {
  const el = document.createElement('canvas')
  el.width = Math.ceil(w)
  el.height = Math.ceil(h)
  return el.getContext('2d', options)!
}
export function oval(
  c: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
  rotation = 0,
) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, rotation, 0, TAU)
  c.fillStyle = fill
  c.fill()
}
export function radial(c: Ctx, x: number, y: number, r: number, ...colors: string[]) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
  return g
}
export function gradient(c: Ctx, x: number, y: number, dx: number, dy: number, ...colors: string[]) {
  const g = c.createLinearGradient(x, y, dx, dy)
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
  return g
}
export function glow(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  oval(c, 0, 0, 1, 1, radial(c, 0, 0, 1, color, color.slice(0, 7) + '00'))
  c.restore()
}
export function line(c: Ctx, width: number, color: string | CanvasGradient, points: number[]) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  if (points.length === 6) c.quadraticCurveTo(points[2], points[3], points[4], points[5])
  else if (points.length === 8)
    c.bezierCurveTo(points[2], points[3], points[4], points[5], points[6], points[7])
  else c.lineTo(points[2], points[3])
  c.lineCap = 'round'
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
export type RGB = [number, number, number]
export function rgb(hex: string): RGB {
  const v = parseInt(hex.replace('#', ''), 16)
  return [v >> 16, (v >> 8) & 255, v & 255]
}
export function lerp(a: RGB, b: RGB, t: number): RGB {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
}
export function color(a: RGB) {
  return 'rgb(' + a.map((v) => Math.round(v)).join(',') + ')'
}
