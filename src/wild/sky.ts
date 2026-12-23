import * as T from 'three'
import { impact } from './spillway'
import { lakeMesh, lakeVertex, lakeFragment, wake } from './lake'
import type { Daylight } from './air'
import type { Surfaces } from './terrain'
import { range as R } from '../../shared/config'
export function water(scene: T.Scene, sky: Daylight, maps: Surfaces) {
  const rt = new T.WebGLRenderTarget(640, 384, { minFilter: T.LinearFilter, magFilter: T.LinearFilter })
  const mirror = new T.PerspectiveCamera(),
    proj = new T.Matrix4()
  const time = { value: 0 },
    trail = wake()
  const sea = new T.Mesh(
    lakeMesh(),
    new T.ShaderMaterial({
      defines: maps.region === 'Ocean' ? { FLEET: 1 } : {},
      uniforms: {
        anchors: { value: maps.anchors },
        time,
        impact: { value: impact },
        thermal: { value: maps.region === 'Volcano' ? 1 : 0 },
        shore: { value: maps.sand },
        breeze: maps.wind,
        wetness: maps.wetness,
        wakes: { value: trail.wakes },
        swimmer: { value: trail.swimmer },
        heading: { value: trail.heading },
        spectrum: { value: maps.swell },
        seaWind: { value: maps.region === 'Ocean' ? 1.46 : maps.region === 'Swamp' ? 0.57 : 1 },
        reflectMap: { value: rt.texture },
        proj: { value: proj },
        solar: { value: sky.vector },
        night: sky.night,
        mist: sky.uniforms.horizon,
        deepColor: { value: new T.Color(maps.palette.water) },
        shallow: { value: new T.Color(maps.palette.shallow) },
        depthField: { value: maps.depth },
        weatherMap: { value: maps.weather },
        extent: { value: R.edge * 2 },
      },
      vertexShader: lakeVertex,
      fragmentShader: lakeFragment,
    }),
  )
  sea.frustumCulled = false
  sea.renderOrder = 400
  // Test visibility after solid terrain has filled depth. Read back only a
  // completed query, never wait on the GPU or interrupt the colour pass.
  let pending: WebGLQuery | null = null,
    probing = false,
    visible = true
  sea.onBeforeRender = (r) => {
    const gl = r.getContext() as WebGL2RenderingContext
    if (pending && gl.getQueryParameter(pending, gl.QUERY_RESULT_AVAILABLE)) {
      visible = Boolean(gl.getQueryParameter(pending, gl.QUERY_RESULT))
      gl.deleteQuery(pending)
      pending = null
    }
    if (pending || gl.isContextLost()) return
    pending = gl.createQuery()
    if (!pending) return
    gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, pending)
    probing = true
  }
  sea.onAfterRender = (r) => {
    if (!probing) return
    const gl = r.getContext() as WebGL2RenderingContext
    gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE)
    probing = false
  }
  scene.add(sea)
  const reflected = new T.Vector3(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), 0)
  const clip = new T.Vector4(),
    corner = new T.Vector4()
  let last = -10
  const previous = new T.Vector3(1e6, 1e6, 1e6),
    orientation = new T.Quaternion()
  function render(
    r: T.WebGLRenderer,
    c: T.PerspectiveCamera,
    elapsed: number,
    economy: boolean,
    player: T.Vector3,
    speed: number,
  ) {
    trail.update(player, elapsed, speed)
    time.value = elapsed
    const drift = c.position.distanceToSquared(previous),
      turn = 1 - Math.abs(orientation.dot(c.quaternion))
    const changed = turn > 0.00007 || drift > 0.016
    const interval = player.y < 2 ? (speed > 0.1 || changed ? 0.061 : 0.134) : changed ? 0.139 : 0.316
    if (turn < 0.003 && drift < 6 && (!visible || elapsed - last < interval * (economy ? 1.46 : 1)))
      return
    previous.copy(c.position)
    orientation.copy(c.quaternion)
    last = elapsed
    mirror.copy(c, false)
    mirror.layers.disable(1)
    mirror.layers.enable(2)
    mirror.position.y *= -1
    c.getWorldDirection(reflected)
    reflected.y *= -1
    mirror.up.set(0, -1, 0)
    mirror.lookAt(reflected.add(mirror.position))
    mirror.updateMatrixWorld()
    // Oblique near plane at lake level keeps submerged ground out of the reflection.
    plane.set(new T.Vector3(0, 1, 0), 0).applyMatrix4(mirror.matrixWorldInverse)
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    const mat = mirror.projectionMatrix.elements
    corner.set(
      (Math.sign(clip.x) + mat[8]) / mat[0],
      (Math.sign(clip.y) + mat[9]) / mat[5],
      -1,
      (1 + mat[10]) / mat[14],
    )
    clip.multiplyScalar(2 / clip.dot(corner))
    mat[2] = clip.x
    mat[6] = clip.y
    mat[10] = clip.z + 1
    mat[14] = clip.w
    proj.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    sea.visible = false
    const shadows = r.shadowMap.autoUpdate
    r.shadowMap.autoUpdate = false
    r.setRenderTarget(rt)
    r.render(scene, mirror)
    r.setRenderTarget(null)
    r.shadowMap.autoUpdate = shadows
    sea.visible = true
  }
  return render
}
