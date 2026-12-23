import { moderation as P, type Biome } from './config'
import { active, postcard, requireRule, type Save } from './life'

export type Encounter = { id: string; nick: string; biome: Biome }
const entry = ({ id, nick, biome }: Save): Encounter => ({ id, nick, biome })
export function isBlocked(a: Save, b: Save) {
  return !!(a.blocked?.some((p) => p.id === b.id) || b.blocked?.some((p) => p.id === a.id))
}
export function available(a: Save, b: Save) {
  requireRule(a.id !== b.id && !isBlocked(a, b), 'These islands cannot meet.')
}
export function encountered(a: Save, b: Save) {
  available(a, b)
  for (const [s, other] of [
    [a, b],
    [b, a],
  ]) {
    s.recent = [entry(other), ...(s.recent || []).filter((p) => p.id !== other.id)].slice(0, P.recent)
  }
}
export function knows(s: Save, id: string) {
  return (
    s.id !== id &&
    !!(
      s.recent?.some((p) => p.id === id) ||
      s.blocked?.some((p) => p.id === id) ||
      s.guests?.includes(id) ||
      active(s)?.visit?.host === id
    )
  )
}
// Ownership never moves to a host. Remove the two references atomically,
// including the guest list on the island the visitor is leaving.
export function separate(a: Save, b: Save, t: number) {
  for (const [owner, host] of [
    [a, b],
    [b, a],
  ]) {
    for (const p of owner.pets) {
      if (p.visit?.host !== host.id || p.location !== host.id) continue
      requireRule(!owner.travelling, 'Wait for the crossing to finish.')
      p.location = owner.id
      delete p.visit
      postcard(owner, t, p.name + ' is back home safely.')
    }
    if (host.guests?.includes(owner.id)) host.guests = host.guests.filter((id) => id !== owner.id)
  }
}
export function block(s: Save, other: Save, t: number) {
  requireRule(knows(s, other.id), 'Choose someone you met.')
  if (s.blocked?.some((p) => p.id === other.id)) return
  requireRule(
    (s.blocked?.length || 0) < P.blocked,
    'Your list is full. Check blocked islands in Settings.',
  )
  separate(s, other, t)
  s.recent = s.recent?.filter((p) => p.id !== other.id)
  s.blocked = [entry(other), ...(s.blocked || [])]
}
export function unblock(s: Save, id: string) {
  requireRule(
    s.blocked?.some((p) => p.id === id),
    'This island is not on your list.',
  )
  s.blocked = s.blocked!.filter((p) => p.id !== id)
}
