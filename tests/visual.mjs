// Development-only camera survey. No production route, worker or account changes.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { base, launch, phone } from './browser.mjs'
const out = 'test-results/visual/' + (process.env.TAKE || 'survey')
await mkdir(out, { recursive: true })
const [width, height] = (process.env.SIZE || '1200x750').split('x').map(Number)
const b = await launch()
const cameras = JSON.parse(process.env.CAMERAS || '{}')
const errors = []
const rows = []
try {
  const presets = (process.env.MAPS || 'Range').split(',')
  for (const biome of presets) {
    const dpr = +(process.env.DPR || 1)
    const page =
      dpr === 1
        ? await phone(b, width, height)
        : await b.newPage({
            viewport: { width, height },
            isMobile: true,
            hasTouch: true,
            deviceScaleFactor: dpr,
          })
    page.setDefaultTimeout(80000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.route('**/visual-survey', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:black"></body>',
      }),
    )
    await page.goto(base + '/visual-survey')
    const started = Date.now()
    await page.evaluate(
      async ({ biome, adaptive }) => {
        const [{ landscape }, { sites, arrivalYaw }, { ground, places }] = await Promise.all([
          import('/src/wild/world.ts'),
          import('/src/wild/sites.ts'),
          import('/src/wild/land.ts'),
        ])
        const w = await landscape(document.body, undefined, biome)
        sites(w).visible = false
        if (!adaptive) w.quality(1)
        window.survey = { w, ground, places, arrivalYaw }
      },
      { biome, adaptive: process.env.AUTO === '1' },
    )
    const list =
      cameras[biome] ?? (process.env.VIEWS || 'title,0,3,5,8').split(',').map((view) => ({ view }))
    for (const options of list) {
      const { view } = options
      await page.evaluate(
        ({ view, dark, rain, yaw, pitch, zoom, face, move, climate, arrival }) => {
          const { w, ground, places } = window.survey
          const data = view.split(':').map(Number)
          const spot = places[data[0]] || places[0]
          const [x, z] = data.length > 1 ? data : [spot.x, spot.z]
          Object.assign(w.state, {
            title: view === 'title',
            yaw: data[2] ?? (arrival ? window.survey.arrivalYaw[spot.id] : yaw),
            pitch: data[3] ?? pitch,
            zoom: data[4] ?? zoom,
          })
          w.pet.fox.rotation.y = face !== undefined ? +face : -w.state.yaw
          w.state.speed = move
          w.update((dt) => {
            if (!move) return
            w.player.x += Math.sin(w.state.yaw) * dt * move
            w.player.z -= Math.cos(w.state.yaw) * dt * move
            w.player.y = Math.max(ground(w.player.x, w.player.z), -0.51)
          })
          w.player.set(x, Math.max(ground(x, z), -0.51), z)
          w.sky.light(dark, rain)
          w.airborne.set(climate)
          w.woods.light(dark)
        },
        {
          view,
          climate: process.env.WEATHER || 'Clear',
          face: process.env.FACE,
          move: +process.env.MOVE || 0,
          dark: +process.env.DARK || 0,
          rain: +process.env.RAIN || 0,
          yaw: Number(process.env.YAW || -0.23),
          pitch: Number(process.env.PITCH || 0.1),
          zoom: Number(process.env.ZOOM || 4.4),
          arrival: process.env.ARRIVAL === '1',
          ...options,
        },
      )
      const metrics = await page.evaluate(
        async (frames) => {
          const { w } = window.survey
          const samples = []
          const raf = () => new Promise((resolve) => requestAnimationFrame(resolve))
          let last = await raf()
          for (let i = 0; i < frames + 12; i++) {
            const t = await raf()
            if (i >= 12) samples.push(t - last)
            last = t
          }
          const stats = w.renderer?.info?.render
          w.pet.fox.traverse((part) => {
            if (!part.matrixWorld.elements.every(Number.isFinite))
              throw Error('Non-finite companion transform')
          })
          const gl = w.renderer.getContext()
          if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
            throw Error('WebGL error while drawing ' + w.biome)
          samples.sort((a, b) => a - b)
          return {
            width: w.canvas.width,
            height: w.canvas.height,
            max: samples.at(-1),
            mean: samples.reduce((a, b) => a + b, 0) / frames,
            p95: samples[Math.floor(frames * 0.95)],
            triangles: stats?.triangles,
            calls: stats?.calls,
          }
        },
        Number(process.env.FRAMES || 12),
      )
      const id = biome + '-' + (options.name || view.replaceAll(':', '_'))
      await page.screenshot({ path: out + '/' + id + '.jpg', quality: 93 })
      const row = { id, ...metrics, elapsed: Date.now() - started }
      console.log(id, Math.round(1000 / metrics.mean) + 'fps', Math.round(metrics.p95) + 'ms p95')
      rows.push(row)
      assert.deepEqual(errors, [])
    }
    await page.close()
  }
} finally {
  await writeFile(out + '/metrics.json', JSON.stringify({ rows, errors }, null, 2))
  await b.close()
}
