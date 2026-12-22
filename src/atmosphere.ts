import { Container, Sprite, Texture } from 'pixi.js'
import { canvas, glow, oval, gradient, line, clamp } from './paint'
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
  const c = canvas(80, 82)
  const base = gradient(c, 6, 6, 72, 65, '#31f4fc', '#3785ff', '#3b1183')
  for (const [x, y, w, h, r] of [
    [35, 27, 33, 20, -0.51],
    [33, 55, 23, 15, 0.58],
  ]) {
    oval(c, x, y, w + 4, h + 4, '#172849', r)
    oval(c, x, y, w, h, base, r)
  }
  for (const [x, y, s] of [
    [42, 49, 5],
    [55, 15, 4],
    [63, 24, 3],
    [35, 62, 3],
  ])
    oval(c, x, y, s, s, '#f3ffce')
  return Texture.from(c.canvas)
}
function fishArt() {
  const c = canvas(146, 70)
  const color = '#023650'
  oval(c, 81, 35, 58, 21, color)
  for (const s of [1, -1]) {
    oval(c, 19, 35 + s * 9, 20, 7, color, -s * 0.73)
    oval(c, 81, 35 + s * 20, 16, 6, color, -s * 0.63)
  }
  return Texture.from(c.canvas)
}
export class Atmosphere {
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
    const lamp = lampArt(),
      light = warmth()
    const anchor = (x: number, y: number, building?: Building) => {
      const node = new Container()
      const source = centered(lamp, 26, 35)
      const halo = centered(light, 198)
      const pool = centered(light, 210, 95)
      halo.blendMode = pool.blendMode = 'add'
      pool.y = 26
      node.position.set(x, y)
      node.addChild(pool, source, halo)
      this.hearths.addChild(node)
      this.lamps.push({ node, source, light: halo, pool, building })
    }
    for (const [x, y] of [
      [442, 17],
      [536, -48],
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
    this.hearths.visible = dark > 0.05 || biome === 'Volcano'
    for (const [i, l] of this.lamps.entries()) {
      const alpha = clamp((dark - 0.26) * 1.36)
      l.node.visible = alpha > 0 && (!l.building || this.lit.includes(l.building))
      if (!l.node.visible) continue
      const flicker = 0.91 + 0.051 * Math.sin(7 * t + i) + 0.033 * Math.sin(12.15 * t + i * 0.41)
      l.source.alpha = alpha
      l.light.alpha = alpha * 0.72 * flicker
      l.pool.alpha = alpha * 0.54 * flicker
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
      m.left.scale.x = -0.3 * flap
      m.right.scale.x = 0.3 * flap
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
      o.alpha = (0.15 + 0.05 * Math.sin(i * 7 + t * 0.5)) * (1 - dark * 0.57)
    }
  }
}
