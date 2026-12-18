import { sampleFlight, waypoints, flightLength } from './ContinuousFlight.js'
import * as T from 'three'
import { overCity } from '../fx/KaiTakFlyover.js'

const { sin, cos, PI } = Math
const { smoothstep: ease, lerp: mix, clamp } = T.MathUtils
// Camera and point of interest travel independently. No interpolation across edits.
const roll = (u, amount) => amount * sin(PI * 2 * u)
function orbit(theta, r, y, at, fov) {
  return { eye: [r * sin(theta), y, r * cos(theta)], at, fov }
}
const edits = [
  ['城寨全景', 'axon', 8, (u) => orbit(0.39 + 0.35 * u, 88 - 9 * u, 37 + 5 * u, [0, 5.8, 0], 34)],
  [
    '铁笼露台',
    'facade',
    6,
    (u) => ({
      eye: [-15.5 + 5 * u, 9.9 - 2.9 * u, 25.35 - 0.77 * u],
      at: [-10.2 + 3.8 * u, 9.98 - 2.89 * u, 21],
      fov: 47,
      roll: roll(u, 0.011),
      focus: 5,
      iris: 2.3,
    }),
  ],
  [
    '光明街',
    'alley',
    9,
    (u) => ({
      eye: [-0.12 + 0.25 * sin(PI * u), 1.41 - 0.17 * sin(PI * u), 21 - 9.8 * u],
      at: [0.45 - 0.95 * u, 1.71 + 0.32 * sin(PI * u), 16.2 - 9.8 * u],
      fov: 66,
      roll: roll(u, -0.014),
      focus: 4.5,
      iris: 1.5,
    }),
  ],
  [
    '衙门天井',
    'court',
    7,
    (u) => ({
      eye: [1.6 - 2.9 * u, 1.06 + 0.38 * u, 4.93 - 0.79 * u],
      at: [-0.24 + 0.35 * u, 1.57 + 0.13 * u, 0.23],
      fov: 57 - 7 * u,
      focus: 4.1,
      iris: 2.1,
    }),
  ],
  [
    '檐下孤灯',
    'court',
    5,
    (u) => ({
      eye: [-2.67 + 1.06 * u, 1.68 + 0.16 * u, 2.21 - 0.19 * u],
      at: [-1.29 + 0.73 * u, 1.86, 0.32],
      fov: 43,
      focus: mix(1.53, 2.12, ease(u, 0.36, 0.95)),
      iris: 11,
    }),
  ],
  [
    '一线天',
    'court',
    8,
    (u) => ({
      ...orbit(-0.36 + 0.92 * u, 4 - 1.35 * u, 6.65 + 17.2 * u, [0, 1, -0.94], 57),
      roll: roll(u, 0.021),
    }),
  ],
  [
    '天台 · 启德进近',
    'roof',
    11,
    (u, t) => {
      const tilt = ease(t, 2.6, 6.8),
        pan = ease(t, 6.35, 8.83)
      return {
        eye: [2.45 + 0.26 * u, 16.34 + 0.26 * u, 12.17 - 0.13 * u],
        angles: [-0.139 + 0.783 * tilt, 0.54 + 0.31 * tilt - 0.97 * pan, roll(u, 0.018)],
        fov: 50 + 19 * tilt,
        focus: mix(0.688, 14, ease(t, 3.49, 6.72)),
        iris: mix(4, 0.82, tilt),
        air: t - 2.5,
      }
    },
  ],
  [
    '楼中人家',
    'rooms',
    7,
    (u) => ({
      eye: [-11.6 + 2.9 * u, 5.1 + 1.51 * u, 15.38 + 0.92 * u],
      at: [-10.6 + 1.1 * u, 5.16 + 1.42 * u, 9.3],
      fov: 38 + 3 * u,
      cut: 28,
      focus: 6.3,
      iris: 2.3,
    }),
  ],
  [
    '城寨剖面',
    'axon',
    9,
    (u) => ({
      ...orbit(0.19 + 0.52 * u, 48 + 38 * u, 20 + 22 * u, [0, 6.37, 0], 35),
      cut: 28,
    }),
  ],
]
let end = 0
export const shots = edits.map(([name, mode, duration, path], index) => {
  const start = end
  end += duration
  return { index, name, mode, start, end, duration, path }
})
export const duration = end
export const flyby = shots.find((s) => s.mode === 'roof').start + 2.5 + overCity

export function sampleTour(time) {
  const seconds = clamp(time, 0, duration)
  const shot = shots.find((s) => seconds < s.end) ?? shots.at(-1)
  const t = seconds - shot.start,
    n = t / shot.duration
  const u = mix(n, ease(n, 0, 1), 0.45)
  return {
    ...shot,
    air: 11,
    cut: 0,
    iris: 0,
    focus: 8,
    roll: 0,
    ...shot.path(u, t),
    fade: ease(seconds, 0, 1.1) * ease(duration - seconds, 0, 1.37),
  }
}
export class TourDirector {
  constructor(engine) {
    this.e = engine
    this.eye = new T.PerspectiveCamera(50, 1, 0.02, 230)
    this.elapsed = 0
    this.active = this.playing = false
    this.duration = duration
  }
  start(continuous = false) {
    if (this.active) return
    this.continuous = continuous
    this.duration = continuous ? flightLength : duration
    this.shots = continuous ? waypoints : shots
    const e = this.e
    this.saved = {
      mode: e.mode,
      focus: e.focus,
      cut: e.slicer.value,
      goal: e.slicer.goal,
      day: e.dayGoal,
      age: e.flyover.age,
      sound: e.flyover.sound.enabled,
      controls: e.controls.enabled,
      street: e.street.active,
      lens: e.lens.active,
    }
    e.controls.enabled = e.street.active = e.lens.active = e.flyover.sound.enabled = false
    e.flyover.sound.update(0, 0)
    e.street.keys.clear()
    e.fx.transition = null
    e.fx.film.uniforms.dissolve.value = 0
    this.active = this.playing = true
    e.last = performance.now()
    this.seek(0)
    this.onChange?.('start')
  }
  seek(seconds) {
    if (!this.active) return
    this.elapsed = clamp(seconds, 0, this.duration)
    const e = this.e,
      lens = this.eye
    const s = this.continuous ? sampleFlight(this.elapsed) : sampleTour(this.elapsed)
    const changed = s.index !== this.current?.index
    this.current = s
    const aspect = e.container.clientWidth / Math.max(1, e.container.clientHeight)
    lens.aspect = aspect
    lens.near =
      s.near ?? (s.mode === 'axon' ? 0.48 : s.mode === 'court' && s.eye[1] > 5 ? 0.08 : 0.021)
    const wide = s.mode === 'axon'
    const tracking = s.tracking ?? (s.mode === 'roof' ? ease(s.air, 1.5, 4.25) : 0)
    const fit = s.continuous
      ? clamp(s.fit / aspect, 1, 1.57 + 0.49 * tracking + Math.max(0, s.fit - 1.12) * 5.8)
      : clamp((wide ? 1.62 : 1.16) / aspect, 1, wide ? 4.5 : 1.57 + 0.49 * tracking)
    lens.fov = (360 / PI) * Math.atan(Math.tan((s.fov * PI) / 360) * fit)
    lens.position.fromArray(s.eye)
    if (s.angles) {
      // Preserve the swept wing tips on narrow phone screens.
      const [pitch, yaw, bank] = s.angles
      const lead = ease(0.95 - aspect, 0, 0.48) * tracking
      lens.rotation.set(pitch + 0.035 * lead, yaw + 0.123 * lead, bank, 'YXZ')
    } else {
      lens.lookAt(...s.at)
      lens.rotateZ(s.roll)
    }
    lens.updateProjectionMatrix()
    e.mode = s.mode
    e.focus = 0
    e.slicer.set(s.cut)
    e.slicer.update(1, true)
    if (changed || (s.continuous && s.mode !== this.lastMode)) e.atmosphere(0)
    this.lastMode = s.mode
    if (s.continuous) e.fx.flightLight(s.alley)
    e.rainTime.value = this.elapsed
    e.flyover.age = Math.min(11, s.air)
    e.flyover.update(0, 0, e.reduced)
    e.draw()
    this.onTime?.(this.elapsed, s)
  }
  pause(paused = this.playing) {
    if (!this.active) return
    this.playing = !paused
    this.onChange?.(paused ? 'pause' : 'play')
  }
  advance(delta) {
    if (!this.playing) {
      if (this.e.dirty) this.seek(this.elapsed)
      return
    }
    const next = this.elapsed + Math.max(0, Math.min(0.16, delta))
    if (next >= this.duration) this.stop()
    else this.seek(next)
  }
  stop() {
    if (!this.active) return
    const e = this.e,
      b = this.saved
    this.active = this.playing = false
    this.current = null
    e.mode = b.mode
    e.focus = b.focus
    e.street.active = b.street
    e.lens.active = b.lens
    e.controls.enabled = b.controls
    e.flyover.sound.enabled = b.sound
    e.flyover.age = b.age
    e.flyover.update(0, b.day, e.reduced)
    e.slicer.set(b.cut)
    e.slicer.update(1, true)
    e.slicer.set(b.goal)
    e.atmosphere(b.day)
    e.draw()
    this.onChange?.('end')
  }
}
