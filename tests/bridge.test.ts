import assert from 'node:assert/strict'
import test from 'node:test'
import { bridge as B } from '../shared/config'
import {
  act,
  advance,
  connect,
  deadline,
  edges,
  newRoom,
  position,
  seam,
  type Edge,
} from '../shared/bridge'
function pair(out: Edge = 'right', into: Edge = 'left') {
  const r = newRoom(0)
  assert.ok(connect(r, 'a') && connect(r, 'b'))
  act(r, 'a', { type: 'exit', edge: out }, 0)
  act(r, 'b', { type: 'enter', edge: into }, 2)
  return r
}
test('all sixteen orientation pairs meet at the seam', () => {
  for (const a of edges)
    for (const b of edges) {
      const r = pair(a, b)
      act(r, 'a', { type: 'cross' }, 10)
      const t = 10 + B.startMs + B.walkMs / 2
      assert.deepEqual(position(r, 'a', t, 360, 720), {
        ...seam(a, 360, 720),
        phase: 0.5,
        walking: true,
      })
      assert.deepEqual(position(r, 'b', t, 810, 400), {
        ...seam(b, 810, 400),
        phase: 0.5,
        walking: true,
      })
      advance(r, 10 + B.startMs + B.walkMs)
      assert.equal(r.here, 'b')
      assert.equal(r.trips, 1)
    }
})
test('warning can be cancelled, repeated raises cannot extend it', () => {
  const r = pair()
  act(r, 'a', { type: 'raise' }, 50)
  act(r, 'a', { type: 'lower' }, 5049)
  advance(r, 10000)
  assert.equal(r.links.length, 1)
  act(r, 'a', { type: 'raise' }, 10000)
  act(r, 'a', { type: 'raise' }, 14999)
  assert.equal(deadline(r.peers[0]), 15000)
  advance(r, 15000)
  assert.equal(r.links.length, 0)
})
test('disconnect near seam resolves once even after a delayed alarm', () => {
  for (const delta of [-1, 0, 1]) {
    const r = pair()
    act(r, 'b', { type: 'hidden' }, 10)
    const start = 10 + B.graceMs - B.startMs - B.walkMs / 2 - delta
    act(r, 'a', { type: 'cross' }, start)
    act(r, 'a', { type: 'cross' }, start + 1)
    advance(r, 90000)
    assert.equal(r.here, delta < 0 ? 'a' : 'b')
    assert.equal(r.walk, undefined)
    assert.equal(r.links.length, 0)
  }
})
test('late or same-device strokes cannot connect', () => {
  const r = newRoom(0)
  connect(r, 'a')
  connect(r, 'b')
  act(r, 'a', { type: 'exit', edge: 'top' }, 0)
  act(r, 'a', { type: 'enter', edge: 'right' }, 1)
  act(r, 'b', { type: 'enter', edge: 'right' }, B.strokeMs + 1)
  assert.deepEqual(r.links, [])
})
