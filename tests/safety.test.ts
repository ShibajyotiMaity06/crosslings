import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSave, validNick, transition, active } from '../shared/life'
import { joinRoom, view, empty, command, advanceMeet, type Company } from '../shared/meet'
import { boarding, accept, issue } from '../shared/away'
import { rules as R, moderation as M, bridge as B } from '../shared/config'
import { block, unblock, encountered, isBlocked, separate } from '../shared/safety'

const make = (id: string) => {
  const a = createSave(id, 'Island', 0)
  return transition(transition(a, { type: 'choose', egg: 0 }, 0), { type: 'hatch' }, R.warm)
}
const t = 100000
test('screening preserves names in several scripts but rejects staff lookalikes, links and numbers', () => {
  for (const name of ['அமுதா', 'Κατερίνα', 'Zélie', 'River', '南山', 'শুভ'])
    assert.equal(validNick(name), name)
  for (const name of [
    'Admіn',
    'a d m i n',
    'ｍｏｄｅｒａｔｏｒ',
    'F u с k',
    'User 007',
    '@name',
    'https://site',
  ])
    assert.throws(() => validNick(name))
})
test('a mutual encounter stays private, is bounded, and cannot be forged by blocking another island', () => {
  const a = make('a')
  assert.throws(() => block(a, make('new'), t))
  for (let i = 0; i < M.recent + 8; i++) encountered(a, make(String(i)))
  assert.equal(a.recent!.length, M.recent)
  assert(!a.recent!.some((r) => r.id === '0'))
  assert.throws(() => block(a, a, t))
})
test('blocking a friend in either direction prevents a new room and even the preview of an open visit', () => {
  for (const reverse of [true, false]) {
    const a = make('a'),
      b = make('b')
    encountered(a, b)
    issue(a, 'test', t)
    const [source, other] = reverse ? [a, b] : [b, a]
    block(source, other, t)
    assert.throws(() => boarding(b, a, 'test', t + 1))
    assert.throws(() => accept(b, a, 'test', t + 1))
    const r = empty(t)
    joinRoom(r, { a, b }, 'b', 'ROOMCODE')
    assert.throws(() => joinRoom(r, { a, b }, 'a', 'ROOMCODE'))
    assert.equal(r.peers.length, 1)
    assert(!JSON.stringify(view(r, { a, b })).includes('blocked'))
    assert(!JSON.stringify(view(r, { a, b })).includes('recent'))
    unblock(source, other.id)
    joinRoom(r, { a, b }, 'a', 'ROOMCODE')
    assert(!isBlocked(a, b))
    assert.equal(r.peers.length, 2)
  }
})
test('a block en route, after arrival, and after a split always returns a single guest', () => {
  for (const at of [1, B.startMs + B.walkMs * 0.75, B.startMs + B.walkMs + 1, 14000]) {
    for (const id of ['a', 'b']) {
      const all: Company = { a: make('a'), b: make('b'), c: make('c') }
      const r = empty(t)
      for (const p of Object.keys(all)) joinRoom(r, all, p, 'ROOMCODE')
      command(r, all, 'a', { type: 'exit', edge: 'bottom' }, t, 'one')
      command(r, all, 'b', { type: 'enter', edge: 'top' }, t, 'two')
      command(r, all, 'a', { type: 'go', to: 'b' }, t, 'three')
      if (at === 14000) command(r, all, 'a', { type: 'raise' }, t + 5000, 'rise')
      advanceMeet(r, all, t + at)
      command(r, all, id, { type: 'block', to: id === 'a' ? 'b' : 'a' }, t + at, 'four')
      assert.equal(active(all.a)!.location, 'a')
      assert.equal(active(all.a)!.visit, undefined)
      assert.equal(all.a.travelling, undefined)
      assert.equal(r.walks.length, 0)
      assert(!all.b.guests?.includes('a'))
      assert.equal(r.peers.length, 2)
      assert(!all[id].meeting)
      assert.throws(() => joinRoom(r, all, id, 'ROOMCODE'))
      assert.equal(new Set(Object.values(all).flatMap((s) => s.pets.map((p) => p.id))).size, 3)
    }
  }
})
test('returning a day visitor is idempotent and does not evict third parties', () => {
  const a = make('a'),
    b = make('b'),
    c = make('c')
  for (const s of [a, b]) {
    issue(s, 'x' + s.id, t)
    accept(c, s, 'x' + s.id, t + 1)
  }
  separate(a, c, t + 30)
  separate(a, c, t + 31)
  assert.equal(active(a)!.location, a.id)
  assert.equal(active(b)!.location, c.id)
  assert.deepEqual(c.guests, ['b'])
  block(c, b, t + 32)
  assert.equal(active(b)!.location, b.id)
  assert.deepEqual(c.guests, [])
})
