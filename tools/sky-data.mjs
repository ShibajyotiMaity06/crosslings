// Pack the reference RGB Bezier control points. The application is entirely local.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
const path = '.cache/atmosphere/ArHosekSkyModelData_RGB.h'
const url = 'https://raw.githubusercontent.com/mmp/pbrt-v3/master/src/ext/ArHosekSkyModelData_RGB.h'
const file = await readFile(path, 'utf8').catch(async () => {
  const res = await fetch(url)
  if (!res.ok) throw Error('Unable to fetch the RGB sky data')
  return res.text()
})
const license = file
  .substring(file.indexOf('This source'), file.indexOf('*/'))
  .trim()
  .split('\n')
  .map((s) => s.trimEnd())
  .join('\n')
const curves = Array.from(file.matchAll(/double datasetRGB(Rad)?\d\[\]\s*=\s*\{([^}]+)\}/g), (m) =>
  m[2]
    .replace(/\/\/[^\n]+/g, '')
    .split(',')
    .filter((v) => v.trim())
    .map(Number),
)
if (
  curves.length !== 6 ||
  curves.some((c, i) => c.length !== (i % 2 ? 120 : 1080) || c.some((v) => !Number.isFinite(v)))
)
  throw Error('Sky data format changed')
await mkdir('public/wild', { recursive: true })
await writeFile('public/wild/SKY-LICENSE.txt', license + '\n\nSource of the RGB fit data\n' + url + '\n')
await writeFile('src/wild/sky-fit.json', JSON.stringify(curves) + '\n')
