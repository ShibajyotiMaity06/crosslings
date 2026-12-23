import { shelter, warm, resolveRescue, type Warm, type Rescue } from './rescue'
import { hiding, hideMove, hideTimeout, type HideMove, type Hide } from './seek'
import { raceStart, boost, type Sprint, type Race } from './race'
import { kickoff, kick, expireBall, type Kick, type Pitch } from './football'
import { deadline, type Link } from './bridge'
import { festival as F } from './config'
import { active, requireRule } from './life'
import { awaken, strike, type Hollow, type Strike } from './hollow'
import type { Company, GatheringState } from './meet'

export type Kind = keyof typeof F.teams
export type Party = {
  id: string
  host: string
  kind: Kind
  seats: string[]
  ready: string[]
  until: number
  phase: 'waiting' | 'playing' | 'won' | 'lost' | 'cancelled'
  hollow?: Hollow
  football?: Pitch
  race?: Race
  rescue?: Rescue
  hide?: Hide
}
export type GameAction =
  | { type: 'inviteGame'; kind: Kind; seats: string[] }
  | { type: 'joinGame' | 'quitGame'; match: string }
  | Kick
  | Sprint
  | Warm
  | HideMove
  | Strike

export function connection(links: Link[], a: string, b: string) {
  return links.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))
}
// Use a contiguous path in the physical table, even if it bends or the
// invitation comes from a middle screen. Eliminate mirror duplicates.
export function lineups(
  r: Pick<GatheringState, 'links' | 'peers' | 'strays'>,
  host: string,
  kind: Kind,
) {
  const [min, max] = F.teams[kind]
  const choices: string[][] = []
  function extend(path: string[]) {
    const last = path.at(-1)!
    if (path.length >= min && path.includes(host) && path[0] < last) choices.push(path)
    if (path.length === max) return
    for (const p of r.peers)
      if (!path.includes(p.id) && connection(r.links, last, p.id)) extend([...path, p.id])
  }
  for (const p of r.peers) extend([p.id])
  return choices
    .filter(
      (path) => kind !== 'rescue' || r.strays?.some((e) => path.includes(e.a) && path.includes(e.b)),
    )
    .sort((a, b) => b.length - a.length)
}
export function underway(p?: Party): boolean {
  return p?.phase === 'playing' || p?.phase === 'waiting'
}
// The server stores one answer. Observers, seekers and newly connected
// phones receive only the hints until the round has ended.
export function partyView(p?: Party, viewer?: string): Party | undefined {
  if (!p?.hide || p.host === viewer || !underway(p)) return p
  const { answer, ...rest } = p.hide
  return { ...p, hide: rest }
}
export function gameDeadline(p?: Party) {
  return p && underway(p) ? p.until : Infinity
}
export function breakParty(p: Party | undefined, id: string) {
  if (p && underway(p) && p.seats.includes(id)) p.phase = 'cancelled'
}
export function expireGame(p: Party | undefined, t: number, all: Company) {
  if (!p || !underway(p) || p.until > t) return
  if (p.phase === 'playing' && p.rescue) {
    resolveRescue(
      p,
      p.seats.map((id) => all[id]),
      t,
    )
    return
  }
  if (p.phase === 'playing' && p.hide) {
    hideTimeout(p.hide)
    p.phase = p.hide.stage === 'late' ? 'lost' : 'won'
    return
  }
  if (p.phase === 'playing' && p.race) {
    p.phase = 'won'
    return
  }
  if (p.phase === 'playing' && p.football) {
    expireBall(p.football, t)
    if (p.football.stage === 'full') p.phase = 'won'
    else p.until = p.football.end
    return
  }
  if (p.hollow) p.hollow.phase = 'lost'
  p.phase = p.phase === 'waiting' ? 'cancelled' : 'lost'
}
function ready(r: GatheringState, all: Company, seats: string[]) {
  requireRule(
    seats.every((id) => {
      const peer = r.peers.find((q) => q.id === id)
      const s = peer && all[id],
        pet = s && active(s)
      return (
        peer &&
        deadline(peer) === Infinity &&
        pet &&
        pet.location === id &&
        !s!.travelling &&
        !r.deals.some((d) => d.a === id || d.b === id) &&
        !r.raids?.some((d) => d.host === id || d.owner === id)
      )
    }),
    'Bring everyone home and settle the bridges first.',
  )
}
export function gameAction(
  r: GatheringState,
  all: Company,
  id: string,
  a: GameAction,
  t: number,
  op: string,
) {
  const p = r.party
  if (a.type === 'inviteGame') {
    requireRule(!underway(p), 'A game is already open.')
    requireRule(
      typeof a.kind === 'string' && Object.hasOwn(F.teams, a.kind) && Array.isArray(a.seats),
      'Choose a game and its players.',
    )
    const seats = lineups(r, id, a.kind).find(
      (q) => q.length === a.seats.length && q.every((v, i) => v === a.seats[i]),
    )
    requireRule(seats, 'Line up the islands for this game.')
    ready(r, all, seats)
    r.party = {
      id: op,
      host: id,
      kind: a.kind,
      seats,
      ready: [id],
      phase: 'waiting',
      until: t + F.inviteMs,
    }
    return
  }
  requireRule(p && underway(p) && a.match === p.id && p.seats.includes(id), 'That game has closed.')
  if (a.type === 'quitGame') {
    p.phase = 'cancelled'
    return
  }
  ready(r, all, p.seats)
  if (a.type === 'joinGame') {
    requireRule(p.phase === 'waiting' && !p.ready.includes(id), 'Already joined.')
    p.ready.push(id)
    if (p.ready.length === p.seats.length) {
      p.phase = 'playing'
      if (p.kind === 'rescue') {
        const stray = r.strays?.find((e) => p.seats.includes(e.a) && p.seats.includes(e.b))
        requireRule(stray, 'No egg on this bridge.')
        p.rescue = shelter(stray, t)
        p.until = p.rescue.end
        r.strays = r.strays?.filter((e) => e !== stray)
      }
      if (p.kind === 'hide') {
        p.hide = hiding(p.seats.length, t)
        p.until = p.hide.end
      }
      if (p.kind === 'race') {
        p.race = raceStart(p.seats.length, t)
        p.until = p.race.end
      }
      if (p.kind === 'football') {
        p.football = kickoff(t)
        p.football.player = p.seats.indexOf(p.host)
        p.until = p.football.end
      }
      if (p.kind === 'hollow') {
        p.hollow = awaken(p.id, t)
        p.until = p.hollow.until
      }
    }
    return
  }
  requireRule(p.phase === 'playing', 'Wait for everyone to join.')
  if (a.type === 'warm' && p.kind === 'rescue' && p.rescue) {
    warm(p, id, a.on, t)
    return
  }
  if ((a.type === 'hide' || a.type === 'search') && p.kind === 'hide' && p.hide) {
    hideMove(p.hide, id === p.host, p.seats.length, id, a, t)
    p.until = p.hide.end
    if (p.hide.stage !== 'seeking') p.phase = 'won'
    return
  }
  if (a.type === 'boost' && p.kind === 'race' && p.race) {
    boost(p.race, p.seats.indexOf(id), a, t)
    p.until = p.race.end
    return
  }
  if (a.type === 'kick' && p.kind === 'football' && p.football) {
    kick(p.football, p.seats.indexOf(id), a, t)
    if (p.football.stage === 'full') p.phase = 'won'
    else p.until = p.football.end
    return
  }
  if (a.type === 'strike' && p.kind === 'hollow' && p.hollow) {
    strike(
      p.hollow,
      p.seats.map((k) => all[k]),
      all[id],
      a,
      t,
    )
    p.phase = p.hollow.phase
    p.until = p.hollow.until
    return
  }
  requireRule(false, 'Choose an action in the current game.')
}
