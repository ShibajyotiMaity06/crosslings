import { growth } from '../shared/memory'
import { type Pet, type Save, stage } from '../shared/life'
import { scene } from './ui'
import { now } from './store'
import type { Point } from './scene'
import { clamp } from './paint'
import { chirp } from './audio'
import { design } from '../shared/membership'

// A second terrace for larger families. Depth follows the paws, so
// walking to the front always puts a creature in front of the row behind.
const outskirts = [
  [-135, 50],
  [135, 34],
]
const terrace = [
  [-148, 105],
  [165, 89],
  [-110, -88],
  [114, -41],
  [-178, -13],
]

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
    const spots = resting.length > 2 ? terrace : outskirts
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
        x: spots[i][0],
        y: spots[i][1],
        size: 0.78,
        actor: scene.companion(pet.genes, 232),
        next: 0,
        phase: pet.genes.voice * 0.23,
      }
    })
    for (const r of this.locals) r.actor.holder.visible = !s.meeting
  }
  at(pt: Point) {
    for (const r of [...this.locals].sort((a, b) => b.y - a.y)) {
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
    const crowded = this.locals.length > 2
    const spots = crowded ? terrace : outskirts
    for (const [i, r] of this.locals.entries()) {
      const [homeX, homeY] = spots[i]
      const side = Math.sign(homeX) || (focus.x > 0 ? -1 : 1)
      const p = r.pet,
        age = stage(p, now())
      const breathingRoom =
        p.sleeping || scene.reduced
          ? 0
          : clamp(
              (129 - Math.hypot(focus.x - homeX, (focus.y - homeY) * 0.85)) * 0.4,
              0,
              crowded ? 20 : 31,
            )
      const x = homeX + side * breathingRoom
      // Keep a clear lane for the selected companion approaching a gathering spot.
      const dx = x - r.x,
        dy = homeY - r.y,
        len = Math.hypot(dx, dy)
      const walk = !scene.reduced && !p.sleeping && len > 1
      const step = walk ? Math.min(len, 111 * dt) : len
      r.y += (dy * step) / (len || 1)
      r.x += (dx * step) / (len || 1)
      r.phase += step / r.size
      if (t < r.next && !walk && step === 0) continue
      r.next = t + (p.sleeping ? 0.09 : crowded ? 0.075 : 0.048)
      r.size =
        (age === 'Baby' ? 0.67 : age === 'Young' ? 0.74 : 0.8) *
        (crowded ? (i >= 2 ? 0.79 : 0.9) : clamp((0.45 * scene.zoom) / scene.scale, 1, 1.18))
      const tracking = scene.look(r.x, r.y)
      r.actor.place(r.x, r.y, r.size, {
        time: t + 0.43 * i + p.genes.voice * 0.18,
        step: walk ? r.phase : undefined,
        dx: walk ? dx / len : 0,
        dy: walk ? dy / len : 0,
        lookX: clamp((focus.x - r.x) / 260, -0.86, 0.86),
        lookY: clamp((focus.y - r.y) / 160, -0.8, 0.8),
        ...tracking,
        mood: p.sleeping ? 'sleep' : 'idle',
        native: p.native,
        thread: design(s, now()),
        changes: growth(p.memory),
        cold: s.biome === 'Snow',
      })
    }
  }
}
