import { bridge as B } from './config'
export const edges = ['top', 'right', 'bottom', 'left'] as const
export type Edge = (typeof edges)[number]
export type Peer = { id: string; end?: number; hidden?: number; offline?: number }
export type Path = { from: string; to: string; start: number; duration: number }
export type Link = { a: string; b: string; out: Edge; into: Edge }
export type Room = {
  peers: Peer[]
  links: Link[]
  swipe?: { id: string; edge: Edge; at: number }
  here: string
  walk?: Path
  trips: number
  updated: number
}
export type Command =
  | { type: 'enter' | 'exit'; edge: Edge }
  | { type: 'cross' | 'raise' | 'lower' | 'visible' | 'hidden' | 'reset' }
export function newRoom(now: number): Room {
  return { peers: [], links: [], here: '', trips: 0, updated: now }
}
export function connect(room: Room, id: string) {
  const p = room.peers.find((p) => p.id === id)
  if (p) {
    delete p.offline
    delete p.hidden
    return true
  }
  if (room.peers.length >= B.maxPhones) return false
  room.peers.push({ id })
  room.here ||= id
  return true
}
export function deadline(p: Peer) {
  return Math.min(p.end ?? Infinity, p.hidden ?? Infinity, p.offline ?? Infinity)
}
export function due(room: Room) {
  const w = room.walk
  return Math.min(
    ...room.peers.map(deadline),
    w ? w.start + w.duration : Infinity,
    room.swipe ? room.swipe.at + B.strokeMs : Infinity,
    room.updated + B.sessionMs,
  )
}
export function advance(r: Room, t: number) {
  const cutoff = Math.min(...r.peers.map(deadline))
  const w = r.walk
  if (w && Math.min(t, cutoff) >= w.start + w.duration) {
    r.here = w.to
    r.trips++
    delete r.walk
  }
  if (r.swipe && r.swipe.at + B.strokeMs <= t) delete r.swipe
  if (cutoff > t) return
  if (r.walk) {
    r.here = cutoff >= r.walk.start + r.walk.duration / 2 ? r.walk.to : r.walk.from
    delete r.walk
  }
  r.links = []
  delete r.swipe
  for (const p of r.peers)
    if (deadline(p) <= t) {
      delete p.end
      delete p.hidden
      delete p.offline
    }
}
export function act(r: Room, id: string, c: Command, t: number) {
  advance(r, t)
  const p = r.peers.find((p) => p.id === id)
  if (!p) return
  r.updated = t
  const l = r.links[0]
  switch (c.type) {
    case 'exit':
      if (!l && edges.includes(c.edge)) r.swipe = { id, edge: c.edge, at: t }
      break
    case 'enter':
      if (!l && r.swipe && r.swipe.id !== id && edges.includes(c.edge)) {
        r.links.push({ a: r.swipe.id, b: id, out: r.swipe.edge, into: c.edge })
        delete r.swipe
      }
      break
    case 'reset':
      if (!r.walk) {
        r.links = []
        delete r.swipe
      }
      break
    case 'cross':
      if (l && r.here === id && !r.walk) {
        r.walk = { from: id, to: l.a === id ? l.b : l.a, start: t + B.startMs, duration: B.walkMs }
      }
      break
    case 'raise':
      if (l) p.end ??= t + B.warningMs
      break
    case 'lower':
      delete p.end
      break
    case 'hidden':
      p.hidden ??= t + B.graceMs
      break
    case 'visible':
      delete p.hidden
      break
  }
}
export type XY = { x: number; y: number }
export function seam(edge: Edge, width: number, height: number): XY {
  return {
    x: edge === 'left' ? 0 : edge === 'right' ? width : width / 2,
    y: edge === 'top' ? 0 : edge === 'bottom' ? height : height / 2,
  }
}
export function nearest(p: XY, w: number, h: number) {
  const d = [p.y, w - p.x, h - p.y, p.x]
  return edges[d.indexOf(Math.min(...d))]
}
// During the handoff each viewport clips the body on its own half of the seam.
export function position(r: Room, id: string, t: number, w: number, h: number) {
  const a = r.walk,
    link = r.links[0]
  const home = { x: w / 2, y: h / 2 }
  if (!a || !link) return r.here === id ? { ...home, phase: 0, walking: false } : null
  const end = seam(link.a === id ? link.out : link.into, w, h)
  const phase = Math.max(0, Math.min(1, (t - a.start) / a.duration))
  const u = 2 * (a.from === id ? phase : 1 - phase)
  return {
    x: home.x + (end.x - home.x) * u,
    y: home.y + (end.y - home.y) * u,
    phase,
    walking: phase > 0 && phase < 1,
  }
}
