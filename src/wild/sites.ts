import * as T from 'three'
import { places } from './land'
import { mangal } from './mangrove'
import { colonies } from './hypha'
import { lagoon } from './fen'
import { caldera } from './caldera'
import { anchorage } from './schooner'
import { harbour } from './harbour'
import { aqueduct } from './aqueduct'
import { Mason } from './masonry'
import { lanterns } from './beacons'
import { stag } from './stag'
import { belfry } from './eastwatch'
import { cascade } from './whitewater'
import { frostspire, redCliffs, winterDen } from './high-country'
import { lastShelter } from './jetty'
import { armillary } from './dial'
import { plume } from './plume'
import { ground } from './land'
import type { World } from './world'

// Camera bearings for the first view after fast travel. At Mistvale
// the direction through the arch differs from the one at Wayfarer's.
export const arrivalYaw = [
  -0.098, -0.31, -0.235, 0.02, -0.28, -0.32, 0.94, -0.5, -0.26, -0.12, -0.414, -0.36,
]

export function sites(w: World) {
  const sites: T.Object3D[] = []
  for (const p of places) {
    const { x, z, id } = p
    if (id === 0) continue
    const s = new Mason(w.scene, w.maps, x, z, id, w.barriers)
    if (id === 9) armillary(w, x, z)
    if (id === 1) s.arch(0.31)
    else if (id === 2) stag(w, x, z)
    else if (id === 8) lastShelter(w, x, z)
    else if (id === 3) {
      s.tower(8, 0, 36, 5.74, true, true)
      s.tower(-9, -4, 23, 4.33, true, false, (3 * Math.PI) / 8)
      s.tower(0, -15, 28, 3.8, false, false, Math.PI / 8)
      s.gallery()
    } else if (id === 6) {
      s.arch(-0.94)
      s.votives(-0.94)
      plume(w, new T.Vector3(x - 7, ground(x, z) - 0.65, z - 10.82), 'mist', 3.7, 44)
      plume(w, new T.Vector3(x + 6, ground(x, z) - 2.42, z + 13.1), 'mist', 4.8, 51)
    } else if ([4, 5, 7, 10].includes(id)) {
      s.tower(8, -1, 14 + (id % 4) * 2, 3.86, id !== 7)
      if (id === 4) cascade(w, x, z)
      if (id === 5) frostspire(w, x, z)
      if (id === 7) redCliffs(w, x, z)
      if (id === 10) belfry(w, x, z)
    } else if (id === 11) {
      winterDen(w, x, z)
    } else s.standing(id)
    sites.push(...s.finish(w.detail, w.camera))
  }
  w.structures.push(...sites)
  aqueduct(w)
  anchorage(w, harbour(w))
  caldera(w)
  lagoon(w)
  mangal(w)
  colonies(w)
  const lit = lanterns(w.scene, w.maps.lamps, w.sky.night, w.maps.time)
  w.maps.lantern.value = lit.lamps
  w.detail.push(() => lit.follow(w.player, w.maps.time.value))
  // A fine double-beaded trail marker with a metallic outer rim.
  const ring = new T.Group()
  const glint = new T.MeshStandardMaterial({
    color: 0xffd57a,
    emissive: 0xf5ac36,
    emissiveIntensity: 0.85,
    metalness: 0.63,
    roughness: 0.3,
  })
  for (const [r, width] of [
    [1.85, 0.027],
    [1.946, 0.013],
  ]) {
    ring.add(new T.Mesh(new T.TorusGeometry(r, width, 8, 96), glint))
  }
  const filigree = new T.InstancedMesh(new T.OctahedronGeometry(1), glint, 36)
  const obj = new T.Object3D()
  for (let j = 0; j < 36; j++) {
    const a = (j * Math.PI) / 18
    obj.position.set(Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0)
    obj.rotation.z = a
    obj.scale.set(j % 3 ? 0.047 : 0.115, 0.031, 0.028)
    obj.updateMatrix()
    filigree.setMatrixAt(j, obj.matrix)
  }
  ring.add(filigree)
  w.scene.add(ring)
  return ring
}
