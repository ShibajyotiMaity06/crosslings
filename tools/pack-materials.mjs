// Run after tools/materials.py. Normal XY and perceptual roughness share a linear texture.
import sharp from 'sharp'
import { readdir, mkdir, writeFile } from 'node:fs/promises'

const folder = '.cache/materials'
const names = (await readdir(folder))
  .filter((n) => n.endsWith('_diff.jpg'))
  .map((n) => n.split('_diff.')[0])
const out = 'public/wild/pbr'
await mkdir(out, { recursive: true })
const previews = []
for (const [i, name] of names.entries()) {
  const source = (suffix) => sharp(folder + '/' + name + '_' + suffix + '.jpg').removeAlpha()
  const { data: normal, info } = await source('nor_gl').raw().toBuffer({ resolveWithObject: true })
  const roughness = await source('rough').greyscale().raw().toBuffer()
  if (roughness.length * 3 !== normal.length || info.channels !== 3)
    throw Error(name + ' inconsistent resolution')
  for (let j = 0; j < roughness.length; j++) normal[j * 3 + 2] = roughness[j]
  const x = await sharp(normal, { raw: info })
    .webp({ quality: 88, smartSubsample: true, effort: 5 })
    .toFile(out + '/' + name + '-nr.webp')
  const a = await source('diff')
    .webp({ quality: 85, smartSubsample: true, effort: 5 })
    .toFile(out + '/' + name + '.webp')
  console.log(name, Math.round((a.size + x.size) / 1024) + ' KiB')
  previews.push({
    input: await source('diff').resize(132, 132).png().toBuffer(),
    left: (i % 5) * 132,
    top: Math.floor(i / 5) * 132,
  })
}
await sharp({
  create: { width: 660, height: 132 * Math.ceil(names.length / 5), channels: 3, background: '#222' },
})
  .composite(previews)
  .png()
  .toFile('.cache/materials.png')
await writeFile(
  out + '/CREDITS.txt',
  'Physically based texture sources from Poly Haven. Licensed CC0.\nhttps://polyhaven.com/license\n\n' +
    names.map((n) => 'https://polyhaven.com/a/' + n).join('\n') +
    '\n',
)
