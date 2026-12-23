import { Container, Sprite, Texture } from 'pixi.js'
import { seedRandom } from '../shared/genes'
import { canvas, clamp, glow, TAU } from './paint'
import type { Scene } from './scene'

function sprayArt() {
  const c = canvas(16, 72)
  glow(c, 8, 37, 7, 34, '#bcf6ffdd')
  glow(c, 8, 58, 6, 14, '#efffffc3')
  return Texture.from(c.canvas)
}
function lanternCone() {
  const c = canvas(800, 244)
  // Accumulate an angular falloff around the Fresnel lens's optical axis.
  for (let j = 0; j < 65; j++) {
    const h = 2 + j * 1.82
    const ray = c.createLinearGradient(0, 122, 800, 122)
    ray.addColorStop(0, '#ffce6506')
    ray.addColorStop(0.19, '#ffdf9803')
    ray.addColorStop(0.65, '#ffebb801')
    ray.addColorStop(1, '#ffedbe00')
    c.fillStyle = ray
    c.beginPath()
    c.moveTo(0, 114)
    c.lineTo(800, 122 - h)
    c.lineTo(800, 122 + h)
    c.lineTo(0, 130)
    c.closePath()
    c.fill()
  }
  return Texture.from(c.canvas)
}

export function campAir(scene: Scene) {
  const atmosphere = new Container()
  scene.root.addChildAt(atmosphere, scene.root.getChildIndex(scene.ground))
  const seed = seedRandom(771)
  const stream = new Container(),
    smoke = new Container(),
    beacon = new Container()
  atmosphere.addChild(stream, smoke, beacon)
  const fibre = sprayArt()
  const sky = canvas(120)
  glow(sky, 60, 60, 58, 56, '#f2fcff8c')
  for (let k = 0; k < 14; k++) glow(sky, 28 + 62 * seed(), 24 + 64 * seed(), 28, 27, '#cde9fc45')
  const puff = Texture.from(sky.canvas)
  const jet = Array.from({ length: 114 }, (_, i) => {
    const node = new Sprite(i < 88 ? fibre : puff)
    node.anchor.set(0.5)
    node.blendMode = 'add'
    stream.addChild(node)
    return { node, u: seed(), speed: 0.66 + seed() * 0.71, phase: seed(), s: seed(), k: i }
  })
  const wisps = Array.from({ length: 22 }, () => {
    const sprite = new Sprite(puff)
    sprite.anchor.set(0.5)
    smoke.addChild(sprite)
    return { sprite, phase: seed(), h: seed(), seed: seed() }
  })
  const stripe = new Sprite(lanternCone()),
    a = new Sprite(puff)
  stripe.anchor.set(0, 0.5)
  stripe.blendMode = a.blendMode = 'add'
  a.anchor.set(0.5)
  a.tint = 0xffeca8
  beacon.addChild(stripe, a)
  beacon.position.set(-219, -397)
  return () => {
    const { t, biome, dark, reduced } = scene
    atmosphere.visible = !reduced
    if (reduced) return
    beacon.visible = biome === 'Ocean' && dark > 0.07
    smoke.visible = biome === 'Snow' || biome === 'Volcano'
    stream.visible = biome === 'Jungle'
    if (beacon.visible) {
      const angle = t * 0.47
      const dx = Math.cos(angle),
        dy = Math.sin(angle) * 0.63
      stripe.rotation = Math.atan2(dy, dx)
      stripe.setSize(628 * Math.hypot(dx, dy), 176)
      stripe.alpha = (0.42 + 0.32 * dy) * dark
      const flare = Math.pow(Math.max(0, Math.sin(angle)), 21)
      a.alpha = dark * (0.27 + 0.66 * flare)
      a.setSize(82 + 139 * flare)
    }
    if (smoke.visible) {
      const ash = biome === 'Volcano'
      const x = ash ? -131 : -67,
        y = ash ? -372 : -392
      for (const { sprite, phase, h, seed } of wisps) {
        const f = (t * (0.132 + 0.027 * h) + phase) % 1
        const size = (0.65 + seed * 0.67) * (ash ? 47 + 161 * f : 27 + 62 * f)
        const drift = (ash ? 122 : 61) * f * f
        const eddy = Math.sin(f * 5 + t * 0.72 + 6 * seed) * f
        sprite.position.set(x + drift + 28 * eddy, y - f * (ash ? 188 : 138) - seed * 7)
        sprite.rotation = f * 3.678 + phase * TAU
        sprite.setSize(size, size * 0.89)
        sprite.tint = ash ? 0x604357 : 0xf4eae0
        sprite.alpha = (ash ? 0.32 : 0.19) * (1 - 0.51 * dark) * (1 - f) * clamp(8 * f)
      }
    }
    if (stream.visible) {
      for (const { node, u, phase, speed, s, k } of jet) {
        const f = (phase + t * speed) % 1
        const shift = Math.sin(f * 13 + phase * 11)
        const water = k < 88
        const travel = 0.14 + 0.86 * f
        const y = 2.385 - 1.152 * Math.pow(travel, 0.58)
        const h = 1.99 * (1 - Math.pow(travel, 1.76)) + 0.16
        const x = 137 + (u - 0.5) * 98 * (1.04 - 0.12 * f)
        if (water) {
          node.position.set(x + 3 * shift, -63 * y - 77.66 * h)
          node.setSize(1.4 + 3.9 * s, 13 + 53 * f)
          node.rotation = 0.094 * shift + 0.06 * (u - 0.5)
          node.alpha = (0.21 + 0.38 * s) * Math.sin(f * Math.PI) * (1 - 0.71 * dark)
        } else {
          node.position.set(
            x + (u - 0.5) * 18 * f,
            -84 - (21 + 15 * s) * Math.sin(f * Math.PI) + shift * 6,
          )
          node.setSize(13 + 28 * f, 11 + 24 * f)
          node.alpha = (0.31 + 0.15 * s) * (1 - f) * (1 - 0.57 * dark)
        }
      }
    }
  }
}
