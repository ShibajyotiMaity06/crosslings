import assert from 'node:assert/strict'
import { seats } from './table-ui.mjs'
import { festival } from '../shared/config.ts'
await seats(2, async ([a, b], people, { link, invite, shot }) => {
  const end = process.env.EDGE || 'top'
  await link(end, end === 'top' ? 'bottom' : 'left')
  await invite('football')
  const serve = async (p, lane) => p.locator('[data-lane="' + lane + '"]:enabled').tap()
  const defend = async (p, ok) => {
    const btn = p.locator('[data-active="now"]')
    await btn.first().waitFor()
    const lane = Number(await btn.first().getAttribute('data-lane'))
    assert.ok(Number.isInteger(lane))
    await serve(p, ok ? lane : (lane + 1) % festival.football.lanes)
  }
  await serve(a, 2)
  await a.waitForTimeout(430)
  await Promise.all([shot(a, 'pitch-' + end + '-1'), shot(b, 'pitch-' + end + '-2')])
  await defend(b, true)
  await defend(a, true)
  await defend(b, false)
  await b.waitForFunction(() => document.querySelector('.football h1')?.textContent.includes('0 – 1'))
  for (let i = 1; i < festival.football.goals; i++) {
    await serve(b, i % 3)
    await defend(a, true)
    await defend(b, false)
  }
  await a.waitForSelector('.afterGame')
  await b.waitForSelector('.afterGame')
  assert.match(await a.innerText('.afterGame h2'), /You win/)
  assert.match(await b.innerText('.afterGame h2'), /Full time/)
  console.log('Two screens passed kickoff, rally, goals and final score')
})
