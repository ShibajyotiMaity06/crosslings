import { test } from 'node:test'
import assert from 'node:assert/strict'
import { record, forgiveOld, disposition, dreams, growth } from '../shared/memory'
import { day, memories } from '../shared/config'
import { createSave, starter } from '../shared/life'
import { seedRandom } from '../shared/genes'

const pet = () => starter(0, createSave('isle', 'River', 0), 0, seedRandom(31))
test('a grudge expires after a week or when that specific creature shares', () => {
  const p = pet()
  record(p, 'robbed', 'Pip', 0, 'first')
  record(p, 'robbed', 'Mango', 0, 'second')
  record(p, 'feed', 'Pip', 1000, 'first')
  assert.equal(p.memory?.events[0].kind, 'forgive')
  assert.equal(p.memory?.grudges.first, undefined)
  forgiveOld(p, day * 7 - 1)
  assert.ok(p.memory?.grudges.second)
  forgiveOld(p, day * 7)
  assert.equal(Object.keys(p.memory!.grudges).length, 0)
})
test('same-age twins develop different bodies and personalities without rewriting genes', () => {
  const a = pet(),
    b = pet()
  for (let i = 0; i < 15; i++) {
    record(a, 'feed', 'Sunny', i * memories.habitCooldown)
    record(b, 'help', 'Leaf', i * memories.habitCooldown)
  }
  assert.deepEqual(a.genes, b.genes)
  assert.notEqual(disposition(a), disposition(b))
  assert.equal(growth(a.memory).belly, 1)
  assert.equal(growth(a.memory).glow, 0)
  assert.equal(growth(b.memory).glow, 1)
  assert.ok(dreams(b, 900000).length)
  assert.equal(dreams(b, day + 900000).length, 0)
})
