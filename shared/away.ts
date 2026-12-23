import { available, encountered } from './safety'
import { active, postcard, requireRule, type Save } from './life'
import { meetup as M } from './config'

export type BoardingPass = { nick: string; biome: Save['biome']; name: string; expires: number }
export type Passage =
  | { kind: 'issue' | 'cancel'; op: string; revision: number }
  | { kind: 'check' | 'accept'; op: string; link: string; revision: number }

function ready(s: Save) {
  const p = active(s)
  requireRule(
    p && p.location === s.id && !p.hidden && !p.sleeping && !s.meeting && !s.travelling,
    'Bring your companion home, wake them and leave the bridge first.',
  )
  return p
}
export function issue(s: Save, ticket: string, t: number) {
  const p = ready(s)
  s.trip = { ticket, pet: p.id, expires: t + M.farawayMs }
}
export function boarding(host: Save, owner: Save | undefined, ticket: string, t: number): BoardingPass {
  requireRule(
    owner && host.id !== owner.id && owner.trip?.ticket === ticket && owner.trip.expires > t,
    'This visit link has expired, been replaced or was already used.',
  )
  available(owner, host)
  const p = ready(owner)
  requireRule(owner.trip.pet === p.id, 'This link is closed.')
  requireRule(
    active(host) && !host.meeting && !host.travelling,
    'Leave your current meetup before hosting.',
  )
  requireRule(
    !host.guests?.includes(owner.id) && (host.guests?.length || 0) < M.maxGuests,
    'Check your current guests before hosting.',
  )
  return { nick: owner.nick, name: p.name, biome: owner.biome, expires: owner.trip.expires }
}
export function accept(host: Save, owner: Save, ticket: string, t: number) {
  boarding(host, owner, ticket, t)
  encountered(host, owner)
  const pet = active(owner)!
  pet.location = host.id
  pet.visit = { host: host.id, nick: host.nick, biome: host.biome, guestAt: t, faraway: true }
  delete owner.trip
  host.guests = [...(host.guests || []), owner.id]
  postcard(owner, t, pet.name + ' set sail to ' + host.nick + '’s island. Back tomorrow!')
  postcard(host, t, pet.name + ' arrived from ' + owner.nick + '’s island for a day.')
}
