import * as T from 'three'
import { ground, places } from './land'
import { seedRandom } from '../../shared/genes'
import type { World } from './world'

export function sites(w: World) {
  const r = seedRandom(377)
  const blocks = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial({ map: w.maps.rock, color: 0xbab4a1 }),
    2200,
  )
  const o = new T.Object3D()
  let n = 0
  function block(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    yaw = 0,
    roll = 0,
  ) {
    o.position.set(x, y, z)
    o.rotation.set(0, yaw, roll, 'YXZ')
    o.scale.set(width, height, depth)
    o.updateMatrix()
    blocks.setMatrixAt(n++, o.matrix)
  }
  function tower(x: number, z: number, levels: number, radius: number) {
    const y = ground(x, z)
    for (let j = -3; j < levels; j++)
      for (let i = 0; i < 12; i++) {
        if ((j === levels - 1 && i % 2 === 0) || (j % 5 === 3 && i % 3 === 0)) continue
        const a = (Math.PI * (i + (j % 2) * 0.5)) / 6
        block(
          x + Math.sin(a) * radius,
          y + j * 1.61,
          z + Math.cos(a) * radius,
          radius * 0.532,
          1.59,
          1.3 + r() * 0.2,
          a,
        )
      }
  }
  for (const p of places) {
    const { x, z, id } = p
    const y = ground(x, z)
    if (id === 0) continue
    if (id === 1) {
      for (const side of [-1, 1]) {
        for (let j = -4; j < 5; j++)
          block(x + side * 3, y + j * 0.93, z, 1.35, 0.91, 1.74, 0, r() * 0.06 - 0.03)
        for (let j = 0; j < 6; j++) {
          const a = ((j + 0.5) * Math.PI) / 12
          block(x + side * 3 * Math.cos(a), y + 4.2 + 3 * Math.sin(a), z, 1.38, 0.83, 1.74, 0, a * side)
        }
      }
    } else if (id === 3) {
      tower(x + 6, z, 19, 5)
      tower(x - 7, z + 5, 11, 3.5)
      tower(x + 4, z - 11, 14, 3.8)
    } else if ([4, 5, 7, 10].includes(id)) tower(x + 6, z, 7 + (id % 4), 3.8)
    else
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4,
          px = x + Math.cos(a) * 7,
          pz = z + Math.sin(a) * 7
        block(px, ground(px, pz) + 1, pz, 1 + r(), 4 + r() * 4, 1.4, a, r() * 0.32 - 0.16)
      }
  }
  blocks.count = n
  blocks.castShadow = true
  blocks.receiveShadow = true
  w.scene.add(blocks)
  const ring = new T.Mesh(
    new T.TorusGeometry(1.85, 0.046, 6, 56),
    new T.MeshBasicMaterial({ color: 0xffdf94 }),
  )
  w.scene.add(ring)
  return ring
}
