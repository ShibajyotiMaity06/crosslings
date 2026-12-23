import { block, available, encountered } from './safety'
import { design } from './membership'
import { washAshore, cool, type Stray } from './rescue'
import {
  partyView,
  breakParty,
  expireGame,
  gameDeadline,
  gameAction,
  underway,
  type GameAction,
  type Party,
} from './games'
import { record } from './memory'
import { raidMove, startRaid, resolveRaid, type Chase, type RaidAction } from './raid'
import { type Edge, type Link, type Peer, edges, deadline } from './bridge'
import {
  day,
  wonders,
  wonderKeys,
  raid as Raid,
  inheritance as I,
  meetup as M,
  bridge as B,
  resources,
  outfits,
  rules as R,
  type Resource,
  type Outfit,
  type Biome,
} from './config'
import { type Save, type Pet, type Bond, active, meter, requireRule, postcard, stage } from './life'
import { makeEggs } from './genetics'
export type Company = Record<string, Save>
export type Journey = { owner: string; route: string[]; start: number; duration: number }
export type Proposal = {
  id: string
  a: string
  b: string
  expires: number
} & ({ type: 'trade'; give: Resource; take: Resource } | { type: 'egg'; parents: [string, string] })
export type GatheringState = {
  peers: Peer[]
  links: Link[]
  walks: Journey[]
  swipe?: { id: string; edge: Edge; at: number }
  deals: Proposal[]
  expires: number
  sequence: number
  seen: string[]
  strays?: Stray[]
  party?: Party
  raiders?: string[]
  raids?: Chase[]
}
export type MeetAction =
  | { type: 'block'; to: string }
  | GameAction
  | RaidAction
  | { type: 'exit' | 'enter'; edge: Edge }
  | { type: 'go'; to: string }
  | { type: 'greet' | 'ball' | 'share'; to: string }
  | { type: 'offer'; to: string; give: Resource; take: Resource }
  | { type: 'family'; to: string }
  | { type: 'accept' | 'decline'; deal: string }
  | { type: 'raise' | 'lower' | 'visible' | 'hidden' | 'leave' }
export type ShowPet = Pick<
  Pet,
  | 'id'
  | 'name'
  | 'location'
  | 'genes'
  | 'born'
  | 'visit'
  | 'sleeping'
  | 'hidden'
  | 'native'
  | 'generation'
> & { thread?: import('./config').Thread }
export type Profile = { id: string; nick: string; biome: Biome; pet: ShowPet }
export type PublicRoom = Omit<GatheringState, 'seen'> & { members: Profile[] }
export type GuestAction = { owner: string; kind: 'feed' | 'dress'; outfit?: Outfit }
export const empty = (t: number): GatheringState => ({
  peers: [],
  links: [],
  walks: [],
  deals: [],
  expires: t + M.roomMs,
  sequence: 0,
  seen: [],
})
export function profile(s: Save): Profile {
  const { id, name, location, genes, born, visit, sleeping, hidden, native, generation } = active(s)!
  return {
    id: s.id,
    nick: s.nick,
    biome: s.biome,
    pet: {
      id,
      name,
      location,
      genes,
      born,
      visit,
      sleeping,
      hidden,
      native,
      generation,
      thread: design(s, Date.now()),
    },
  }
}
export function view(room: GatheringState, people: Company, viewer?: string): PublicRoom {
  const { seen, ...state } = room
  return {
    ...state,
    party: partyView(room.party, viewer),
    members: room.peers.map((p) => profile(people[p.id])),
  }
}
export function path(links: Link[], from: string, to: string) {
  const lines = [[from]],
    seen = new Set([from])
  for (const route of lines) {
    const at = route[route.length - 1]
    if (at === to) return route
    for (const l of links) {
      const next = l.a === at ? l.b : l.b === at ? l.a : null
      if (!next || seen.has(next)) continue
      lines.push([...route, next])
      seen.add(next)
    }
  }
  return []
}
// The two climates must physically share an edge. Anyone who can walk
// to it can witness the discovery, including a friend joining later.
function discover(room: GatheringState, all: Company, t: number) {
  for (const link of room.links) {
    const first = all[link.a].biome,
      second = all[link.b].biome
    const key = wonderKeys.find((k) => {
      const [a, b] = wonders[k].pair
      return (first === a && second === b) || (first === b && second === a)
    })
    if (!key) continue
    for (const { id } of room.peers) {
      const save = all[id]
      if (save.secrets?.[key] !== undefined || !path(room.links, id, link.a).length) continue
      save.secrets ??= {}
      save.secrets[key] = t
      postcard(save, t, 'Discovered ' + wonders[key].name + ' where ' + first + ' meets ' + second + '.')
    }
  }
}
export function edgeOf(l: Link, id: string): Edge | undefined {
  return l.a === id ? l.out : l.b === id ? l.into : undefined
}
export function joinRoom(room: GatheringState, all: Company, id: string, code: string) {
  const s = all[id]
  const others = room.peers.filter((p) => p.id !== id).map((p) => all[p.id])
  for (const other of others) available(s, other)
  join(room, s, code)
  for (const other of others) encountered(s, other)
}
export function join(room: GatheringState, s: Save, code: string) {
  requireRule(active(s), 'Hatch your first egg to visit islands.')
  requireRule(!active(s)?.visit?.faraway, 'Your companion is on a faraway visit for a day.')
  delete s.trip
  requireRule(!s.meeting || s.meeting.code === code, 'Leave your current bridge before joining another.')
  const p = room.peers.find((p) => p.id === s.id)
  if (!p) {
    requireRule(room.peers.length < M.maxPhones, 'All five places are taken.')
    room.peers.push({ id: s.id })
  } else {
    delete p.hidden
    delete p.offline
  }
  s.meeting = { code, until: room.expires }
}
export function nextDeadline(room: GatheringState) {
  return Math.min(
    room.expires,
    gameDeadline(room.party),
    ...(room.raids ?? []).map((c) => c.trapped ?? Infinity),
    ...room.peers.map(deadline),
    ...room.walks.map((w) => w.start + w.duration),
    ...room.deals.map((x) => x.expires),
    room.swipe ? room.swipe.at + B.strokeMs : Infinity,
  )
}
export function islandAt(w: Journey, t: number) {
  const f = Math.max(0, Math.min(1, (t - w.start) / w.duration))
  return w.route[Math.round(f * (w.route.length - 1))]
}
function land(all: Company, walk: Journey, when: number) {
  const s = all[walk.owner],
    p = active(s)!
  const id = islandAt(walk, when)
  p.location = id
  delete s.travelling
  if (id === s.id) {
    delete p.visit
    return
  }
  const host = all[id]
  p.visit = { host: id, nick: host.nick, biome: host.biome }
  record(p, 'visit', host.nick, when, host.id)
}
function checkGuests(r: GatheringState, all: Company, t: number) {
  for (const s of Object.values(all)) {
    const p = active(s)!
    const v = p.visit
    if (!v || p.visit?.faraway || p.location === s.id) continue
    const host = all[v.host]
    const linked = host && path(r.links, s.id, v.host).length > 0
    if (v.guestAt !== undefined && linked) {
      p.location = s.id
      s.souvenirs = Array.from(new Set([...(s.souvenirs || []), host.biome]))
      postcard(
        s,
        t,
        p.name + ' brought back a souvenir from ' + host.nick + '’s ' + host.biome + ' island.',
      )
      delete p.visit
      host.guests = host.guests?.filter((k) => k !== s.id)
    } else if (!linked && v.guestAt === undefined) {
      v.guestAt = t
      postcard(s, t, p.name + ' is staying with ' + v.nick + '. Bridge again or wait one day.')
      if (host) host.guests = Array.from(new Set([...(host.guests || []), s.id]))
    }
  }
}
function breakEdges(r: GatheringState, all: Company, id: string, t: number, remove: boolean) {
  breakParty(r.party, id)
  r.strays = r.strays?.filter((e) => e.a !== id && e.b !== id)
  r.links = r.links.filter((l) => l.a !== id && l.b !== id)
  if (remove) r.raiders = r.raiders?.filter((k) => k !== id)
  for (const c of r.raids ?? []) {
    const run = r.walks.find((w) => w.owner === c.owner)
    if (remove && (id === c.owner || id === c.host || run?.route.includes(id))) {
      resolveRaid(r, all, c, t)
    } else if (!c.trapped && run?.route.includes(id)) {
      // A raid escape is complete only when the entire return run finishes.
      // A hand lift pins the thief at the host. Ordinary guest custody applies.
      delete all[c.owner].travelling
      r.walks = r.walks.filter((w) => w !== run)
      c.trapped = t + Raid.trapMs
      c.dodgeUntil = 0
      if (path(r.links, c.owner, c.host).length) resolveRaid(r, all, c, t)
    }
  }
  r.walks = r.walks.filter((w) => {
    if (w.route.includes(id) || w.owner === id || !path(r.links, w.owner, w.route[0]).length) {
      land(all, w, t)
      return false
    }
    return true
  })
  r.deals = r.deals.filter((x) => path(r.links, x.a, x.b).length > 1)
  if (r.swipe?.id === id) delete r.swipe
  if (remove) {
    r.peers = r.peers.filter((p) => p.id !== id)
    delete all[id].meeting
  }
  checkGuests(r, all, t)
}
// Process events chronologically. A suspended browser or delayed alarm must use
// the side of the seam reached at the deadline, even when called much later.
export function advanceMeet(r: GatheringState, all: Company, t: number) {
  for (;;) {
    const next = nextDeadline(r)
    if (next > t) break
    expireGame(r.party, next, all)
    if (r.swipe && r.swipe.at + B.strokeMs <= next) delete r.swipe
    r.deals = r.deals.filter((x) => x.expires > next)
    for (const c of r.raids ?? []) {
      if (c.trapped !== undefined) {
        if (c.trapped <= next) resolveRaid(r, all, c, next)
      } else if (c.end <= next) {
        const run = r.walks.find((w) => w.owner === c.owner)
        if (run) land(all, run, next)
        resolveRaid(r, all, c, next, !!run)
      }
    }
    r.walks = r.walks.filter((w) => {
      if (w.start + w.duration > next) return true
      land(all, w, next)
      return false
    })
    const expired = next === r.expires
    for (const p of [...r.peers]) {
      if (expired || deadline(p) <= next) {
        const remove = expired || Math.min(p.hidden ?? Infinity, p.offline ?? Infinity) <= next
        breakEdges(r, all, p.id, next, remove)
        delete p.end
      }
    }
    if (expired) {
      r.expires = t + M.roomMs
      break
    }
  }
}
export function bondKey(a: Pick<Pet, 'id'>, b: Pick<Pet, 'id'>) {
  return [a.id, b.id].sort().join('/')
}
export function friendship(a: Save, b: Save, t: number) {
  const key = bondKey(active(a)!, active(b)!)
  const today = Math.floor(t / day)
  const prev = a.bonds?.[key] ?? { day: today, earned: 0, hearts: 0 }
  const earned = prev.day === today ? prev.earned : 0
  const add = Number(earned < M.dailyHearts && prev.hearts < M.maxHearts)
  const next: Bond = { hearts: prev.hearts + add, earned: earned + add, day: today }
  for (const owner of [a, b]) {
    const friend = active(owner === a ? b : a)!
    owner.observed ??= []
    const seen = owner.observed
    const native = friend.native ?? (owner === a ? b : a).biome
    if (
      !seen.some(
        (v) =>
          v.native === native &&
          v.form === friend.genes.body &&
          v.coat === friend.genes.coat &&
          v.pattern === friend.genes.pattern,
      )
    )
      seen.push({
        native,
        form: friend.genes.body,
        coat: friend.genes.coat,
        pattern: friend.genes.pattern,
      })
    owner.bonds ??= {}
    owner.bonds[key] = next
    const p = active(owner)!
    p.meters.Friendship = meter(p.meters.Friendship + M.meetingBond)
  }
  return add
}
function partners(r: GatheringState, all: Company, a: string, b: string, together = false) {
  requireRule(path(r.links, a, b).length > 1, 'Join those islands first.')
  const pa = active(all[a])!,
    pb = active(all[b])!
  requireRule(
    !pa.visit?.guestAt && !pb.visit?.guestAt && !all[a].travelling && !all[b].travelling,
    'Wait for both friends to arrive.',
  )
  requireRule(
    !pa.sleeping && !pb.sleeping && !pa.hidden && !pb.hidden,
    'Both creatures must be awake and happy.',
  )
  if (together) requireRule(pa.location === pb.location, 'Visit the same island to play together.')
  return [all[a], all[b]]
}
function eligible(x: Save, y: Save, t: number) {
  const a = active(x)!,
    b = active(y)!
  requireRule(stage(a, t) === 'Adult' && stage(b, t) === 'Adult', 'Both friends must be adults.')
  const key = bondKey(a, b)
  requireRule(
    (x.bonds?.[key]?.hearts || 0) >= I.minimumHearts && (y.bonds?.[key]?.hearts || 0) >= I.minimumHearts,
    'Grow your friendship to three hearts.',
  )
  for (const p of [a, b])
    requireRule(
      p.lastEgg === undefined || Math.floor(p.lastEgg / day) < Math.floor(t / day),
      'One egg per adult per day.',
    )
}
export function command(
  r: GatheringState,
  all: Company,
  id: string,
  a: MeetAction,
  t: number,
  op: string,
  rng: () => number = Math.random,
) {
  const who = r.peers.find((p) => p.id === id)
  requireRule(who, 'Open the bridge again.')
  const s = all[id],
    pet = active(s)!
  if (r.party && underway(r.party) && ['go', 'steal', 'offer', 'family'].includes(a.type)) {
    requireRule(
      !r.party.seats.includes(id) && !('to' in a && r.party.seats.includes(a.to)),
      'Finish the game before starting a visit or an offer.',
    )
  }
  switch (a.type) {
    case 'inviteGame':
    case 'joinGame':
    case 'quitGame':
    case 'warm':
    case 'hide':
    case 'search':
    case 'boost':
    case 'kick':
    case 'strike':
      gameAction(r, all, id, a, t, op)
      break
    case 'raidSwitch': {
      requireRule(typeof a.enabled === 'boolean', 'Choose whether to allow raids.')
      r.raiders = (r.raiders ?? []).filter((k) => k !== id)
      if (a.enabled) r.raiders.push(id)
      else for (const c of r.raids ?? []) if (c.host === id || c.owner === id) resolveRaid(r, all, c, t)
      break
    }
    case 'steal':
      startRaid(r, all, id, a.to, a.kind, t, path(r.links, a.to, id))
      break
    case 'defend':
      raidMove(r, all, id, a.move, t)
      break
    case 'hidden':
      cool(r.party, id, t)
      who.hidden ??= t + B.graceMs
      break
    case 'visible':
      delete who.hidden
      break
    case 'block': {
      requireRule(a.to !== id && r.peers.some((p) => p.id === a.to), 'Choose a player on this bridge.')
      breakEdges(r, all, id, t, true)
      block(s, all[a.to], t)
      break
    }
    case 'leave':
      breakEdges(r, all, id, t, true)
      break
    case 'raise':
      cool(r.party, id, t)
      who.end ??= t + B.warningMs
      break
    case 'lower':
      delete who.end
      break
    case 'exit':
    case 'enter': {
      requireRule(edges.includes(a.edge), 'Choose an edge.')
      requireRule(!r.links.some((l) => edgeOf(l, id) === a.edge), 'This edge is already joined.')
      if (a.type === 'exit') {
        r.swipe = { id, edge: a.edge, at: t }
        break
      }
      const from = r.swipe
      requireRule(
        from && from.id !== id && from.at + B.strokeMs > t,
        'Swipe out from the other phone first.',
      )
      requireRule(!r.links.some((l) => edgeOf(l, from.id) && edgeOf(l, id)), 'Already linked.')
      r.links.push({ a: from.id, b: id, out: from.edge, into: a.edge })
      delete r.swipe
      discover(r, all, t)
      r.strays ??= []
      r.strays.push(washAshore(from.id, id, rng))
      for (const c of r.raids ?? [])
        if (c.trapped && path(r.links, c.host, c.owner).length) resolveRaid(r, all, c, t)
      checkGuests(r, all, t)
      break
    }
    case 'go': {
      requireRule(!s.travelling && !pet.hidden && !pet.sleeping, 'Wait until your friend is ready.')
      requireRule(pet.visit?.guestAt === undefined, 'Rejoin your host to return home.')
      const route = path(r.links, pet.location, a.to)
      requireRule(route.length > 1, 'No bridge to this island.')
      requireRule(path(r.links, id, a.to).length > 0, 'Join those islands first.')
      const running = a.to === id && r.peers.some((p) => Number.isFinite(deadline(p)))
      const duration = (route.length - 1) * (running ? M.dashMs : B.walkMs)
      s.travelling = true
      r.walks.push({ owner: id, start: t + B.startMs, duration, route })
      break
    }
    case 'greet':
    case 'ball':
    case 'share': {
      const [x, y] = partners(r, all, id, a.to, true)
      if (a.type === 'share') {
        requireRule(x.stock.berries > 0, 'Collect berries to share.')
        x.stock.berries--
        active(y)!.meters.Food = meter(active(y)!.meters.Food + M.shareFood)
      }
      if (a.type === 'ball')
        for (const owner of [x, y]) active(owner)!.meters.Fun = meter(active(owner)!.meters.Fun + R.play)
      const left = active(x)!,
        right = active(y)!
      if (a.type === 'share') {
        record(left, 'help', right.name, t)
        record(right, 'feed', left.name, t, left.id)
      } else {
        const kind = a.type === 'ball' ? 'play' : 'hello'
        record(left, kind, right.name, t)
        record(right, kind, left.name, t)
      }
      friendship(x, y, t)
      break
    }
    case 'family': {
      const [x, y] = partners(r, all, id, a.to)
      eligible(x, y, t)
      requireRule(
        !r.deals.some((d) => [d.a, d.b].includes(id) || [d.a, d.b].includes(a.to)),
        'Finish the pending offer first.',
      )
      r.deals.push({
        type: 'egg',
        id: op,
        a: id,
        b: a.to,
        parents: [x.active, y.active],
        expires: t + M.offerMs,
      })
      break
    }
    case 'offer': {
      const [x] = partners(r, all, id, a.to)
      requireRule(
        resources.includes(a.give) && resources.includes(a.take) && a.give !== a.take,
        'Choose two different gifts.',
      )
      requireRule(x.stock[a.give] > 0, 'Collect your gift first.')
      requireRule(
        !r.deals.some((d) => [d.a, d.b].includes(id) || [d.a, d.b].includes(a.to)),
        'Finish the pending offer first.',
      )
      r.deals.push({
        type: 'trade',
        id: op,
        a: id,
        b: a.to,
        give: a.give,
        take: a.take,
        expires: t + M.offerMs,
      })
      break
    }
    case 'decline':
    case 'accept': {
      const d = r.deals.find((x) => x.id === a.deal)
      requireRule(d && [d.a, d.b].includes(id) && d.expires > t, 'That invitation has expired.')
      if (a.type === 'accept') {
        requireRule(d.b === id, 'Waiting for your friend to confirm.')
        const [x, y] = partners(r, all, d.a, d.b)
        if (d.type === 'egg') {
          requireRule(
            x.active === d.parents[0] && y.active === d.parents[1],
            'The selected creatures changed.',
          )
          eligible(x, y, t)
          makeEggs(x, y, t, t + '-' + op, rng)
        } else {
          requireRule(
            x.stock[d.give] >= 1 && y.stock[d.take] >= 1,
            'Both gifts must still be available.',
          )
          x.stock[d.give]--
          x.stock[d.take]++
          y.stock[d.take]--
          y.stock[d.give]++
        }
      }
      r.deals = r.deals.filter((x) => x !== d)
      break
    }
    default:
      requireRule(false, 'Unknown bridge action.')
  }
}
export function guestAction(host: Save, owner: Save, a: GuestAction, t: number) {
  const pet = active(owner)
  requireRule(
    host.guests?.includes(owner.id) &&
      owner.id === a.owner &&
      pet?.location === host.id &&
      pet.visit?.guestAt !== undefined,
    'This guest went home.',
  )
  available(host, owner)
  if (a.kind === 'feed') {
    requireRule(t - (pet.visit.fedAt || 0) >= M.guestFeedCooldown, 'Give them a moment.')
    requireRule(host.stock.berries > 0, 'Collect some berries first.')
    requireRule(pet.meters.Food < 100, 'Already full!')
    host.stock.berries--
    record(pet, 'feed', host.nick, t)
    pet.meters.Food = meter(pet.meters.Food + R.feed)
    if (pet.hidden) pet.trustAt ||= t + R.patienceMs
    pet.visit.fedAt = t
  } else if (a.kind === 'dress') {
    requireRule(a.outfit && outfits.includes(a.outfit), 'Choose a ready-made outfit.')
    pet.visit.outfit = a.outfit
  } else requireRule(false, 'Guests can only be fed or dressed.')
}
