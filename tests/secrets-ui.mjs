import assert from 'node:assert/strict'
import { localSaves } from './local-islands.mjs'
import { seats } from './table-ui.mjs'
import { wonders, wonderKeys } from '../shared/config.ts'
for (const key of process.env.SECRETS?.split(',') || wonderKeys) {
  const item = wonders[key]
  await seats(
    2,
    async ([a, b], people, { link, shot }) => {
      await link()
      await Promise.all([a.waitForSelector('#foundWonder'), b.waitForSelector('#foundWonder')])
      await a.tap('#foundWonder')
      await a.waitForSelector('.foundSecret')
      await a.waitForFunction(() => document.querySelector('.foundSecret img')?.naturalWidth > 0)
      assert.ok((await a.innerText('.foundSecret')).includes(item.name))
      await shot(a, 'secret-' + key)
      await a.tap('#backToSecrets')
      await a.waitForSelector('[data-wonder="' + key + '"]:enabled')
      await shot(a, 'record-' + key)
      assert.equal(await a.locator('[data-wonder]:enabled').count(), 1)
      await a.tap('[data-wonder="' + key + '"]')
      await a.waitForSelector('.foundSecret')
      for (const person of people) {
        const { save } = await person.call('state')
        assert.deepEqual(Object.keys(save.secrets), [key])
      }
      console.log(key + ' recorded and replayed')
    },
    (people) => localSaves(people, (s, i) => (s.biome = item.pair[i])),
  )
}
