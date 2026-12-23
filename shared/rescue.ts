import { festival, rules } from './config'
import { postcard, requireRule, type Save } from './life'
import { randomGenes, type Genes } from './genes'
import type { Party } from './games'
const F = festival.rescue
export type Stray = { a: string; b: string; genes: Genes; name: string; egg: number }
export type Rescue = {
  animal: Stray
  start: number
  end: number
  last: number
  heat: number
  touch: number[]
}
export type Warm = { type: 'warm'; match: string; on: boolean }
export type RescueLog = { total: number; recent: { name: string; genes: Genes; at: number }[] }

export function washAshore(a: string, b: string, rng: () => number): Stray {
  return {
    a,
    b,
    name: F.names[Math.floor(rng() * F.names.length)],
    genes: randomGenes(rng),
    egg: Math.floor(rng() * rules.eggCount),
  }
}
export function shelter(animal: Stray, t: number): Rescue {
  return { animal, start: t, end: t + F.duration, last: t, heat: 0, touch: [0, 0] }
}
export function heatAt(s: Rescue, t: number) {
  const end = Math.min(s.end, ...s.touch, t)
  return Math.min(F.warm, s.heat + Math.max(0, end - s.last))
}
function update(s: Rescue, t: number) {
  s.heat = heatAt(s, t)
  s.last = t
  for (let i = 0; i < s.touch.length; i++) if (s.touch[i] <= t) s.touch[i] = 0
}
function schedule(s: Rescue) {
  return Math.min(
    s.end,
    ...s.touch.filter((x) => x > 0),
    s.touch.every((x) => x > 0) ? s.last + F.warm - s.heat : Infinity,
  )
}
// Each tap warms for a bounded interval. Overlap is integrated on changes
// and one alarm, never by counting client ticks. Closing a socket drops heat.
export function warm(p: Party, id: string, on: boolean, t: number) {
  const s = p.rescue!,
    i = p.seats.indexOf(id)
  requireRule(typeof on === 'boolean' && i >= 0 && t < s.end, 'Choose the egg on your bridge.')
  update(s, t)
  requireRule(s.touch[i] > 0 !== on, 'Your hand is already there.')
  s.touch[i] = on ? t + F.pulse : 0
  p.until = schedule(s)
}
export function cool(p: Party | undefined, id: string, t: number) {
  if (!p?.rescue || p.phase !== 'playing' || p.until <= t) return
  const i = p.seats.indexOf(id)
  if (i >= 0 && p.rescue.touch[i]) warm(p, id, false, t)
}
export function resolveRescue(p: Party, team: Save[], t: number) {
  const s = p.rescue!
  update(s, t)
  if (s.heat >= F.warm) {
    p.phase = 'won'
    const { genes, name } = s.animal
    for (const v of team) {
      const log = (v.rescues ??= { total: 0, recent: [] })
      log.total++
      log.recent = [{ genes, name, at: t }, ...log.recent].slice(0, F.recent)
      postcard(v, t, 'You warmed a wild egg together. ' + name + ' hatched and ran free.')
    }
  } else if (t >= s.end) p.phase = 'lost'
  else p.until = schedule(s)
}
