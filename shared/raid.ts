import { record } from './memory'
import { day, raid as R } from './config'
import { active, requireRule, stage, postcard, type Save } from './life'
import type { Company, GatheringState } from './meet'

export type Loot = 'berries' | 'shells' | 'decoration'
export type Move = 'tackle' | 'coconut' | 'wind' | 'dodge' | 'shake'
export type RaidAction =
  | { type: 'raidSwitch'; enabled: boolean }
  | { type: 'steal'; to: string; kind: Loot }
  | { type: 'defend'; move: Move }
export type Chase = {
  owner: string
  host: string
  kind: Loot
  amount: number
  start: number
  end: number
  hits: number
  dodgeUntil: number
  trapped?: number
  ready: Partial<Record<Move, number>>
  effect?: { at: number; move: Move; miss: boolean }
}
export const lootLabel = (kind: Loot, n: number) =>
  kind === 'berries'
    ? 'a berry'
    : kind === 'decoration'
      ? 'a flower garland'
      : n + (n === 1 ? ' shell' : ' shells')
export function attempts(s: Save, id: string, now: number) {
  const record = s.raidCounts?.[id]
  return record?.day === Math.floor(now / day) ? record.count : 0
}
function deposit(s: Save, kind: Loot, n: number) {
  if (kind === 'decoration') s.decorations = (s.decorations ?? R.initialDecor) + n
  else s.stock[kind] += n
}
// A reserved item is removed exactly once. Only the guarded multiplayer transaction
// can either return that item to the host or deliver it to the original thief.
export function resolveRaid(r: GatheringState, all: Company, c: Chase, t: number, escaped = false) {
  if (!r.raids?.includes(c)) return
  const thief = all[c.owner],
    host = all[c.host]
  deposit(escaped ? thief : host, c.kind, c.amount)
  const visitor = active(thief)!,
    local = active(host)!
  if (escaped) {
    record(visitor, 'raid', local.name, t)
    record(local, 'robbed', visitor.name, t, visitor.id)
  }
  record(local, 'defend', visitor.name, t)
  const text = lootLabel(c.kind, c.amount)
  const outcome = escaped
    ? active(thief)!.name + ' made it home with ' + text + '.'
    : host.nick + ' recovered ' + text + '.'
  for (const who of [thief, host]) postcard(who, t, outcome)
  delete thief.travelling
  r.walks = r.walks.filter((w) => w.owner !== c.owner)
  r.raids = r.raids.filter((k) => k !== c)
}
export function startRaid(
  r: GatheringState,
  all: Company,
  id: string,
  to: string,
  kind: Loot,
  t: number,
  route: string[],
) {
  const thief = all[id],
    host = all[to],
    p = active(thief)!
  requireRule(
    host &&
      id !== to &&
      route.length > 1 &&
      p.location === to &&
      p.visit?.host === to &&
      p.visit.guestAt === undefined,
    'Visit a connected island first.',
  )
  requireRule(r.raiders?.includes(id) && r.raiders.includes(to), 'Both players must allow raids.')
  requireRule(
    !thief.travelling && !p.hidden && !p.sleeping && stage(p, t) !== 'Baby',
    'Only awake young or adult visitors can raid.',
  )
  requireRule(
    !r.raids?.some((c) => [c.owner, c.host].some((k) => k === id || k === to)),
    'Finish this chase first.',
  )
  requireRule(
    kind === 'berries' || kind === 'shells' || kind === 'decoration',
    'Choose a free decoration, food or shells.',
  )
  const count = Math.max(attempts(thief, to, t), attempts(host, id, t))
  requireRule(count < R.perPair, 'Three raids already played together today.')
  const available = kind === 'decoration' ? (host.decorations ?? R.initialDecor) : host.stock[kind]
  const amount = Math.min(available, kind === 'shells' ? R.maxShells : 1)
  requireRule(amount > 0, 'None of those left on this island.')
  for (const s of [host, thief]) {
    s.raidCounts ??= {}
    for (const key of Object.keys(s.raidCounts)) if (!attempts(s, key, t)) delete s.raidCounts[key]
    s.raidCounts[s === host ? id : to] = { day: Math.floor(t / day), count: count + 1 }
  }
  deposit(host, kind, -amount)
  const start = t + R.packMs + (host.built.includes('fence') ? R.fenceDelay : 0)
  const duration = (route.length - 1) * R.runMs
  thief.travelling = true
  r.walks.push({ owner: id, start, duration, route })
  r.raids ??= []
  r.raids.push({
    owner: id,
    host: to,
    kind,
    amount,
    start,
    end: start + duration,
    hits: host.built.includes('trap') ? R.trapDamage : 0,
    dodgeUntil: 0,
    ready: { coconut: (host.lastCoconut ?? -R.cooldown.coconut) + R.cooldown.coconut },
  })
}
export function raidMove(r: GatheringState, all: Company, id: string, move: Move, t: number) {
  const c = r.raids?.find((k) => k.host === id || k.owner === id)
  requireRule(c, 'The chase ended.')
  requireRule(['coconut', 'wind', 'tackle', 'dodge', 'shake'].includes(move), 'Choose a move.')
  requireRule((c.owner === id) === (move === 'dodge'), 'That move belongs to the other player.')
  requireRule(!!c.trapped === (move === 'shake'), 'Shake only while the thief is trapped.')
  requireRule(t >= (c.ready[move] ?? 0), 'Wait for your move to recharge.')
  const host = all[c.host]
  if (move === 'tackle') {
    const p = active(host)!
    requireRule(
      p.location === id && !p.hidden && !p.sleeping && !host.travelling,
      'Your companion must be awake at home.',
    )
  }
  if (move === 'coconut') host.lastCoconut = t
  c.ready[move] = t + R.cooldown[move]
  if (move === 'dodge') c.dodgeUntil = t + R.dodgeMs
  const miss = move !== 'dodge' && !c.trapped && c.dodgeUntil > t
  c.effect = { at: t, move, miss }
  if (move !== 'dodge' && !miss) c.hits += R.hit[move]
  if (c.hits >= R.dropAt) resolveRaid(r, all, c, t)
}
