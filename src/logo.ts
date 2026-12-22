import { canvas, gradient, oval, line, type Ctx } from './paint'

export async function wordmark() {
  await document.fonts.load('150px "Lilita One"')
  const c = canvas(1620, 500)
  c.scale(2, 2)
  c.font = '150px "Lilita One"'
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.textAlign = 'center'
  const letters = [...'Crosslings']
  const widths = letters.map((ch) => c.measureText(ch).width)
  const width = widths.reduce((s, w) => s + w + 0.6, 0)
  const run = (shade: string | CanvasGradient, stroke: number, y: number) => {
    let x = 405 - width / 2
    for (let i = 0; i < letters.length; i++) {
      const w = widths[i],
        ch = letters[i]
      const mid = x + w * 0.5,
        k = (mid - 405) / width
      c.save()
      c.translate(mid, 151 + 120 * k * k + y + [0, 0, 1, -1, 0, 0, 1, -2, 0, -1][i])
      c.rotate(k * 0.31 + [0, -0.043, 0, -0.064, 0.021, -0.05, 0.03, -0.04, 0.01, 0.08][i])
      c.scale(i === 0 ? 1.09 : 1, i === 0 ? 1.09 : 1)
      if (stroke) {
        c.lineWidth = stroke
        c.strokeStyle = shade
        c.strokeText(ch, 0, 0)
      }
      c.fillStyle = shade
      c.fillText(ch, 0, 0)
      c.restore()
      x += w + 0.6
    }
  }
  run('#164546', 36, 15)
  run('#56311d', 31, 13)
  run('#713a1e', 30, 8)
  run('#783e20', 30, 0)
  run('#bc6126', 23, 2)
  run('#ed8e2a', 18, 3)
  run('#ffb739', 12, 1)
  run('#fff3a2', 8, -1)
  run('#f19722', 2, 6)
  run('#ffcc42', 2, 2)
  run(gradient(c, 0, -89, 0, -1, '#fffef5', '#fffee8', '#fff4ac'), 1, -1)
  run(gradient(c, 0, -93, 0, -6, '#ffffff', '#fffef1', '#fff7c2'), 0, -3)
  leaf(c, 490, 59, -0.68, 0.88)
  leaf(c, 488, 57, 0.86, 1.09)
  sparkle(c, 64, 63, 16)
  sparkle(c, 744, 82, 11)
  sparkle(c, 688, 51, 7)
  c.canvas.setAttribute('role', 'img')
  c.canvas.setAttribute('aria-label', 'Crosslings')
  return c.canvas
}
function leaf(c: Ctx, x: number, y: number, r: number, s: number) {
  c.save()
  c.translate(x, y)
  c.rotate(r)
  c.scale(s, s)
  c.beginPath()
  c.moveTo(0, 0)
  c.bezierCurveTo(-25, -7, -25, -31, 1, -49)
  c.bezierCurveTo(23, -30, 23, -9, 0, 0)
  c.lineWidth = 9
  c.strokeStyle = '#623619'
  c.stroke()
  c.fillStyle = gradient(c, 0, -47, 0, 0, '#e6fb5b', '#99e439', '#40b837')
  c.fill()
  line(c, 3, '#39882c', [0, 0, -2, -15, 2, -30])
  oval(c, -9, -27, 2.7, 6, '#ffffffa3', 0.46)
  c.restore()
}
function sparkle(c: Ctx, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.beginPath()
  c.moveTo(0, -r * 1.35)
  for (let i = 0; i < 4; i++) {
    c.quadraticCurveTo(r * 0.11, -r * 0.12, r, 0)
    c.rotate(Math.PI / 2)
  }
  c.fillStyle = '#fff7b7'
  c.fill()
  c.restore()
}
