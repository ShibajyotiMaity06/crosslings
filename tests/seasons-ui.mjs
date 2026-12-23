import assert from 'node:assert/strict'
import { seats } from './table-ui.mjs'
import { base } from './browser.mjs'
import { season } from '../shared/seasons.ts'
import { almanac as A } from '../shared/config.ts'
await seats(1, async ([a], [u], { shot }) => {
  const current = season(Date.now())
  const before = (await u.call('state')).save
  await a.goto(base + '/?view=camp')
  await a.tap('#weather')
  await a.tap('#pickFruit:enabled')
  await a.waitForSelector('#giveFruit')
  await a.waitForTimeout(430)
  assert.ok((await a.innerText('.almanac')).includes(current.name))
  await a.tap('#giveFruit')
  await a.waitForSelector('.almanac', { state: 'hidden' })
  await a.waitForTimeout(348)
  await shot(a, 'eat-crop')
  await a.reload()
  await a.tap('#journal')
  await a.locator('#journalTabs button').nth(2).tap()
  await a.tap('#yearbook')
  await a.waitForSelector('#pickFruit:disabled')
  assert.match(await a.innerText('.fieldNotes'), /Picked 1 · Fed 1/)
  for (let i = 0; i < A.colors.length; i++) {
    await a.tap('[data-page="' + i + '"]')
    await a.waitForFunction(() => document.querySelector('.seasonArt img')?.naturalWidth > 0)
    await a.waitForTimeout(330)
    await shot(a, 'season-' + i)
    assert.equal(await a.innerText('.seasonArt h3'), A.colors[i].name)
    assert.equal(
      await a.locator('.seasonArt h3').evaluate((el) => getComputedStyle(el).color),
      'rgb(255, 243, 215)',
    )
  }
  const after = (await u.call('state')).save
  assert.equal(after.yearbook.fruit, 0)
  assert.equal(after.yearbook.pages[current.index].shared, 1)
  assert.equal(after.stock.berries, before.stock.berries)
  console.log('Daily harvest, feeding and journal persistence across four pages passed')
})
