import { saving, onPowerChange, campResolution } from './power'
import { Application, Assets, Container, Sprite, Texture, Graphics } from 'pixi.js'
import { type Genes, mascot, seedRandom } from '../shared/genes'
import { Actor, gait, type Pose } from './creature'
import { makeSea } from './sea'
import { Atmosphere } from './atmosphere'
import { canvas, clamp, glow, TAU } from './paint'
import { chirp } from './audio'
import { biomes, type Biome } from '../shared/config'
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
  private twilight = new Sprite()
  private nightRequest = 0
  private nightReady = false
  private nightPending = false
  private nightRetry = 0
  private moonrise = 0
  ground = new Container()
  people = new Container()
  front = new Container()
  sea!: Awaited<ReturnType<typeof makeSea>>
  shadow!: Texture
  atmosphere!: Atmosphere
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
  biome: Biome = 'Jungle'
  private requested: Biome = 'Jungle'
  private motionSetting = matchMedia('(prefers-reduced-motion: reduce)')
  dark = 0
  offset = { x: 0, y: 0 }
  zoom = 1
  lastMove = 0
  advance?: (dt: number) => void
  get reduced() {
    return this.motionSetting.matches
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
      resolution: campResolution(),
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
    this.twilight.anchor.copyFrom(this.island.anchor)
    this.twilight.visible = false
    this.people.sortableChildren = true
    this.root.addChild(this.island, this.twilight, this.ground, this.people, this.front)
    this.atmosphere = new Atmosphere(this)
    for (const sign of [-1, 1]) {
      const leaf = new Sprite(rim),
        little = new Sprite(reef)
      little.anchor.set(0.5)
      leaf.anchor.set(0, 1)
      leaf.scale.x = little.scale.x = -sign
      this.near.push(leaf)
      this.far.push(little)
    }
    app.stage.addChild(sea.sea, ...this.far, this.root, this.overlay, ...this.near)
    app.canvas.addEventListener('pointermove', (e) => {
      this.cursor = this.coords(e)
      this.lastMove = this.t
    })
    const resize = () => {
      const resolution = campResolution()
      if (Math.abs(app.renderer.resolution - resolution) > 0.001)
        app.renderer.resize(innerWidth, innerHeight, resolution)
    }
    onPowerChange(resize)
    window.addEventListener('resize', resize)
    let limit = 0
    function budget() {
      // Pixi keeps the island animated behind the dialogue while the UI
      // and multiplayer events continue on their own clocks.
      const target = document.getElementById('dialog') ? 15 : saving() ? 30 : 60
      if (limit !== target) app.ticker.maxFPS = limit = target
    }
    budget()
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) app.stop()
      else app.start()
    })
    app.ticker.add(() => {
      if (document.hidden) return
      budget()
      const dt = Math.min(app.ticker.deltaMS * 0.001, 0.08)
      this.t += dt
      this.layout()
      this.advance?.(dt)
      this.atmosphere.update()
      this.sparkles()
    })
    this.layout()
  }
  coords(e: { clientX: number; clientY: number }) {
    return { x: (e.clientX - this.cx) / this.scale, y: (e.clientY - this.cy) / this.scale }
  }
  async setBiome(b: Biome) {
    this.requested = b
    if (b === this.biome) return
    try {
      const suffix = b === 'Jungle' ? '' : '-' + b.toLowerCase()
      const [texture, leaves, reef, mirror] = await Promise.all(
        [b.toLowerCase(), 'leaves' + suffix, 'reef' + suffix, 'reflection-' + b.toLowerCase()].map(
          (key) => Assets.load<Texture>('/art/' + key + '.webp'),
        ),
      )
      if (this.requested !== b) return
      this.near.forEach((s) => (s.texture = leaves))
      this.far.forEach((s) => (s.texture = reef))
      this.sea.reflected(mirror)
      // Both bakes share an orthographic projection. Release the previous
      // GPU allocations on travel and reject late completions from old islands.
      this.nightRequest++
      this.nightReady = this.nightPending = this.twilight.visible = false
      this.nightRetry = 0
      this.island.visible = true
      if (this.twilight.texture !== Texture.EMPTY) this.twilight.texture.source.unload()
      this.twilight.texture = Texture.EMPTY
      this.island.texture.source.unload()
      this.island.texture = texture
      this.island.setSize(1200, 900)
      this.biome = b
    } catch {
      if (this.requested !== b) return
      const retry = () => {
        if (this.requested === b) void this.setBiome(b)
      }
      if (navigator.onLine) window.setTimeout(retry, 5000)
      else window.addEventListener('online', retry, { once: true })
    }
  }
  private async loadNight() {
    const request = ++this.nightRequest
    this.nightPending = true
    try {
      const texture = await Assets.load<Texture>('/art/' + this.biome.toLowerCase() + '-night.webp')
      if (request !== this.nightRequest) return
      this.twilight.texture = texture
      this.twilight.setSize(1200, 900)
      this.nightReady = true
      this.moonrise = this.t
    } catch {
      // The regular colour grade still works on a daytime-only offline cache.
      if (request === this.nightRequest) this.nightRetry = this.t + 45
    } finally {
      if (request === this.nightRequest) this.nightPending = false
    }
  }
  private layout() {
    const w = (this.width = this.app.screen.width),
      h = (this.height = this.app.screen.height)
    const portrait = w / h < 0.85
    // Leave space for the highest peaks above the clearing and the beach below it.
    const stacked = w <= 735 && w <= h
    const compact = w > h && (h <= 530 || w <= 735)
    const top = stacked ? 141 : compact ? 63 : 98
    const bottom = stacked ? 118 : compact ? 75 : 121
    const widthScale = w / (portrait ? 1080 : 1110)
    const cy = Math.min(Math.max(h * 0.524, top + widthScale * 465), top + (h - top - bottom) * 0.6)
    const limit = Math.min((cy - top) / 465, (h - cy - bottom) / 315)
    const scale = (this.scale =
      Math.min(widthScale, this.title ? h / 1185 : Math.max(h / 1500, limit)) * this.zoom)
    this.cx = w / 2 + this.offset.x
    this.cy = this.title ? h * (portrait ? 0.535 : 0.551) : Math.min(cy, h * 0.57) + this.offset.y
    this.root.position.set(this.cx, this.cy)
    this.root.scale.set(scale)
    this.sea.update(
      w,
      h,
      this.cx,
      this.cy,
      100 * scale,
      this.reduced ? 0 : this.t,
      this.dark,
      biomes.indexOf(this.biome),
    )
    const light = 1 - this.dark
    if (this.dark > 0.015 && !this.nightReady && !this.nightPending && this.t >= this.nightRetry)
      void this.loadNight()
    const ready = this.nightReady ? (this.reduced ? 1 : clamp((this.t - this.moonrise) / 0.48)) : 0
    const blend = ready * this.dark
    this.twilight.visible = blend > 0
    this.twilight.alpha = blend
    this.island.visible = blend < 1
    const dim = this.dark * (1 - 0.87 * ready)
    this.island.tint = [1 - 0.51 * dim, 1 - 0.41 * dim, 1 - 0.18 * dim]
    for (const i of [0, 1]) {
      const leaf = this.near[i],
        reef = this.far[i]
      const amount = Math.min(w * (portrait ? 0.78 : 0.52), h * 0.63)
      const angle = this.reduced ? 0 : Math.sin(this.t * 0.8 + i) * 0.023
      leaf.position.set(i ? w : 0, h + amount * (i ? 0.22 : 0.13))
      const zoom = amount / leaf.texture.width
      leaf.scale.set((i ? -1 : 1) * zoom, zoom)
      leaf.rotation = angle
      leaf.tint = [0.65 * light + 0.16, 0.74 * light + 0.18, 0.8 * light + 0.24]
      reef.position.set(w * (i ? 0.938 : 0.044), h * (i ? 0.27 : 0.34))
      const rr = (Math.min(w * 0.29, h * 0.39) / reef.texture.width) * (i ? 0.87 : 1.1)
      reef.scale.set((i ? -1 : 1) * rr, rr)
      leaf.alpha = clamp(1 - (this.zoom - 1) * 1.2)
      reef.alpha = 0.78 * leaf.alpha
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
    if (this.biome !== 'Jungle') {
      for (const [i, p] of this.particles.slice(0, 34).entries()) {
        const f = (p.x + t * 0.15 * p.speed) % 1
        if (this.biome === 'Volcano') {
          const x = this.cx + s * ((i % 2 ? -127 : 206) + Math.sin(t + i) * f * 41)
          const y = this.cy - s * ((i % 2 ? 381 : 283) + f * 95)
          g.circle(x, y, s * (6 - 5 * f)).fill({ color: i % 3 ? 0xff9a14 : 0xffcc38, alpha: 1 - f })
        } else if (this.biome === 'Sky') {
          const x = this.cx + s * (Math.sin(i) * 305 + f * 89)
          const y = this.cy + s * (-265 + f * 425)
          g.ellipse(x, y, 6 * s, 3 * s).fill({ color: 0xffafe7, alpha: Math.sin(f * Math.PI) })
        } else if (this.biome === 'Swamp' || this.biome === 'Mushroom') {
          const x = this.cx + (p.x - 0.5) * s * 800 + Math.sin(i + t) * 16
          const y = this.cy + (p.y - 0.7) * s * 490 + Math.sin(i + t * 1.3) * 11
          g.circle(x, y, 9 * s).fill({ color: 0xffed88, alpha: 0.2 * Math.sin(f * Math.PI) })
          g.circle(x, y, 3.5 * s).fill({ color: 0xfffa84, alpha: Math.sin(f * Math.PI) })
        }
      }
      return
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
    shade.setSize(152, 45)
    shade.position.set(4, -4)
    shade.alpha = 0.85
    const feet = [-1, 1].map(() => {
      const spot = new Sprite(this.shadow)
      spot.anchor.set(0.5)
      spot.setSize(43, 14)
      return spot
    })
    const sprite = actor.sprite
    sprite.setSize(244, 244)
    holder.addChild(shade, ...feet, sprite)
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
        const hop = p.mood === 'play' || p.mood === 'happy' ? Math.max(0, Math.sin(p.time * 9)) : 0
        for (let i = 0; i < feet.length; i++) {
          const dir = i * 2 - 1
          const foot = p.step === undefined ? { along: 0, lift: 0 } : gait(p.step, dir)
          feet[i].position.set(21 * dir + foot.along * (p.dx ?? 0), foot.along * (p.dy ?? 0) - 1)
          feet[i].alpha = Math.max(0.08, 0.79 - 0.53 * hop - foot.lift * 0.04)
        }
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
