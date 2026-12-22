import { memories as M, day } from './config'
import type { Pet } from './life'

export type Experience =
  'feed' | 'play' | 'pet' | 'nap' | 'visit' | 'help' | 'raid' | 'defend' | 'robbed' | 'forgive' | 'hello'
export type Entry = { kind: Experience; who: string; at: number; text: string }
export type Memory = {
  events: Entry[]
  grudges: Record<string, { name: string; until: number }>
  habits: Partial<Record<Experience, number>>
  last: Partial<Record<Experience, number>>
  places: string[]
  personality?: number
}
export function forgiveOld(p: Pet, t: number) {
  const m = p.memory
  if (!m) return
  for (const [id, g] of Object.entries(m.grudges)) if (g.until <= t) delete m.grudges[id]
}
export function record(p: Pet, kind: Experience, who: string, t: number, id = '') {
  const m: Memory = (p.memory ??= { events: [], grudges: {}, habits: {}, last: {}, places: [] })
  forgiveOld(p, t)
  const lines: Record<Experience, string> = {
    feed: who + ' fed me a berry. It tasted like sunshine.',
    pet: who + ' gave me a cuddle. I leaned right in.',
    play: who + ' played ball with me. I caught it!',
    nap: 'I curled up for a nap while ' + who + ' watched over me.',
    visit: 'I crossed the water to visit ' + who + '.',
    help: 'I shared my berries with ' + who + '.',
    raid: 'I dashed home with treasure from ' + who + '.',
    defend: 'I guarded my island against ' + who + '.',
    robbed: who + ' took my treasure. I won’t forget that.',
    forgive: who + ' shared a berry. We made up.',
    hello: 'I met ' + who + ' by the bridge.',
  }
  if (kind === 'robbed' && id) m.grudges[id] = { name: who, until: t + M.grudgeMs }
  if (kind === 'feed' && id && m.grudges[id]) {
    delete m.grudges[id]
    kind = 'forgive'
  }
  const last = m.events[0]
  if (last?.kind === kind && last.who === who && t - last.at < 3000) return
  m.events.unshift({ kind, who, at: t, text: lines[kind] })
  m.events.length = Math.min(M.limit, m.events.length)
  if (kind === 'visit' && id && !m.places.includes(id) && m.places.length < M.habitMax) m.places.push(id)
  if (t - (m.last[kind] ?? -Infinity) < M.habitCooldown) return
  m.last[kind] = t
  m.habits[kind] = Math.min(M.habitMax, (m.habits[kind] || 0) + 1)
  const traits: Partial<Record<Experience, number>> = {
    visit: 1,
    play: 1,
    raid: 4,
    defend: 0,
    feed: 2,
    help: 3,
    nap: 5,
  }
  const style = traits[kind]
  const score = m.habits[kind]!
  if (
    style !== undefined &&
    score >= M.personalityAt &&
    score >= Math.max(...Object.keys(traits).map((k) => m.habits[k as Experience] || 0))
  )
    m.personality = style
}
export function disposition(p: Pet) {
  return p.memory?.personality ?? p.genes.personality
}
export function growth(m?: Memory) {
  const h = m?.habits ?? {}
  const amount = (n = 0) => Math.min(1, Math.max(0, (n - 1) / (M.habitMax - 1)))
  return {
    horns: amount((h.raid || 0) + (h.defend || 0)),
    wings: amount(m?.places.length),
    belly: amount(h.feed),
    glow: amount(h.help),
    moss: amount(h.nap),
  }
}
export function dreams(p: Pet, t: number) {
  return p.memory?.events.filter((e) => e.at <= t && e.at > t - day).slice(0, 5) ?? []
}
