import sharp from 'sharp'
export async function weave(ink, name, channel = 0) {
  const w = 1024,
    h = 256
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 1024 256" stroke-linecap="round" stroke-linejoin="round">${ink}</svg>`,
  )
  const pixels = await sharp(svg).resize(w, h).removeAlpha().raw().toBuffer()
  const info = Buffer.alloc(w * h * 3)
  const relief = new Float32Array(w * h)
  let state = 38528
  const rnd = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296 - 0.5
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const gold = Math.min(1, Math.max((pixels[3 * i + channel] - 102) / 112, 0))
      const slope = Math.sin(x * Math.PI * 0.627 + y * Math.PI * 0.51 + Math.sin(x * 0.143) * 0.18)
      const a = Math.sin(x * 1.61 - y * 1.2 + 0.21 * slope)
      const ridge = slope * 0.32 + a * 0.53 + 0.82 * rnd()
      relief[i] = gold * 0.74 + ridge * (0.08 + 0.19 * gold)
      const sheen = 0.95 + 0.13 * ridge + 0.032 * Math.sin(x * 0.149) + 0.013 * Math.cos(y * 0.51)
      for (let k = 0; k < 3; k++)
        pixels[3 * i + k] = Math.min(255, Math.max(0, pixels[3 * i + k] * sheen))
      info[i * 3 + 2] = (1 - gold) * 106 + 79 + 23 * ridge
    }
  const z = (x, y) => relief[((x + w) % w) + ((y + h) % h) * w]
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = 3 * (y * w + x)
      info[i] = 128 + (z(x - 1, y) - z(x + 1, y)) * 85
      info[i + 1] = 128 + (z(x, y + 1) - z(x, y - 1)) * 85
    }
  for (const [buf, id] of [
    [pixels, ''],
    [info, '-nr'],
  ]) {
    await sharp(buf, { raw: { width: w, height: h, channels: 3 } })
      .webp({ quality: 91, effort: 6 })
      .toFile('public/wild/' + name + id + '.webp')
  }
}
