import test from 'node:test'
import assert from 'node:assert/strict'
import { island, saturday } from './table'
import { meetup as M } from '../shared/config'
import { boarding, issue, accept } from '../shared/away'
import { settle, transition } from '../shared/life'
import { guestAction, empty, join } from '../shared/meet'

test('a link is a revocable invitation for one active pet, never an automatic transfer', () => {
  const a = island(0),
    b = island(1),
    c = island(2)
  issue(a, '1', saturday)
  assert.throws(() => boarding(a, a, '1', saturday))
  assert.throws(() => boarding(b, a, '1', saturday + M.farawayMs))
  const info = boarding(b, a, '1', saturday)
  assert.deepEqual(Object.keys(info).sort(), ['biome', 'expires', 'name', 'nick'])
  assert.equal(a.pets[0].location, a.id)
  issue(a, '2', saturday)
  assert.throws(() => accept(b, a, '1', saturday))
  accept(b, a, '2', saturday)
  assert.deepEqual(b.guests, [a.id])
  assert.equal(a.pets[0].location, b.id)
  assert.equal(a.pets[0].visit?.faraway, true)
  assert.throws(() => accept(c, a, '2', saturday))
  assert.throws(() => issue(a, '3', saturday))
  assert.throws(() => join(empty(saturday), a, 'BLUEBLUE'))
  assert.throws(() => transition(a, { type: 'play' }, saturday))
  assert.throws(() => transition(a, { type: 'select', id: a.active }, saturday))
  assert.equal(a.pets.length, 1)
  assert.equal(b.pets.length, 1)
})
test('only the host can care for a guest until the day ends, with postcards and automatic return', () => {
  const a = island(0),
    b = island(1),
    c = island(2)
  issue(a, 'grant', saturday)
  accept(b, a, 'grant', saturday)
  const pet = a.pets[0]
  assert.throws(() => guestAction(c, a, { kind: 'feed', owner: a.id }, saturday))
  const stock = b.stock.berries
  guestAction(b, a, { kind: 'feed', owner: a.id }, saturday)
  guestAction(b, a, { kind: 'dress', owner: a.id, outfit: 'Blue bow' }, saturday)
  assert.equal(pet.visit?.outfit, 'Blue bow')
  assert.equal(b.stock.berries, stock - 1)
  settle(a, saturday + M.returnMs - 1)
  assert(pet.visit?.faraway)
  assert.equal(pet.location, b.id)
  assert.equal(a.postcards?.length, Math.ceil(M.returnMs / M.postcardMs))
  settle(a, saturday + M.returnMs)
  assert.equal(pet.location, a.id)
  assert(!pet.visit)
  assert.throws(() =>
    guestAction(b, a, { kind: 'dress', owner: a.id, outfit: 'Blue bow' }, saturday + M.returnMs),
  )
})
test('joining a meetup invalidates an unused faraway link and prevents an overlapping visit', () => {
  const a = island(0),
    b = island(1)
  issue(a, 'x', saturday)
  join(empty(saturday), a, 'BRIDGESX')
  assert(!a.trip)
  assert.throws(() => issue(a, 'y', saturday))
  assert.throws(() => accept(b, a, 'x', saturday))
  issue(b, 'z', saturday)
  assert.throws(() => accept(a, b, 'z', saturday))
})
