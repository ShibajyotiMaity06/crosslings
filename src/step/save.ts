import { W } from '../../shared/config'
import { settle, traveler, type Explorer, type Trail, type Print } from '../../shared/step'
import { validName, position } from '../../shared/party'
const key = 'wildstep.save.1'
export type Save = { p: Explorer; prints: Print[]; routes: Trail[] }
export function read(): Save | null {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null') as Save | null
    if (!data) return null
    const { p } = data
    if (
      !p ||
      !position(p) ||
      !validName(p.name) ||
      !Number.isFinite(p.hp) ||
      !W.spawns.some((s) => s === p.spawn) ||
      !W.pets[p.animal] ||
      !W.avatars[p.avatar] ||
      !Array.isArray(p.visited)
    )
      return null
    const now = Date.now()
    if (!['sleeping', 'packing'].includes(p.phase)) {
      p.phase = 'idle'
      p.stopped = now
      p.prompted = false
    }
    settle(p, now)
    return data
  } catch {
    return null
  }
}
export const fresh = (): Save => ({
  p: traveler('Scout' + Math.floor(100 + Math.random() * 900), 0, 0, 0),
  prints: [],
  routes: [],
})
export function save(s: Save) {
  try {
    localStorage.setItem(key, JSON.stringify(s))
    return true
  } catch {
    return false
  }
}
