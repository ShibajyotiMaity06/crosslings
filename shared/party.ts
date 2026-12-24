import type { Mode, Phase, Print, Trail } from './step'
import type { Action, Duel } from './duel'
import { W } from './config'
export type Player = Print & { name: string; animal: number; avatar: number; phase: Phase }
export type Note = { from: string; body: string; kind: 'entry' | 'photo' | 'story'; at: number }
export type Match = { names: [string, string]; state: Duel; start: number }
export type Race = { start: number; scores: Record<string, number>; winner?: string }
export type Book = { notes: Note[]; routes: Trail[]; prints: Print[] }
export type Post =
  | { kind: 'join'; player: Player }
  | { kind: 'step'; player: Player }
  | { kind: 'hello' | 'invite' | 'accept' | 'block'; to: string }
  | { kind: 'entry' | 'photo' | 'story' | 'emote'; body: string }
  | { kind: 'dm'; to: string; body: string }
  | { kind: 'route'; trail: Trail }
  | { kind: 'race' | 'sync' }
  | { kind: 'hit'; move: Action }
export type News =
  | { kind: 'welcome'; book: Book; members: Player[]; race?: Race }
  | { kind: 'step'; player: Player; print?: Print }
  | { kind: 'left'; name: string }
  | { kind: 'alert'; body: string }
  | { kind: 'note'; note: Note }
  | { kind: 'hello' | 'invite' | 'dm' | 'emote'; from: string; body: string }
  | { kind: 'route'; trail: Trail }
  | { kind: 'race'; race: Race }
  | { kind: 'duel'; match: Match }
export const validName = (v: unknown): v is string =>
  typeof v === 'string' && /^[a-zA-Z][\w-]{1,15}$/.test(v) && !Object.hasOwn(Object.prototype, v)
export function position(v: unknown): v is Print {
  if (!v || typeof v !== 'object') return false
  const { x, z, yaw } = v as Print
  return [x, z, yaw].every((n) => Number.isFinite(n) && Math.abs(n) < 1e6)
}
export function cleanPlayer(p: Player): Player | null {
  if (
    !position(p) ||
    !validName(p.name) ||
    ![0, 1, 2].includes(p.animal) ||
    ![0, 1].includes(p.avatar) ||
    !['idle', 'walking', 'running', 'sleeping', 'packing', 'fighting'].includes(p.phase)
  )
    return null
  const { name, animal, avatar, phase, x, z, yaw } = p
  return { name, animal, avatar, phase, x, z, yaw }
}
export function cleanTrail(t: Trail, name: string): Trail | null {
  if (
    !t ||
    !Array.isArray(t.points) ||
    t.points.length < 3 ||
    t.points.length > W.maxPoints ||
    !Number.isInteger(t.seed) ||
    t.seed < 0 ||
    t.seed > 32749
  )
    return null
  const points = []
  let duration = -1,
    length = 0
  for (const sample of t.points) {
    if (!sample || typeof sample !== 'object') return null
    const { x, z, ms } = sample
    if (!position({ x, z, yaw: 0 }) || !Number.isFinite(ms) || ms <= duration || ms < 0 || ms > 86400000)
      return null
    if (points.length) {
      const last = points.at(-1)!
      length += Math.hypot(x - last.x, z - last.z)
    }
    duration = ms
    points.push({ x, z, ms })
  }
  if (
    length < W.loop ||
    Math.hypot(points[0].x - points.at(-1)!.x, points[0].z - points.at(-1)!.z) > W.home + 1
  )
    return null
  return { points, by: name, length, seed: t.seed }
}
export function available(mode: Mode, members: Player[], name: string) {
  return (
    members.length < (mode === 'duo' ? 2 : W.partyLimit) &&
    !members.some((p) => p.name.toLowerCase() === name.toLowerCase())
  )
}
