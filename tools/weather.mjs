// Seamless turbulence data used by the cirrus, drifting volumetric banks,
// canopy wind, water ripples and sunlit mist. No image input.
import sharp from 'sharp'
import { noise, clamp } from '../src/wild/land.ts'
import { seedRandom } from '../shared/genes.ts'
const size = 1024
const result = Buffer.alloc(size * size * 3)
function periodic(x, z, frequency) {
  const x1 = x * frequency,
    z1 = z * frequency
  const a = noise(x1, z1),
    b = noise(x1 - frequency, z1)
  const c = noise(x1, z1 - frequency),
    d = noise(x1 - frequency, z1 - frequency)
  return (a * (1 - x) + b * x) * (1 - z) + (c * (1 - x) + d * x) * z
}
function f(x, y, start = 8) {
  let r = 0,
    amp = 0.55
  x = x - Math.floor(x)
  y = y - Math.floor(y)
  for (let freq = start; freq <= 512; freq *= 2) {
    r += periodic(x, y, freq) * amp
    amp *= 0.54
  }
  return r
}
const rnd = seedRandom(5566)
for (let i = 0; i < size; i++)
  for (let j = 0; j < size; j++) {
    const k = (i * size + j) * 3,
      x = j / size,
      y = i / size
    const a = f(x, y),
      b = f(x + 0.473, y + 0.311, 12)
    const curl = f(x + 0.063 * b, y + 0.059 * a, 10)
    const eddy = f(x + 0.8 + 0.014 * a, y + 0.093 + 0.025 * b, 32)
    result[k] = Math.round(255 * clamp(0.5 + 0.77 * curl + 0.16 * eddy))
    result[k + 1] = Math.round(255 * clamp(0.5 + 0.72 * eddy))
    result[k + 2] = Math.round(255 * clamp(0.5 + 0.63 * b + 0.08 * (rnd() - 0.5)))
  }
await sharp(result, { raw: { width: size, height: size, channels: 3 } })
  .webp({ quality: 93, effort: 5, smartSubsample: true })
  .toFile('public/wild/weather.webp')
