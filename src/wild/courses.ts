import * as T from 'three'

// A single tower contains hundreds of differently oriented stones. Build
// bounds once in world space, taking advantage of the shared unit profile.
// Preserve the complete group for the sun, reflection and sightline rays.
export function stoneCourses(scene: T.Scene, source: T.InstancedMesh, camera: T.PerspectiveCamera) {
  const count = source.count
  const angle = new T.Matrix4()
  const box = new T.Box3()
  const full = new T.Box3(new T.Vector3(-0.5, -0.5, -0.5), new T.Vector3(0.5, 0.5, 0.5))
  const bounds = Array.from({ length: count }, (_, i) => {
    source.getMatrixAt(i, angle)
    const bound = full.clone().applyMatrix4(angle)
    box.union(bound)
    return bound
  })
  // Spatial ordering is shared by the broad-phase intersection test and
  // the camera. The nearest masonry draws first to reject occluded pixels.
  const groups = new Map<
    string,
    { bounds: T.Box3; center: T.Vector3; ids: number[]; distance: number }
  >()
  for (let i = 0; i < count; i++) {
    const p = bounds[i].getCenter(new T.Vector3())
    const key = Math.floor(p.x / 4) + '/' + Math.floor(p.y / 4) + '/' + Math.floor(p.z / 4)
    let group = groups.get(key)
    if (!group) {
      group = { bounds: new T.Box3(), center: new T.Vector3(), ids: [], distance: 0 }
      groups.set(key, group)
    }
    group.bounds.union(bounds[i])
    group.ids.push(i)
  }
  const cells = Array.from(groups.values())
  for (const cell of cells) cell.bounds.getCenter(cell.center)
  // Three's stock InstancedMesh.raycast tests every stone if the ray hits
  // the site's bounding sphere. The follow camera only needs a short segment.
  const segment = new T.Box3(),
    end = new T.Vector3(),
    start = new T.Vector3()
  const test = new T.Mesh(source.geometry, source.material)
  const hits: T.Intersection[] = []
  source.raycast = (caster, intersections) => {
    const ray = caster.ray
    segment
      .makeEmpty()
      .expandByPoint(ray.at(caster.near, start))
      .expandByPoint(ray.at(Math.min(caster.far, 1e7), end))
    if (!box.intersectsBox(segment)) return
    test.geometry = source.geometry
    for (const cell of cells) {
      if (!cell.bounds.intersectsBox(segment) || !ray.intersectsBox(cell.bounds)) continue
      for (const id of cell.ids) {
        if (!segment.intersectsBox(bounds[id]) || !ray.intersectsBox(bounds[id])) continue
        source.getMatrixAt(id, test.matrixWorld)
        test.raycast(caster, hits)
        for (const hit of hits) {
          hit.object = source
          hit.instanceId = id
          intersections.push(hit)
        }
        hits.length = 0
      }
    }
  }
  const main = new T.InstancedMesh(source.geometry, source.material, count)
  const enabled = new Int32Array(count).fill(-1)
  if (source.instanceColor)
    main.instanceColor = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(
      T.DynamicDrawUsage,
    )
  main.instanceMatrix.setUsage(T.DynamicDrawUsage)
  main.layers.set(1)
  main.receiveShadow = true
  main.frustumCulled = false
  main.name = 'Courtyard stone'
  source.layers.set(2)
  source.layers.enable(3)
  source.name = 'Full masonry'
  scene.add(main)
  const clip = new T.Frustum(),
    pv = new T.Matrix4()
  const draw = () => {
    const eye = camera.position
    clip.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    main.visible = clip.intersectsBox(box)
    if (!main.visible) return
    main.geometry = source.geometry
    const transform = source.instanceMatrix.array
    const paint = source.instanceColor?.array
    let n = 0,
      dirty = false
    for (const cell of cells) cell.distance = cell.center.distanceToSquared(eye)
    cells.sort((a, b) => a.distance - b.distance)
    for (const cell of cells) {
      if (!clip.intersectsBox(cell.bounds)) continue
      for (const id of cell.ids) {
        if (!clip.intersectsBox(bounds[id])) continue
        if (enabled[n] !== id) {
          for (let j = 0; j < 16; j++) main.instanceMatrix.array[n * 16 + j] = transform[id * 16 + j]
          if (paint) for (let j = 0; j < 3; j++) main.instanceColor!.array[n * 3 + j] = paint[id * 3 + j]
          enabled[n] = id
          dirty = true
        }
        n++
      }
    }
    main.count = n
    main.visible = n > 0
    if (dirty) {
      main.instanceMatrix.needsUpdate = true
      if (main.instanceColor) main.instanceColor.needsUpdate = true
    }
  }
  return { draw, main }
}
