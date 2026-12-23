import { almanac as A, day, rules } from './config'
import { meter, requireRule, type Pet, type Save } from './life'
import { record } from './memory'
export type Entry = { picked: number; shared: number; weather?: number }
export type Yearbook = { pages: Record<number, Entry>; last?: number; fruit: number; cycle: number }
export type SeasonAction = { type: 'pickFruit' | 'giveFruit'; cycle: number }

export function season(t: number) {
  const cycle = Math.floor((t - A.epoch) / A.length)
  const start = A.epoch + cycle * A.length
  const index = ((cycle % A.colors.length) + A.colors.length) % A.colors.length
  return {
    ...A.colors[index],
    index,
    cycle,
    start,
    end: start + A.length,
    number: 1 + Math.floor((t - start) / day),
  }
}
export function seasonalWeather(t: number) {
  const current = season(t)
  return current.number % A.specialEvery === 1 ? current.climate : undefined
}
export function fruitLeft(s: Save, t: number) {
  const v = s.yearbook
  return v && v.cycle === season(t).cycle ? v.fruit : 0
}
export function harvest(s: Save, p: Pet | undefined, a: SeasonAction, t: number) {
  const { index, cycle } = season(t)
  requireRule(a.cycle === cycle, 'A new season has started. Open the almanac again.')
  requireRule(p, 'Hatch a companion first.')
  const pages = s.yearbook?.pages || {}
  if (s.yearbook?.cycle !== cycle) s.yearbook = { cycle, fruit: 0, pages }
  const book = s.yearbook
  const page = (pages[index] ??= { picked: 0, shared: 0 })
  if (seasonalWeather(t)) page.weather ??= t
  if (a.type === 'pickFruit') {
    const ordinal = Math.floor(t / day)
    requireRule(book.last === undefined || book.last < ordinal, 'Today’s fruit is already picked.')
    book.fruit += A.supply
    book.last = ordinal
    page.picked += A.supply
    return
  }
  requireRule(
    p.location === s.id && !p.sleeping && !s.travelling,
    'Bring your companion home and wake them first.',
  )
  requireRule(book.fruit > 0, 'Gather this season’s fruit first.')
  requireRule(
    t - (s.last.feed ?? -Infinity) >= rules.feedCooldown,
    'Give your friend time to finish eating.',
  )
  requireRule(p.meters.Food < rules.maxNeed - 1, 'Already full!')
  p.meters.Food = meter(p.meters.Food + A.feeds)
  p.meters.Friendship = meter(p.meters.Friendship + A.friendship)
  if (p.hidden) p.trustAt ||= t + rules.patienceMs
  s.last.feed = t
  record(p, 'feed', s.nick, t)
  book.fruit--
  page.shared++
}
