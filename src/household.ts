import { growth } from '../shared/memory'
import { type Pet, type Save, stage } from '../shared/life'
import { scene } from './ui'
import { now } from './store'
import type { Point } from './scene'
import { clamp } from './paint'
import { chirp } from './audio'

type Relative = {
  pet: Pet
  actor: ReturnType<typeof scene.companion>
  x: number
  y: number
  size: number
  next: number
  phase: number
}

// Non-active household members live on their own island. Only the active
// companion is eligible to travel. Never synthesize another player's guest here.
export class Household {
  private locals: Relative[] = []
  refresh(s: Save) {
    const resting = s.pets.filter((p) => p.id !== s.active && p.location === s.id && !p.hidden)
    const before = this.locals
    for (const r of before) if (!resting.some((p) => p.id === r.pet.id)) r.actor.destroy()
    this.locals = resting.map((pet, i) => {
      const existing = before.find((r) => r.pet.id === pet.id)
      if (existing) {
        existing.pet = pet
        existing.next = 0
        return existing
      }
      return {
        pet,
        x: i ? 131 : -131,
        y: 35,
        size: 0.78,
        actor: scene.companion(pet.genes, 232),
        next: 0,
        phase: pet.genes.voice * 0.23,
      }
    })
    for (const r of this.locals) r.actor.holder.visible = !s.meeting
  }
  at(pt: Point) {
    for (const r of this.locals) {
      if (!r.actor.holder.visible) continue
      if (Math.hypot((pt.x - r.x) / (69 * r.size), (pt.y - r.y + 83 * r.size) / (90 * r.size)) <= 1) {
        if (!r.pet.sleeping) chirp(r.pet.genes)
        return r.pet.id
      }
    }
  }
  frame(s: Save, focus: Point, dt: number) {
    if (!this.locals.length || s.meeting) return
    const t = scene.t
    for (const [i, r] of this.locals.entries()) {
      const side = i ? 1 : -1
      const p = r.pet,
        age = stage(p, now())
      const breathingRoom =
        p.sleeping || scene.reduced ? 0 : clamp((140 - Math.abs(focus.x - r.x)) * 0.33, 0, 31)
      const x = side * (131 + breathingRoom)
      const y = i ? 36 : 50
      // Keep a clear lane for the selected companion approaching a gathering spot.
      const delta = x - r.x
      const walk = !scene.reduced && !p.sleeping && Math.abs(delta) > 1
      const step = walk ? clamp(delta, -111 * dt, 111 * dt) : delta
      r.y = y
      r.x += step
      r.phase += Math.abs(step) / r.size
      if (t < r.next && !walk) continue
      r.next = t + (p.sleeping ? 0.09 : 0.048)
      r.size =
        (age === 'Baby' ? 0.67 : age === 'Young' ? 0.74 : 0.8) *
        clamp((0.45 * scene.zoom) / scene.scale, 1, 1.18)
      const tracking = scene.look(r.x, r.y)
      r.actor.place(r.x, r.y, r.size, {
        time: t + 0.43 * i + p.genes.voice * 0.18,
        step: walk ? r.phase : undefined,
        dx: walk ? Math.sign(step) : 0,
        lookX: clamp((focus.x - r.x) / 260, -0.86, 0.86),
        lookY: clamp((focus.y - r.y) / 160, -0.8, 0.8),
        ...tracking,
        mood: p.sleeping ? 'sleep' : 'idle',
        native: p.native,
        changes: growth(p.memory),
        cold: s.biome === 'Snow',
      })
    }
  }
}
