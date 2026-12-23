import sharp from 'sharp'
// Seamless fine fibre stock for the field journal and letterpress controls.
let state = 87
const rand = () => {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0
  return state / 4294967296
}
const N = 512
const bins = Buffer.alloc(N * N)
const fibreX = Array.from({ length: N }, () => rand() * 3)
const fibreY = Array.from({ length: N }, () => rand() * 3.5)
for (let y = 0; y < N; y++)
  for (let x = 0; x < N; x++) {
    const weight =
      (Math.sin(((x + Math.cos((y * 2 * Math.PI) / 128)) * Math.PI) / 2) +
        Math.sin(((y + Math.sin((x * 2 * Math.PI) / 64)) * Math.PI) / 2)) *
      0.8
    const grain = rand() ** 4 * 13
    bins[y * N + x] = Math.min(255, 255 - weight - grain - fibreX[x] - fibreY[y])
  }
for (let i = 0; i < 1740; i++) {
  const x = rand() * N,
    y = rand() * N,
    u = rand() * 2 - 1,
    v = rand() * 2 - 1
  for (let j = 0; j < 12; j++)
    bins[(Math.floor(x + u * j) & 511) + N * (Math.floor(y + v * j) & 511)] -= 4
}
await sharp(bins, { raw: { width: N, height: N, channels: 1 } })
  .greyscale()
  .webp({ quality: 91 })
  .toFile('public/art/linen.webp')
