import * as T from 'three'

// A shallow, half-resolution view from the other side of the wet asphalt.
// Only solid shop batches participate, never the floor or the protected
// exhibit. Reproject through its actual camera, including vertical lens shift.
const surfaceY = 0.016
const layer = 4

export class RoadReflection {
  constructor(shops) {
    this.camera = new T.PerspectiveCamera()
    this.target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: true })
    this.target.texture.name = '積水 · 街鋪倒影'
    this.uniforms = {
      shopMirror: { value: this.target.texture },
      mirrorVP: { value: new T.Matrix4() },
      streetField: shops.uniforms.streetField,
      puddleClock: shops.uniforms.shopClock,
    }
    this.reflectors = shops.batches.filter(
      ({ mesh }) => !mesh.material.transparent && mesh.geometry.type !== 'TorusGeometry',
    )
    for (const { mesh } of this.reflectors) mesh.layers.enable(layer)
    this.last = new T.Matrix4()
    this.lastDay = -1
  }
  resize(w, h) {
    const scale = Math.min(0.45, 640 / w, 486 / h)
    this.target.setSize(Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale)))
    this.lastDay = -1
  }
  render(renderer, city, eye, day) {
    // Only the still architecture is reflected. Rain and steam animate
    // independently, and the water distortion is evaluated every frame.
    eye.updateMatrixWorld()
    if (this.last.equals(eye.matrixWorld) && this.lastDay === day) return
    const cam = this.camera
    cam.copy(eye, false)
    cam.layers.set(layer)
    cam.position.y = surfaceY * 2 - eye.position.y
    cam.rotation.x = -eye.rotation.x
    cam.projectionMatrix.elements[9] *= -1
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    cam.updateMatrixWorld()
    this.uniforms.mirrorVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    const prev = renderer.getRenderTarget()
    renderer.setRenderTarget(this.target)
    try {
      // Ripples conceal the fine geometry, reuse distant meshes just for this pass.
      for (const batch of this.reflectors) {
        batch.original = batch.mesh.geometry
        batch.mesh.geometry = batch.low
      }
      renderer.clear()
      renderer.render(city, cam)
      this.last.copy(eye.matrixWorld)
      this.lastDay = day
    } finally {
      for (const batch of this.reflectors) batch.mesh.geometry = batch.original
      renderer.setRenderTarget(prev)
    }
  }
}
