import test from 'node:test'
import assert from 'node:assert/strict'
import { ground, groundSampler, places, surfaceHeight } from '../src/wild/land'
import { patch } from '../src/wild/patch'
import { skyFit } from '../src/wild/daylight'
import { palettes } from '../src/wild/palette'
import { sapling } from '../src/wild/branch'
import { companion } from '../src/wild/animal'

test('coarse and fine terrain agree at shared vertices and border normals', () => {
  const tile = (x: number, step: number) => patch({ id: 0, x, z: -576, size: 128, step })
  const a = tile(0, 1)
  for (const step of [1, 2, 4, 8]) {
    const b = tile(128, step)
    for (let k = 0; k <= 128; k += step) {
      const ia = k * 129 + 128
      const ib = (k / step) * (128 / step + 1)
      for (const [one, two] of [
        [a.positions, b.positions],
        [a.normals, b.normals],
      ]) {
        assert.deepEqual(one.subarray(ia * 3, ia * 3 + 3), two.subarray(ib * 3, ib * 3 + 3))
      }
      assert.equal(a.positions[ia * 3 + 1], Math.fround(ground(128, k - 576)))
    }
    const grid = 128 / step
    assert.equal(b.idx.length, 6 * (grid * grid + 4 * grid))
    assert.ok(b.idx.every((i) => i < b.positions.length / 3))
    assert.ok(b.normals.every(Number.isFinite))
  }
})

test('cached ground contact follows the triangle split after a long jump or a negative cache wrap', () => {
  const sample = groundSampler()
  for (const { x, z } of places) {
    for (const dx of [0, 128, -128, 0]) {
      const i = x + dx,
        j = z - dx
      const h = patch({ id: 1, x: i, z: j, size: 1, step: 1 }).positions
      for (const [u, v] of [
        [0.34, 0.17],
        [0.81, 0.56],
        [0.67, 0.33],
        [0, 0],
        [1, 1],
      ]) {
        const expected =
          u + v <= 1
            ? h[1] * (1 - u - v) + h[4] * u + h[7] * v
            : h[10] * (u + v - 1) + h[4] * (1 - v) + h[7] * (1 - u)
        assert.ok(Math.abs(sample(i + u, j + v) - expected) < 0.00004)
        assert.equal(sample(i + u, j + v), surfaceHeight(i + u, j + v))
      }
    }
  }
})

test('sky parameters are finite at horizon, zenith and all table boundaries', () => {
  for (const elevation of [0, 0.25, Math.PI / 2]) {
    for (const turbidity of [1, 1.25, 5.7, 9, 10]) {
      const dark = skyFit(elevation, turbidity, 0)
      const bright = skyFit(elevation, turbidity, 1)
      const mid = skyFit(elevation, turbidity, 0.5)
      assert.equal(mid.length, 30)
      for (const [i, value] of mid.entries()) {
        assert.ok(Number.isFinite(value))
        assert.ok(Math.abs(value - (dark[i] + bright[i]) / 2) < 0.00001)
      }
      assert.ok(mid.subarray(27).every((x) => x > 0))
    }
  }
  assert.deepEqual(skyFit(-1, 0, -1), skyFit(0, 1, 0))
  assert.deepEqual(skyFit(2, 14, 3), skyFit(Math.PI / 2, 10, 1))
})

test('every regional canopy has deterministic, finite branches at both detail levels', () => {
  for (const p of Object.values(palettes)) {
    for (const mid of [false, true]) {
      const form = sapling(p, 4087, mid)
      assert.ok(form.stem.attributes.position.count > 0, p.species)
      assert.ok(
        form.leaves.attributes.position.count + form.cap.attributes.position.count > 0,
        p.species,
      )
      for (const geo of Object.values(form)) {
        const n = geo.attributes.position.count
        for (const attr of Object.values(geo.attributes)) {
          assert.equal(attr.count, n)
          assert.ok(attr.array.every(Number.isFinite))
        }
        assert.ok(geo.index?.array.every((i) => i < n))
      }
      assert.deepEqual(
        form.stem.attributes.position.array,
        sapling(p, 4087, mid).stem.attributes.position.array,
      )
    }
  }
})

test('four paws stay grounded at rest and the rig stays finite while running, jumping and swimming', () => {
  const pet = companion()
  assert.equal(pet.contacts.length, 4)
  for (const { x, z, name } of places) {
    for (const angle of [0, 0.23, 0.62, 1.31, -2.21]) {
      pet.fox.rotation.y = angle
      pet.place(x, z, 0)
      pet.animate(0.01, 0, 0)
      for (const p of pet.contacts) {
        const distance = p.y - surfaceHeight(p.x, p.z) - 0.039
        assert.ok(Math.abs(distance) < 0.016, name + ' paw offset ' + distance)
      }
    }
  }
  for (const [i, [speed, lift, wet]] of [
    [2.8, 0, 0],
    [9.7, 1.1, 0.47],
    [0, 0, 0.3],
    [4, 0, 1],
  ].entries()) {
    pet.place(0, wet === 1 ? 95 : 300, lift)
    pet.animate(i + 0.21, speed, lift, false, 1.45, wet)
    pet.fox.updateMatrixWorld(true)
    pet.fox.traverse((part) => assert.ok(part.matrixWorld.elements.every(Number.isFinite)))
  }
})

test('each palette resolves a matched PBR pair, two tree variants and aligned transparent camp layers', async () => {
  const { default: sharp } = await import('sharp')
  const materials = new Set<string>()
  for (const [name, p] of Object.entries(palettes)) {
    for (const layer of [p.rock, p.shore, p.soil, p.turf, p.wall, 'pine_bark', 'snow_02'])
      materials.add(layer)
    const tree = await sharp(`public/wild/trees/${p.species}.webp`).metadata()
    assert.equal(tree.width, tree.height * 2, name + ' canopy atlas')
    assert.ok(tree.hasAlpha)
    if (name === 'Range') continue
    const key = name.toLowerCase(),
      suffix = name === 'Jungle' ? '' : '-' + key
    const [island, mirror, near, far, night, chart] = await Promise.all(
      [key, 'reflection-' + key, 'leaves' + suffix, 'reef' + suffix, key + '-night']
        .map((file) => sharp('public/art/' + file + '.webp').metadata())
        .concat(sharp('public/wild/charts/' + key + '.webp').metadata()),
    )
    assert.deepEqual([island.width, island.height, night.width, night.height], [2304, 1728, 1728, 1296])
    assert.deepEqual([chart.width, chart.height], [1280, 1280])
    assert.equal(island.width * mirror.height, island.height * mirror.width, name + ' reflection aspect')
    assert.ok(
      [island, mirror, near, far, night].every((m) => m.hasAlpha),
      name + ' alpha',
    )
  }
  for (const id of materials) {
    const [base, surface] = await Promise.all(
      ['', '-nr'].map((s) => sharp('public/wild/pbr/' + id + s + '.webp').metadata()),
    )
    assert.deepEqual([base.width, base.height], [surface.width, surface.height], id + ' surface maps')
    assert.equal(surface.channels, 3, id + ' normal X/Y and roughness')
  }
})

test('the chase camera clears convex hillsides, even on repeated stationary frames', async () => {
  const { sightLine } = await import('../src/wild/sight')
  const { Vector3 } = await import('three')
  const clear = sightLine([])
  for (const [x, z, yaw] of [
    [600, 603, 2.36],
    [-505, -600, -0.391],
    [155, -622, 0],
    [0, 300, -0.23],
  ]) {
    const aim = new Vector3(x, ground(x, z) + 0.91, z)
    const target = aim.clone().add(new Vector3(-Math.sin(yaw) * 5, 0.43, Math.cos(yaw) * 5))
    target.y = Math.max(target.y, ground(target.x, target.z) + 0.54)
    for (let k = 0; k < 3; k++) {
      const eye = target.clone()
      clear(eye, aim, 1 / 60)
      for (let i = 1; i <= 60; i++) {
        const p = aim.clone().lerp(eye, i / 60)
        assert.ok(p.y > surfaceHeight(p.x, p.z) + 0.14, `camera penetrated terrain at ${p.x},${p.z}`)
      }
    }
  }
})

test('the distant terrain retains the elevation channel and the cloud atlas has eight 2:1 tiles', async () => {
  const { default: sharp } = await import('sharp')
  const outer = await sharp('public/wild/outer.webp').metadata()
  assert.ok(outer.hasAlpha)
  assert.ok(outer.width >= 2048 && outer.height >= 256)
  const sky = await sharp('public/wild/cumulus.webp').metadata()
  assert.equal(sky.width, sky.height * 4)
  assert.equal(sky.channels, 3)
  const lunar = await sharp('public/wild/lunar.webp').metadata()
  const stars = await sharp('public/wild/starlight.webp').metadata()
  assert.deepEqual([lunar.width, lunar.height, stars.width, stars.height], [384, 384, 3072, 768])
})

test('both tiers of the aqueduct have complete indexed geometry and each spill meets the lake', async () => {
  const { arcade } = await import('../src/wild/aqueduct')
  const { streams, impact } = await import('../src/wild/spillway')
  const g = arcade().geometry()
  const fall = streams()
  for (const geo of [g, fall]) {
    const p = geo.getAttribute('position')
    assert.ok(p.count > 2000)
    assert.equal(geo.index!.count % 3, 0)
    assert.ok(geo.index!.array.every((i) => i >= 0 && i < p.count))
    for (const attr of Object.values(geo.attributes)) {
      assert.equal(attr.count, p.count)
      assert.ok(attr.array.every(Number.isFinite))
    }
  }
  const p = fall.getAttribute('position'),
    r = fall.getAttribute('stream')
  const source = new Set<number>(),
    pool = new Set<number>()
  for (let j = 0; j < p.count; j++) {
    const x = p.getX(j),
      y = p.getY(j),
      z = p.getZ(j)
    if (y > 60) source.add(r.getW(j))
    if (y < 0 && ground(x, z) < 0 && Math.hypot(x - impact.x, z - impact.y) < 13) pool.add(r.getW(j))
  }
  assert.equal(source.size, 3)
  assert.deepEqual(source, pool)
})

test('all 16 flower specimens have foliage, transparent gutters and nonempty shadows', async () => {
  const { default: sharp } = await import('sharp')
  const { data, info } = await sharp('public/wild/botanical.webp')
    .extractChannel('alpha')
    .raw()
    .toBuffer({ resolveWithObject: true })
  const w = info.width / 4
  assert.equal(info.width, info.height)
  const counts = Array(16).fill(0)
  const boundary = Array(16).fill(0)
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      const idx = 4 * Math.floor(y / w) + Math.floor(x / w)
      if (data[y * info.width + x] > 62) {
        counts[idx]++
        if (x % w === 0 || x % w === w - 1 || y % w === 0 || y % w === w - 1) boundary[idx]++
      }
    }
  for (const [i, n] of counts.entries()) {
    assert.ok(n > 0.026 * w * w && n < 0.76 * w * w, 'specimen ' + i + ' has incomplete coverage')
    assert.ok(boundary[i] < w * 0.05, 'specimen ' + i + ' reaches its neighbour')
  }
  const path = await sharp('public/wild/flagstones.webp').metadata()
  assert.equal(path.width, path.height)
  assert.equal(path.channels, 3)
})
test('wind-eroded rocks have finite vertices and valid indices in every climate', async () => {
  const { crags } = await import('../src/wild/skerries')
  const { Surface } = await import('../src/wild/branch')
  const { Vector3 } = await import('three')
  for (const kind of ['garden', 'mesa', 'karst', 'needle', 'glacier', 'sea'] as const) {
    const mesh = new Surface()
    crags(kind, mesh, new Vector3(-80, 120, 402), 48, 132, 47, 914.62)
    const g = mesh.geometry()
    g.computeVertexNormals()
    assert.ok(g.index!.count > 600)
    assert.ok(g.index!.array.every((i) => i < g.attributes.position.count))
    for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite))
  }
})

test('bevelled masonry has a closed surface and outward facing triangles', async () => {
  const { Ashlar } = await import('../src/wild/masonry')
  const { Vector3 } = await import('three')
  for (const radius of [0.074, 0.117]) {
    const geometry = new Ashlar(radius)
    const pos = geometry.attributes.position
    const ids = geometry.getIndex()!.array
    const vertices = Array.from({ length: pos.count }, (_, i) =>
      new Vector3().fromBufferAttribute(pos, i),
    )
    assert.equal(ids.length, 44 * 3)
    const edges = new Map<string, number>()
    for (let i = 0; i < ids.length; i += 3) {
      const p = vertices[ids[i]],
        u = vertices[ids[i + 1]],
        v = vertices[ids[i + 2]]
      const n = u.clone().sub(p).cross(v.clone().sub(p))
      assert.ok(n.dot(p) > 0)
      for (let k = 0; k < 3; k++) {
        const a = ids[i + k],
          b = ids[i + ((k + 1) % 3)]
        const key = Math.min(a, b) + '-' + Math.max(a, b)
        edges.set(key, (edges.get(key) ?? 0) + 1)
      }
    }
    assert.ok([...edges.values()].every((c) => c === 2))
  }
})

test('harbour houses leave the strait and trails clear at every corner', async () => {
  const { docks } = await import('../src/wild/harbour')
  const { path } = await import('../src/wild/land')
  for (const lots of docks)
    for (const [x, z, w, d, a] of lots)
      for (const side of [-1, 1])
        for (const other of [-1, 1]) {
          const u = x + Math.cos(a) * w * side * 0.5 + Math.sin(a) * d * other * 0.5
          const v = z - Math.sin(a) * w * side * 0.5 + Math.cos(a) * d * other * 0.5
          assert.ok(ground(u, v) < 0, 'pier is not over water ' + [x, z, u, v])
          assert.ok(path(u, v) > 12, 'pier overlaps a route')
        }
})

test('the moving brush and scarf have finite normals, distinct poses and fixed roots', async () => {
  const { Mesh } = await import('three')
  const fox = companion()
  const silk = fox.body.getObjectByName('Fishtail ribbons')
  assert.ok(silk instanceof Mesh)
  const tail = fox.tail.children[0]
  assert.ok(tail instanceof Mesh)
  assert.equal(tail.morphTargetInfluences?.length, 2)
  const previous = silk.geometry.attributes.position.array.slice()
  for (const [t, speed, air, wet] of [
    [0.14, 0, 0, 0],
    [0.69, 8.1, 1, 0],
    [1.62, 4, 0, 0.87],
    [2.3, 0, 0, 1],
  ]) {
    fox.animate(t, speed, air, false, 1.7, wet)
    const pos: Float32Array = silk.geometry.attributes.position.array
    assert.ok(pos.every(Number.isFinite))
    assert.ok(silk.geometry.attributes.normal.array.every(Number.isFinite))
    assert.ok(tail.morphTargetInfluences?.every(Number.isFinite))
    assert.notDeepEqual(pos, previous)
    assert.ok(Math.hypot(pos[12] + 0.155, pos[13] - 1.029, pos[14] + 0.209) < 0.081)
    assert.ok(
      tail.geometry.morphAttributes.position.every((a: { array: Float32Array }) =>
        a.array.every(Number.isFinite),
      ),
    )
  }
})

test('the harbour and embroidered silk textures have aligned relief and working light masks', async () => {
  const { default: sharp } = await import('sharp')
  for (const [name, w, h] of [
    ['harbour', 2048, 2048],
    ['brocade', 1024, 256],
  ] as const) {
    for (const suffix of ['', '-nr']) {
      const texture = sharp('public/wild/' + name + suffix + '.webp')
      const meta = await texture.metadata()
      assert.equal(meta.width, w)
      assert.equal(meta.height, h)
    }
  }
  const pane = (i: number) =>
    sharp('public/wild/harbour-nr.webp')
      .extract({ left: (i % 4) * 512, top: Math.floor(i / 4) * 512, width: 512, height: 512 })
      .extractChannel(2)
      .raw()
      .toBuffer()
  for (const tile of [0, 1, 2, 8, 9, 14, 15])
    assert.ok(
      (await pane(tile)).some((x) => x > 160),
      'missing windows',
    )
  for (const tile of [3, 4, 5, 6, 7, 10, 11, 12, 13])
    assert.ok(
      (await pane(tile)).every((x) => x < 107),
      'roof and walls should not glow',
    )
})

test('the bow wave follows actual movement, fades and resets across a teleport', async () => {
  const { wake } = await import('../src/wild/lake')
  const { Vector3 } = await import('three')
  const s = wake()
  const p = new Vector3(8, -0.51, 17)
  s.update(p, 0.86, 0)
  s.update(p.set(8.3, -0.51, 17.4), 0.96, 5)
  assert.ok(Math.abs(s.heading.x - 0.6) < 1e-5)
  assert.ok(Math.abs(s.heading.y - 0.8) < 1e-5)
  assert.ok(s.swimmer.w > 0.47)
  for (let i = 0; i < 10; i++) s.update(p, 1.1 + i * 0.1, 0)
  assert.ok(s.swimmer.w < 0.01)
  s.update(p.set(302, 37, 430), 2.61, 0)
  assert.equal(s.swimmer.z, 0)
  assert.ok(s.wakes.every((w) => w.w === 0))
})
test('the wave array contains all 32 time slices of the refraction field', async () => {
  const { default: sharp } = await import('sharp')
  const texture = sharp('public/wild/swell.webp')
  const meta = await texture.metadata()
  assert.equal(meta.width, 8 * 192)
  assert.equal(meta.height, 4 * 192)
  const pixels = await texture.raw().toBuffer()
  for (let i = 0; i < 32; i++) {
    let total = 0
    for (let x = 0; x < 192; x += 2) {
      const index = 3 * ((Math.floor(i / 8) * 192 + 58) * 1536 + (i % 8) * 192 + x)
      total += Math.abs(pixels[index] - 127) + Math.abs(pixels[index + 1] - 127)
    }
    assert.ok(total > 1500)
  }
})

test('a swimming companion stays level over steep lakebed grades', () => {
  const a = companion()
  for (const [x, z] of [
    [-12, 198],
    [6, 226],
    [51, 168],
  ]) {
    assert.ok(ground(x, z) < -3)
    assert.ok(Math.abs(ground(x, z + 0.5) - ground(x, z - 0.5)) > 0.4)
    for (const yaw of [0, 0.35, 1.76, -2.12]) {
      a.fox.rotation.y = yaw
      a.place(x, z, 0)
      assert.equal(a.fox.rotation.x, 0)
      assert.equal(a.fox.rotation.z, 0)
      a.animate(1.2, 5, 0, false, 1.1, 0.87)
      assert.ok(a.contacts.every((p) => p.y < 0))
    }
  }
})
test('schooners keep both mesh resolutions finite, with the main moorings in deep water', async () => {
  const { anchorages, shipModel } = await import('../src/wild/schooner')
  for (const detail of [true, false]) {
    for (const g of shipModel(detail)) {
      for (const attr of Object.values(g.attributes)) {
        assert.equal(attr.count, g.attributes.position.count)
        assert.ok(attr.array.every(Number.isFinite))
      }
      assert.ok(g.index!.array.every((i) => i < g.attributes.position.count))
    }
  }
  for (const [x, z, a, s] of anchorages.slice(0, 4)) {
    for (let i = -12; i <= 12; i++) {
      assert.ok(ground(x + s * i * Math.cos(a), z - s * i * Math.sin(a)) < -1.4)
    }
  }
})
test('every waterfront uses an independent 1536 by 768 irradiance sheet', async () => {
  const { default: sharp } = await import('sharp')
  const { pageSize, sheetHeight } = await import('../src/wild/lightcharts')
  for (const biome of Object.keys(palettes)) {
    const texture = sharp('public/wild/quays/' + biome.toLowerCase() + '.webp')
    const meta = await texture.metadata()
    assert.deepEqual([meta.width, meta.height], [pageSize, sheetHeight])
    const sky = await texture.extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer()
    assert.deepEqual([...sky], [255, 255, 0])
  }
})

test('tidal vegetation stays off the banks and both flower meshes have finite geometry', async () => {
  const { lilypatches, waterlily } = await import('../src/wild/fen')
  const { shelves } = await import('../src/wild/hypha')
  const meshes = shelves(49, 934, 0xf089ac)
  for (const bloom of [true, false]) {
    for (const far of [true, false]) meshes.push(waterlily(bloom, far))
    for (const plant of lilypatches(bloom, !bloom)) {
      assert.ok(ground(plant.x, plant.z) <= -0.54)
      assert.ok(plant.size > 0)
    }
  }
  for (const g of meshes) {
    const n = g.attributes.position.count
    assert.ok(n > 32)
    assert.ok(g.index!.array.every((i) => i < n))
    for (const a of Object.values(g.attributes)) {
      assert.equal(a.count, n)
      assert.ok(a.array.every(Number.isFinite))
    }
  }
})
test('volcanic ash density pixels fill a 96-cubed grid and vents clear the route', async () => {
  const { default: sharp } = await import('sharp')
  const { vents } = await import('../src/wild/caldera')
  const { path } = await import('../src/wild/land')
  const ash = await sharp('public/wild/ash.webp').metadata()
  assert.equal(ash.width, 1152)
  assert.equal(ash.height, 768)
  assert.equal(ash.width * ash.height, 96 ** 3)
  for (const [x, z, size] of vents) {
    assert.ok(size > 0 && ground(x, z) > 100)
    assert.ok(path(x, z) > 8)
  }
})

test('each paw impression lies on the terrain triangles, including cell corners and negative coordinates', async () => {
  const { impression, patchSize } = await import('../src/wild/paw-tracks')
  const surface = groundSampler()
  const verts = new Float32Array(7 * patchSize)
  for (const dx of [-0.96, -0.25, -0.1, 0, 0.11, 0.49, 0.997]) {
    for (const dz of [-0.52, -0.09, 0, 0.03, 0.243, 0.75]) {
      const x = -366 + dx,
        z = -522 + dz
      const n = impression(surface, x, z, 1.472, 0.84, 4, verts, 0)
      assert(n <= patchSize && n >= 3 && n % 3 === 0)
      let area = 0
      for (let k = 0; k < n * 7; k += 21) {
        const ax = verts[k],
          az = verts[k + 2],
          bx = verts[k + 7],
          bz = verts[k + 9],
          cx = verts[k + 14],
          cz = verts[k + 16]
        const y = (verts[k + 1] + verts[k + 8] + verts[k + 15]) / 3
        area += Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) * 0.5
        assert(Math.abs(y - surface((ax + bx + cx) / 3, (az + bz + cz) / 3) - 0.0017) < 0.00038)
      }
      assert(Math.abs(area - 0.358 ** 2) < 0.000076)
    }
  }
})
test('paw trails only stamp on landing and their visible history clears on teleport', async () => {
  const { pawTracks } = await import('../src/wild/paw-tracks')
  const { Vector3, Scene } = await import('three')
  const scene = new Scene()
  const time = { value: 0 }
  const p = new Vector3(0, surfaceHeight(0, 300), 300)
  const paws = { value: Array.from({ length: 4 }, () => p.clone().add(new Vector3(0, 0.039, 0))) }
  const update = pawTracks(scene, {
    region: 'Snow',
    time,
    paws,
    wind: { value: 1 },
    dusk: { value: 0 },
    wetness: { value: 0 },
  } as unknown as import('../src/wild/terrain').Surfaces)
  const walk = (down: boolean, speed = 3, air = 0) => {
    time.value += 0.045
    return update(p, 0, [down, false, false, false], speed, air, false)
  }
  walk(false)
  assert.equal(walk(true, 0.0), 0)
  assert.equal(walk(true), 1)
  assert.equal(walk(true), 1)
  walk(false)
  assert.equal(walk(true, 4, 0.7), 1)
  assert.equal(walk(true, 4, 0), 2)
  assert.equal(
    scene.children.every((o) => o.visible),
    true,
  )
  p.x += 9
  walk(true)
  assert.equal(
    scene.children.every((o) => !o.visible),
    true,
  )
})

test('sandstone windows and ice horns have finite normals and leave the shore clear', async () => {
  const { Surface } = await import('../src/wild/branch')
  const { iceDivide, sandstoneWindow } = await import('../src/wild/skerries')
  const s = new Surface()
  iceDivide(s, -234, -1150, 180, 811, 2)
  sandstoneWindow(s, -159, -1140, 626, 397, 11)
  const g = s.geometry()
  g.computeVertexNormals()
  assert(g.attributes.normal.array.every(Number.isFinite))
  const vertices = g.getAttribute('position')
  for (let i = 0; i < vertices.count; i++) assert(Math.hypot(vertices.getX(i), vertices.getZ(i)) > 960)
  assert(g.index!.array.every((i) => i < vertices.count))
  g.dispose()
})

test('looking at the sky leaves room for the paws while preserving the camera boom', async () => {
  const { frameSummit } = await import('../src/wild/sight')
  const { Vector3, PerspectiveCamera } = await import('three')
  for (const fov of [59, 67])
    for (const dist of [2.3, 4.4, 9])
      for (const y of [0.75, 1.92, 3.2]) {
        const camera = new PerspectiveCamera(fov, 1, 0.08, 3800)
        camera.position.set(0, y, dist)
        const aim = new Vector3(0, 0.91, 0)
        frameSummit(camera.position, aim, 0.1, fov)
        assert.equal(aim.y, 0.91)
        frameSummit(camera.position, aim, -0.44, fov)
        assert(aim.y >= 0.91)
        assert.deepEqual(camera.position.toArray(), [0, y, dist])
        camera.lookAt(aim)
        camera.updateMatrixWorld()
        assert(new Vector3(0, 0, 0).project(camera).y > -0.91)
      }
})

test('culling sectors share vertices and account for every ground and skirt triangle', async () => {
  const { tileMeshes } = await import('../src/wild/terrain')
  const { MeshBasicMaterial, Vector3 } = await import('three')
  const mat = new MeshBasicMaterial()
  for (const step of [1, 2, 4, 8, 16]) {
    const source = patch({ id: 0, x: -128, z: 256, size: 128, step })
    const pieces = tileMeshes(source, 128 / step, mat)
    const key = (ids: ArrayLike<number>, i: number) =>
      ids[i] * 4294967296 + ids[i + 1] * 65536 + ids[i + 2]
    const triangles = new Set<number>()
    for (let i = 0; i < source.idx.length; i += 3) triangles.add(key(source.idx, i))
    assert.equal(triangles.size * 3, source.idx.length)
    const pos = new Vector3()
    for (const { geometry } of pieces) {
      const index = geometry.index!.array
      assert.equal(geometry.getAttribute('position'), pieces[0].geometry.getAttribute('position'))
      for (let i = 0; i < index.length; i += 3) {
        assert.ok(triangles.delete(key(index, i)))
        for (let q = i; q < i + 3; q++) {
          pos.fromArray(source.positions, 3 * index[q])
          assert.ok(geometry.boundingBox!.containsPoint(pos))
        }
      }
      geometry.dispose()
    }
    assert.equal(triangles.size, 0)
  }
  mat.dispose()
})
test('the closest rear view allows space for the moving tail and leaves face portraits at their chosen zoom', async () => {
  const { boomLength } = await import('../src/wild/sight')
  assert.equal(boomLength(2.3, 0.1, Math.PI), 2.3)
  assert.equal(boomLength(4.4, -0.44, 0), 4.4)
  assert(boomLength(2.3, -0.44, 0) > 3.5)
})

test('filtered tower courses preserve the exact camera hits and drawn stone transforms', async () => {
  const T = await import('three')
  const { stoneCourses } = await import('../src/wild/courses')
  const { Ashlar } = await import('../src/wild/masonry')
  const { batch } = await import('../src/wild/forest')
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(57, 0.55, 0.1, 100)
  const poses = Array.from({ length: 630 }, (_, i) => {
    const a = ((i % 30) * Math.PI) / 15
    return {
      x: Math.cos(a) * 7.55,
      y: ((i / 30) | 0) * 1.1,
      z: Math.sin(a) * 7.55,
      sx: 1.2,
      sy: 1.1,
      sz: 0.87,
      yaw: a + 0.45,
      roll: 0.03 * i,
      tint: 0xecf3de + i,
    }
  })
  const geo = new Ashlar(0.105)
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide })
  const target = batch(scene, geo, material, poses)
  const ref = target.clone()
  const { main, draw } = stoneCourses(scene, target, camera)
  const ray = new T.Raycaster()
  ray.layers.enableAll()
  for (let n = 0; n < 87; n++) {
    const a = n * 0.625
    camera.position.set(6 * Math.cos(a), n * 0.24, 6 * Math.sin(a))
    const direction = new T.Vector3(
      Math.cos(a + 0.19),
      0.17 * Math.sin(a / 2),
      Math.sin(a + 0.19),
    ).normalize()
    ray.set(camera.position, direction)
    ray.far = n % 2 ? 4.7 : 1.72
    const baseline = ray.intersectObject(ref, false)
    const result = ray.intersectObject(target, false)
    assert.deepEqual(
      result.map((hit) => [hit.instanceId, hit.distance]),
      baseline.map((hit) => [hit.instanceId, hit.distance]),
    )
    camera.lookAt(camera.position.clone().add(direction))
    camera.updateMatrixWorld()
    draw()
    assert(main.count > 0 && main.count < poses.length)
    const selected = new Set<number>()
    for (let i = 0; i < main.count; i++) selected.add(main.instanceMatrix.array[i * 16 + 13])
    if (baseline.length)
      assert(selected.has(target.instanceMatrix.array[baseline[0].instanceId! * 16 + 13]))
  }
})

test('buttressed mangroves connect the bed to the canopy and carry finite epiphyte geometry', async () => {
  const { rootstock } = await import('../src/wild/mangrove')
  for (const p of [palettes.Swamp, palettes.Jungle]) {
    const { stem } = sapling(p, 902, true, true)
    stem.computeBoundingBox()
    assert(stem.boundingBox!.min.y > -0.38)
    stem.dispose()
  }
  for (const wet of [false, true])
    for (const h of [14, 24, 39, 49.53]) {
      const { trunk, epiphytes } = rootstock(767, h, wet)
      trunk.computeBoundingBox()
      assert(trunk.boundingBox!.min.y <= -1.5)
      assert(trunk.boundingBox!.max.y >= h * 0.255)
      for (const g of [trunk, epiphytes]) {
        const count = g.getAttribute('position').count
        assert(count > 1000 && count < 20000)
        assert(g.index!.array.every((i) => i < count))
        for (const a of Object.values(g.attributes)) {
          assert.equal(a.count, count)
          assert(a.array.every(Number.isFinite))
        }
        g.dispose()
      }
    }
})
