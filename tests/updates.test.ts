import { test } from 'node:test'
import assert from 'node:assert/strict'
import { table } from './table'
import { view } from '../shared/meet'
import { ReadUpdates, PackUpdates } from '../shared/updates'

function setup() {
  const { state, all, ids, send } = table(3)
  const snapshots = (i = 0) => structuredClone({ room: view(state, all, ids[i]), save: all[ids[i]] })
  return { all, state, ids, send, snapshots }
}
const wire = <T>(value: T) => JSON.parse(JSON.stringify(value))
test('changed fields, field removals, list replacement and receiver isolation', () => {
  const { state, all, ids, snapshots } = setup()
  const writer = new PackUpdates(),
    reader = new ReadUpdates()
  const get = () => {
    const now = snapshots()
    const packet = wire(writer.pack(now))
    const snapshot = reader.read(packet)
    assert.deepEqual(wire(snapshot), wire(now))
    return { snapshot: snapshot!, packet }
  }
  const first = get()
  assert(first.packet.save)
  first.snapshot.room!.peers.length = 0
  first.snapshot.save.pets[0].name = 'Client decoration'
  state.sequence++
  state.swipe = { id: ids[0], at: 1010, edge: 'top' }
  const change = get()
  assert(!change.packet.save)
  assert(JSON.stringify(change.packet).length < JSON.stringify(first.packet).length / 4)
  state.sequence++
  delete state.swipe
  const player = all[ids[0]]
  player.revision++
  delete player.meeting
  player.stock.berries = 0
  const reset = get()
  assert(reset.packet.room.drop.includes('swipe'))
  assert(reset.packet.save.drop.includes('meeting'))
  assert(!reset.packet.save.set.family)
})
test('a skipped base requests a fresh connection, and a hibernating sender starts with a snapshot', () => {
  const { state, snapshots } = setup()
  const writer = new PackUpdates(),
    reader = new ReadUpdates()
  const first = writer.pack(snapshots())
  assert(reader.read(wire(first)))
  state.sequence++
  writer.pack(snapshots())
  state.sequence++
  const missed = writer.pack(snapshots())
  assert.equal(reader.read(wire(missed)), undefined)
  assert.equal(new ReadUpdates().read(wire(missed)), undefined)
  const resumed = new PackUpdates()
  assert.deepEqual(reader.read(wire(resumed.pack(snapshots()))), wire(snapshots()))
  const left = { save: snapshots().save, room: null }
  assert.deepEqual(reader.read(wire(resumed.pack(left))), wire(left))
})
test('an automatic guest return without a revision change is transmitted', () => {
  const { all, ids, snapshots } = setup()
  const writer = new PackUpdates(),
    reader = new ReadUpdates()
  const p = all[ids[0]].pets[0]
  p.location = ids[1]
  p.visit = { host: ids[1], nick: 'Dawn', biome: 'Snow', guestAt: 9999 }
  reader.read(wire(writer.pack(snapshots())))
  p.location = ids[0]
  delete p.visit
  const next = reader.read(wire(writer.pack(snapshots())))
  assert.equal(next?.save.pets[0].location, ids[0])
  assert(!next?.save.pets[0].visit)
})
test('membership expiry is projected without exposing a billing window to other players', () => {
  const { all, ids, snapshots } = setup()
  const s = all[ids[0]]
  s.membership = { style: 'lunar', source: 'test', until: Date.now() + 10000 }
  const packer = new PackUpdates()
  const parser = new ReadUpdates()
  const first = parser.read(wire(packer.pack(snapshots())))
  assert.equal(first?.save.membership?.style, 'lunar')
  assert.equal(first?.room?.members[0].pet.thread, 'lunar')
  assert(!JSON.stringify(first?.room).includes('"membership"'))
  s.membership.until = 0
  const next = parser.read(wire(packer.pack(snapshots())))
  assert.equal(next?.save.membership?.until, 0)
  assert.equal(next?.room?.members[0].pet.thread, undefined)
  assert.equal(first?.save.revision, next?.save.revision)
})
test('hide and seek uses a private baseline per screen before computing changes', () => {
  const { ids, snapshots, state, send } = setup()
  const readers = ids.map(() => new ReadUpdates()),
    writers = ids.map(() => new PackUpdates())
  send(0, { type: 'inviteGame', kind: 'hide', seats: ids })
  const match = state.party!.id
  for (let i = 1; i < ids.length; i++) send(i, { type: 'joinGame', match })
  for (let i = 0; i < ids.length; i++) readers[i].read(wire(writers[i].pack(snapshots(i))))
  send(0, { type: 'hide', match, island: 2, spot: 1 })
  state.sequence++
  for (let i = 0; i < ids.length; i++) {
    const msg = wire(writers[i].pack(snapshots(i)))
    assert.equal(JSON.stringify(msg).includes('"answer"'), i === 0)
    assert.deepEqual(wire(readers[i].read(msg)), wire(snapshots(i)))
  }
})
