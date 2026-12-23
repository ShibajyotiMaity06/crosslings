// Attribute actual submitted triangles to scene objects and passes. The
// renderer is instrumented only by this development camera harness.
import { launch, phone, base } from './browser.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
const b = await launch()
try {
  await mkdir('test-results/visual', { recursive: true })
  const rows = []
  for (const biome of (process.env.MAPS || 'Range').split(',')) {
    const p = await phone(b, 390, 844)
    p.setDefaultTimeout(75000)
    await p.route('**/render-cost', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"></body>',
      }),
    )
    await p.goto(base + '/render-cost')
    await p.evaluate(async (biome) => {
      const { landscape } = await import('/src/wild/world.ts')
      const { sites, arrivalYaw } = await import('/src/wild/sites.ts')
      const { places, ground } = await import('/src/wild/land.ts')
      const w = await landscape(document.body, undefined, biome)
      w.quality(1)
      sites(w).visible = false
      window.cost = { w, arrivalYaw, places, ground }
    }, biome)
    for (const id of (process.env.VIEWS || 'title,0,3,10').split(',')) {
      const result = await p.evaluate(async (id) => {
        const { w, arrivalYaw, places, ground } = window.cost
        const r = w.renderer
        const { x, z } = places[+id] || places[0]
        w.player.set(x, ground(x, z), z)
        Object.assign(w.state, { title: id === 'title', yaw: arrivalYaw[+id] || 0, pitch: 0.17 })
        const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
        for (let i = 0; i < 35; i++) await frame()
        const fn = r.renderBufferDirect
        const table = {}
        r.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
          const before = this.info.render.triangles
          const target = r.getRenderTarget()
          const pass =
            camera === w.camera
              ? 'view'
              : camera.isOrthographicCamera
                ? 'shadow'
                : target?.width === 640
                  ? 'lake'
                  : 'other'
          fn.call(this, camera, scene, geometry, material, object, group)
          const n = this.info.render.triangles - before
          let label =
            object.name ||
            object.parent?.name ||
            object.material?.map?.image?.src?.split('/').at(-1) ||
            object.type
          if (geometry.getAttribute('strand')) label = 'fur'
          if (geometry.getAttribute('land')) label = 'terrain'
          if (geometry.getAttribute('showTree')) label = 'trees'
          const key =
            label + ':' + (label === 'terrain' ? 'patch' : geometry.getAttribute('position')?.count)
          const item = (table[key] ??= {
            key,
            n: object.count ?? geometry.instanceCount ?? 1,
            view: 0,
            shadow: 0,
            lake: 0,
            other: 0,
            draws: 0,
          })
          item[pass] += n
          item.draws++
        }
        const frames = 32
        for (let i = 0; i < frames; i++) await frame()
        r.renderBufferDirect = fn
        const rows = Object.values(table)
        for (const a of rows) {
          for (const key of ['view', 'shadow', 'lake', 'other', 'draws'])
            a[key] = Math.round(a[key] / frames)
          a.all = a.view + a.shadow + a.lake + a.other
        }
        rows.sort((a, b) => b.all - a.all)
        return {
          id,
          compact: matchMedia('(pointer:coarse)').matches,
          rows,
          triangles: rows.reduce((v, r) => v + r.all, 0),
        }
      }, id)
      rows.push({ biome, ...result })
      console.log(biome, id, result.triangles, result.compact)
      if (id === '0') console.table(result.rows.slice(0, 20))
    }
    await p.close()
  }
  await writeFile(
    'test-results/visual/' + (process.env.TAKE || 'render-cost') + '.json',
    JSON.stringify(rows, null, 2),
  )
} finally {
  await b.close()
}
