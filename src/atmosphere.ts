import { Container, Sprite, Texture } from 'pixi.js'
import { canvas, glow, oval, gradient, line, clamp } from './paint'
import { campAir } from './camp-air'
import type { Scene } from './scene'
import { rules, type Building } from '../shared/config'

// Local light sources are composited onto the miniature in linear screen positions.
// They use one texture each for the lamp, its light falloff, and the reflected pool.
function lampArt() {
  const c = canvas(96, 128)
  c.translate(48, 65)
  const brass = gradient(c, -36, 0, 36, 0, '#713627', '#ffbd50', '#8d451c', '#562919')
  line(c, 7, '#804023', [-12, -34, -2, -75, 12, -34])
  c.beginPath()
  c.roundRect(-30, -34, 60, 72, 14)
  c.fillStyle = gradient(c, 0, -34, 0, 37, '#ff9e1f', '#ffffc8', '#fff198', '#ffa029')
  c.fill()
  for (const s of [-1, 1]) line(c, 6, brass, [24 * s, -31, s * 31, 3, 24 * s, 38])
  oval(c, 0, 37, 36, 11, '#572613')
  oval(c, 0, 32, 36, 10, brass)
  oval(c, 0, -31, 36, 12, brass)
  oval(c, 0, -38, 25, 11, brass)
  oval(c, -4, -44, 9, 4, '#ffe595')
  glow(c, 0, 0, 43, 43, '#fff8b2de')
  return Texture.from(c.canvas)
}
function warmth() {
  const c = canvas(240)
  glow(c, 120, 120, 120, 120, '#ff7a0533')
  glow(c, 120, 120, 82, 82, '#ffa30e5a')
  glow(c, 120, 120, 46, 46, '#ffd45787')
  glow(c, 120, 120, 29, 29, '#fff2a985')
  return Texture.from(c.canvas)
}
function centered(tex: Texture, w: number, h = w) {
  const o = new Sprite(tex)
  o.anchor.set(0.5)
  o.setSize(w, h)
  return o
}
function wingArt() {
  const c = canvas(160, 164)
  c.scale(2, 2)
  const fore = new Path2D('M2 42 C17 20 47 1 71 3 Q82 4 75 20 L71 30 Q73 37 63 40 L52 46 Q33 54 2 42Z')
  const hind = new Path2D(
    'M3 42 Q48 32 55 54 Q59 61 53 62 Q52 69 46 69 Q43 75 36 73 L27 80 L25 74 Q15 73 12 64Z',
  )
  const pigment = gradient(c, 5, 9, 56, 72, '#50c8bd', '#1ba5ba', '#4175be', '#27214a')
  for (const contour of [hind, fore]) {
    c.fillStyle = pigment
    c.fill(contour)
    c.strokeStyle = '#172538'
    c.lineWidth = 4.3
    c.stroke(contour)
    c.save()
    c.clip(contour)
    for (let i = 0; i < 19; i++) {
      const a = (i - 8) * 0.14
      const x = 3 + 82 * Math.cos(a),
        y = 41 + 68 * Math.sin(a)
      line(c, i % 3 === 0 ? 1.61 : 0.81, '#132237ba', [3, 42, x * 0.67, y * 0.44 + 14, x, y])
    }
    c.restore()
  }
  for (const [x, y, d] of [
    [65, 11, 3.1],
    [59, 15, 1.9],
    [70, 17, 2.25],
    [66, 23, 2.41],
    [61, 32, 2.72],
    [54, 38, 1.6],
    [44, 62, 3.3],
    [35, 68, 2.2],
  ]) {
    oval(c, x, y, d + 1.43, d + 1.7, '#182538')
    oval(c, x, y, d, d * 0.86, '#f6f1cf')
  }
  line(c, 3.7, '#241e31', [1.4, 32, 1.6, 39, 1.1, 58])
  line(c, 0.94, '#38243f', [1.5, 36, 3, 25, 11, 20])
  return Texture.from(c.canvas)
}

function fishArt() {
  const c = canvas(292, 140)
  c.scale(2, 2)
  function fin(path: string) {
    c.fillStyle = gradient(c, 18, 4, 31, 63, '#063349e5', '#126071e5', '#063645be')
    c.fill(new Path2D(path))
  }
  fin('M43 33 Q17 25 4 5 Q0 20 11 35 Q3 50 4 65 Q24 43 44 39 Z')
  fin('M104 21 Q94 6 63 8 L52 14 L50 22 Z')
  fin('M67 48 L51 62 Q80 65 96 47 Z')
  const body = new Path2D('M24 35 C55 28 61 12 97 13 Q128 13 141 34 Q139 48 104 54 C69 61 51 43 24 39 Z')
  c.fillStyle = gradient(c, 90, 11, 87, 58, '#042031', '#214a5f', '#1c657c', '#80b4b6', '#124d67')
  c.fill(body)
  c.save()
  c.clip(body)
  for (let j = 0; j < 11; j++)
    for (let i = 0; i < 15; i++) {
      const x = 31 + 5.5 * i + (j % 2) * 2.76,
        y = 11 + j * 4
      line(c, 0.71, '#85d3cd73', [x, y, x - 3.66, y + 2, x, y + 4])
    }
  c.restore()
  line(c, 2.34, '#063042', [110, 18, 95, 38, 113, 52])
  line(c, 1.94, '#baeee0a6', [103, 18, 80, 31, 53, 35])
  fin('M103 31 Q78 28 64 47 Q85 48 102 41Z')
  oval(c, 122, 28, 6.1, 5.3, '#bcaf61')
  oval(c, 122, 28, 4.9, 4.7, '#051a28')
  oval(c, 123, 26, 1.5, 1.3, '#ecffff')
  line(c, 1.21, '#032d46', [131, 39, 138, 39, 142, 36])
  return Texture.from(c.canvas)
}
export class Atmosphere {
  private animation: () => void
  private lamps: {
    node: Container
    source: Sprite
    light: Sprite
    pool: Sprite
    building?: Building
  }[] = []
  private moths: { node: Container; left: Sprite; right: Sprite; shadow: Sprite }[] = []
  private fish: Sprite[] = []
  private lava: Sprite[] = []
  private seaLife = new Container()
  private hearths = new Container()
  private sunPatches = new Container()
  private lit: readonly Building[] = []
  constructor(private scene: Scene) {
    this.animation = campAir(scene)
    const lamp = lampArt(),
      light = warmth()
    const anchor = (x: number, y: number, building?: Building) => {
      const node = new Container()
      const source = centered(lamp, 26, 35)
      // The permanent dock and shore lamps are baked into both exposures.
      source.visible = !!building
      const halo = centered(light, building ? 198 : 108)
      const pool = centered(light, 210, 95)
      halo.blendMode = pool.blendMode = 'add'
      pool.y = 26
      node.position.set(x, y)
      node.addChild(pool, source, halo)
      this.hearths.addChild(node)
      this.lamps.push({ node, source, light: halo, pool, building })
    }
    for (const [x, y] of [
      [536, -42],
      [536, 23],
      [-292, 85],
      [292, 85],
    ])
      anchor(x, y)
    const { nest, watchtower } = rules.plots
    anchor(nest[0] - 53, nest[1] - 37, 'nest')
    anchor(watchtower[0], watchtower[1] - 51, 'watchtower')
    for (const [x, y, r] of [
      [-127, -380, 293],
      [206, -286, 211],
      [-310, -154, 154],
    ]) {
      const hot = centered(light, r, r * 0.75)
      hot.position.set(x, y)
      hot.blendMode = 'add'
      this.lava.push(hot)
      this.hearths.addChild(hot)
    }
    const wing = wingArt()
    for (let i = 0; i < 2; i++) {
      const node = new Container(),
        shadow = centered(scene.shadow, 32, 15)
      const left = centered(wing, 24),
        right = centered(wing, 24)
      left.anchor.x = right.anchor.x = 0
      node.addChild(left, right)
      this.moths.push({ node, left, right, shadow })
      this.sunPatches.addChild(node)
      scene.ground.addChild(shadow)
    }
    const fish = fishArt()
    for (let i = 0; i < 9; i++) {
      const o = centered(fish, i % 4 === 0 ? 63 : 45, i % 4 === 0 ? 26 : 20)
      this.fish.push(o)
      this.seaLife.addChild(o)
    }
    scene.root.addChildAt(this.seaLife, 0)
    scene.root.addChild(this.hearths, this.sunPatches)
  }
  buildings(keys: readonly Building[]) {
    this.lit = keys
  }
  update() {
    const { biome, dark, reduced } = this.scene
    const t = reduced ? 0 : this.scene.t
    this.animation()
    this.hearths.visible = dark > 0.05 || biome === 'Volcano'
    for (const [i, l] of this.lamps.entries()) {
      const alpha = clamp((dark - 0.26) * 1.36)
      l.node.visible = alpha > 0 && (!l.building || this.lit.includes(l.building))
      if (!l.node.visible) continue
      const flicker = 0.91 + 0.051 * Math.sin(7 * t + i) + 0.033 * Math.sin(12.15 * t + i * 0.41)
      l.source.alpha = alpha
      l.light.alpha = alpha * (l.building ? 0.72 : 0.33) * flicker
      l.pool.alpha = alpha * (l.building ? 0.54 : 0.15) * flicker
    }
    for (const [i, o] of this.lava.entries()) {
      o.visible = biome === 'Volcano'
      o.alpha = (0.35 + 0.51 * dark) * (0.92 + 0.08 * Math.sin(t * 3 + i))
    }
    // The wing hinges, body roll, apparent size and cast shadow follow the same flight arc.
    for (const [i, m] of this.moths.entries()) {
      m.node.visible = m.shadow.visible = !reduced && !['Snow', 'Volcano'].includes(biome) && dark < 0.62
      if (!m.node.visible) continue
      const f = t * (i ? 0.49 : 0.34) + i * 8.2
      const x = (i ? 1 : -1) * (264 + 47 * Math.sin(f * 1.5) + 33 * Math.sin(f * 1.1))
      const y = 80 * Math.sin(f * 1.7) + 27 * Math.cos(f * 0.6)
      const h = 60 + 27 * Math.cos(f * 2.9) + 6 * Math.sin(4.4 * t)
      const flap = 0.61 + 0.39 * Math.sin(t * 20 + i)
      m.node.position.set(x, y - h)
      m.left.scale.x = -0.15 * flap
      m.right.scale.x = 0.15 * flap
      m.node.rotation = 1.17 * Math.cos(f)
      m.node.scale.set(i ? 0.68 : 0.84)
      m.node.alpha = 1 - dark
      m.shadow.alpha = 0.42 - h * 0.002
      m.shadow.position.set(x + h * 0.15, y)
    }
    this.seaLife.visible = biome !== 'Sky' && biome !== 'Volcano' && !reduced
    if (!this.seaLife.visible) return
    // Schools swim under the water. Occlusion uses the actual shore silhouette.
    for (const [i, o] of this.fish.entries()) {
      const n = i % 5,
        back = i >= 5
      const phase = (back ? 3.4 : 0.61) + (back ? 0.105 : -0.089) * t + (n % 3) * 0.061
      const a = phase + 0.009 * Math.sin(t * 3 + n)
      const radius = 589 + (n % 2) * 46 + n * 8 + 22 * Math.cos(t * 0.37 + i)
      const x = Math.cos(a) * radius,
        y = 48 + Math.sin(a) * radius * 0.65
      o.position.set(x, y)
      o.rotation =
        Math.atan2(0.65 * Math.cos(a), -Math.sin(a)) + (back ? 0 : Math.PI) + 0.15 * Math.sin(i + t * 7)
      o.alpha = (0.32 + 0.11 * Math.sin(i * 7 + t * 0.5)) * (1 - dark * 0.57)
    }
  }
}
