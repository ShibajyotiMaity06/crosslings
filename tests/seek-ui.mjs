import { seats } from './table-ui.mjs'
import assert from 'node:assert/strict'
await seats(3, async ([a, b, c], people, { link, invite, shot }) => {
  const received = []
  for (const p of [b, c])
    p.on('websocket', (ws) =>
      ws.on('framereceived', ({ payload }) => {
        const msg = JSON.parse(payload.toString())
        const game = msg.party || msg.room?.party
        if (game?.hide?.stage === 'seeking') received.push(game.hide)
      }),
    )
  await link()
  await invite('hide')
  await a.tap('[data-island="2"]')
  await a.tap('[data-place="1"]:enabled')
  await b.tap('[data-island="1"]')
  await b.tap('[data-place="0"]:enabled')
  await c.waitForFunction(() => document.querySelector('.arenaControls p')?.textContent.includes('Warm'))
  await Promise.all([shot(a, 'hide-0'), shot(b, 'hide-1'), shot(c, 'hide-2')])
  assert.ok(received.length >= 4)
  for (const h of received) assert(!Object.hasOwn(h, 'answer'))
  await c.tap('[data-island="2"]')
  await c.tap('[data-place="1"]:enabled')
  for (const p of [a, b, c]) {
    await p.waitForSelector('.afterGame')
    assert.match(await p.innerText('.afterGame h2'), /found!/)
    assert.match(await p.innerText('.afterGame p'), /Island 3 .*Garden/)
  }
  console.log('Three islands, hidden answer, shared clue and correct discovery passed')
})
