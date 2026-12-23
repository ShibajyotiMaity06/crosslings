import { ReadUpdates } from '../shared/updates.ts'
import { batch } from './fixtures.mjs'
import { base } from './browser.mjs'
import WebSocket from 'ws'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
const group = await batch(5)
const code = Array.from(
  crypto.getRandomValues(new Uint8Array(8)),
  (n) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32],
).join('')
const url = base.replace(/^http/, 'ws') + '/api/meet/' + code
async function waitFor(cond, label, timeout = 6000) {
  const t = Date.now()
  while (!cond()) {
    if (Date.now() - t > timeout) throw Error('Timeout ' + label)
    await delay(25)
  }
}
async function open(c) {
  const ws = (c.ws = new WebSocket(url, { headers: { cookie: c.cookie, origin: base } }))
  c.room = null
  const messages = new ReadUpdates()
  ws.on('message', (d) => {
    const x = JSON.parse(d.toString())
    if (x.error) {
      console.error(c.nick, x.error)
      c.error = x.error
    } else {
      const snapshot = messages.read(x)
      c.room = snapshot.room
      c.save = snapshot.save
      c.op = x.event?.op
    }
  })
  ws.on('error', (e) => console.error(c.nick, e.message))
  await waitFor(() => c.room, 'join ' + c.nick)
  c.send = async (type, body = {}) => {
    const op = crypto.randomUUID()
    ws.send(JSON.stringify({ type, ...body, op }))
    await waitFor(() => c.op === op || c.error, 'response to ' + type)
    if (c.error) throw Error(c.error)
  }
}
const [a, b, c, d, e] = group
try {
  for (const p of group) await open(p)
  for (const [i, p] of group.slice(1).entries()) {
    await group[i].send('exit', { edge: 'right' })
    await p.send('enter', { edge: 'left' })
  }
  assert.equal(a.room.links.length, 4)
  console.log('5 authenticated players, 4 connected edges')
  await a.send('go', { to: b.id })
  await waitFor(() => a.save.pets[0].location === b.id, 'first trip')
  await b.send('greet', { to: a.id })
  await a.send('ball', { to: b.id })
  await a.send('share', { to: b.id })
  assert.equal(Object.values(a.save.bonds)[0].hearts, 2)
  const before = [a.save.stock.berries, b.save.stock.berries]
  await a.send('offer', { to: b.id, give: 'berries', take: 'wood' })
  const deal = b.room.deals[0].id
  await b.send('accept', { deal })
  assert.equal(a.save.stock.berries, before[0] - 1)
  assert.equal(b.save.stock.berries, before[1] + 1)
  console.log('Hearts capped and mutual trade conserved materials')
  await b.send('raise')
  await waitFor(() => b.room.links.length === 2, 'lift deadline', 9000)
  const guest = await b.call('guests', {})
  assert.equal(guest.guests[0].id, a.id)
  const dressed = await b.call('guests', {
    revision: guest.save.revision,
    action: { kind: 'dress', owner: a.id, outfit: 'Blue bow' },
  })
  assert.equal(dressed.guests[0].pet.visit.outfit, 'Blue bow')
  await a.send('exit', { edge: 'bottom' })
  await b.send('enter', { edge: 'top' })
  assert.equal(a.save.pets[0].location, a.id)
  assert.equal(a.save.souvenirs.length, 1)
  console.log('Stranding, host outfit, rejoin and souvenir passed')
  await d.send('go', { to: e.id })
  await delay(640)
  d.ws.terminate()
  await waitFor(() => e.room.peers.length === 4, 'disconnect grace', 27000)
  const snap = await d.call('state')
  assert.equal(snap.save.pets[0].location, e.id)
  assert.ok(snap.save.pets[0].visit.guestAt)
  assert.equal(snap.save.pets.length, 1)
  const hosted = await e.call('guests', {})
  assert.equal(hosted.guests.filter((p) => p.id === d.id).length, 1)
  assert.equal(hosted.guests[0].pet.id, snap.save.pets[0].id)
  assert.ok(hosted.save.pets.every((p) => p.id !== snap.save.pets[0].id))
  console.log('Cut connection mid-trip. Grace elapsed. One resident ID and one host reference.')
} finally {
  for (const c of group) c.ws?.terminate()
}
