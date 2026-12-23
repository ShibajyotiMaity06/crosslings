// Bounded local integration run using fresh fixture accounts only. No public hosts.
import { base } from './browser.mjs'
import { ReadUpdates } from '../shared/updates.ts'
import { player } from './fixtures.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { performance } from 'node:perf_hooks'
import WebSocket from 'ws'
import assert from 'node:assert/strict'
assert.match(base, /^http:\/\/localhost:(5173|4173)$/)
const rooms = Number(process.env.ROOMS || 8)
const rounds = Number(process.env.ROUNDS || 2)
assert(Number.isInteger(rooms) && rooms > 0 && rooms <= 20)
assert(Number.isInteger(rounds) && rounds > 0 && rounds <= 8)
const start = performance.now()
const everyone = [],
  sockets = [],
  latencies = [],
  joins = [],
  uploads = []
let bytesOut = 0,
  frames = 0,
  turns = 0,
  arrivals = 0
const code = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(8)),
    (n) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32],
  ).join('')
const createRoom = async () => {
  const people = await Promise.all([0, 1, 2, 3, 4].map(player))
  everyone.push(...people)
  return people
}
async function check(label, test) {
  const t = performance.now()
  while (!test()) {
    if (performance.now() - t > 18000) throw Error('Timed out waiting for ' + label)
    await wait(18)
  }
}
function open(person, room) {
  return new Promise((resolve, reject) => {
    const started = performance.now()
    const socket = new WebSocket(base.replace('http:', 'ws:') + '/api/meet/' + room, {
      headers: { cookie: person.cookie, origin: base },
    })
    sockets.push(socket)
    const channel = { id: person.id }
    const messages = new ReadUpdates()
    let replyTo,
      began,
      connected = false
    const timeout = setTimeout(() => reject(Error('Join timeout')), 19000)
    socket.on('error', (e) => (replyTo ? replyTo.reject(e) : reject(e)))
    socket.on('message', (payload) => {
      const frame = JSON.parse(payload.toString())
      bytesOut += payload.length
      frames++
      if (frame.error) {
        const error = Error('Action declined. ' + frame.error)
        if (replyTo) replyTo.reject(error)
        else reject(error)
        return
      }
      if (!frame.save && !frame.base) return
      const snapshot = messages.read(frame)
      assert(snapshot)
      channel.save = snapshot.save
      channel.room = snapshot.room
      if (!connected) {
        clearTimeout(timeout)
        connected = true
        joins.push(performance.now() - started)
        resolve(channel)
      }
      if (replyTo && frame.event?.op === replyTo.op) {
        const waiter = replyTo
        replyTo = undefined
        clearTimeout(waiter.timer)
        latencies.push(performance.now() - began)
        waiter.resolve()
      }
    })
    channel.send = (type, values = {}) =>
      new Promise((resolve, reject) => {
        assert(!replyTo)
        const op = crypto.randomUUID()
        const command = JSON.stringify({ type, ...values, op })
        const timer = setTimeout(() => reject(Error('No reply for ' + type)), 18000)
        replyTo = { op, resolve, reject, timer }
        uploads.push(command.length)
        began = performance.now()
        socket.send(command)
      })
  })
}
async function connect(people, index) {
  const id = code()
  const group = []
  await wait(index * 125)
  for (const p of people) group.push(await open(p, id))
  for (let i = 1; i < 5; i++) {
    await group[i - 1].send('exit', { edge: 'right' })
    await group[i].send('enter', { edge: 'left' })
  }
  assert.equal(group[4].room.links.length, 4)
  return group
}
async function play(group, turn, index) {
  const a = group[turn % 5],
    b = group[(turn + 1) % 5]
  await wait(index * 183)
  await a.send('go', { to: b.id })
  await check('outbound', () => a.save.pets[0].location === b.id && !a.save.travelling)
  arrivals++
  await b.send('greet', { to: a.id })
  await wait(520)
  await a.send('ball', { to: b.id })
  await wait(860)
  await a.send('offer', { to: b.id, give: 'berries', take: 'wood' })
  await check('offer', () => b.room.deals.length === 1)
  await b.send('accept', { deal: b.room.deals[0].id })
  await wait(850)
  await a.send('go', { to: a.id })
  await check('return', () => a.save.pets[0].location === a.id && !a.save.travelling)
  arrivals++
  turns++
}
const pct = (a, f) => Math.round(a[Math.min(a.length - 1, Math.floor(a.length * f))] * 10) / 10
const batch = []
try {
  for (let n = 0; n < rooms; n++) {
    batch.push(await createRoom())
    await wait(185)
  }
  console.log('Fresh islands', everyone.length, 'Waiting for server hatch clocks.')
  // Stagger the first hatch per room on the same cadence as creation.
  await Promise.all(batch.map(async (group) => Promise.all(group.map((p) => p.hatch()))))
  const groups = await Promise.all(batch.map(connect))
  assert.equal(sockets.filter((ws) => ws.readyState === WebSocket.OPEN).length, rooms * 5)
  console.log(rooms, 'rooms joined,', everyone.length, 'sockets open')
  for (let i = 0; i < rounds; i++) {
    await Promise.all(groups.map((g, j) => play(g, i, j)))
    for (const group of groups) {
      assert(group.every((c) => c.save.pets.length === 1 && c.save.pets[0].location === c.id))
      assert.equal(
        group.reduce((n, c) => n + c.save.stock.wood, 0),
        5,
      )
      assert.equal(
        group.reduce((n, c) => n + c.save.stock.berries, 0),
        10,
      )
    }
    console.log(
      'Round',
      i + 1,
      'of',
      rounds,
      arrivals,
      'arrivals',
      latencies.length,
      'acknowledged actions',
    )
  }
  await Promise.all(
    groups.map(async (group, j) => {
      await wait(145 * j)
      for (const c of group) await c.send('leave')
    }),
  )
  for (const group of batch)
    await Promise.all(
      group.map(async (p) => {
        const { save } = await p.call('state')
        assert.equal(save.meeting, undefined)
        assert.equal(save.pets.length, 1)
        assert.equal(save.pets[0].location, p.id)
        assert.equal(save.guests?.length || 0, 0)
      }),
    )
  assert.equal(joins.length, everyone.length)
  for (const arr of [latencies, joins, uploads]) arr.sort((a, b) => a - b)
  const result = {
    rooms,
    players: everyone.length,
    turns,
    arrivals,
    commands: latencies.length,
    frames,
    bytesOut,
    meanCommandBytes: Math.round(uploads.reduce((a, b) => a + b) / uploads.length),
    longestCommand: uploads.at(-1),
    medianAckMs: pct(latencies, 0.5),
    p95AckMs: pct(latencies, 0.95),
    p99AckMs: pct(latencies, 0.99),
    p95JoinMs: pct(joins, 0.95),
    seconds: Math.round((performance.now() - start) / 100) / 10,
  }
  console.log(result)
  await mkdir('test-results/stress', { recursive: true })
  await writeFile(
    'test-results/stress/sockets-' + rooms + '-' + rounds + '.json',
    JSON.stringify(result, null, 2),
  )
} finally {
  for (const socket of sockets) socket.close()
  let deleted = 0
  for (const group of batch)
    await Promise.all(
      group.map(async (p) => {
        const { save } = await p.call('state')
        assert.equal(save.id, p.id)
        if (save.meeting) return
        const r = await p.call('safety', { kind: 'delete', confirm: p.id, revision: save.revision })
        if (r.deleted) deleted++
      }),
    )
  console.log('Test islands removed', deleted, 'of', everyone.length)
}
