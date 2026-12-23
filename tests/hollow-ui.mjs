import { seats } from './table-ui.mjs'
import { festival as F } from '../shared/config.ts'
import assert from 'node:assert/strict'
import { base } from './browser.mjs'
await seats(Number(process.env.SEATS || 3), async (screens, people, { link, invite, shot }) => {
  const [a] = screens
  async function play(pages, group) {
    const everyone = (f) => Promise.all(pages.map(f))
    await everyone((p) => p.waitForSelector('#weakSpot'))
    await everyone((p, i) => shot(p, group + '-' + i))
    for (let i = 0; i < F.pulses; i++) {
      await everyone((p) => p.waitForSelector('#weakSpot[data-glow=open]:enabled', { timeout: 6500 }))
      await everyone(async (p) => {
        const spot = await p.locator('#weakSpot').boundingBox()
        assert(spot)
        await p.touchscreen.tap(spot.x + spot.width / 2, spot.y + spot.height / 2)
      })
      if (i < F.pulses - 1)
        await everyone((p) =>
          p.waitForFunction(
            (i) => document.querySelector('.arena header span')?.textContent.includes(i + 2 + ' /'),
            i,
            { timeout: 4400 },
          ),
        )
    }
    await everyone((p) => p.waitForSelector('.afterGame'))
    await everyone(async (p) =>
      assert.match(await p.innerText('.afterGame h2'), /In harmony|Hollow rests/),
    )
    await shot(a, group + '-result')
    await everyone((p) => p.click('#backCamp'))
    console.log('All pulses completed', group)
  }
  await a.goto(base + '/?view=camp')
  await a.click('#activities')
  await shot(a, 'camp-activities')
  await a.click('#hollowGame')
  await a.click('#soloHollow')
  await play([a], 'solo')
  await link()
  await invite('hollow')
  await play(screens, 'hollow' + screens.length)
  for (const person of people) {
    const { save } = await person.call('state')
    assert.equal(save.pets.length, 1)
    assert.equal(save.pets[0].location, person.id)
  }
})
