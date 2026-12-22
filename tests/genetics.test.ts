import test from 'node:test'
import assert from 'node:assert/strict'
import { genome, siblings, type Genome } from '../shared/genetics'
import { biomes, day, rules as R, inheritance as I, meetup as M } from '../shared/config'
import { type Genes, randomGenes, loci, features, seedRandom } from '../shared/genes'
import { active, createSave, transition, settle } from '../shared/life'
import { empty, join, command, friendship, type Company } from '../shared/meet'

function family() {
  const t = day * 5
  const room = empty(t),
    all: Company = {}
  for (const id of ['a', 'b']) {
    const s = transition(
      createSave(id, 'Ivy ' + id, 0, () => (id === 'a' ? 0 : 0.22)),
      { type: 'choose', egg: id === 'a' ? 1 : 2 },
      0,
    )
    all[id] = transition(s, { type: 'hatch' }, R.warm)
    join(room, all[id], 'ABCDEFGH')
  }
  command(room, all, 'a', { type: 'exit', edge: 'top' }, t, '0')
  command(room, all, 'b', { type: 'enter', edge: 'bottom' }, t, '1')
  const bond = () => {
    for (const tm of [t - day, t - day + 1, t]) friendship(all.a, all.b, tm)
  }
  const offer = () => command(room, all, 'a', { type: 'family', to: 'b' }, t, 'offer')
  const accept = () =>
    command(room, all, 'b', { type: 'accept', deal: 'offer' }, t, 'accept', seedRandom(5))
  return { t, all, room, bond, offer, accept }
}
test('both players must consent, be adults and have three hearts while bridged', () => {
  const { t, all, room, bond, offer, accept } = family()
  assert.throws(offer)
  bond()
  const p = active(all.a)!
  p.born = t
  assert.throws(offer)
  p.born = 0
  offer()
  assert.equal(all.a.eggs?.length || 0, 0)
  assert.throws(() => command(room, all, 'a', { type: 'accept', deal: 'offer' }, t, 'invalid'))
  const links = room.links
  room.links = []
  assert.throws(accept)
  room.links = links
  accept()
  assert.equal(all.a.eggs?.length, 1)
  assert.equal(all.b.eggs?.length, 1)
  assert.throws(offer)
  assert.throws(accept)
  assert.notEqual(all.a.eggs![0].id, all.b.eggs![0].id)
  assert.notDeepEqual(all.a.eggs![0].genome, all.b.eggs![0].genome)
  settle(all.a, t + I.incubation - 1)
  assert.equal(all.a.pets.length, 1)
  settle(all.a, t + I.incubation)
  assert.equal(all.a.pets.length, 2)
  const newPet = all.a.pets[1]
  assert.equal(newPet.generation, 2)
  assert.deepEqual(newPet.parents, [all.a.active, all.b.active])
  assert.equal(Object.keys(all.a.family!).length, 3)
})
test('a full island holds an egg until retirement and keeps the family record', () => {
  const { t, all, bond, offer, accept } = family()
  bond()
  offer()
  accept()
  const s = all.b
  s.pets.push({ ...active(s)!, id: 'extra' }, { ...active(s)!, id: 'third' })
  settle(s, t + day)
  assert.equal(s.eggs?.length, 1)
  const retired = transition(s, { type: 'retire', id: 'extra' }, t + day)
  assert.equal(retired.pets.length, 3)
  assert.equal(retired.eggs?.length, 0)
  assert.equal(retired.family?.extra.wild, true)
  assert.equal(retired.pets[2].born, t + day)
})
test('20,000 births preserve ancestry and near-even parental contribution', () => {
  const rng = seedRandom(30265)
  const founder = (i: number): Genome => {
    const g = randomGenes(rng)
    return { genes: g, hiddenGenes: { ...g }, native: biomes[i], hiddenNative: biomes[i] }
  }
  let x = founder(0),
    rare = 0,
    recessive = 0
  const counts = Array(8).fill(0)
  for (let i = 0; i < 10000; i++) {
    const y = founder((i + 1) % 8)
    const pair = siblings(x, y, rng)
    for (const { genome: g, surprise } of pair) {
      if (surprise) rare++
      counts[biomes.indexOf(g.native)]++
      assert.ok([x.native, x.hiddenNative, y.native, y.hiddenNative].includes(g.native))
      for (const key of loci) {
        assert.ok(g.genes[key] >= 0 && g.genes[key] < features[key])
        if (surprise && (key === 'coat' || key === 'body')) continue
        assert.ok(
          [x.genes[key], x.hiddenGenes[key], y.genes[key], y.hiddenGenes[key]].includes(g.genes[key]),
        )
        if (x.genes[key] !== g.genes[key] && y.genes[key] !== g.genes[key]) recessive++
      }
    }
    x = pair[0].genome
  }
  console.log(
    '20,000 births. Surprise count',
    rare,
    'Hidden trait appearances',
    recessive,
    'Island counts',
    counts,
  )
  assert.ok(rare >= 520 && rare <= 680)
  assert.ok(recessive > 2000)
  for (const qty of counts) assert.ok(qty > 2110 && qty < 2900)
})
test('sibling genomes vary, equal-opportunity inheritance for two lines', () => {
  const rng = seedRandom(178)
  const f = (k: number): Genome => {
    const g = Object.fromEntries(loci.map((key) => [key, k])) as Genes
    return { genes: g, hiddenGenes: g, native: biomes[k], hiddenNative: biomes[k] }
  }
  const a = f(0),
    b = f(1)
  let lean = 0
  for (let i = 0; i < 5000; i++) {
    const [x, y] = siblings(a, b, rng)
    assert.notDeepEqual(x.genome.genes, y.genome.genes)
    lean += Number(x.genome.genes.ears === 1) + Number(y.genome.genes.ears === 1)
  }
  assert.ok(lean > 4740 && lean < 5260)
})
