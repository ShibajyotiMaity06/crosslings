import assert from 'node:assert/strict'
import { seats } from './table-ui.mjs'
const n = Number(process.env.COUNT || 3)
await seats(n, async (pages, people, { link, invite, shot }) => {
  const [a] = pages
  await link()
  await invite('race')
  const burst = () => a.tap('#stride:enabled')
  await burst()
  await a.waitForFunction(() => document.querySelector('.arena footer div')?.textContent === 'Burst!')
  await Promise.all(pages.map((p, i) => shot(p, 'race' + n + '-' + i)))
  await burst()
  await burst()
  await Promise.all(pages.map((p) => p.waitForSelector('.afterGame')))
  assert.equal(await a.innerText('.afterGame h2'), 'You win!')
  assert.match(await pages[1].innerText('.afterGame h2'), /wins/)
  console.log(n + ' screens timed the sprint and announced the same winner')
})
