import { WebSocket } from 'ws'
import assert from 'node:assert/strict'
import { base } from './browser.mjs'
import { setTimeout as wait } from 'node:timers/promises'
import { randomUUID } from 'node:crypto'
const sockets = []
const key = () => randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase()
async function create(name, room, mode = 'duo') {
  const ws = new WebSocket(base.replace('http', 'ws') + '/api/' + mode + '/' + room, { origin: base })
  const events = []
  const post = (m) => ws.send(JSON.stringify(m))
  const player = { x: 0, z: 0, yaw: 0, animal: 1, avatar: 0, name, phase: 'sleeping' }
  sockets.push(ws)
  ws.on('message', (raw) => events.push(JSON.parse(raw)))
  await new Promise((resolve, reject) => {
    ws.on('error', reject)
    ws.on('open', resolve)
  })
  post({ kind: 'join', player })
  const read = async (kind) => {
    for (let i = 0; i < 150; i++) {
      const idx = events.findIndex((m) => m.kind === kind)
      if (idx >= 0) return events.splice(idx, 1)[0]
      await wait(40)
    }
    throw Error('Missing ' + kind + ' for ' + name + ' received ' + JSON.stringify(events).slice(0, 300))
  }
  return { player, events, read, post, ws }
}
try {
  const id = key()
  const a = await create('Uma', id)
  assert.equal((await a.read('welcome')).members.length, 0)
  const b = await create('Joy', id)
  assert.equal((await b.read('welcome')).members[0].phase, 'sleeping')
  assert.equal((await a.read('step')).player.name, 'Joy')
  const full = await create('Max', id)
  assert.match((await full.read('alert')).body, /full/)
  a.post({ kind: 'hello', to: 'Joy' })
  assert.equal((await b.read('hello')).from, 'Uma')
  b.post({ kind: 'dm', to: 'Uma', body: 'Hello!' })
  assert.equal((await a.read('dm')).body, 'Hello!')
  await wait(550)
  a.post({ kind: 'step', player: { ...a.player, x: 3, phase: 'running' } })
  assert.equal((await b.read('step')).print.x, 3)
  a.post({ kind: 'entry', body: 'Last light' })
  assert.equal((await b.read('note')).note.body, 'Last light')
  b.post({ kind: 'photo', body: 'data:image/jpeg;base64,AAAAABBBBBCCCCCC' })
  assert.equal((await a.read('note')).note.body, 'Last light')
  assert.equal((await a.read('note')).note.kind, 'photo')
  await wait(320)
  a.post({ kind: 'invite', to: 'Joy' })
  await b.read('invite')
  b.post({ kind: 'accept', to: 'Uma' })
  await a.read('duel')
  await b.read('duel')
  await wait(1700)
  a.post({ kind: 'sync' })
  a.post({ kind: 'hit', move: 'kick' })
  await a.read('duel')
  await b.read('duel')
  await a.read('duel')
  await b.read('duel')
  await wait(465)
  a.post({ kind: 'sync' })
  const result = await b.read('duel')
  assert.equal(result.match.state.units[1].hp, 85)
  b.ws.close()
  await a.read('left')
  const again = await create('Joy', id)
  const book = (await again.read('welcome')).book
  assert.equal(book.prints[0].x, 3)
  assert.equal(book.notes[0].kind, 'photo')
  assert.equal(book.notes[1].body, 'Last light')
  console.log('Duo limit, presence, wave, DM, shared journal, photo, print recovery and spar passed')
  const room = key()
  const g = await create('One', room, 'group')
  await g.read('welcome')
  const h = await create('Two', room, 'group')
  await h.read('welcome')
  g.post({ kind: 'race' })
  await g.read('alert')
  const i = await create('Three', room, 'group')
  await i.read('welcome')
  i.post({ kind: 'race' })
  assert.equal(Object.keys((await g.read('race')).race.scores).length, 3)
  const n = await create('North', key(), 'nearby')
  assert.equal((await n.read('welcome')).members.length, 0)
  console.log('Race gate and nearby room isolation passed')
} finally {
  for (const s of sockets) s.close()
}
