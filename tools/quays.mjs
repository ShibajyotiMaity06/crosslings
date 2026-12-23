// Export the precise UV charts and triangle soup of the runtime village.
import { Scene, Texture, Vector3 } from 'three'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Barriers } from '../src/wild/barriers.ts'
import { harbour } from '../src/wild/harbour.ts'
import { pageSize, sheetHeight } from '../src/wild/lightcharts.ts'
import { palettes } from '../src/wild/palette.ts'

export function geometry(biome) {
  const dummy = { value: 0 }
  const world = {
    biome,
    scene: new Scene(),
    barriers: new Barriers(),
    structures: [],
    detail: [],
    maps: {
      lamps: [],
      harbour: new Texture(),
      harbourNR: new Texture(),
      wind: dummy,
      wetness: dummy,
      time: dummy,
      eyeTarget: { value: new Vector3() },
    },
    sky: { night: dummy, uniforms: { horizon: dummy }, vector: new Vector3() },
  }
  const { elevation, azimuth } = palettes[biome]
  const charts = [],
    points = [],
    indices = []
  harbour(world, (c) => charts.push(c))
  world.scene.traverse((m) => {
    if (!m.isMesh || !m.geometry.getAttribute('normal') || m.name === 'Linen windmill sails') return
    const p = m.geometry.getAttribute('position'),
      k = m.geometry.getIndex()
    const start = points.length / 3
    for (const x of p.array) points.push(Math.round(x * 10000) / 10000)
    for (const x of k.array) indices.push(start + x)
  })
  const lamps = world.maps.lamps.map(({ position, size }) => [...position.toArray(), size])
  return { biome, pageSize, sheetHeight, charts, points, indices, elevation, azimuth, lamps }
}
const dest = '.cache/quays'
mkdirSync(dest, { recursive: true })
for (const biome of Object.keys(palettes)) {
  const data = geometry(biome)
  writeFileSync(dest + '/' + biome + '.json', JSON.stringify(data))
  const end = data.charts.at(-1).rect
  console.log(
    biome,
    data.points.length / 3,
    'vertices',
    data.charts.length,
    'charts',
    end[1] + end[3],
    'rows',
  )
}
