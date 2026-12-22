import { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { deadline, type Edge, seam, type Link } from '../shared/bridge'
import { edgeOf, type Journey, type Profile, type PublicRoom } from '../shared/meet'
import { type Island } from './isle'
import { type Point } from './scene'
import { scene } from './ui'
import { clamp, mix, canvas, gradient, oval, line, glow, radial } from './paint'
import { projectStep, bridgeStride } from '../shared/projection'
import { seedRandom } from '../shared/genes'

// Approximate a common character height on screens with different pixel densities.
const seamScale = () => clamp(0.425 / scene.scale, 0.7, 1.55)
function tip(edge: Edge): Point {
  const p = seam(edge, scene.width, scene.height)
  return { x: (p.x - scene.cx) / scene.scale, y: (p.y - scene.cy) / scene.scale + 85 * seamScale() }
}
function half(w: Journey, links: Link[], me: string, now: number, base: Point) {
  const u = clamp((now - w.start) / w.duration) * (w.route.length - 1)
  const i = Math.min(w.route.length - 2, Math.floor(u)),
    f = u - i
  const a = w.route[i],
    b = w.route[i + 1]
  if (a !== me && b !== me) return
  const link = links.find((l) => edgeOf(l, a) && edgeOf(l, b))
  if (!link) return
  const dest = tip(edgeOf(link, me)!)
  const track = projectStep(base, dest, f, a === me)
  return track.visible ? track : undefined
}
function planks(edge: Edge) {
  const b = tip(edge)
  b.y -= 27
  const theta = Math.atan2(b.y, b.x),
    len = Math.hypot(b.x, b.y)
  const start = Math.min(
    len - 65,
    Math.pow((Math.cos(theta) / 405) ** 2 + (Math.sin(theta) / (edge === 'top' ? 340 : 206)) ** 2, -0.5),
  )
  const rand = seedRandom(87),
    w = Math.ceil(len - start + 130),
    factor = Math.min(1.55, 2300 / w)
  const c = canvas(w * factor, 208 * factor)
  c.scale(factor, factor)
  c.translate(22, 104)
  c.shadowColor = '#0b3449a8'
  c.shadowBlur = 13
  c.shadowOffsetX = 9
  c.shadowOffsetY = 15
  c.fillStyle = '#5b321e'
  c.fillRect(1, -53, w, 106)
  c.shadowColor = 'transparent'
  const n = Math.ceil(w / 33)
  for (let i = 0; i < n; i++) {
    const x = i * 33 + 1
    c.save()
    c.translate(x + 15, 0)
    c.rotate((rand() - 0.5) * 0.046)
    const h = 58 + rand() * 4
    c.fillStyle = '#693319'
    c.beginPath()
    c.roundRect(-17, -h + 3, 33, h * 2 + 3, 4)
    c.fill()
    c.fillStyle = gradient(
      c,
      -16,
      0,
      16,
      0,
      '#f6c775',
      '#ecad5f',
      i % 3 === 0 ? '#c2793b' : '#d58949',
      '#b95d2f',
    )
    c.beginPath()
    c.roundRect(-16, -h, 31, h * 2, 4)
    c.fill()
    c.save()
    c.clip()
    for (let j = 0; j < 14; j++) {
      const u = rand() * 28 - 14,
        y = rand() * 140 - 70
      line(c, 0.55 + rand() * 1.3, j % 3 ? '#82391735' : '#ffda8c61', [
        u,
        y,
        u - 5 * rand(),
        y + 22,
        u + 5 * rand(),
        y + 39,
        u + 2,
        y + 85,
      ])
    }
    c.restore()
    for (const sign of [-1, 1]) {
      glow(c, 0, sign * 53, 28, 35, '#64291c91')
      oval(c, 1, sign * 46, 4.5, 4.5, '#793f20')
      oval(c, 0, sign * 46, 3.6, 3.5, radial(c, -1, sign * 46 - 2, 5, '#d7ad7e', '#6c4235', '#432523'))
    }
    c.restore()
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < n; i += 4) {
      const x = i * 33 + 15,
        y = sign * 62
      line(c, 8, '#61371e', [x, y, x + 60, y - sign * 15, x + 132, y])
      line(c, 5, '#eaa75a', [x, y - 1, x + 60, y - sign * 15 - 1, x + 132, y - 1])
      line(c, 2, '#fff1b4', [x, y - 2, x + 60, y - sign * 15 - 2, x + 132, y - 2])
      glow(c, x + 4, y + 4, 27, 25, '#522710bb')
      oval(c, x, y, 14, 15, '#63331a')
      oval(c, x, y - 4, 14, 14, '#fcd180')
      oval(c, x, y - 6, 13, 13, '#6b3317')
      oval(c, x, y - 7, 11.6, 11.4, radial(c, x - 5, y - 13, 17, '#ffefa7', '#eaa75e', '#d27e3c'))
      oval(c, x, y - 7, 6.7, 6, '#ad65369e')
      oval(c, x, y - 7, 5, 4.7, '#e9aa68')
    }
  }
  const rail = new Sprite(Texture.from(c.canvas))
  rail.anchor.set(0, 0.5)
  rail.setSize(w, 208)
  rail.rotation = theta
  rail.position.set((start - 22) * Math.cos(theta), (start - 22) * Math.sin(theta))
  return rail
}

export class Crossing {
  deck = new Container()
  rails = new Map<Edge, Sprite>()
  layoutKey = ''
  actors = new Map<string, ReturnType<typeof scene.companion>>()
  visitors: Profile[] = []
  slots = new Map<string, Point>()
  room?: PublicRoom
  gesture?: { type: string; start: number }
  last = 0
  ball = new Graphics()
  constructor(private game: Island) {
    scene.root.addChildAt(this.deck, scene.root.getChildIndex(scene.island) + 1)
    scene.front.addChild(this.ball)
  }
  get me() {
    return this.game.save.id
  }
  update(room: PublicRoom | undefined, guests: Profile[]) {
    this.room = room
    const visitors = new Map<string, Profile>()
    for (const p of [...(room?.members || []), ...guests]) {
      if (
        p.id !== this.me &&
        (p.pet.location === this.me ||
          room?.walks.some((w) => w.owner === p.id && w.route.includes(this.me)))
      )
        visitors.set(p.id, p)
      else if (p.pet.location !== this.me) visitors.delete(p.id)
    }
    this.visitors = [...visitors.values()]
    for (const [id, item] of this.actors)
      if (!visitors.has(id)) {
        item.destroy()
        this.actors.delete(id)
      }
    for (const p of this.visitors) {
      if (!this.actors.has(p.id)) this.actors.set(p.id, scene.companion(p.pet.genes, 278))
    }
    this.slots.clear()
    const places = [
      [135, 67],
      [-135, 67],
      [57, 144],
      [-62, 136],
      [232, 36],
      [-220, 32],
    ]
    this.visitors.forEach((p, i) => {
      const [x, y] = places[i % places.length]
      this.slots.set(p.id, { x, y })
    })
    this.updateRails()
    if (!room?.walks.some((w) => w.owner === this.me)) this.game.field.refresh(this.game.save)
  }
  updateRails() {
    const edges = (this.room?.links || []).map((l) => edgeOf(l, this.me)).filter((e): e is Edge => !!e)
    const key = [scene.width, scene.height, ...edges].join('.')
    if (key === this.layoutKey) return
    this.layoutKey = key
    for (const rail of this.rails.values()) rail.destroy({ texture: true, textureSource: true })
    this.rails.clear()
    for (const e of edges) {
      const g = planks(e)
      this.deck.addChild(g)
      this.rails.set(e, g)
    }
  }
  frame(now: number) {
    this.updateRails()
    if (!this.room && !this.actors.size) return
    const f = this.game.field
    if (this.room?.peers.some((p) => deadline(p) < Infinity)) this.deck.x = Math.sin(scene.t * 65) * 5
    else this.deck.x = 0
    const own = this.room?.walks.find((w) => w.owner === this.me)
    const scale = this.visitors.length > 1 ? 0.78 : this.visitors.length ? 0.96 : 1.08
    const anim = this.gesture
    this.ball.clear()
    if (anim) {
      const t = (scene.t - anim.start) / 1.6
      if (t >= 1) this.gesture = undefined
      else if (anim.type === 'ball') {
        const x = 65 - 71 * Math.cos(t * 12.56),
          y = -15 - Math.abs(Math.sin(t * 12.56)) * 100
        this.ball
          .circle(x, y, 20)
          .fill(0xff5736)
          .circle(x - 6, y - 5, 8)
          .fill(0xffe859)
      }
    }
    if (own) {
      const p = half(own, this.room!.links, this.me, now, f.pos)
      f.companion.holder.visible = !!p
      if (p) {
        const size = mix(f.companionScale, seamScale(), p.blend)
        f.companion.place(p.x, p.y, size, {
          time: (now - own.start) / 1000,
          dx: p.dx,
          dy: p.dy,
          step: bridgeStride(p.step, size),
          native: this.game.petData.native,
        })
      }
    }
    const moving = !!this.room?.walks.length
    if (!moving && scene.t - this.last < 1 / 32) return
    this.last = scene.t
    for (const v of this.visitors) {
      const base = this.slots.get(v.id)!,
        actor = this.actors.get(v.id)!
      const w = this.room?.walks.find((w) => w.owner === v.id)
      const p = w ? half(w, this.room!.links, this.me, now, base) : undefined
      actor.holder.visible = !!p || (!w && v.pet.location === this.me)
      if (!actor.holder.visible) continue
      const size = p ? mix(scale, seamScale(), p.blend) : scale
      actor.place(p?.x ?? base.x, p?.y ?? base.y, size, {
        time: w ? (now - w.start) / 1000 : scene.t,
        dx: p?.dx,
        dy: p?.dy,
        step: p ? bridgeStride(p.step, size) : undefined,
        mood: this.gesture ? 'happy' : v.pet.sleeping ? 'sleep' : 'idle',
        outfit: v.pet.visit?.outfit,
        native: v.pet.native,
        ...(p ? {} : scene.look(base.x, base.y)),
      })
    }
  }
}
