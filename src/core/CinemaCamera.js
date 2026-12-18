import * as T from 'three'
import { clamp } from '../city/plan.js'

const mix = T.MathUtils.lerp,
  rad = T.MathUtils.degToRad

// Fixed viewpoints inside the building envelope. The eye follows a short
// dolly track on arrival. Dragging changes the gaze, never the eye's clearance.
export class CinemaCamera {
  constructor(canvas, interrupt) {
    this.camera = new T.PerspectiveCamera(69, 1, 0.035, 195)
    this.renderEye = new T.PerspectiveCamera()
    this.pointers = new Map()
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return
      interrupt()
      this.pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
      canvas.setPointerCapture(e.pointerId)
    })
    canvas.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId)
      if (!p || !this.active) return
      const other = [...this.pointers.values()].find((q) => q !== p)
      if (other) {
        const d = p.distanceTo(other)
        p.set(e.clientX, e.clientY)
        this.zoom((d - p.distanceTo(other)) * 0.007)
      } else {
        this.camera.rotation.y -= (e.clientX - p.x) * 0.004
        this.camera.rotation.x = clamp(
          this.camera.rotation.x - (e.clientY - p.y) * 0.0035,
          -1.567,
          1.567,
        )
        p.set(e.clientX, e.clientY)
      }
    })
    canvas.addEventListener('lostpointercapture', (e) => this.pointers.delete(e.pointerId))
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.active) return
        e.preventDefault()
        interrupt()
        this.zoom(e.deltaY * (e.deltaMode ? 0.016 : 0.0014))
      },
      { passive: false },
    )
  }
  zoom(delta) {
    this.camera.zoom = clamp(this.camera.zoom * Math.exp(-delta), 0.8, 3.1)
    this.camera.updateProjectionMatrix()
  }
  resize(aspect) {
    this.camera.aspect = aspect
    this.camera.fov = this.mode === 'roof' ? (aspect < 0.85 ? 112 : 74) : aspect < 0.85 ? 91 : 63
    this.camera.updateProjectionMatrix()
  }
  start(mode, instant) {
    this.pointers.clear()
    this.mode = mode
    this.active = mode === 'court' || mode === 'roof'
    this.moving = this.active
    if (!this.active) return
    this.camera.zoom = 1
    this.camera.rotation.order = 'YXZ'
    this.resize(this.camera.aspect)
    this.elapsed = 0
    this.update(instant ? 3 : 0)
  }
  update(dt) {
    if (!this.moving) return
    const roof = this.mode === 'roof',
      c = this.camera
    this.elapsed += dt
    const t = T.MathUtils.smootherstep(this.elapsed, 0, roof ? 1.32 : 2.36)
    if (roof) {
      c.position.set(2.61, mix(16.25, 16.44, t), 12.12)
      c.rotation.set(rad(mix(9, 34, t)), rad(mix(57, 41, t)), 0, 'YXZ')
    } else {
      c.position.set(mix(1.96, 0.59, t), mix(22.4, 10.84, t), mix(6.28, 4.27, t))
      c.lookAt(0, mix(0.5, 1.45, t), mix(-0.82, -0.72, t))
    }
    if (t >= 1) this.moving = false
  }
}
