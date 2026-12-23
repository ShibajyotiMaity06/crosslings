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
        [-1.13, -0.013, 2.09, 1.055],
        [-1.24, 0.07, 2.16, 1.051],
        [-1.34, 0.016, 2.26, 1.053],
        [-1.44, 0.096, 2.19, 1.042],
      ]
    : [[-1.13, -0.013, 2.09, 1.055]]
  await p.evaluate(
    async (pixels) => {
      const { portrait } = await import('/tools/portrait.ts')
      window.keyArt = portrait(pixels)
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
