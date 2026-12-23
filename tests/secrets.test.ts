import test from 'node:test'
import assert from 'node:assert/strict'
import { biomes, wonderKeys, wonders, bridge } from '../shared/config'
import { advanceMeet } from '../shared/meet'
import { saturday, table, island } from './table'

test('all island combinations, both directions, award only the four documented secrets', () => {
  for (const [i, a] of biomes.entries())
    for (const [j, b] of biomes.entries()) {
      const { ids, all, send, state } = table(2)
      state.links = []
      const save = (x: number, k: number) => ({ ...island(k), id: ids[x] })
      const x = (all[ids[0]] = save(0, i)),
        y = (all[ids[1]] = save(1, j))
      x.pets[0].location = x.id
      y.pets[0].location = y.id
      const keys = wonderKeys.filter(
        (key) => wonders[key].pair.slice().sort().join('/') === [a, b].sort().join('/'),
      )
      send(1, { type: 'exit', edge: 'bottom' })
      assert.equal(x.secrets, undefined)
      send(0, { type: 'enter', edge: 'left' })
      assert.deepEqual(Object.keys(x.secrets || {}), keys, a + ' with ' + b)
      assert.deepEqual(y.secrets, x.secrets)
    }
})
test('players can fill the journal with friends, while unrelated screens see nothing', () => {
  const { all, ids, state, send, line } = table(5)
  state.links = []
  const [a, b, c, d, e] = ids.map((id) => all[id])
  for (const s of [a, b, c, d, e]) delete s.secrets
  a.biome = 'Volcano'
  b.biome = 'Ocean'
  c.biome = 'Snow'
  d.biome = 'Volcano'
  e.biome = 'Jungle'
  line(0)
  line(1)
  assert.equal(a.secrets, undefined)
  line(2)
  for (const s of [a, b, c, d]) assert.deepEqual(s.secrets, { spring: saturday })
  assert.equal(e.secrets, undefined)
  line(3)
  assert.deepEqual(e.secrets, { spring: saturday })
  const cards = JSON.stringify(e.postcards)
  send(4, { type: 'raise' })
  advanceMeet(state, all, saturday + bridge.warningMs)
  line(3, saturday + bridge.warningMs + 15)
  assert.equal(JSON.stringify(e.postcards), cards)
})
