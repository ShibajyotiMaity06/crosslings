import * as T from 'three'

// The mill, workshops and piers share one compact irradiance map. Each
// continuous wall gets one rectangular chart. Disconnected faces do not
// share corner normals. The same packer is used for the offline ray trace.
export const pageSize = 1536,
  sheetHeight = 768
export type Chart = {
  points: number[]
  rect: [number, number, number, number]
}
export function unwrap(buildings: T.BufferGeometry[], capture?: (chart: Chart) => void) {
  let cx = 2,
    cy = 2,
    used = 0
  const cuts: {
    geo: T.BufferGeometry
    light: Float32Array
    w: number
    h: number
    first: number
    count: number
  }[] = []
  for (const geo of buildings) {
    const p = geo.getAttribute('position')
    const index = geo.index!
    const light = new Float32Array(p.count * 2)
    const a = new T.Vector3(),
      b = new T.Vector3(),
      d = new T.Vector3()
    for (let i = 0; i < index.count;) {
      const first = index.getX(i)
      const count = index.getX(i + 2) - first + 1
      if (count !== 3 && count !== 4) throw new Error('Nonplanar harbour chart')
      a.fromBufferAttribute(p, first)
      b.fromBufferAttribute(p, first + 1)
      d.fromBufferAttribute(p, first + count - 1)
      const w = Math.max(2, Math.min(64, Math.ceil(a.distanceTo(b) * 6)))
      const h = Math.max(2, Math.min(64, Math.ceil(a.distanceTo(d) * 6)))
      cuts.push({ geo, light, w, h, first, count })
      i += count === 4 ? 6 : 3
    }
    geo.setAttribute('irradianceUV', new T.BufferAttribute(light, 2))
  }
  cuts.sort((a, b) => b.h - a.h || b.w - a.w)
  for (const { geo, light, w, h, first, count } of cuts) {
    const p = geo.getAttribute('position')
    if (cx + w + 2 > pageSize) {
      cy += used + 2
      cx = 2
      used = 0
    }
    if (cy + h + 1 > sheetHeight) throw new Error('Harbour light page is full')
    used = Math.max(used, h)
    for (let j = 0; j < count; j++) {
      const u = count === 3 && j === 2 ? 0.5 : +(j === 1 || j === 2)
      const x = cx + 0.5 + u * (w - 1),
        y = cy + 0.5 + Number(j > 1) * (h - 1)
      light[2 * (first + j)] = x / pageSize
      light[2 * (first + j) + 1] = y / sheetHeight
    }
    if (capture)
      capture({
        points: Array.from(p.array.subarray(3 * first, 3 * (first + count))),
        rect: [cx, cy, w, h],
      })
    cx += w + 2
  }
  return cy + used
}
