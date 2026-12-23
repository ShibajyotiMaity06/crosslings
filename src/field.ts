import { garland, glimmer } from './pier'
import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js'
import { type Save, active, weather } from '../shared/life'
import { type Resource, resources, type Building, buildings, rules as R } from '../shared/config'
import { raid as Raid } from '../shared/config'
import { type Mood } from './creature'
import { scene, toast } from './ui'
import { now } from './store'
import { type Point } from './scene'
import { clamp, TAU } from './paint'
import { growth } from '../shared/memory'
import { Household } from './household'
import { Camera } from './camera'
import { freshBerry, makeBall } from './playthings'
import { note, chirp } from './audio'

const d = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const loc = (a: readonly number[]) => ({ x: a[0], y: a[1] })
export function bounded(p: Point) {
  const x = p.x,
    y = p.y - 37,
    k = Math.max(1, Math.hypot(x / 278, y / 107))
  return { x: x / k, y: y / k + 37 }
}
export class Field {
  save: Save
  camera: Camera
  companion: ReturnType<typeof scene.companion>
  view = new Graphics()
  marks = new Graphics()
  plots = new Map<Resource | Building, Container>()
  pantry = new Container()
  household = new Household()
  effects: { point: Point; start: number; kind: string }[] = []
  prints: { x: number; y: number; at: number; side: number }[] = []
  pos = { x: 0, y: 62 }
  target?: Point
  after?: () => void
  step = 0
  lastDraw = 0
  lastFoot = 0
  mood: Mood = 'idle'
  until = 0
  weather = ''
  playing = false
  ball?: { a: Point; b: Point; t: number; duration: number; arrived: boolean }
  private fetchToy = makeBall()
  private garlands = [garland(0), garland(1)]
  private highlights = new Map<Resource, Sprite>()
  private treat = freshBerry()
  private fedAt = -10
  private construction = new Map<Building, number>()
  lock = false
  onGather?: (kind: Resource) => void
  onPet?: () => void
  onRelative?: (id: string) => void
  onPlot?: (kind: Building) => void
  onClock?: () => void
  onPlay?: () => void
  onGround?: (pt: Point) => boolean
  onVisitFrame?: () => void
  constructor(s: Save) {
    this.save = s
    this.companion = scene.companion(active(s)!.genes, 360)
    scene.ground.addChild(this.marks)
    scene.front.addChild(...this.garlands, this.fetchToy, this.treat, this.view)
    const light = glimmer()
    for (const resource of resources) {
      const flash = new Sprite(light)
      flash.anchor.set(0.5)
      flash.visible = false
      flash.blendMode = 'add'
      scene.front.addChild(flash)
      this.highlights.set(resource, flash)
    }
    scene.title = false
    void scene.setBiome(s.biome)
    this.camera = new Camera(
      (p) => this.tap(p),
      () => this.pos,
    )
    void this.load()
    this.refresh(s)
    let last = 0
    scene.advance = (dt) => {
      this.camera.frame(dt)
      if (scene.t - last > 0.33) {
        this.onClock?.()
        last = scene.t
      }
      this.frame(dt)
      this.onVisitFrame?.()
    }
  }
  async load() {
    try {
      await Promise.all(
        [...resources, ...buildings].map((k) => Assets.load<Texture>('/art/' + k + '.webp')),
      )
    } catch {
      toast('Island details interrupted. Reconnecting…')
      if (navigator.onLine) window.setTimeout(() => void this.load(), 3000)
      else window.addEventListener('online', () => void this.load(), { once: true })
      return
    }
    for (const k of [...resources, ...buildings]) {
      const isResource = resources.includes(k as Resource)
      const plot = isResource ? R.spots[k as Resource] : R.plots[k as Building]
      const body = new Container(),
        shade = new Sprite(scene.shadow)
      const icon = new Sprite(await Assets.load<Texture>('/art/' + k + '.webp'))
      const size =
        k === 'watchtower' ? 198 : k === 'nest' ? 162 : k === 'shells' ? 83 : isResource ? 105 : 138
      shade.anchor.set(0.5)
      shade.setSize(size * 0.9, size * 0.26)
      icon.anchor.set(0.5, k === 'watchtower' ? 0.83 : 0.68)
      icon.setSize(size, size)
      body.addChild(shade, icon)
      body.position.set(...plot)
      body.zIndex = plot[1] - 14
      scene.people.addChild(body)
      body.visible = isResource || this.save.built.includes(k as Building)
      this.plots.set(k, body)
    }
    const nest = R.plots.nest
    this.pantry.position.set(nest[0] + 75, nest[1] + 21)
    this.pantry.zIndex = nest[1] + 21
    for (const k of ['berries', 'shells'] as const) {
      const piece = new Sprite(await Assets.load<Texture>('/art/' + k + '.webp'))
      piece.setSize(48, 48)
      piece.anchor.set(0.5, 0.7)
      piece.position.set(k === 'berries' ? -12 : 14, k === 'berries' ? -7 : 1)
      this.pantry.addChild(piece)
    }
    scene.people.addChild(this.pantry)
    this.stockpile()
  }
  stockpile() {
    const s = this.save
    this.pantry.visible = s.built.includes('nest')
    this.pantry.children.forEach(
      (sprite, i) => (sprite.visible = (i === 0 ? s.stock.berries : s.stock.shells) > 0),
    )
  }
  refresh(s: Save) {
    this.save = s
    scene.atmosphere.buildings(s.built)
    this.household.refresh(s)
    this.stockpile()
    this.weather = weather(s, now())
    const p = active(s)!
    if (
      s.travelling ||
      p.sleeping ||
      p.hidden ||
      p.location !== s.id ||
      !this.companion.holder.visible
    ) {
      this.ball = undefined
      this.fedAt = -10
      this.target = undefined
      this.after = undefined
    }
    if (p.sleeping || p.hidden) {
      this.pos = s.built.includes('nest') ? loc(R.plots.nest) : { x: 0, y: 72 }
    }
    this.companion.holder.visible = p.location === s.id && !p.hidden
    for (const [k, obj] of this.plots) {
      if (!resources.includes(k as Resource)) obj.visible = s.built.includes(k as Building)
    }
  }
  built(b: Building) {
    this.construction.set(b, scene.t)
    const where = loc(R.plots[b])
    this.burst(where)
    this.burst(where, 'ring')
  }
  burst(point: Point, kind = 'stars') {
    this.effects.push({ point, start: scene.t, kind })
  }
  react(mood: Mood, seconds: number) {
    this.mood = mood
    this.until = scene.t + seconds
  }
  walk(p: Point, done?: () => void) {
    this.target = bounded(p)
    this.after = done
  }
  feed() {
    const p = active(this.save)!
    if (p.hidden) {
      toast('Give it a moment. Your friend is feeling shy.')
      return
    }
    this.react('eat', 1.65)
    this.fedAt = scene.t
    chirp(p.genes)
  }
  toss(p?: Point) {
    if (this.ball) return
    const point = p ?? { x: this.pos.x > 0 ? -205 : 205, y: 88 }
    const destination = bounded(point)
    const duration = clamp(d(this.pos, destination) / 370, 0.39, 0.83)
    const trip = (this.ball = {
      a: { x: this.pos.x, y: this.pos.y - 81 },
      b: destination,
      t: scene.t,
      duration,
      arrived: false as boolean,
    })
    note(230, 570, 0, 0.21, 0.13)
    this.walk(destination, () => {
      trip.arrived = true
    })
  }
  tap(p: Point) {
    if (this.onGround?.(p) || this.lock || this.ball || this.save.travelling) return
    const pet = active(this.save)!,
      away = pet.location !== this.save.id
    const canWalk = !pet.hidden && !pet.sleeping && !away
    const onPet =
      !away && !pet.hidden && Math.hypot((p.x - this.pos.x) / 86, (p.y - this.pos.y + 97) / 106) <= 1
    if (this.playing && canWalk) {
      this.playing = false
      this.toss(p)
      return
    }
    for (const k of resources) {
      const pt = loc(R.spots[k])
      if (Math.hypot(p.x - pt.x, p.y - pt.y + 20) < 57) {
        if (this.save.regrow[k] > now()) {
          toast('Ready in ' + Math.ceil((this.save.regrow[k] - now()) / 1000) + 's')
          return
        }
        const done = () => this.onGather?.(k)
        if (canWalk) this.walk({ x: pt.x * 0.75, y: pt.y + 15 }, done)
        else done()
        return
      }
    }
    if (onPet) {
      this.onPet?.()
      return
    }
    const relative = this.household.at(p)
    if (relative) {
      this.onRelative?.(relative)
      return
    }
    for (const k of this.save.built) {
      const pt = loc(R.plots[k])
      if (d(pt, p) < 62) {
        this.onPlot?.(k)
        return
      }
    }
    if (canWalk && Math.hypot(p.x / 435, p.y / 243) < 1.1) {
      this.walk(p)
      this.burst(bounded(p), 'ring')
    }
  }
  get companionScale() {
    return Math.min(1.32, Math.max(1.04, (0.49 * scene.zoom) / scene.scale))
  }
  frame(dt: number) {
    const t = scene.t,
      pet = active(this.save)!
    let dx = 0,
      dy = 0,
      walk = false
    const scale = this.companionScale
    if (this.target) {
      const dist = d(this.target, this.pos)
      const step = Math.min(274 * dt, dist)
      if (dist < 1) {
        this.target = undefined
        const f = this.after
        this.after = undefined
        f?.()
      } else {
        dx = (this.target.x - this.pos.x) / dist
        dy = (this.target.y - this.pos.y) / dist
        this.pos.x += dx * step
        this.pos.y += dy * step
        this.step += step / scale
        walk = true
        if (this.step > this.lastFoot + 29) {
          this.lastFoot = this.step
          this.prints.push({ ...this.pos, at: t, side: this.prints.at(-1)?.side === 1 ? -1 : 1 })
        }
      }
    }
    this.household.frame(this.save, this.pos, dt)
    if (!this.save.travelling && this.companion.holder.visible && t - this.lastDraw > 1 / 38) {
      this.lastDraw = t
      this.companion.place(this.pos.x, this.pos.y, scale, {
        time: t,
        step: walk ? this.step : undefined,
        dx,
        dy,
        mood: pet.sleeping ? 'sleep' : !walk && t < this.until ? this.mood : 'idle',
        cold: this.save.biome === 'Snow',
        native: pet.native,
        changes: growth(pet.memory),
        ...scene.look(this.pos.x, this.pos.y),
      })
    }
    const g = this.view.clear(),
      ground = this.marks.clear()
    // The free, transferable garlands hang from the posts along the pier.
    const garlands = Math.min(2, this.save.decorations ?? Raid.initialDecor)
    for (const [row, sprite] of this.garlands.entries()) {
      sprite.visible = row < garlands
      sprite.tint = [1 - scene.dark * 0.31, 1 - scene.dark * 0.24, 1 - scene.dark * 0.12]
    }
    this.prints = this.prints.filter((p) => t - p.at < 3)
    for (const p of this.prints) {
      const alpha = 0.32 * (1 - (t - p.at) / 3)
      const x = p.x + p.side * 14
      const color = this.save.biome === 'Snow' ? 0x73baf6 : 0x71631c
      ground.ellipse(x, p.y, 6, 4).fill({ color, alpha })
      for (let i = -1; i <= 1; i++)
        ground.circle(x + i * 4, p.y - 6 + Math.abs(i), 1.85).fill({ color, alpha })
    }
    for (const [k, obj] of this.plots) {
      obj.tint = [1 - scene.dark * 0.37, 1 - scene.dark * 0.26, 1 - scene.dark * 0.09]
      if (!resources.includes(k as Resource)) {
        const when = this.construction.get(k as Building)
        if (when !== undefined) {
          const f = clamp((t - when) * 1.5)
          const pop = scene.reduced ? 1 : 1 - Math.cos(f * 11) * Math.pow(1 - f, 4)
          obj.scale.set(pop)
          if (f === 1) this.construction.delete(k as Building)
        }
        continue
      }
      const timer = this.save.regrow[k as Resource] - now()
      const corona = this.highlights.get(k as Resource)!
      corona.visible = timer <= 0
      if (timer <= 0) {
        obj.alpha = 1
        obj.scale.set(1 + Math.sin(t * 2 + obj.x) * 0.026)
        const x = obj.x + 29,
          y = obj.y - 56 + Math.sin(t * 3 + obj.x) * 4
        const size = 10 + Math.sin(t * 4 + obj.x) * 3.7
        corona.position.set(x, y)
        corona.setSize(size * 4.25)
        corona.alpha = 0.84 - 0.18 * scene.dark
        flash(g, x, y, size)
        flash(g, x - 16, y + 5, 5.5)
      } else {
        obj.scale.set(0.65)
        obj.alpha = 0.52
        const pct = 1 - timer / R.regrow[k as Resource]
        ground.circle(obj.x, obj.y, 23).stroke({ width: 5, color: 0x433426, alpha: 0.5 })
        ground
          .moveTo(obj.x, obj.y - 23)
          .arc(obj.x, obj.y, 23, -Math.PI / 2, TAU * pct - Math.PI / 2)
          .stroke({ width: 4, color: 0xffefac })
      }
    }
    if (pet.sleeping && this.companion.holder.visible) {
      const x = this.pos.x + 64,
        y = this.pos.y - 115
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.58 + i / 3) % 1
        const a = x + u * 37,
          b = y - u * 64,
          w = 12 + u * 15
        g.moveTo(a, b)
          .lineTo(a + w, b)
          .lineTo(a, b + w)
          .lineTo(a + w, b + w)
          .stroke({ color: 0xffffff, width: 4, alpha: 1 - u })
      }
    }
    this.fetchToy.visible = !!this.ball
    if (this.ball) {
      const { a, b, t: start, duration, arrived } = this.ball
      const u = t - start,
        f = clamp(u / duration)
      const x = a.x + (b.x - a.x) * f
      const groundY = a.y + 81 + (b.y - a.y - 81) * f
      const bounce = clamp((u - duration) / 0.29)
      const lift = 65 * (1 - f) + (f < 1 ? 4 * f * (1 - f) * 112 : 4 * bounce * (1 - bounce) * 31)
      const roll = Math.sign(b.x - a.x) * Math.min(1.16, u) * 7
      const squash = 1 - 0.18 * Math.exp(-Math.pow((u - duration) * 20, 2))
      this.fetchToy.position.set(x, groundY - lift - 21)
      this.fetchToy.rotation = roll
      this.fetchToy.setSize(53 / squash, 53 * squash)
      ground
        .ellipse(x, groundY, 22 + lift * 0.035, 7)
        .fill({ color: 0x322100, alpha: 0.31 - lift * 0.0013 })
      if (arrived && f >= 1) {
        this.ball = undefined
        this.react('play', 1.38)
        this.burst({ x: this.pos.x, y: this.pos.y - 43 })
        chirp(pet.genes)
        this.onPlay?.()
      }
    }
    const snackTime = t - this.fedAt
    this.treat.visible = snackTime >= 0 && snackTime < 1
    if (this.treat.visible) {
      const f = clamp(snackTime / 0.43)
      const bite = clamp((snackTime - 0.49) * 2)
      const side = (1 - f) * (this.pos.x < 0 ? 115 : -115)
      const y = this.pos.y - scale * (74 + 4 * pet.genes.legs) * f
      this.treat.position.set(
        this.pos.x + side,
        y - 53 * Math.sin(f * Math.PI) + Math.sin(snackTime * 13) * 5,
      )
      this.treat.setSize((61 - 52 * bite) * scale)
      this.treat.rotation = side * 0.015 + 0.21 * Math.sin(12 * t)
    } else if (this.fedAt > 0) {
      this.fedAt = -10
      this.burst({ x: this.pos.x, y: this.pos.y - 76 }, 'heart')
      note(600, 930, 0, 0.19)
    }
    this.effects = this.effects.filter((e) => t - e.start < 1)
    for (const e of this.effects) {
      const u = t - e.start
      if (e.kind === 'ring') {
        ground
          .ellipse(e.point.x, e.point.y, 7 + 37 * u, 4 + 22 * u)
          .stroke({ width: 4, color: 0xffffff, alpha: 1 - u })
      } else
        for (let i = 0; i < 9; i++) {
          const x = e.point.x + Math.sin(i * 2.39) * u * 105
          const y = e.point.y - (59 + Math.cos(i * 0.95) * 51) * u - 79 * Math.sin(u * 2.74)
          if (e.kind === 'heart' && i % 2 === 0) {
            g.moveTo(x, y + 14)
              .bezierCurveTo(x - 30, y - 5, x - 9, y - 19, x, y - 7)
              .bezierCurveTo(x + 9, y - 19, x + 30, y - 5, x, y + 14)
              .fill({ color: 0xff5283, alpha: 1 - u })
          } else flash(g, x, y, 12 * (1 - u))
        }
    }
    if (['Showers', 'Snowfall', 'Breezy'].includes(this.weather)) {
      const snow = this.weather === 'Snowfall',
        breeze = this.weather === 'Breezy'
      for (let i = 0; i < (breeze ? 17 : 94); i++) {
        const y = ((i * 347 + t * (snow ? 95 : breeze ? 48 : 604)) % 1900) - 950
        const x = ((i * 713 + 3000 + t * (breeze ? 210 : 44)) % 2400) - 1200 + Math.sin(i + t) * 13
        if (snow) g.circle(x, y, 3).fill({ color: 0xffffff, alpha: 0.71 })
        else if (breeze) g.ellipse(x, y, 7, 3).fill({ color: 0xd3f658, alpha: 0.65 })
        else
          g.moveTo(x, y)
            .lineTo(x - 4, y + 20)
            .stroke({ width: 1.7, color: 0xe0ffff, alpha: 0.53 })
      }
    }
  }
}
function flash(g: Graphics, x: number, y: number, k: number) {
  g.poly([
    x - k,
    y,
    x - 2,
    y - 2,
    x,
    y - k * 1.27,
    x + 2,
    y - 2,
    x + k,
    y,
    x + 2,
    y + 2,
    x,
    y + k * 1.27,
    x - 2,
    y + 2,
  ]).fill(0xfff5ae)
  g.circle(x, y, k * 0.32).fill(0xffffff)
}
