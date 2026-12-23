// Graphics-only fixture. Render four bridge ends simultaneously against
// the real island art. No server-side visit or animal movement is involved.
import { base, launch, phone } from './browser.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { biomes } from '../shared/config.ts'
const b = await launch(),
  errors = []
const out = 'test-results/' + (process.env.TAKE || 'rigging')
await mkdir(out, { recursive: true })
try {
  const p = await phone(b, 945, 883)
  p.setDefaultTimeout(80000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.route('**/api/state', (r) => r.fulfill({ json: { now: Date.now() } }))
  await p.goto(base + '/?view=camp')
  await p.waitForSelector('#play')
  await p.evaluate(async () => {
    const url = performance.getEntriesByType('resource').find((r) => r.name.includes('/src/ui.ts')).name
    const { scene } = await import(url)
    const { Crossing } = await import('/src/crossing.ts')
    const rig = new Crossing({ save: { id: 'center' } })
    rig.room = {
      links: ['top', 'bottom', 'left', 'right'].map((out) => ({
        a: 'center',
        b: out,
        out,
        into: 'left',
      })),
    }
    scene.people.visible = false
    scene.title = false
    document.querySelector('#ui').style.visibility = 'hidden'
    window.rigging = { scene, rig }
  })
  for (const name of biomes) {
    await p.evaluate(async (name) => {
      const { scene, rig } = window.rigging
      await scene.setBiome(name)
      rig.layoutKey = ''
      rig.updateRails()
      if (scene.biome !== name || rig.rails.size !== 4) throw Error('Incomplete island fixture')
    }, name)
    await p.waitForTimeout(550)
    await p.screenshot({ path: out + '/' + name + '.png' })
    assert.deepEqual(errors, [])
  }
  console.log(biomes.length + ' islands checked with four adjoining bridges')
} finally {
  await b.close()
}
