import * as T from 'three'
import { companion } from '../src/wild/animal'
import { canvas, gradient, glow } from '../src/paint'
import { seedRandom } from '../shared/genes'

function backdrop() {
  const c = canvas(1536)
  c.scale(3, 3)
  c.fillStyle = gradient(c, 490, 38, 120, 478, '#f6b875', '#448782', '#163c49', '#0a1c2a')
  c.fillRect(0, 0, 512, 512)
  glow(c, 80, 16, 452, 451, '#44ac9f91')
  const rand = seedRandom(782)
  for (let i = 0; i < 47; i++) {
    const x = rand() * 575 - 35,
      y = rand() * 512,
      h = rand() * 612 + 280,
      w = 0.071 * h
    c.save()
    c.translate(x, y)
    c.filter = 'blur(23px)'
    c.fillStyle = i % 2 ? '#1c3b4a44' : '#0b222d44'
    for (let b = 0; b < 8; b++) {
      c.beginPath()
      const width = (b * 0.37 + 0.66) * w
      c.moveTo(0, h * b * 0.12)
      c.lineTo(-width, h * b * 0.12 + 0.34 * h)
      c.lineTo(0, h * b * 0.12 + 0.28 * h)
      c.lineTo(width, h * b * 0.12 + 0.34 * h)
      c.closePath()
      c.fill()
    }
    c.restore()
  }
  glow(c, 502, 67, 318, 288, '#ffdb853e')
  // Keep the fox silhouette legible even through a round home-screen mask.
  const gold = gradient(c, 160, 70, 445, 370, '#fffad1', '#eaca87', '#fff9c7', '#cc8b46')
  for (let j = 0; j < 3; j++) {
    c.beginPath()
    c.arc(256, 261, 197 + j * 7, 0, Math.PI * 2)
    c.strokeStyle = gold
    c.globalAlpha = j === 1 ? 0.8 : 0.56
    c.lineWidth = j === 1 ? 2.6 : 1.19
    c.stroke()
  }
  c.globalAlpha = 0.79
  for (let i = 0; i < 84; i++) {
    const a = (i * Math.PI) / 42
    const base = 212
    const r = i % 7 === 0 ? 246 : i % 2 === 1 ? 219 : 226
    c.beginPath()
    c.moveTo(256 + base * Math.cos(a), 261 + base * Math.sin(a))
    c.lineTo(256 + r * Math.cos(a), 261 + r * Math.sin(a))
    c.lineWidth = i % 7 === 0 ? 1.91 : 1.13
    c.stroke()
  }
  c.globalAlpha = 1
  c.save()
  c.translate(162, 169)
  glow(c, 0, 0, 103, 103, '#ffdf8c6f')
  c.beginPath()
  c.scale(0.69, 1)
  c.moveTo(0, -42)
  for (let i = 0; i < 4; i++) {
    c.bezierCurveTo(2, -11, 6, -4, 42, 0)
    c.rotate(Math.PI / 2)
  }
  c.fillStyle = '#fff4bf'
  c.fill()
  c.restore()
  for (let i = 0; i < 58; i++) {
    const x = rand() * 512,
      y = rand() * 512
    const size = rand() ** 3 * 19 + 2
    glow(c, x, y, size, size, '#ffde9044')
    glow(c, x, y, size * 0.53, size * 0.53, '#fff6d084')
  }
  const texture = new T.CanvasTexture(c.canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

// A separate studio camera on the same rig as the wilderness. Render large
// enough for individual guard hairs to survive the icon downsample.
export async function portrait(size: number) {
  const r = new T.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  })
  r.setSize(size, size)
  r.shadowMap.enabled = true
  r.shadowMap.type = T.PCFShadowMap
  r.toneMapping = T.ACESFilmicToneMapping
  r.toneMappingExposure = 1.08
  const scene = new T.Scene(),
    c = new T.PerspectiveCamera(21, 1, 0.04, 10)
  scene.background = backdrop()
  const loader = new T.TextureLoader()
  const [brocade, brocadeNR] = await Promise.all(
    ['brocade', 'brocade-nr'].map(async (name) => {
      const texture = await loader.loadAsync('/wild/' + name + '.webp')
      texture.wrapS = texture.wrapT = T.RepeatWrapping
      texture.anisotropy = 4
      return texture
    }),
  )
  brocade.colorSpace = T.SRGBColorSpace
  const pet = companion(undefined, { brocade, brocadeNR, wetness: { value: 0 } })
  scene.add(pet.fox)
  const lights = [
    new T.DirectionalLight(0xffeed1, 3.87),
    new T.DirectionalLight(0xffc375, 4.67),
    new T.DirectionalLight(0x72c7ff, 2.05),
  ]
  lights[0].position.set(0.88, 1.89, -1.18)
  lights[1].position.set(-1.27, 2.11, 1.21)
  lights[2].position.set(1.37, 1.11, 0.67)
  for (const light of lights) {
    light.target.position.set(0, 0.98, -0.6)
    scene.add(light, light.target)
  }
  const key = lights[0]
  key.castShadow = true
  Object.assign(key.shadow.camera, {
    left: -0.79,
    right: 0.79,
    top: 0.79,
    bottom: -0.79,
    near: 0.05,
    far: 6,
  })
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.normalBias = 0.0012
  key.shadow.bias = -0.000043
  key.shadow.radius = 4.72
  key.shadow.camera.updateProjectionMatrix()
  scene.add(new T.HemisphereLight(0xfffbf2, 0xa66a57, 1.63))
  pet.solar.value.copy(lights[1].position).normalize()
  pet.fox.position.y = 0
  pet.animate(0.06, 0, 0)
  pet.tail.visible = false
  function expose(turn: number, tilt: number, distance: number, center: number) {
    pet.head.rotation.y = turn
    pet.head.rotation.z = tilt
    pet.head.rotation.x = 0.179
    const q = new T.Vector3(-0.104 * turn, center, -0.572)
    c.position.copy(q).add(new T.Vector3(distance * 0.23, 0.144, -distance))
    c.lookAt(q)
    r.render(scene, c)
    return r.domElement.toDataURL('image/png')
  }
  return { expose }
}
