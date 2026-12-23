// Compare two moving-shadow schedules on the same path, at the same pixel
// density. The change is confined to this diagnostic browser context.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { launch, base } from './browser.mjs'
const b = await launch(),
  rows = [],
  faults = []
const seconds = Number(process.env.DURATION || 5)
const folder = 'test-results/benchmarks/shadows-' + (process.env.ENGINE || 'chrome')
await mkdir(folder, { recursive: true })
try {
  for (const [i, biome] of (process.env.MAPS || 'Desert,Range,Ocean,Jungle').split(',').entries()) {
    const p = await b.newPage({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    })
    p.on('pageerror', (e) => faults.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') faults.push(m.text())
    })
    await p.route('**/shadows', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"></body>',
      }),
    )
    await p.goto(base + '/shadows')
    await p.evaluate(async (biome) => {
      const { landscape } = await import('/src/wild/world.ts')
      const { sites } = await import('/src/wild/sites.ts')
      const { ground } = await import('/src/wild/land.ts')
      const w = await landscape(document.body, undefined, biome)
      sites(w).visible = false
      w.state.title = false
      w.quality(0.74)
      const stats = { updates: 0, alt: false, skip: false, request: false }
      const shadow = w.renderer.shadowMap
      // Count scheduled updates separately from display frames.
      // The trial discards every other request during movement.
      Object.defineProperty(shadow, 'needsUpdate', {
        get: () => stats.request,
        set: (value) => {
          if (value && stats.alt && stats.skip) {
            stats.request = false
            stats.skip = false
            return
          }
          if (value) {
            stats.updates++
            stats.skip = true
          }
          stats.request = value
        },
      })
      const tick = () => new Promise(requestAnimationFrame)
      for (let i = 0; i < 12; i++) await tick()
      window.trial = { w, ground, tick, stats }
    }, biome)
    const paths = [
      ['Citadel', 70, 74, 72, 39, 0.49],
      ['Forest', -69, 340, -52, 284, 0.16],
    ]
    for (const path of paths) {
      const order = i % 2 ? [true, false, false, true] : [false, true, true, false]
      for (const alt of order) {
        const d = await p.evaluate(
          async ({ path, alt, seconds }) => {
            const { w, ground, tick, stats } = window.trial
            const [, x, z, u, v, light] = path
            const angle = Math.atan2(u - x, z - v)
            w.sky.light(light, 0)
            w.woods.light(light)
            let t = 0,
              paused = true,
              triangles = 0
            w.update((dt) => {
              if (!paused) t += dt
              const f = Math.min(1, t / seconds)
              w.player.x = x + (u - x) * f
              w.player.z = z + (v - z) * f
              w.player.y = ground(w.player.x, w.player.z)
              w.pet.fox.rotation.y = -angle
              w.state.speed = Math.hypot(u - x, v - z) / seconds
              w.state.pitch = 0.15 + 0.16 * Math.sin(f * 10)
              w.state.yaw = angle + 0.62 * Math.sin(f * 6.28)
            })
            stats.alt = alt
            stats.skip = false
            for (let j = 0; j < 21; j++) await tick()
            stats.updates = 0
            paused = false
            const start = await tick()
            let last = start
            const dt = []
            while (last - start < seconds * 1000) {
              const now = await tick()
              dt.push(now - last)
              last = now
              triangles += w.renderer.info.render.triangles
            }
            paused = true
            const gl = w.renderer.getContext()
            if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('WebGL error')
            dt.sort((a, b) => a - b)
            return {
              fps: +((1000 * dt.length) / (last - start)).toFixed(2),
              p95: Math.round(dt[Math.floor(0.95 * dt.length)]),
              slow: dt.filter((f) => f > 100).length,
              frames: dt.length,
              updates: stats.updates,
              triangles: Math.round(triangles / dt.length),
            }
          },
          { path, alt, seconds },
        )
        const row = { biome, area: path[0], alt, ...d }
        rows.push(row)
        assert.deepEqual(faults, [])
        console.log(biome, row.area, alt ? 'half' : 'current', row.fps, row.p95, row.updates)
        await p.screenshot({
          path: folder + '/' + biome + '-' + row.area + '-' + alt + '.jpg',
          quality: 88,
        })
      }
      await writeFile(folder + '/data.json', JSON.stringify(rows, null, 2))
    }
    await p.close()
  }
  for (const alt of [false, true]) {
    const data = rows.filter((r) => r.alt === alt)
    const mean = (k) => +(data.reduce((s, r) => s + r[k], 0) / data.length).toFixed(1)
    console.log({
      alt,
      fps: mean('fps'),
      p95: mean('p95'),
      triangles: mean('triangles'),
      shadowsPerSecond: mean('updates') / seconds,
    })
  }
} finally {
  await b.close()
}
