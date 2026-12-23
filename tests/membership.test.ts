import test from 'node:test'
import assert from 'node:assert/strict'
import { createSave, settle, transition } from '../shared/life'
import { profile } from '../shared/meet'
import { genome } from '../shared/genetics'
import { rules as R } from '../shared/config'
import { capacity, design } from '../shared/membership'

function home() {
  const s = transition(
    transition(createSave('me', 'Juniper', 0), { type: 'choose', egg: 0 }, 1),
    { type: 'hatch' },
    R.warm + 1,
  )
  const ready = R.warm + 20
  s.eggs = Array.from({ length: R.memberCapacity }, (_, i) => ({
    id: 'child' + i,
    ready: ready + i,
    name: 'Fig',
    surprise: false,
    parents: [s.active],
    genome: genome(s.pets[0], s.biome),
    generation: 2,
  }))
  return { s, ready }
}
test('a seventh child waits, all six stay after expiry and nothing is retired without consent', () => {
  const { s, ready } = home()
  const until = ready + 10
  s.membership = { source: 'preview', style: 'lunar', until }
  assert.equal(capacity(s, ready), 6)
  const end = structuredClone(s)
  settle(s, until - 1)
  assert.equal(s.pets.length, 6)
  assert.equal(s.eggs?.length, 1)
  settle(s, until)
  assert.equal(design(s, until), undefined)
  assert.equal(capacity(s, until), 3)
  assert.equal(s.pets.length, 6)
  const ids = s.pets.map((p) => p.id)
  // From a persisted version that has not yet observed the six hatches.
  settle(end, until + 1)
  assert.deepEqual(
    end.pets.map((p) => p.id),
    ids,
  )
  assert.equal(end.eggs![0].id, 'child5')
  let latest = end
  for (let i = 1; i <= 4; i++) {
    latest = transition(latest, { type: 'retire', id: ids[i] }, until + 100 * i)
    assert.equal(latest.pets.length, Math.max(3, 6 - i))
    assert.equal(latest.eggs!.length, i < 4 ? 1 : 0)
  }
  assert.equal(latest.pets[2].id, 'child5')
  assert.equal(latest.pets[2].born, until + 400)
  assert.equal(latest.family![ids[1]].wild, true)
})
test('eggs ready at or after the expiry second do not consume expired capacity', () => {
  const { s, ready } = home()
  s.membership = { source: 'test', style: 'rose', until: ready + 2 }
  settle(s, ready + 1000)
  assert.equal(s.pets.length, R.capacity)
  assert.equal(s.membership?.until, 0)
  assert.equal(s.eggs?.length, 4)
  settle(s, ready + 1200)
  assert.equal(s.pets.length, R.capacity)
})
test('membership changes only the slot limit and costume in shared play', () => {
  const { s, ready } = home()
  const base = structuredClone(s)
  s.membership = { source: 'test', style: 'cedar', until: Date.now() + R.day }
  const worn = profile(s)
  assert.equal(worn.pet.thread, 'cedar')
  assert(!JSON.stringify(worn).includes('membership'))
  assert(!JSON.stringify(worn).includes('"until":'))
  assert.deepEqual(s.stock, base.stock)
  assert.deepEqual(s.pets, base.pets)
  s.membership.until = Date.now() - 1
  assert.equal(profile(s).pet.thread, undefined)
  const forged = { type: 'style', style: 'rose', until: Infinity } as const
  assert.throws(() => transition(base, forged as never, ready))
})
