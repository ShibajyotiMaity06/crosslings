import type { Thread } from '../../shared/config'
import { Cast, tau, vec } from './artisan'

// Local jewellery coordinates are in millimetres. The eyelet hangs at the
// breastbone and shares the little pendulum motion of the explorer compass.
export function signet(style: Thread) {
  const metal = style === 'lunar' ? 0xbad7ff : 0xffba48
  const highlight = style === 'lunar' ? 0xfff6ff : 0xffefaa
  const enamel = { rose: 0x901330, lunar: 0x3c2693, cedar: 0x054433 }[style]
  const stone = { rose: 0xf83556, lunar: 0x74e9fe, cedar: 0x40db90 }[style]
  const c = new Cast()
  const up = vec(0, 1),
    right = vec(1)
  const body = vec(0, -82, 0)
  c.ring(vec(0, -10, 0), up, vec(0, 0, 1), 15, 4.5, metal, 14)
  c.ring(vec(0, -23, 0), up, right, 11, 4.2, highlight, 16)
  c.ellipsoid(body, 64, 64, 13, enamel, 30)
  for (const r of [62, 55, 47])
    c.ring(body.clone().setZ(-10), up, right, r, r === 62 ? 5 : 1.5, r === 55 ? highlight : metal, 40, 6)
  const xy = (a: number, r: number, z: number) => vec(r * Math.cos(a), r * Math.sin(a) - 82, z)
  for (let i = 0; i < 28; i++)
    c.ellipsoid(xy((i * tau) / 28, 52, -12), 2, 2, 2, i % 2 ? stone : highlight, 6)
  function gem(x: number, y: number, r: number) {
    c.ring(vec(x, y, -23), up, right, r, 2.6, metal, 20)
    c.ellipsoid(vec(x, y, -25), r, r, r * 0.67, stone, 12)
    c.ellipsoid(vec(x - r * 0.24, y + r * 0.34, -25 - r * 0.58), r * 0.24, r * 0.16, 1, highlight, 8)
  }
  if (style === 'rose') {
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5 + Math.PI / 2
      const petal = (q: number, r: number, k: number, z: number): [number, number, number, number] => [
        r * Math.cos(q),
        r * Math.sin(q) - 82,
        z,
        k,
      ]
      c.sweep(
        [petal(a, 5, 4, -16), petal(a - 0.06, 23, 13, -15), petal(a, 33, 11, -14), petal(a, 42, 1, -16)],
        metal,
        10,
      )
      c.sweep([petal(a, 12, 1.7, -23), petal(a - 0.06, 24, 4, -26), petal(a, 35, 1, -22)], highlight, 9)
    }
    gem(0, -82, 12)
  } else if (style === 'lunar') {
    c.sweep(
      [
        [-9, -41, -17, 1],
        [-34, -66, -16, 7],
        [-29, -101, -17, 10],
        [1, -115, -15, 11],
        [28, -107, -16, 7],
        [41, -88, -16, 1],
      ],
      highlight,
      12,
      5,
    )
    c.sweep(
      [
        [9, -50, -19, 1],
        [9, -72, -21, 5],
        [9, -94, -19, 1],
      ],
      highlight,
      9,
    )
    c.sweep(
      [
        [-12, -72, -19, 1],
        [9, -72, -21, 5],
        [30, -72, -19, 1],
      ],
      highlight,
      9,
    )
    gem(9, -72, 7)
    gem(-14, -90, 3)
  } else {
    for (let i = 0; i < 3; i++) {
      const y = -40 - 16 * i,
        r = 20 + i * 7
      for (const d of [1, -1]) {
        c.sweep(
          [
            [0, y, -17, 1],
            [d * 8, y - 17, -19, 8],
            [d * r, y - 30, -20, 1],
          ],
          i === 0 ? highlight : metal,
          10,
          4,
        )
        c.sweep(
          [
            [0, y - 3, -21, 2],
            [d * 10, y - 17, -25, 3],
            [d * r, y - 30, -20, 1],
          ],
          highlight,
          8,
          4,
        )
      }
    }
    c.sweep(
      [
        [0, -45, -20, 2],
        [0, -77, -26, 3],
        [0, -117, -19, 3],
      ],
      metal,
      8,
    )
    gem(0, -108, 6)
  }
  c.ring(vec(0, -151, -6), up, right, 6, 2.3, metal, 12)
  c.ellipsoid(vec(0, -165, -7), 6, 12, 6, stone, 9)
  const g = c.geometry()
  g.scale(0.001, 0.001, 0.001)
  return g
}
