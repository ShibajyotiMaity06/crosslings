import { base, launch, phone } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  for (const region of [
    'Ocean',
    'Jungle',
    'Desert',
    'Volcano',
    'Range',
    'Swamp',
    'Snow',
    'Sky',
    'Mushroom',
  ]) {
    const p = await phone(b)
    p.setDefaultTimeout(65000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.route('**/navigation', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"></body>',
      }),
    )
    await p.goto(base + '/navigation')
    const info = await p.evaluate(async (region) => {
      const [{ landscape }, { sites }, { range: R }] = await Promise.all([
        import('/src/wild/world.ts'),
        import('/src/wild/sites.ts'),
        import('/shared/config.ts'),
      ])
      const w = await landscape(document.body, undefined, region)
      sites(w).visible = false
      w.state.title = false
      for (let i = 0; i < 12; i++) await new Promise((r) => requestAnimationFrame(r))
      const barrier = w.barriers
      const blocked = []
      for (const [name, x, z] of R.places) {
        const p = { x, z }
        barrier.resolve(p)
        if (Math.hypot(p.x - x, p.z - z) > 0.002) blocked.push(name)
      }
      const p = { x: R.spawn[0], z: R.spawn[1] }
      for (const [x, z] of R.run) {
        barrier.move(p, x - p.x, z - p.z)
        if (Math.hypot(p.x - x, p.z - z) >= R.trailWidth) blocked.push('trail ' + x)
      }
      const ships = []
      w.scene.traverse((m) => {
        if (m.name === 'Fishing schooner') ships.push(m.parent)
      })
      for (const m of ships) {
        const pos = m.position.clone()
        barrier.resolve(pos, false)
        if (pos.distanceTo(m.position) < 2.9 * m.scale.x) blocked.push('ship')
      }
      return { blocked, ships: ships.length }
    }, region)
    console.log(region, info)
    assert.deepEqual(info.blocked, [])
    assert.equal(info.ships, region === 'Ocean' ? 8 : 0)
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
}
