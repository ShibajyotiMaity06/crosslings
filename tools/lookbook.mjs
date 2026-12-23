import { mkdir, writeFile, copyFile } from 'node:fs/promises'
import sharp from 'sharp'
import { crest } from '../src/logo.ts'

// The public page has no game bundle, session or WebGL startup. Still frames
// come from the same terrain, materials and lighting as the playable world.
const out = 'public/visit/'
await mkdir(out, { recursive: true })
const logo = crest('island-crest').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
await writeFile(out + 'crest.svg', logo)
for (const [source, name, file] of [
  ['@fontsource/marcellus', 'marcellus', 'marcellus-latin-400-normal.woff2'],
  ['@fontsource-variable/manrope', 'manrope', 'manrope-latin-wght-normal.woff2'],
]) {
  await copyFile('node_modules/' + source + '/files/' + file, out + name + '.woff2')
  await copyFile('node_modules/' + source + '/LICENSE', out + name + '.txt')
}
for (const [tag, shot, width] of [
  ['ridge', '0-1', 1728],
  ['flowers', '22-0', 860],
  ['glow', '18-0', 860],
  ['sail', '10-1', 860],
  ['fire', '14-0', 860],
  ['ice', '21-0', 860],
  ['forest', '5-0', 860],
  ['desert', '11-0', 860],
  ['fog', '7-0', 860],
  ['fox', '23-1', 940],
]) {
  await sharp('test-results/tour/' + shot + '.jpg')
    .resize(width)
    .webp({ quality: 89, effort: 5 })
    .toFile(out + tag + '.webp')
}
