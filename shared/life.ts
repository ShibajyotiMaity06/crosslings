import { harvest, seasonalWeather, type SeasonAction, type Yearbook } from './seasons'
import { train, type Learned, type Teach } from './tricks'
import { awaken, strike, type Hollow, type Strike } from './hollow'
import {
  biomes,
  buildings,
  day,
  needs,
  resources,
  rules as R,
  meetup as M,
  type Biome,
  type Building,
  type Resource,
  type Need,
} from './config'
import { hash, randomGenes, type Genes } from './genes'
import { hatchReady, remember, type Relative, type Egg } from './genetics'
import { record, forgiveOld, type Memory } from './memory'
export type Meters = Record<Need, number>
export type Stock = Record<Resource, number>
export type Pet = {
  tricks?: Learned
  memory?: Memory
  id: string
  name: string
  genes: Genes
  hiddenGenes?: Genes
  native?: Biome
  hiddenNative?: Biome
  generation?: number
  parents?: string[]
  surprise?: boolean
  lastEgg?: number
  born: number
  meters: Meters
  updated: number
  sleeping: boolean
  hidden: boolean
  trustAt: number
  home: string
  location: string
  visit?: {
    host: string
    nick: string
    biome: Biome
    faraway?: boolean
    guestAt?: number
    outfit?: import('./config').Outfit
    fedAt?: number
    posted?: number
  }
}
export type Bond = { hearts: number; day: number; earned: number }
export type Save = {
  id: string
  membership?: import('./membership').Membership
  nick: string
  revision: number
  created: number
  changed: number
  biome: Biome
  choice?: number
  warming?: number
  pets: Pet[]
  active: string
  stock: Stock
  built: Building[]
  regrow: Record<Resource, number>
  last: Partial<Record<'feed' | 'pet' | 'play', number>>
  meeting?: { code: string; until: number }
  travelling?: boolean
  // A bridge transaction receipt survives intervening solo saves and code changes.
  bridgeReceipt?: string
  recent?: import('./safety').Encounter[]
  blocked?: import('./safety').Encounter[]
  secrets?: Partial<Record<import('./config').Wonder, number>>
  rescues?: import('./rescue').RescueLog
  yearbook?: Yearbook
  relics?: number
  hollow?: Hollow
  decorations?: number
  raidCounts?: Record<string, { day: number; count: number }>
  lastCoconut?: number
  bonds?: Record<string, Bond>
  guests?: string[]
  trip?: { ticket: string; pet: string; expires: number }
  postcards?: { at: number; message: string }[]
  souvenirs?: Biome[]
  eggs?: Egg[]
  observed?: { native: Biome; form: number; coat: number; pattern: number }[]
  family?: Record<string, Relative>
}
export type Action =
  | SeasonAction
  | Teach
  | { type: 'awaken' }
  | Strike
  | { type: 'choose'; egg: number }
  | { type: 'hatch' | 'feed' | 'play' | 'pet' | 'sleep' }
  | { type: 'gather'; kind: Resource }
  | { type: 'build'; kind: Building }
  | { type: 'select' | 'retire'; id: string }

export class RuleError extends Error {}
export function requireRule(ok: unknown, message: string): asserts ok {
  if (!ok) throw new RuleError(message)
}
// Fold common mixed-script lookalikes only for screening. Preserve the
// original script on display and allow international nicknames.
const lookalikes: Record<string, string> = {
  а: 'a',
  α: 'a',
  е: 'e',
  ε: 'e',
  і: 'i',
  ι: 'i',
  о: 'o',
  ο: 'o',
  р: 'p',
  ρ: 'p',
  с: 'c',
  ϲ: 'c',
  х: 'x',
  χ: 'x',
  у: 'y',
  υ: 'y',
  к: 'k',
  κ: 'k',
  м: 'm',
  μ: 'm',
  т: 't',
  τ: 't',
  ѕ: 's',
  һ: 'h',
  ј: 'j',
  ԁ: 'd',
  ɡ: 'g',
  ӏ: 'l',
}
export function validNick(input: unknown) {
  requireRule(typeof input === 'string', 'Enter a nickname.')
  const name = input.normalize('NFKC').trim().replace(/ +/g, ' ')
  requireRule(
    name.length >= R.nickMin && name.length <= R.nickMax && /^[\p{L}][\p{L}\p{M} ]+$/u.test(name),
    'Use 2–15 letters and spaces.',
  )
  const folded = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z]/gu, (c) => lookalikes[c] || '')
  requireRule(
    !/f+u+c+k|s+h+i+t|c+u+n+t|b+i+t+c+h|n+i+g+g|p+o+r+n|s+e+x|cock|dick|asshole|a+d+m+i+n|m+o+d+e+r+a+t+o+r|crosslingsstaff|crosslingssupport/.test(
      folded,
    ),
    'Please choose another nickname.',
  )
  return name
}
export function createSave(id: string, nick: string, now: number, rng = Math.random): Save {
  return {
    id,
    nick: validNick(nick),
    revision: 0,
    created: now,
    changed: now,
    biome: biomes[Math.floor(rng() * biomes.length)],
    pets: [],
    active: '',
    stock: { ...R.initialStock },
    built: [],
    regrow: { berries: 0, wood: 0, stone: 0, shells: 0 },
    last: {},
  }
}
export function active(s: Save) {
  return s.pets.find((p) => p.id === s.active)
}
export function age(p: Pet, t: number) {
  return Math.max(1, Math.floor((t - p.born) / day) + 1)
}
export function stage(p: Pet, t: number) {
  const d = age(p, t)
  return d === 1 ? 'Baby' : d < R.adultDay ? 'Young' : 'Adult'
}
export function weather(s: Save, t: number) {
  const choices = ['Clear', 'Breezy', 'Showers', s.biome === 'Snow' ? 'Snowfall' : 'Sunny']
  return seasonalWeather(t) ?? choices[(hash(s.id) + Math.floor(t / day)) % choices.length]
}
export function lighting(local: Date) {
  const hours = local.getHours() + local.getMinutes() / 60,
    l = R.light
  if (hours < l.sunrise || hours >= l.dusk) return 1
  if (hours < l.dawn) return (l.dawn - hours) / (l.dawn - l.sunrise)
  return Math.max(0, (hours - l.evening) / (l.dusk - l.evening))
}
export function meter(n: number) {
  return Math.min(R.maxNeed, Math.max(0, n))
}
export function readMeters(p: Pet, t: number, built: Building[]): Meters {
  const elapsed = Math.max(0, t - p.updated)
  const m = { ...p.meters }
  for (const key of needs) m[key] = meter(m[key] - (R.decay[key] * elapsed) / day)
  if (p.sleeping)
    m.Energy = meter(
      m.Energy + (elapsed / 1000) * (R.sleepPerSecond + (built.includes('nest') ? R.nestBonus : 0)),
    )
  return m
}
export function settle(s: Save, t: number) {
  if (s.trip && t >= s.trip.expires) delete s.trip
  // Reads can reveal a hatch before the next save. Preserve every child
  // born under the old limit, even when the next visit is after expiry.
  const m = s.membership
  if (m?.until && t >= m.until) {
    hatchReady(s, m.until - 1)
    if (m.source === 'preview') delete s.membership
    else m.until = 0
  }
  hatchReady(s, t)
  if (s.hollow?.phase === 'playing' && s.hollow.until <= t) s.hollow.phase = 'lost'
  if (s.meeting && s.meeting.until <= t) {
    const p = active(s)
    if (p?.visit) p.visit.guestAt ??= s.meeting.until
    delete s.meeting
    delete s.travelling
  }
  for (const p of s.pets) {
    forgiveOld(p, t)
    p.native ??= s.biome
    remember(s, p)
    if (p.visit?.guestAt !== undefined) {
      const v = p.visit,
        elapsed = t - v.guestAt!
      const n = Math.min(Math.floor(elapsed / M.postcardMs), Math.ceil(M.returnMs / M.postcardMs) - 1)
      const lines = [
        'I found a cosy spot.',
        'I miss your island!',
        'I watched the waves.',
        'I made a little nest.',
        'See you soon!',
      ]
      for (let i = v.posted || 0; i < n; i++)
        postcard(
          s,
          v.guestAt! + (i + 1) * M.postcardMs,
          p.name + ' from ' + v.nick + '’s island · ' + lines[i % lines.length],
        )
      v.posted = n
      if (elapsed >= M.returnMs) {
        p.location = s.id
        postcard(s, v.guestAt! + M.returnMs, p.name + ' came home after a day away.')
        delete p.visit
      }
    }
    p.meters = readMeters(p, t, s.built)
    p.updated = Math.max(t, p.updated)
    if (p.meters.Food <= R.sulkAt && !p.hidden) {
      p.hidden = true
      p.trustAt = 0
      p.sleeping = false
    }
    if (p.hidden && p.meters.Food > R.sulkAt && p.trustAt && t >= p.trustAt) p.hidden = false
  }
}
export function canBuild(s: Save, b: Building) {
  return !s.built.includes(b) && resources.every((k) => s.stock[k] >= (R.price[b][k] || 0))
}
export function starter(egg: number, s: Save, now: number, rng: () => number): Pet {
  const g = randomGenes(rng)
  const names = [
    ['Pip', 'Mango', 'Clover', 'Fig'],
    ['Mochi', 'Pebble', 'Nori', 'Dew'],
    ['Lumi', 'Poppy', 'Cosmo', 'Plum'],
  ]
  g.coat = [
    [0, 5, 3],
    [1, 4, 10],
    [2, 11, 6],
  ][egg][Math.floor(rng() * 3)]
  g.ears = [0, 1, 2][egg]
  g.pattern = [0, 4, 5][egg]
  return {
    id: s.id + '-1',
    native: s.biome,
    generation: 1,
    home: s.id,
    location: s.id,
    name: names[egg][Math.floor(rng() * 4)],
    genes: g,
    born: now,
    meters: { ...R.initial },
    updated: now,
    sleeping: false,
    hidden: false,
    trustAt: 0,
  }
}
// Only trusted time and RNG enter the transition. Change a copy so a rejected
// command never consumes resources, changes custody or advances the revision.
export function transition(prev: Save, a: Action, t: number, rng = Math.random) {
  const s = structuredClone(prev)
  requireRule(t >= prev.changed, 'Please wait a moment.')
  settle(s, t)
  const p = active(s)
  switch (a.type) {
    case 'choose':
      requireRule(!s.pets.length && s.choice === undefined, 'An egg is already waiting.')
      requireRule(
        Number.isInteger(a.egg) && a.egg >= 0 && a.egg < R.eggCount,
        'Choose one of the three eggs.',
      )
      s.choice = a.egg
      s.warming = t
      break
    case 'hatch': {
      requireRule(
        !s.pets.length && s.choice !== undefined && s.warming !== undefined,
        'Choose an egg first.',
      )
      requireRule(t - s.warming >= R.warm, 'Keep the egg warm a little longer.')
      const baby = starter(s.choice, s, t, rng)
      s.pets.push(baby)
      remember(s, baby)
      s.active = baby.id
      delete s.choice
      delete s.warming
      break
    }
    case 'select':
    case 'retire': {
      const companion = s.pets.find((k) => k.id === a.id)
      requireRule(companion && p, 'Choose a companion.')
      requireRule(
        !s.meeting && !s.travelling && companion.location === s.id && p.location === s.id,
        'Bring everyone home and leave the meetup first.',
      )
      if (a.type === 'select') {
        delete s.trip
        s.active = companion.id
        break
      }
      requireRule(s.pets.length > 1, 'Keep at least one companion.')
      s.family![companion.id].wild = true
      s.pets = s.pets.filter((k) => k !== companion)
      if (p === companion) {
        delete s.trip
        s.active = s.pets[0].id
      }
      hatchReady(s, t, true)
      break
    }
    case 'pickFruit':
    case 'giveFruit':
      harvest(s, p, a, t)
      break
    case 'teach':
      train(s, p, a, t)
      break
    case 'awaken':
    case 'strike': {
      requireRule(
        p && p.location === s.id && !s.meeting && !s.travelling,
        'Play alone after leaving the bridge.',
      )
      if (a.type === 'awaken') {
        s.hollow = awaken(String(t), t, true)
      } else {
        requireRule(s.hollow, 'Start the encounter first.')
        strike(s.hollow, [s], s, a, t)
      }
      break
    }
    case 'gather': {
      const k = a.kind
      requireRule(p && resources.includes(k), 'Choose a resource.')
      requireRule(s.regrow[k] <= t, 'This spot needs a little more time.')
      s.regrow[k] = t + R.regrow[k]
      s.stock[k] += R.harvest[k] + (k === 'berries' && s.built.includes('garden') ? R.gardenBonus : 0)
      break
    }
    case 'build': {
      const k = a.kind
      requireRule(p && buildings.includes(k) && canBuild(s, k), 'Gather the missing materials first.')
      for (const r of resources) s.stock[r] -= R.price[k][r] || 0
      s.built.push(k)
      break
    }
    case 'feed':
    case 'play':
    case 'pet':
    case 'sleep': {
      requireRule(p && p.location === s.id && !s.travelling, 'Your creature is visiting another island.')
      requireRule(!p.hidden || a.type === 'feed', 'Offer berries and give them a little time.')
      requireRule(!p.sleeping || a.type === 'sleep', 'Wake your creature first.')
      const m = p.meters
      if (a.type === 'sleep') {
        p.sleeping = !p.sleeping
        if (p.sleeping) record(p, 'nap', s.nick, t)
        break
      }
      const cd = { feed: R.feedCooldown, play: R.playCooldown, pet: R.petCooldown }[a.type]
      requireRule(t - (s.last[a.type] ?? -Infinity) >= cd, 'Give it a moment.')
      if (a.type === 'feed') {
        requireRule(s.stock.berries >= 1, 'Pick some berries first.')
        requireRule(m.Food < R.maxNeed - 1, 'Already full!')
        s.stock.berries--
        m.Food = meter(m.Food + R.feed)
        m.Friendship = meter(m.Friendship + R.feedBond)
        if (p.hidden) p.trustAt ||= t + R.patienceMs
      } else if (a.type === 'pet') {
        m.Friendship = meter(m.Friendship + R.petBond)
        m.Fun = meter(m.Fun + R.pet)
      } else {
        requireRule(m.Energy >= R.playCost, 'Time for a nap.')
        m.Fun = meter(m.Fun + R.play + (s.built.includes('toys') ? R.toysBonus : 0))
        m.Energy = meter(m.Energy - R.playCost)
        m.Friendship = meter(m.Friendship + R.playBond)
      }
      record(p, a.type, s.nick, t)
      s.last[a.type] = t
      break
    }
    default:
      throw new RuleError('Unknown action.')
  }
  s.changed = t
  s.revision++
  return s
}

export function postcard(s: Save, t: number, message: string) {
  s.postcards = [{ at: t, message }, ...(s.postcards || [])].slice(0, M.maxCards)
}
