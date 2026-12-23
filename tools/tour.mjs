// Record a silent, fixed-timestep tour straight from the game's WebGL canvas.
// Run with the dev server and a local FFmpeg executable with VP9 support.
// No game account, camera, microphone or network upload is involved.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, writeFile } from 'node:fs/promises'
import { launch, base } from '../tests/browser.mjs'

const out = 'test-results/tour'
await mkdir(out, { recursive: true })
const fps = 30
// The six numbers after the camera path are the pitch (or a tilt arc),
// follow distance, darkness, optional heading, weather and precipitation.
// Organise by habitat so that only one world ever occupies GPU memory.
const shots = [
  ['Range', 'Pinewatch', [0, 300, 0, 300], [0, 0], 0.1, 4.4, 0, 0.62],
  ['Range', 'The old road', [0, 300, -3.64, 286], [-0.32, -0.118], [0.17, 0.04], 5.2, 0.04],
  ['Range', 'The spillways', [-61, 111, -52, 100], [0.37, 0.162], [0.046, -0.119], 5.1, 0.102],
  ['Range', 'The keep', [73, 56, 72, 47], [-0.126, -0.04], [0.079, -0.179], 4.82, 0.856],
  ['Range', 'The lamps', [-73, 123, -65, 111], [0.77, 0.454], [0.01, -0.135], 5.47, 0.97],
  ['Jungle', 'Under the canopy', [0, 300, -3.74, 285.3], [-0.091, -0.31], [0.13, 0.027], 4.79, 0.06],
  ['Jungle', 'Whitewater', [365, -114, 362, -121], [-0.25, -0.09], [0.093, -0.123], 4.5, 0.034],
  [
    'Jungle',
    'Summer rain',
    [-69, 164, -60, 153],
    [-0.01, -0.17],
    [0.15, -0.057],
    4.58,
    0.23,
    undefined,
    'Showers',
    0.72,
  ],
  ['Ocean', 'A ship at anchor', [-13, 205, -11, 193], [0.28, 0.05], [0.169, -0.127], 4.81, 0.12],
  ['Ocean', 'The strait', [-3, 194, 9, 186], [-0.054, -0.742], [0.013, -0.16], 4.47, 0.06],
  ['Ocean', 'Harbour lights', [-116, 92, -111, 79], [0.228, -0.041], [0.09, -0.09], 4.76, 0.88],
  ['Desert', 'Sandstone window', [0, 300, 0, 300], [0.046, -0.23], [0.066, -0.325], 5.28, 0.08, -1.02],
  [
    'Desert',
    'Wind on the pass',
    [-507, -552, -507, -552],
    [0.454, 0.796],
    [0.138, -0.229],
    4.97,
    0.114,
    -0.139,
    'Breezy',
  ],
  ['Volcano', 'Cinder fall', [-86, 192, -86, 192], [-0.37, 0.074], [0.132, -0.205], 5.26, 0.067, -1.03],
  ['Volcano', 'The fire road', [0, 300, -2.74, 289], [-0.077, -0.153], [0.096, -0.188], 4.62, 0.854],
  ['Swamp', 'Fireflies', [0, 300, 0, 300], [-0.31, 0.072], [0.11, -0.012], 4.42, 0.951, -0.73],
  ['Swamp', 'Water lilies', [-74, 167, -72, 156], [0.286, 0.444], [0.36, 0.061], 4.42, 0.16],
  ['Mushroom', 'The colony', [-95, 159, -88, 148], [-0.44, -0.046], [0.137, -0.156], 4.58, 0.067],
  ['Mushroom', 'Beneath the gills', [-73, 166, -69, 152], [0.06, 0.444], [0.087, -0.163], 4.56, 0.989],
  [
    'Snow',
    'Footprints',
    [0, 302, -3.4, 288.4],
    [-0.28, -0.151],
    [0.779, 0.108],
    4.124,
    0.102,
    undefined,
    'Snowfall',
  ],
  [
    'Snow',
    'Glacier',
    [-507, -552, -507, -552],
    [0.421, 0.84],
    [0.032, -0.261],
    5.28,
    0.078,
    -0.18,
    'Snowfall',
  ],
  ['Snow', 'Northern sky', [0, 300, 0, 300], [-0.16, 0.244], [0.01, -0.44], 5.53, 1, -0.86],
  ['Sky', 'Hanging gardens', [0, 300, 0, 300], [-0.317, 0.069], [0.116, -0.391], 5.72, 0.096, -0.77],
  ['Sky', 'The way home', [0, 300, 0, 300], [-0.076, 0.362], [0.131, 0.067], 2.97, 0.093, 2.21],
]
const secondsPerShot = 4
const stills = process.env.STILLS === '1'
const capture = stills
  ? null
  : spawn(
      process.env.FFMPEG || 'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps),
        '-c:v',
        'mjpeg',
        '-i',
        'pipe:0',
        '-an',
        '-pix_fmt',
        'yuv420p',
        '-c:v',
        'libvpx-vp9',
        '-threads',
        '4',
        '-deadline',
        'realtime',
        '-cpu-used',
        '3',
        '-b:v',
        '11200k',
        '-crf',
        '19',
        '-g',
        '90',
        '-row-mt',
        '1',
        'test-results/Crosslings.webm',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true },
    )
const done = capture ? once(capture, 'close') : null
capture?.stdin.on('error', (err) => console.error(err.message))
const browser = await launch(),
  errors = []
try {
  async function world(region) {
    const p = await browser.newPage({ viewport: { width: 1728, height: 972 } })
    p.setDefaultTimeout(90000)
    p.on('pageerror', (e) => errors.push(String(e)))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await p.route('**/local-tour', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<body style="margin:0"></body>' }),
    )
    await p.goto(base + '/local-tour')
    await p.evaluate(
      async ({ fps, region, seconds }) => {
        const [{ landscape }, { sites }, { ground }] = await Promise.all([
          import('/src/wild/world.ts'),
          import('/src/wild/sites.ts'),
          import('/src/wild/land.ts'),
        ])
        let clock = 0,
          id = 0,
          queue = new Map()
        window.requestAnimationFrame = (cb) => {
          queue.set(++id, cb)
          return id
        }
        window.cancelAnimationFrame = (n) => queue.delete(n)
        const w = await landscape(document.body, undefined, region)
        w.quality(1)
        sites(w).visible = false
        window.arrive = (shot) => {
          const [, name, [x, z, u, v], [yaw, end], pitch, zoom, dark, face, weather, precipitation] =
            shot
          w.airborne.set(weather || 'Clear')
          w.sky.light(dark, precipitation || 0)
          w.woods.light(dark)
          const speed = Math.hypot(u - x, v - z) / seconds
          const heading = face ?? Math.atan2(x - u, z - v)
          window.frame = (k, copy = true) => {
            const t = k * k * (3 - 2 * k)
            const a = x + (u - x) * k,
              b = z + (v - z) * k
            w.player.set(a, Math.max(-0.51, ground(a, b)), b)
            Object.assign(w.state, {
              title: name === 'Pinewatch',
              speed: copy ? speed : 0,
              yaw: yaw * (1 - t) + end * t,
              pitch: Array.isArray(pitch) ? pitch[0] + (pitch[1] - pitch[0]) * t : pitch,
              zoom: zoom - 0.38 * t,
            })
            w.pet.fox.rotation.y = heading
            const batch = queue
            queue = new Map()
            clock += 1000 / fps
            for (const cb of batch.values()) cb(clock)
            if (!queue.size || w.renderer.getContext().isContextLost()) throw Error('Animation stopped')
            return copy ? w.canvas.toDataURL('image/jpeg', 0.96).split(',')[1] : ''
          }
          window.frame(0, false)
        }
      },
      { fps, region, seconds: secondsPerShot },
    )
    return p
  }
  let region, p
  for (const [index, shot] of shots.entries()) {
    if (stills && process.env.SHOTS && !process.env.SHOTS.split(',').includes(String(index))) continue
    if (shot[0] !== region) {
      if (p) await p.close()
      region = shot[0]
      p = await world(region)
    }
    await p.evaluate((s) => window.arrive(s), shot)
    await p.waitForTimeout(360)
    await p.evaluate(() => {
      for (let k = 0; k < 26; k++) window.frame(0, false)
    })
    const total = Math.round(secondsPerShot * fps)
    const keys = [0, Math.round(total / 2), total - 1]
    for (let i = 0; i < total; i++) {
      if (stills && !keys.includes(i)) continue
      const data = Buffer.from(await p.evaluate((k) => window.frame(k), i / (total - 1)), 'base64')
      assert.ok(data.length > 10000)
      if (keys.includes(i)) await writeFile(out + '/' + index + '-' + keys.indexOf(i) + '.jpg', data)
      if (capture && !capture.stdin.write(data)) await once(capture.stdin, 'drain')
    }
    assert.deepEqual(errors, [])
    console.log(index, region, shot[1], total, 'frames')
  }
} finally {
  capture?.stdin.end()
  await browser.close()
  if (done) assert.equal((await done)[0], 0)
}
