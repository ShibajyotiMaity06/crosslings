// Cold-start profile. Measure the actual landscape creator, without a synthetic
// Worker login or a second WebGL context competing with the scene.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { launch, base } from './browser.mjs'
const b = await launch()
const tag = (process.env.ENGINE || 'chrome') + '-' + (process.env.TAKE || 'arrival')
const rows = [],
  errors = []
const dir = 'test-results/benchmarks'
await mkdir(dir, { recursive: true })
try {
  for (const region of (process.env.MAPS || 'Range,Snow,Jungle,Range').split(',')) {
    const p = await b.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 404, height: 857 },
      deviceScaleFactor: 2,
    })
    p.on('pageerror', (e) => errors.push(String(e)))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await p.route('**/arrival', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"></body>',
      }),
    )
    await p.goto(base + '/arrival')
    const row = await p.evaluate(async (region) => {
      const now = () => Math.round(performance.now())
      const start = now()
      const [{ landscape }, { sites }] = await Promise.all([
        import('/src/wild/world.ts'),
        import('/src/wild/sites.ts'),
      ])
      const imported = now(),
        w = await landscape(document.body, undefined, region),
        loaded = now()
      sites(w).visible = false
      const landmarks = now()
      const raf = () => new Promise((resolve) => requestAnimationFrame(resolve))
      await raf()
      const frame = now()
      await raf()
      const next = now()
      for (let j = 0; j < 12; j++) await raf()
      const { textures, geometries } = w.renderer.info.memory
      const render = now()
      const textureMB =
        performance
          .getEntriesByType('resource')
          .filter((x) => x.initiatorType === 'img')
          .reduce((s, x) => s + x.decodedBodySize, 0) / 1e6
      // Time the in-world mesh updates separately from the shader compile.
      const { patch } = await import('/src/wild/patch.ts')
      const rows = []
      for (const step of [1, 2, 4, 8]) {
        const at = performance.now()
        for (let j = 0; j < step * step; j++) patch({ id: j, size: 128, step, x: -128, z: 256 })
        rows.push(Math.round(performance.now() - at))
      }
      return {
        region,
        modules: imported - start,
        landscape: loaded - imported,
        landmarks: landmarks - loaded,
        first: frame - landmarks,
        next: next - frame,
        settle: render - next,
        total: next - start,
        textures,
        geometries,
        images: +textureMB.toFixed(2),
        meshing: rows.join('/'),
      }
    }, region)
    rows.push(row)
    console.log(region, row.total, 'ms')
    assert.deepEqual(errors, [])
    await p.close()
  }
  console.table(rows)
} finally {
  await writeFile(dir + '/' + tag + '-arrival.json', JSON.stringify({ rows, errors }, null, 2))
  await b.close()
}
