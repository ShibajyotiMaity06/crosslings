import assert from 'node:assert/strict'
import { base } from './browser.mjs'
import { seats } from './table-ui.mjs'

await seats(2, async ([p], [owner, host]) => {
  const { save: s } = await owner.call('state')
  const { link } = await owner.call('passage', { kind: 'issue', revision: s.revision })
  const { save: h } = await host.call('state')
  await p.goto(base + '/')
  await p.waitForSelector('#wMenu', { timeout: 55000 })
  await host.call('passage', { kind: 'accept', link, revision: h.revision })
  await p.waitForSelector('#bridge', { timeout: 50000 })
  assert.equal(new URL(p.url()).search, '?view=camp')
  const { save: fresh } = await owner.call('state')
  assert.equal(fresh.pets[0].location, host.id)
  assert.equal(fresh.pets.length, 1)
  assert.deepEqual((await host.call('state')).save.guests, [owner.id])
  console.log('Visit accepted during 3D exploration. Owner returned to camp, pet with host.')
})
