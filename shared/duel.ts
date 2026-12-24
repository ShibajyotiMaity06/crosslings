import { W } from './config'
export const actions = ['punch', 'kick', 'roll', 'block', 'counter', 'spear'] as const
export type Action = (typeof actions)[number]
export type Fighter = {
  hp: number
  max: number
  x: number
  act: Action | null
  age: number
  hurt: number
  charge: number
}
export type Duel = { units: [Fighter, Fighter]; clock: number; winner: number; hunt: boolean }
export const fighter = (x: number, hp: number): Fighter => ({
  x,
  hp,
  max: hp,
  act: null,
  age: 0,
  hurt: 0,
  charge: 0,
})
export function duel(one: number = W.capacity, two: number = W.capacity, hunt = false): Duel {
  return { units: [fighter(0.27, one), fighter(hunt ? 1.08 : 0.73, two)], clock: 0, winner: -1, hunt }
}
export const moves = {
  punch: { impact: 5, end: 12, reach: 0.22, damage: 8 },
  kick: { impact: 10, end: 21, reach: 0.29, damage: 15 },
  spear: { impact: 15, end: 31, reach: 0.35, damage: 14 },
  roll: { impact: 0, end: 18, reach: 0, damage: 0 },
  block: { impact: 0, end: 20, reach: 0, damage: 0 },
  counter: { impact: 7, end: 24, reach: 0.34, damage: 28 },
}
export function act(game: Duel, side: number, a: Action) {
  const f = game.units[side]
  if (
    game.winner !== -1 ||
    f.hurt ||
    f.act ||
    !actions.includes(a) ||
    (a === 'spear' && (!game.hunt || side !== 1))
  )
    return false
  if (a === 'counter') {
    if (f.charge < 2) return false
    f.charge = 0
  }
  f.act = a
  f.age = 0
  return true
}
export function tick(game: Duel) {
  if (game.winner !== -1) return
  game.clock++
  const [left, right] = game.units
  if (game.hunt && !right.act && !right.hurt && right.x - left.x < 0.35 && game.clock % 8 === 0) {
    act(game, 1, game.clock % 40 === 0 ? 'block' : 'spear')
  }
  const hits: number[] = []
  for (const side of [0, 1]) {
    const f = game.units[side],
      dir = side ? -1 : 1
    if (f.hurt) {
      f.hurt--
      continue
    }
    if (!f.act) {
      const gap = right.x - left.x
      if (gap > 0.175) f.x += dir * (side && game.clock < 38 ? 0.011 : 0.0048)
    } else {
      const m = moves[f.act]
      f.age++
      if (f.act === 'roll') f.x -= dir * 0.0085
      if (m.damage && f.age === m.impact && right.x - left.x <= m.reach) hits.push(side)
      if (f.age >= m.end) {
        f.act = null
        f.age = 0
      }
    }
    f.x = Math.max(0.08, Math.min(side && game.clock < 36 ? 1.1 : 0.92, f.x))
  }
  const strikes = hits.map((i) => ({ i, damage: moves[game.units[i].act!].damage }))
  for (const { i, damage } of strikes) {
    const a = game.units[i],
      b = game.units[1 - i]
    if (b.act === 'roll' || (b.act === 'counter' && b.age <= 8)) {
      b.charge = Math.min(2, b.charge + 1)
      continue
    }
    if (b.act === 'block') {
      b.charge = Math.min(2, b.charge + 1)
      continue
    }
    b.hp = Math.max(0, b.hp - damage)
    b.hurt = 6
    b.act = null
    b.age = 0
    b.x = Math.max(0.08, Math.min(0.92, b.x + (i ? -1 : 1) * damage * 0.0037))
    a.charge = Math.min(2, a.charge + 0.5)
  }
  if (!left.hp || !right.hp || game.clock >= W.round * W.fightRate) {
    game.winner = left.hp === right.hp ? 2 : left.hp > right.hp ? 0 : 1
    if (game.hunt && right.hp > 0) game.winner = 1
  }
}
export function advance(game: Duel, until: number) {
  while (game.clock < until && game.winner === -1) tick(game)
}
