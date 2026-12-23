// Run with the Vite dev server open. The generated portraits use only
// original project geometry and lighting. No captures from another game.
import { base, launch } from '../tests/browser.mjs'
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
const browser = await launch()
const out = process.env.ICONS || 'public'
await mkdir(out, { recursive: true })
try {
  const p = await browser.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.route('**/photo-studio', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
  )
  await p.goto(base + '/photo-studio')
  const gallery = process.env.STUDY === '1'
  const angles = gallery
    ? [
        [-0.85, -0.048, 2.57, 1.109],
        [-1.24, 0.058, 2.8, 1.082],
        [-0.53, -0.068, 2.69, 1.09],
        [-1.05, 0.029, 2.59, 1.117],
      ]
    : [[-1.21, 0.058, 2.8, 1.082]]
  await p.evaluate(
    async (pixels) => {
      const { portrait } = await import('/tools/portrait.ts')
      window.keyArt = await portrait(pixels)
    },
    gallery ? 1024 : 2048,
  )
  for (const [i, angle] of angles.entries()) {
    const capture = await p.evaluate((data) => window.keyArt.expose(...data), angle)
    if (errors.length) throw Error(errors.join(' '))
    const png = Buffer.from(capture.split(',')[1], 'base64')
    if (gallery)
      await sharp(png)
        .resize(448, 448)
        .png()
        .toFile(out + '/icon-' + i + '.png')
    else
      for (const n of [512, 192, 180, 64]) {
        await sharp(png)
          .resize(n, n)
          .sharpen({ sigma: 0.59 })
          .png({ compressionLevel: 9 })
          .toFile(out + '/crosslings-' + n + '.png')
      }
  }
} finally {
  await browser.close()
}
