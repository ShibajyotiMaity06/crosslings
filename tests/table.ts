import { createSave, active, transition, type Save } from '../shared/life'
import {
  nextDeadline,
  empty,
  advanceMeet,
  command,
  join,
  type MeetAction,
  type Company,
} from '../shared/meet'
import { rules, biomes } from '../shared/config'
import { seedRandom } from '../shared/genes'

export const saturday = Date.parse('2026-12-26T12:00:00Z')
export function island(i: number, t = saturday): Save {
  const start = t - rules.warm
  const s = createSave('isle-' + i, 'Cat', start, () => i / biomes.length)
  return transition(
    transition(s, { type: 'choose', egg: i % rules.eggCount }, start),
    { type: 'hatch' },
    t,
    seedRandom(i + 178),
  )
}
export function table(n: number, time = saturday) {
  const state = empty(time),
    all: Company = {}
  const ids = Array.from({ length: n }, (_, i) => {
    const s = island(i, time)
    all[s.id] = s
    join(state, s, 'NORTHSEA')
    return s.id
  })
  let seq = 0
  const rng = seedRandom(342)
  function send(i: number, a: MeetAction, t = time) {
    if (nextDeadline(state) <= t) advanceMeet(state, all, t)
    command(state, all, ids[i], a, t, String(++seq), rng)
  }
  function line(i: number, t = time) {
    send(i, { type: 'exit', edge: 'right' }, t)
    send(i + 1, { type: 'enter', edge: 'left' }, t)
  }
  for (let i = 0; i < n - 1; i++) line(i)
  return { state, ids, all, send, line, pet: (i: number) => active(all[ids[i]])! }
}
