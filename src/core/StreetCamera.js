import * as T from 'three'
import { market } from '../city/ArcadeFootprint.js'
import { clamp } from '../city/plan.js'

// A constrained pedestrian path keeps the eye below the cable trays and
// prevents a wheel gesture from moving through a door or through the floor.
export class StreetCamera {
  constructor(canvas) {
    this.camera = new T.PerspectiveCamera(68, 1, 0.014, 65)
    this.active = false
    this.keys = new Set()
    this.arm = 0
    this.reset()
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.active) return
        e.preventDefault()
        this.move(
          -0.0048 *
            e.deltaY *
            (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1),
        )
      },
      { passive: false },
    )
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return
      canvas.setPointerCapture(e.pointerId)
      this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY }
    })
    canvas.addEventListener('pointermove', (e) => {
      if (!this.active || this.pointer?.id !== e.pointerId) return
      const p = this.pointer
      this.yaw = clamp(this.yaw - (e.clientX - p.x) * 0.0034, -2.14, 2.14)
      this.pitch = clamp(this.pitch - (e.clientY - p.y) * 0.0028, -0.62, 0.65)
      p.x = e.clientX
      p.y = e.clientY
    })
    canvas.addEventListener('lostpointercapture', () => (this.pointer = null))
    window.addEventListener('keydown', (e) => {
      if (
        this.active &&
        !e.metaKey &&
        !e.ctrlKey &&
        !document.querySelector('dialog[open]') &&
        ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown'].includes(e.code) &&
        (e.target.type !== 'range' || e.code.startsWith('Key'))
      ) {
        this.keys.add(e.code)
        e.preventDefault()
      }
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => this.keys.clear())
  }
  reset(arm = 0) {
    this.tracking = false
    this.arm = arm
    this.yaw = arm ? 0.044 : -0.06
    this.pitch = T.MathUtils.degToRad(8)
    this.side = this.shift = 0
    this.pointer = null
    this.distance = this.target = 21.34
    this.keys.clear()
    this.update(1, true)
  }
  enter(instant = false) {
    this.reset()
    this.travel = instant ? 1 : 0
    this.tracking = true
    this.update(0, instant)
  }
  resize(aspect) {
    this.camera.aspect = aspect
    this.camera.fov = aspect < 0.88 ? 88 : 72
    // A modest lens shift keeps the gutter and the canopy in the same frame.
    this.camera.setViewOffset(aspect * 1000, 1000, 0, aspect < 0.88 ? 50 : 91, aspect * 1000, 1000)
    this.camera.updateProjectionMatrix()
  }
  move(d) {
    this.target = clamp(this.target - d, 5.91, 21.42)
  }
  update(dt, reduced) {
    if (this.tracking) {
      this.travel = Math.min(1, this.travel + dt / 1.92)
      const t = T.MathUtils.smootherstep(this.travel, 0, 1)
      this.target = this.distance = 21.34 - 2.34 * t
      this.pitch = T.MathUtils.degToRad(3 + 5 * t)
      this.yaw = -0.06 + 0.14 * t
      this.tracking = this.travel < 1
    }
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.move(dt * 1.65)
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.move(-dt * 1.65)
    this.distance = reduced ? this.target : T.MathUtils.damp(this.distance, this.target, 10, dt)
    this.side = clamp(
      this.side + dt * 0.94 * (Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'))),
      -0.57,
      0.57,
    )
    this.shift = reduced ? this.side : T.MathUtils.damp(this.shift, this.side, 11, dt)
    const a = (this.arm * Math.PI) / 2
    this.camera.position
      .set(this.shift, market.eye, this.distance)
      .applyAxisAngle(new T.Vector3(0, 1, 0), a)
    this.camera.rotation.set(this.pitch, a + this.yaw, 0, 'YXZ')
    this.onMove?.(this.target)
  }
}
