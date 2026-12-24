import { W } from './config'
export type Point = { x: number; z: number }
export type Phase = 'idle' | 'walking' | 'running' | 'sleeping' | 'packing' | 'fighting'
export type Mode = 'solo' | 'nearby' | 'duo' | 'group'
export type Print = Point & { yaw: number }
export type Mark = Point & { ms: number }
export type Trail = { by: string; points: Mark[]; length: number; seed: number }
export type Explorer = Point & {
  name: string
  animal: number
  avatar: number
  spawn: number
  phase: Phase
  yaw: number
  hp: number
  updated: number
  ready: number
  stopped: number
  prompted: boolean
  distance: number
  night: number
  nature: number
  visited: string[]
  won: number
  next: number
  crowns: number
  seed: number
}
export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z)
export const origin = (spawn: number) => ({ x: 0, z: -spawn * W.span })
export function traveler(
  name: string,
  animal: number,
  avatar: number,
  spawn: number,
  now = Date.now(),
): Explorer {
  return {
    ...origin(spawn),
    name,
    animal,
    avatar,
    spawn,
    phase: 'idle',
    yaw: 0,
    hp: W.capacity,
    updated: now,
    ready: 0,
    stopped: now,
    prompted: false,
    distance: 0,
    night: 0,
    nature: 0,
    visited: [],
    won: 0,
    next: 0,
    crowns: 0,
    seed: 0,
  }
}
export function gait(speed: number): Phase {
  return speed < W.walk ? 'idle' : speed <= W.run ? 'walking' : 'running'
}
export function settle(p: Explorer, now: number) {
  const minutes = Math.max(0, now - p.updated) / 60000
  if (p.phase === 'sleeping') p.hp = Math.min(W.capacity, p.hp + (minutes * W.recovery) / 60)
  if (p.phase === 'packing' && p.ready <= now) {
    p.phase = 'idle'
    p.prompted = true
    p.stopped = now
  }
  p.updated = Math.max(now, p.updated)
}
export function rest(p: Explorer, now: number) {
  if (p.phase === 'fighting' || p.phase === 'packing') return
  settle(p, now)
  p.phase = 'sleeping'
  p.stopped = now
  p.prompted = false
}
export function pack(p: Explorer, now: number) {
  if (p.phase !== 'sleeping') return
  settle(p, now)
  p.phase = 'packing'
  p.ready = now + W.packing
}
export function move(
  p: Explorer,
  v: Point,
  speed: number,
  dt: number,
  now: number,
  dark: boolean,
  green: boolean,
) {
  settle(p, now)
  if (['fighting', 'packing', 'sleeping'].includes(p.phase)) return 0
  const act = gait(speed)
  if (act === 'idle' || !Math.hypot(v.x, v.z)) {
    if (p.phase !== 'idle') {
      p.phase = 'idle'
      p.stopped = now
      p.prompted = false
    }
    return 0
  }
  p.phase = act
  p.yaw = Math.atan2(-v.x, -v.z)
  const meters = (dt * speed) / 3.6
  const d = meters * W.ratio * (p.hp <= W.tired ? W.tiredFactor : 1)
  p.x -= Math.sin(p.yaw) * d
  p.z -= Math.cos(p.yaw) * d
  p.hp = Math.max(0, p.hp - ((act === 'walking' ? W.walkLoss : W.runLoss) * dt) / 60)
  p.distance += meters
  if (dark) p.night += meters
  if (green) p.nature += dt
  const key = [p.seed, Math.floor(p.x / W.span), Math.floor(p.z / W.span)].join('.')
  if (p.visited.length < W.coat && !p.visited.includes(key)) p.visited.push(key)
  return d
}
export function encounter(p: Explorer, mode: Mode, now: number) {
  return (
    mode === 'solo' &&
    (p.phase === 'idle' || p.phase === 'sleeping') &&
    now >= p.next &&
    now - p.stopped >= W.ambush &&
    p.hp >= 1
  )
}
export function hunterHP(won: number) {
  return Math.round(W.hunter * W.growth ** won)
}
export function endHunt(p: Explorer, hp: number, win: boolean, now: number) {
  p.hp = Math.max(0, Math.min(p.hp, hp))
  if (win) {
    p.won++
    p.next = now + W.victoryWait
  }
  p.phase = 'idle'
  p.stopped = now
  p.prompted = false
  p.updated = now
}
export function addMark(trail: Trail, p: Point, ms: number) {
  const last = trail.points.at(-1)
  if (last && distance(last, p) < 1) return
  if (last) trail.length += distance(last, p)
  if (trail.points.length >= W.maxPoints) trail.points = trail.points.filter((_, i) => !(i % 2))
  trail.points.push({ x: p.x, z: p.z, ms })
}
export function loop(t: Trail, p: Point) {
  return t.length >= W.loop && distance(t.points[0], p) < W.home
}
export function replay(t: Trail, ms: number) {
  const after = t.points.findIndex((q) => q.ms > ms)
  if (after < 1) return after === 0 ? t.points[0] : t.points.at(-1)!
  const a = t.points[after - 1],
    b = t.points[after],
    f = (ms - a.ms) / (b.ms - a.ms)
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f }
}
export type Fix = {
  latitude: number
  longitude: number
  accuracy: number
  time: number
  speed: number | null
}
export function grid(f: Fix) {
  const z = -f.latitude * 111320
  const row = Math.floor(z / W.cell)
  const x = f.longitude * 111320 * Math.cos(((((row + 0.5) * W.cell) / 111320) * Math.PI) / 180)
  const col = Math.floor(x / W.cell)
  // A lossy zone identifier. This is a proximity hint, never proof of a position.
  return {
    cell: ((Math.imul(row, 73856093) ^ Math.imul(col, 19349663)) >>> 0).toString(36),
    x: x - W.cell * (col + 0.5),
    z: z - W.cell * (row + 0.5),
  }
}
export function displacement(a: Fix, b: Fix) {
  const dt = (b.time - a.time) / 1000,
    x = (b.longitude - a.longitude) * 111320 * Math.cos((b.latitude * Math.PI) / 180),
    z = (a.latitude - b.latitude) * 111320
  const len = Math.hypot(x, z),
    speed = (len / dt) * 3.6
  if (dt <= 0 || dt > 20 || b.accuracy > W.maxAccuracy || speed > W.maxKmh) return null
  if (len < Math.max(0.6, b.accuracy * 0.16) || (b.speed != null && b.speed * 3.6 < W.walk))
    return { x: 0, z: 0, speed: 0 }
  return { x: x / len, z: z / len, speed: b.speed == null ? speed : Math.min(b.speed * 3.6, W.maxKmh) }
}
