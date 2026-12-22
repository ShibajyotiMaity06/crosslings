import { Application, Assets, Container, Sprite, Texture, Graphics, BlurFilter } from 'pixi.js'
import { type Genes, mascot, seedRandom } from '../shared/genes'
import { Actor, type Pose } from './creature'
import { makeSea } from './sea'
import { canvas, clamp, glow, TAU } from './paint'
import { chirp } from './audio'
export type Point = { x: number; y: number }
function disc() {
  const c = canvas(180)
  glow(c, 90, 90, 90, 90, '#2d1c25db')
  glow(c, 90, 90, 55, 55, '#362113c6')
  return Texture.from(c.canvas)
}
const stars = seedRandom(904)
export class Scene {
  app = new Application()
  root = new Container()
  island = new Sprite()
  ground = new Container()
  people = new Container()
  front = new Container()
  sea!: Awaited<ReturnType<typeof makeSea>>
  shadow!: Texture
  overlay = new Graphics()
  near: Sprite[] = []
  far: Sprite[] = []
  cursor: Point = { x: 0, y: 0 }
  width = 0
  height = 0
  cx = 0
  cy = 0
  scale = 1
  t = 0
  title = true
  dark = 0
  zoom = 1
  lastMove = 0
  advance?: (dt: number) => void
  get reduced() {
    return matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  private particles = Array.from({ length: 72 }, () => ({
    x: stars(),
    y: stars(),
    speed: 0.6 + stars(),
    size: 0.5 + stars() * 0.65,
  }))
  async init(parent: HTMLElement) {
    await this.app.init({
      background: '#137e95',
      autoDensity: true,
      resolution: Math.min(devicePixelRatio, 2),
      resizeTo: window,
      preference: 'webgl',
      powerPreference: 'low-power',
      antialias: true,
    })
    const app = this.app
    parent.prepend(app.canvas)
    app.canvas.id = 'world'
    const [sea, terrain, rim, reef] = await Promise.all([
      makeSea(),
      Assets.load<Texture>('/art/jungle.webp'),
      Assets.load<Texture>('/art/leaves.webp'),
      Assets.load<Texture>('/art/reef.webp'),
    ])
    this.sea = sea
    this.shadow = disc()
    this.island.texture = terrain
    this.island.anchor.set(0.5, 530 / 900)
    this.island.setSize(1200, 900)
    this.people.sortableChildren = true
    this.root.addChild(this.island, this.ground, this.people, this.front)
    for (const sign of [-1, 1]) {
      const leaf = new Sprite(rim),
        little = new Sprite(reef)
      little.anchor.set(0.5)
      leaf.anchor.set(0, 1)
      leaf.scale.x = little.scale.x = -sign
      this.near.push(leaf)
      this.far.push(little)
      leaf.filters = [new BlurFilter({ strength: 2.8, quality: 2 })]
      little.filters = [new BlurFilter({ strength: 1.7, quality: 1 })]
    }
    app.stage.addChild(sea.sea, ...this.far, this.root, this.overlay, ...this.near)
    app.canvas.addEventListener('pointermove', (e) => {
      this.cursor = this.coords(e)
      this.lastMove = this.t
    })
    app.ticker.maxFPS = 60
    app.ticker.add(() => {
      if (document.hidden) return
      const dt = Math.min(app.ticker.deltaMS * 0.001, 0.08)
      this.t += dt
      this.layout()
      this.advance?.(dt)
      this.sparkles()
    })
    this.layout()
  }
  coords(e: { clientX: number; clientY: number }) {
    return { x: (e.clientX - this.cx) / this.scale, y: (e.clientY - this.cy) / this.scale }
  }
  private layout() {
    const w = (this.width = this.app.screen.width),
      h = (this.height = this.app.screen.height)
    const portrait = w / h < 0.85
    const scale = (this.scale =
      Math.min(w / (portrait ? 1080 : 1110), h / (this.title ? 1185 : 970)) * this.zoom)
    this.cx = w / 2
    this.cy = h * (this.title ? (portrait ? 0.535 : 0.551) : portrait ? 0.524 : 0.529)
    this.root.position.set(this.cx, this.cy)
    this.root.scale.set(scale)
    this.sea.update(w, h, this.cx, this.cy, 100 * scale, this.reduced ? 0 : this.t, this.dark)
    const light = 1 - this.dark
    this.island.tint = [0.49 + 0.51 * light, 0.59 + 0.41 * light, 0.82 + 0.18 * light]
    for (const i of [0, 1]) {
      const leaf = this.near[i],
        reef = this.far[i]
      const amount = Math.min(w * (portrait ? 0.78 : 0.52), h * 0.63)
      const angle = this.reduced ? 0 : Math.sin(this.t * 0.8 + i) * 0.023
      leaf.position.set(i ? w : 0, h + amount * (i ? 0.22 : 0.13))
      leaf.scale.set(((i ? -1 : 1) * amount) / 720, amount / 720)
      leaf.rotation = angle
      leaf.tint = [0.65 * light + 0.16, 0.74 * light + 0.18, 0.8 * light + 0.24]
      reef.position.set(w * (i ? 0.938 : 0.044), h * (i ? 0.27 : 0.34))
      const rr = Math.min(w * 0.29, h * 0.39) / 660
      reef.scale.set((i ? -1 : 1) * rr, rr)
      reef.alpha = 0.78
      reef.tint = [0.7 * light + 0.13, 0.8 * light + 0.23, 0.84 * light + 0.31]
      reef.visible = w > h * 1.14
    }
  }
  private sparkles() {
    const g = this.overlay.clear(),
      s = this.scale,
      w = this.width,
      h = this.height,
      t = this.reduced ? 0 : this.t
    const sun = 1 - this.dark
    for (const [i, p] of this.particles.entries()) {
      const u = (p.x + t * 0.012 * p.speed) % 1
      const v = p.y + Math.cos(t * p.speed + i) * 0.014
      const x = u * w,
        y = v * h
      const relX = (x - this.cx) / s,
        relY = (y - this.cy) / s
      const onLand = (relX / 480) ** 2 + (relY / 330) ** 2 < 1
      const r = (0.52 + 0.48 * Math.sin(p.speed * t * 2 + i)) ** 2 * p.size
      if (r < 0.14) continue
      if (onLand || sun < 0.5) {
        g.circle(x, y, 3 * r)
          .fill({ color: 0xfff69b, alpha: 0.52 * r })
          .circle(x, y, 1.65 * r)
          .fill({ color: 0xfffcba, alpha: 0.83 })
      } else {
        const k = r * 4
        if (i % 4 === 0)
          g.poly([
            x - k,
            y,
            x - 1,
            y - 1,
            x,
            y - k * 1.55,
            x + 1,
            y - 1,
            x + k,
            y,
            x + 1,
            y + 1,
            x,
            y + k * 1.55,
            x - 1,
            y + 1,
          ]).fill({ color: 0xffffff, alpha: 0.86 * r })
        else g.ellipse(x, y, k * 1.42, r).fill({ color: 0xe7ffff, alpha: 0.74 * r })
      }
    }
    for (let i = 0; i < 30; i++) {
      const p = this.particles[i],
        u = (p.y + t * 0.82 * p.speed) % 1
      const x = this.cx + s * (95 + p.x * 80)
      const y = this.cy + s * (-305 + u * 197)
      if (i < 14)
        g.roundRect(x, y, 2 * s, s * 18 * p.speed, 1).fill({
          color: 0xffffff,
          alpha: 0.57 * Math.sin(u * Math.PI) * sun,
        })
      else
        g.circle(
          x + Math.sin(i * 4) * s * u * 29,
          this.cy - s * (99 + Math.sin(u * Math.PI) * 24 * p.x),
          s * 3.8 * (1 - u),
        ).fill({ color: 0xe1ffff, alpha: (1 - u) * sun })
    }
  }
  companion(g: Genes, size = 340) {
    const actor = new Actor(g, size)
    const holder = new Container()
    const shade = new Sprite(this.shadow)
    shade.anchor.set(0.5)
    shade.setSize(148, 37)
    shade.y = -3
    const sprite = actor.sprite
    sprite.setSize(244, 244)
    holder.addChild(shade, sprite)
    this.people.addChild(holder)
    return {
      actor,
      holder,
      sprite,
      shade,
      place: (x: number, y: number, scale: number, p: Pose) => {
        holder.position.set(x, y)
        holder.zIndex = y
        holder.scale.set(scale)
        sprite.tint = [1 - this.dark * 0.24, 1 - this.dark * 0.18, 1]
        actor.render(p)
      },
      destroy: () => {
        actor.destroy()
        holder.destroy({ children: true })
      },
    }
  }
  look(x: number, y: number) {
    if (this.t - this.lastMove > 2.5 || !this.lastMove) return {}
    return {
      lookX: clamp((this.cursor.x - x) / 230, -1, 1),
      lookY: clamp((this.cursor.y - y + 114) / 200, -1, 1),
    }
  }
  showFamily() {
    const members = [
      { ...mascot, ears: 1, coat: 1, eyes: 2, pattern: 5, voice: 4, body: 1 },
      mascot,
      { ...mascot, ears: 2, coat: 2, eyes: 4, pattern: 1, tail: 1, voice: 17, body: 2 },
    ]
    const group = members.map((g) => this.companion(g, 410))
    const positions = [
      [-167, 61, 1.01],
      [0, 106, 1.35],
      [165, 60, 1.07],
    ]
    let chosen = -1,
      until = 0
    const tap = (e: PointerEvent) => {
      const pt = this.coords(e)
      const i = positions.findIndex(([x, y, k]) => Math.hypot(x - pt.x, y - 106 * k - pt.y) < 87 * k)
      if (i >= 0) {
        chirp(members[i])
        until = this.t + 0.8
        chosen = i
      }
    }
    this.app.canvas.addEventListener('pointerdown', tap)
    let last = 0
    this.advance = () => {
      if (this.t - last < 1 / 35) return
      last = this.t
      group.forEach((actor, i) => {
        const [x, y, k] = positions[i]
        actor.place(x, y, k, {
          time: this.t + 0.4 * i,
          ...this.look(x, y),
          mood: i === chosen && until > this.t ? 'happy' : 'idle',
        })
      })
    }
    return () => {
      this.advance = undefined
      this.app.canvas.removeEventListener('pointerdown', tap)
      group.forEach((c) => c.destroy())
    }
  }
}
