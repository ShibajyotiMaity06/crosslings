// Isolate the cost of the render passes on a fixed view. These switches are
// injected only in the local development page and never reach the game.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { base, launch } from './browser.mjs'
const b = await launch()
const out = 'test-results/benchmarks'
const tag = (process.env.ENGINE || 'chrome') + '-' + (process.env.TAKE || 'study')
const samples = Number(process.env.FRAMES || 70),
  rows = [],
  errors = []
const [width, height] = (process.env.SIZE || '404x857').split('x').map(Number)
await mkdir(out, { recursive: true })
try {
  const p = await b.newPage({
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: +(process.env.DPR || 2),
    viewport: { width, height },
  })
  p.setDefaultTimeout(90000)
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.route('**/passes', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"></body>',
    }),
  )
  await p.goto(base + '/passes')
  await p.evaluate(async (biome) => {
    const [{ landscape }, { sites }] = await Promise.all([
      import('/src/wild/world.ts'),
      import('/src/wild/sites.ts'),
    ])
    const w = await landscape(document.body, undefined, biome)
    sites(w).visible = false
    w.sky.light(1, 0)
    w.woods.light(1)
    const flags = {}
    const r = w.renderer,
      draw = r.render.bind(r)
    let shader = '',
      active = 'all'
    r.render = (scene, camera) => {
      if (scene.isMesh && r.getRenderTarget() === null && flags.style && active !== flags.style) {
        const m = scene.material
        shader = shader || m.fragmentShader
        const bare = flags.style === 'flat' || flags.style === 'blit'
        const remove = flags.style === 'nofog'
        const skip = flags.style === 'noglow'
        const ao = flags.style === 'noao'
        const quad = flags.style === 'flat' ? 'vec3(.22,.46,.81)' : 'texture2D(image,vUv).rgb'
        m.fragmentShader = bare
          ? 'varying vec2 vUv;uniform sampler2D image; void main(){gl_FragColor=vec4(' + quad + ',1.);}'
          : shader
              .replace(
                'color=aerial(color,normalize(ray),len,jitter);',
                remove ? '' : 'color=aerial(color,normalize(ray),len,jitter);',
              )
              .replace('color+=halo*.135;', skip ? '' : 'color+=halo*.135;')
              .replace('color*=occlusion(z,jitter);', ao ? '' : 'color*=occlusion(z,jitter);')
        m.needsUpdate = true
        active = flags.style
      }
      if (flags.post && scene.isMesh) return
      if (flags.water && camera !== w.camera && scene === w.scene) return
      if (flags.shadow) r.shadowMap.needsUpdate = false
      draw(scene, camera)
    }
    window.cost = { w, flags }
    window.measureBatches = () => {
      const batches = new Map()
      w.scene.traverseVisible((mesh) => {
        if (!mesh.isMesh) return
        const geo = mesh.geometry
        const triangles = (geo.index?.count || geo.attributes.position?.count || 0) / 3
        const n = mesh.count ?? geo.instanceCount ?? 1
        if (!Number.isFinite(n) || n === 0) return
        const key = [
          mesh.name || geo.name || mesh.material.name || mesh.material.type,
          Math.round(triangles),
          mesh.layers.mask,
          mesh.castShadow,
        ].join('/')
        const batch = batches.get(key) || { key, instances: 0, triangles: 0 }
        batch.triangles += n * triangles
        batch.instances += n
        batches.set(key, batch)
      })
      return Array.from(batches.values()).sort((a, b) => b.triangles - a.triangles)
    }
  }, process.env.BIOME || 'Range')
  const groups = process.env.CASES?.split(',') || [
    'all',
    'simple',
    'sun',
    'reflection',
    'foliage',
    'companion',
    'post',
    'trees',
    'sky',
    'stones',
    'all',
  ]
  if (process.env.BATCHES) {
    const geometry = await p.evaluate(async () => {
      const t = () => new Promise((resolve) => requestAnimationFrame(resolve))
      await t()
      await t()
      return window.measureBatches()
    })
    await writeFile(out + '/' + tag + '-geometry.json', JSON.stringify(geometry, null, 2))
    console.table(geometry.slice(0, 18))
  }
  for (const group of groups) {
    const row = await p.evaluate(
      async ({ group, samples }) => {
        const { w, flags } = window.cost,
          r = w.renderer
        w.quality(group === 'simple' ? 0.69 : 1)
        flags.style = ['flat', 'blit', 'nofog', 'noao', 'noglow'].includes(group) ? group : 'all'
        flags.post = group === 'post'
        flags.shadow = group === 'sun'
        flags.water = group === 'reflection'
        w.pet.fox.visible = group !== 'companion'
        if (group === 'foliage') w.camera.layers.disable(1)
        else w.camera.layers.enable(1)
        for (const node of w.scene.children) {
          if (node.isInstancedMesh && node.layers.mask === 2 && node.castShadow)
            node.visible = group !== 'trees' && group !== 'branches'
          if (
            node.isInstancedMesh &&
            node.layers.mask === 2 &&
            node.castShadow &&
            node.material.map?.isCanvasTexture
          ) {
            const material = node.material
            const level = group === 'linear' ? 1 : group === 'aniso2' ? 2 : 4
            material.map.userData.original ??= material.map.anisotropy
            const desired = level === 4 ? material.map.userData.original : level
            if (material.map.anisotropy !== desired) {
              material.map.anisotropy = desired
              material.map.needsUpdate = true
            }
            if (group === 'leaves') node.visible = false
            material.userData.coverage ??= material.alphaToCoverage
            const aa = group !== 'nomsaa' && material.userData.coverage
            if (material.alphaToCoverage !== aa) {
              material.alphaToCoverage = aa
              material.needsUpdate = true
            }
          }
          if (node.isInstancedMesh && node.geometry.attributes.showTree)
            node.visible = group !== 'trees' && group !== 'cards'
          if (node.material?.uniforms?.fit) node.visible = group !== 'sky'
          if (node.isInstancedMesh && node.layers.mask === 1 && !node.geometry.attributes.showTree)
            node.visible = group !== 'stones'
        }
        const frametimes = [],
          triangles = [],
          calls = []
        const tick = () => new Promise((resolve) => requestAnimationFrame(resolve))
        let prev = await tick()
        for (let i = 0; i < samples + 21; i++) {
          const s = await tick()
          if (i >= 21) {
            frametimes.push(s - prev)
            triangles.push(r.info.render.triangles)
            calls.push(r.info.render.calls)
          }
          prev = s
        }
        const avg = (a) => a.reduce((i, j) => i + j, 0) / a.length
        const ms = avg(frametimes)
        frametimes.sort((a, b) => a - b)
        return {
          group,
          ms,
          fps: 1000 / ms,
          p50: frametimes[Math.floor(samples * 0.5)],
          p95: frametimes[Math.floor(samples * 0.95)],
          calls: avg(calls),
          triangles: avg(triangles),
          width: w.canvas.width,
          height: w.canvas.height,
        }
      },
      { group, samples },
    )
    rows.push(row)
    console.log(
      group,
      row.fps.toFixed(1) + 'fps',
      row.ms.toFixed(2) + 'ms',
      Math.round(row.triangles / 1000) + 'k tris',
    )
    assert.deepEqual(errors, [])
  }
} finally {
  await writeFile(out + '/' + tag + '.json', JSON.stringify({ rows, errors }, null, 2))
  await b.close()
}
