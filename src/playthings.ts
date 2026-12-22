import { Sprite, Texture } from 'pixi.js'
import { canvas, gradient, radial, oval, line, TAU } from './paint'

// Both props are drawn once. Sprite transforms then track the fetch arc and mouth.
export function makeBall() {
  const c = canvas(160)
  c.translate(80, 80)
  oval(c, 0, 0, 76, 76, '#f05c42')
  c.save()
  c.clip()
  for (const [i, color] of [
    '#ffce29',
    '#35bcff',
    '#fc6747',
    '#f9de54',
    '#66d9be',
    '#ff6448',
  ].entries()) {
    c.beginPath()
    c.moveTo(-18, -15)
    c.bezierCurveTo(12, -59, 83, -41, 101, 0)
    c.arc(0, 0, 101, 0, TAU / 6)
    c.bezierCurveTo(81, 49, 12, -4, -18, -15)
    c.fillStyle = color
    c.fill()
    c.rotate(TAU / 6)
  }
  oval(c, 0, 0, 26, 26, '#fff8c8')
  oval(c, 0, 0, 78, 78, radial(c, -18, -28, 110, '#ffffff6e', '#edfffb00', '#681a5855', '#1b154b99'))
  oval(c, -36, -42, 16, 8, '#ffffffdb', -0.72)
  oval(c, -52, -24, 4, 4, '#fffce8d6')
  c.restore()
  const ball = new Sprite(Texture.from(c.canvas))
  ball.anchor.set(0.5)
  ball.visible = false
  return ball
}
export function freshBerry() {
  const c = canvas(152)
  c.translate(76, 75)
  oval(c, 0, 14, 58, 57, '#831b34')
  for (const [x, y, r] of [
    [-31, 14, 29],
    [29, 16, 28],
    [1, 43, 27],
    [-1, 7, 36],
    [-23, -11, 28],
    [22, -13, 26],
    [-3, 26, 26],
  ]) {
    oval(
      c,
      x,
      y,
      r,
      r,
      radial(c, x - r * 0.33, y - r * 0.37, r * 1.44, '#ff9f8d', '#ff4753', '#d80943', '#840d41'),
    )
    oval(c, x - r * 0.35, y - r * 0.49, 6, 3, '#fff4dfdf', -0.5)
  }
  line(c, 8, '#427b1a', [0, -32, -8, -48, 4, -66])
  for (const [x, y, r] of [
    [-23, -45, 0.41],
    [26, -40, -0.55],
    [0, -29, 1.87],
  ]) {
    oval(c, x, y, 31, 12, gradient(c, 0, -62, 0, -25, '#c1ff35', '#65b41a', '#368612'), r)
  }
  const fruit = new Sprite(Texture.from(c.canvas))
  fruit.anchor.set(0.5)
  fruit.visible = false
  return fruit
}
