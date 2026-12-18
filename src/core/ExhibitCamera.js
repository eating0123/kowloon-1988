import * as T from 'three'

// OrbitControls stores close-up presets at their original short radii. An
// orthographic lens can move along its viewing axis without changing framing.
// Keep the entire 52 x 52 plinth and its towers in front of the near plane,
// even at the limits of a pan. The pedestrian lens is never moved.
const clearance = 42
export class ExhibitCamera extends T.OrthographicCamera {
  constructor() {
    super()
    this.forward = new T.Vector3()
    this.retreat = 0
  }
  frame(orbit, margin = clearance) {
    this.copy(orbit, false)
    orbit.getWorldDirection(this.forward)
    const originDepth = -this.forward.dot(orbit.position)
    this.retreat = Math.max(0, margin + orbit.near - originDepth)
    this.position.addScaledVector(this.forward, -this.retreat)
    this.updateMatrixWorld()
    return this
  }
}
