import { range as R } from '../../shared/config'
import { ground, noise, path } from './land'
export type RequestPatch = { id: number; x: number; z: number; size: number; step: number }

// A moving band of fine terrain, with an edge skirt on every side.
// Keep exactly one height sample per interior vertex. Reuse the immediate
// neighbours for its tangent frame. Along a boundary use the same one-metre
// derivative at all resolutions, including the coarser tile across the edge.
export function patch({ x, z, size, step }: RequestPatch) {
  const N = size / step,
    W = N + 1
  const sizeWithSkirts = W * W + 4 * W
  const positions = new Float32Array(sizeWithSkirts * 3)
  const normals = new Float32Array(sizeWithSkirts * 3)
  const attr = new Float32Array(sizeWithSkirts * 2)
  const idx = new Uint16Array((N * N + 4 * N) * 6)
  let cursor = 0
  const emit = (a: number, b: number, c: number, d: number) => {
    idx[cursor++] = a
    idx[cursor++] = b
    idx[cursor++] = c
    idx[cursor++] = b
    idx[cursor++] = d
    idx[cursor++] = c
  }
  for (let j = 0; j < W; j++)
    for (let i = 0; i < W; i++) {
      const a = j * W + i,
        u = x + i * step,
        v = z + j * step
      positions[3 * a] = u
      positions[3 * a + 1] = ground(u, v)
      positions[3 * a + 2] = v
      attr[2 * a] = Math.min(10, path(u, v) / R.trailWidth)
      attr[2 * a + 1] = 1 + 0.24 * noise(u / 24, v / 27) + 0.13 * noise(v / 7, u / 7)
      if (i && j) emit(a - W - 1, a - 1, a - W, a)
    }
  for (let j = 0; j < W; j++)
    for (let i = 0; i < W; i++) {
      const a = (j * W + i) * 3
      const edge = i === 0 || i === N || j === 0 || j === N
      const u = positions[a],
        v = positions[a + 2]
      const nx = edge ? ground(u - 1, v) - ground(u + 1, v) : positions[a - 2] - positions[a + 4]
      const nz = edge
        ? ground(u, v - 1) - ground(u, v + 1)
        : positions[a - 3 * W + 1] - positions[a + 3 * W + 1]
      const ny = edge ? 2 : 2 * step
      const k = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz)
      normals[a] = nx * k
      normals[a + 1] = ny * k
      normals[a + 2] = nz * k
    }
  let b = W * W
  for (const [first, stride] of [
    [0, 1],
    [0, W],
    [N, W],
    [N * W, 1],
  ]) {
    for (let i = 0; i < W; i++, b++) {
      const a = first + stride * i
      for (let k = 0; k < 3; k++) {
        positions[3 * b + k] = positions[3 * a + k] - (k === 1 ? step * 4 : 0)
        normals[3 * b + k] = normals[3 * a + k]
      }
      attr[2 * b] = attr[2 * a]
      attr[2 * b + 1] = attr[2 * a + 1]
      if (i) emit(a - stride, a, b - 1, b)
    }
  }
  return { positions, normals, attr, idx }
}
export type PatchData = ReturnType<typeof patch>
