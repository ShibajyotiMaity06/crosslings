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
    const [island, mirror, near, far] = await Promise.all(
      [key, 'reflection-' + key, 'leaves' + suffix, 'reef' + suffix].map((file) =>
        sharp('public/art/' + file + '.webp').metadata(),
      ),
    )
    assert.equal(island.width * mirror.height, island.height * mirror.width, name + ' reflection aspect')
    assert.ok(
      [island, mirror, near, far].every((m) => m.hasAlpha),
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
