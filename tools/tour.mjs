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
const shots = [
  // Landmark, seconds, start and end points, camera yaw, tilt, distance,
  // lighting and resting direction. Moving poses adopt the direction of travel.
  ['Pinewatch', 3.2, [0, 300, 0, 300], [0, 0], 0.1, 4.4, 0, 0.62],
  ['Stag Point', 3.3, [-86, 190, -86, 190], [-0.44, -0.12], 0.024, 4.18, 0.14, -0.56],
  ['Waterfall', 3.6, [365, -114, 362, -121], [-0.25, -0.09], 0.023, 4.3, 0.02],
  ['Lake', 4.4, [3, 213, 8, 193], [0.59, 0.19], 0.086, 4.28, 0.17],
  ['Courtyard', 3.7, [73, 57, 72, 48], [-0.085, -0.102], 0.012, 4.71, 0.79],
  ['Mistvale', 3.8, [-382, -269, -376, -274], [0.97, 0.84], 0.032, 4.42, 0.26],
  ['Frostspire', 3.6, [155, -622, 155, -622], [-0.62, -0.211], 0.052, 4.61, 0.26, 0.95],
  ['Ashen Circle', 3.4, [411, 513, 411, 513], [-0.12, 0.18], 0.06, 4.55, 0.95, -0.53],
  ['Shelter', 3.7, [-351, 776, -352, 770], [-0.24, -0.17], 0.051, 4.93, 0.82],
  ['Overlook', 3.7, [0, 300, 0, 300], [0.56, 0.194], 0.029, 3.35, 0.035, 3.99],
]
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
        '4',
        '-b:v',
        '6800k',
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
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.route('**/local-tour', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<body style="margin:0"></body>' }),
  )
  await p.goto(base + '/local-tour')
  await p.evaluate(async (fps) => {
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
    const w = await landscape(document.body)
    w.quality(1)
    sites(w).visible = false
    window.arrive = (shot) => {
      const [name, seconds, [x, z, u, v], [yaw, end], pitch, zoom, dark, face] = shot
      w.airborne.set(name === 'Frostspire' ? 'Snowfall' : name === 'Lake' ? 'Breezy' : 'Clear')
      w.sky.light(dark, 0)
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
          speed,
          yaw: yaw * (1 - t) + end * t,
          pitch,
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
  }, fps)
  for (const [index, shot] of shots.entries()) {
    await p.evaluate((s) => window.arrive(s), shot)
    await p.waitForTimeout(360)
    await p.evaluate(() => {
      for (let k = 0; k < 9; k++) window.frame(0, false)
    })
    const total = Math.round(shot[1] * fps)
    const keys = [0, Math.round(total / 2), total - 1]
    for (let i = 0; i < total; i++) {
      if (stills && !keys.includes(i)) continue
      const data = Buffer.from(await p.evaluate((k) => window.frame(k), i / (total - 1)), 'base64')
      assert.ok(data.length > 10000)
      if (keys.includes(i)) await writeFile(out + '/' + index + '-' + keys.indexOf(i) + '.jpg', data)
      if (capture && !capture.stdin.write(data)) await once(capture.stdin, 'drain')
    }
    assert.deepEqual(errors, [])
    console.log(shot[0], total, 'frames')
  }
} finally {
  capture?.stdin.end()
  await browser.close()
  if (done) assert.equal((await done)[0], 0)
}
