import assert from 'node:assert/strict'
import { base } from './browser.mjs'
import { seats } from './table-ui.mjs'
await seats(1, async ([p], [owner], { shot }) => {
  await p.goto(base + '/?view=camp')
  await p.waitForSelector('#activities')
  const dimensions = [
    [320, 568],
    [375, 667],
    [390, 844],
    [568, 320],
    [844, 390],
    [768, 1024],
    [1366, 768],
  ]
  for (const [width, height] of dimensions) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(600)
    await shot(p, 'layout-hud-' + width)
    for (const item of ['activities', 'tricks', 'calendar', 'hollow']) {
      if (item === 'calendar') await p.tap('#weather')
      else {
        await p.tap('#activities')
        if (item !== 'activities') await p.tap('#' + item + 'Game')
      }
      await p.waitForSelector('#dialog')
      await p.evaluate(() =>
        Promise.all([...document.querySelectorAll('#dialog img')].map((i) => i.decode())),
      )
      await p.waitForTimeout(420)
      await shot(p, 'layout-' + item + '-' + width)
      const rects = await p.evaluate(() =>
        [...document.querySelectorAll('#dialog,#dialog .paper,#dialog .dialogBody')].map((el) => [
          el.scrollWidth,
          el.clientWidth,
        ]),
      )
      for (const [scroll, client] of rects)
        assert.ok(
          scroll <= client + 3,
          item + ' ' + width + ' overflows horizontally ' + scroll + '/' + client,
        )
      if (item === 'tricks' && width > height) {
        const below = await p.locator('#teach').boundingBox()
        assert.ok(below.y + below.height <= height, 'Reward needs scrolling on ' + width)
      }
      await p.click('#dismiss')
      await p.waitForSelector('#dialog', { state: 'detached' })
    }
    console.log(width, height, 'fit four panels')
  }
})
