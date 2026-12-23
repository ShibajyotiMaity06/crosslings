// Real-time, repeatable fly-through of the public renderer. Moves the test
// camera and rig only, without changing saved progress or the live game.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { base, launch } from './browser.mjs'
const tag = process.env.TAKE || process.env.ENGINE || 'chrome'
const dir = 'test-results/traverse/' + tag
const regions = (process.env.MAPS || 'Range,Jungle,Snow,Ocean,Volcano,Mushroom,Desert,Sky,Swamp').split(
  ',',
)
const size = (process.env.SIZE || '390x844').split('x').map(Number)
const duration = Number(process.env.LEG || 5)
const passes = Number(process.env.LAPS || 2)
const errors = [],
  rows = []
await mkdir(dir, { recursive: true })
const browser = await launch()
try {
  for (const region of regions) {
    const p = await browser.newPage({
      viewport: { width: size[0], height: size[1] },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    })
    p.on('pageerror', (err) => errors.push(String(err)))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    p.setDefaultTimeout(90000)
    await p.route('**/traverse', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"></body>',
      }),
    )
    await p.goto(base + '/traverse')
    await p.evaluate(async (region) => {
      const [{ landscape }, { sites }, { ground }] = await Promise.all([
        import('/src/wild/world.ts'),
        import('/src/wild/sites.ts'),
        import('/src/wild/land.ts'),
      ])
      const w = await landscape(document.body, undefined, region)
      sites(w).visible = false
      w.state.title = false
      const gl = w.renderer.getContext()
      w.canvas.addEventListener('webglcontextlost', () =>
        console.error('Lost WebGL context in ' + region),
      )
      const tick = () => new Promise((resolve) => requestAnimationFrame(resolve))
      const guard = () => {
        if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('WebGL fault in ' + region)
        if (!w.camera.matrixWorld.elements.every(Number.isFinite)) throw Error('Camera lost')
        if (w.pet.contacts.some((p) => !Number.isFinite(p.x + p.y + p.z)))
          throw Error('Invalid bone pose')
      }
      for (let j = 0; j < 12; j++) await tick()
      guard()
      window.survey = { w, tick, ground, guard }
    }, region)
    for (let lap = 0; lap < passes; lap++) {
      const route = [
        ['Pinewatch', 0, 303, -13, 253, 'Breezy'],
        ['Arch', -13, 255, -21, 224, 'Clear'],
        ['Lake', 3, 218, 3, 173, 'Showers'],
        ['Citadel', 70, 74, 72, 39, 'Clear'],
        ['Waterfall', 349, -86, 362, -113, 'Showers'],
        ['Pass', -399, -253, -373, -276, 'Snowfall'],
        ['Shore', -356, 813, -352, 768, 'Breezy'],
        ['Cliffs', -667, 171, -655, 145, 'Clear'],
        ['Forest', -69, 340, -52, 284, 'Breezy'],
        ['Summit', 155, -599, 154, -627, 'Snowfall'],
      ]
      const rowStart = rows.length
      for (const [index, leg] of route.entries()) {
        const portrait = (lap + Math.floor(index / 3)) % 2 === 0
        const [width, height] = portrait ? size : size.slice().reverse()
        await p.setViewportSize({ width, height })
        const row = await p.evaluate(
          async ({ leg, duration, dark }) => {
            const { w, tick, ground, guard } = window.survey
            const [area, x0, z0, x1, z1, weather] = leg
            const rain = weather === 'Showers' ? 0.72 : weather === 'Snowfall' ? 0.23 : 0
            w.sky.light(dark, rain)
            w.woods.light(dark)
            w.airborne.set(weather)
            let t = 0
            const angle = Math.atan2(x1 - x0, z0 - z1)
            w.update((dt) => {
              t = Math.min(duration, t + dt)
              const k = t / duration
              const x = x0 + (x1 - x0) * k,
                z = z0 + (z1 - z0) * k
              w.player.set(x, Math.max(-0.51, ground(x, z)), z)
              w.state.speed = Math.hypot(x1 - x0, z1 - z0) / duration
              w.pet.fox.rotation.y = -angle
              w.state.yaw = angle + 0.62 * Math.sin(k * 6.28)
              w.state.pitch = 0.154 + 0.181 * Math.sin(k * 10)
              w.state.zoom = 4.48 + 1.12 * Math.cos(6.28 * k)
              w.state.air = area === 'Lake' ? 0 : Math.max(0, 0.69 - 101 * (k - 0.625) ** 2)
            })
            await tick()
            const times = []
            let last = await tick()
            const start = last
            let maxTris = 0
            while (last - start < duration * 1000) {
              const now = await tick()
              times.push(now - last)
              last = now
              maxTris = Math.max(maxTris, w.renderer.info.render.triangles)
            }
            guard()
            const stats = w.renderer.info.memory
            times.sort((a, b) => a - b)
            return {
              area,
              frames: times.length,
              fps: +((times.length * 1000) / (last - start)).toFixed(2),
              p95: Math.round(times[Math.floor(times.length * 0.95)]),
              slow: times.filter((a) => a > 100).length,
              max: Math.round(times.at(-1)),
              geometries: stats.geometries,
              textures: stats.textures,
              programs: w.renderer.info.programs.length,
              width: w.canvas.width,
              height: w.canvas.height,
              maxTris,
            }
          },
          { leg, duration, dark: (index % 4) * 0.28 + (lap % 2) * 0.14 },
        )
        rows.push({ region, lap, portrait, ...row })
        if (process.env.SNAP === 'all' || ((index === 1 || index === 2 || index === 8) && lap === 0)) {
          await p.screenshot({
            path: dir + '/' + region + '-' + row.area + '-' + lap + '.jpg',
            quality: 90,
          })
        }
        assert.deepEqual(errors, [])
      }
      const stats = rows.slice(rowStart)
      const total = (key) => stats.reduce((sum, row) => sum + row[key], 0)
      const bounds = (key) =>
        [Math.min(...stats.map((r) => r[key])), Math.max(...stats.map((r) => r[key]))].join('–')
      console.log(
        region,
        lap + 1,
        total('frames'),
        'frames',
        Math.round(total('fps') / stats.length) + ' fps',
        total('slow'),
        'long frames, geometry',
        bounds('geometries'),
        'textures',
        bounds('textures'),
      )
      await writeFile(dir + '/metrics.json', JSON.stringify({ rows, errors }, null, 2))
    }
    await p.close()
  }
} finally {
  await writeFile(dir + '/metrics.json', JSON.stringify({ rows, errors }, null, 2))
  await browser.close()
}
