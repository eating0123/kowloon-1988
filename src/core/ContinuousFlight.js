import { MathUtils } from 'three'
import { overCity } from '../fx/KaiTakFlyover.js'

// Times are editorial marks only. One C2-continuous rail carries translation,
// unwrapped Euler angles, field of view and focus through every mark.
export const flightLength = 108,
  passage = 82
const labels = [
  [0, '城寨全景'],
  [14, '沿墙下降'],
  [30, '光明街'],
  [45, '衙门天井'],
  [55, '穿出天井'],
  [68, '天台晾衣'],
  [78, '启德进近'],
  [88, '回望城寨'],
]
export const waypoints = labels.map(([start, name], index) => ({
  index,
  name,
  start,
  end: labels[index + 1]?.[0] ?? flightLength,
}))

// seconds, eye xyz, pitch / yaw / bank in degrees, vertical field of view.
const rail = [
  [0, -54, 45, 77, -22, -35, 0, 35],
  [5, -45, 38, 67, -22, -33, 0.6, 36],
  [10, -29, 26, 49, -23, -32, 1.25, 39],
  [14, -18, 18.1, 35, -26, -31, 1.1, 45],
  [18, -12, 11.9, 27.1, -26, -38, -0.8, 51],
  [21, -8, 8.1, 25.06, -22, -46, -1.75, 56],
  [24, -4.21, 4.8, 24.41, -18, -41, -0.64, 59],
  [27, -1.02, 2.33, 24.09, -7, -14, 1.45, 63],
  [30, 0.035, 1.44, 22.24, 3, 1, 0.52, 66],
  [34, 0.14, 1.27, 18.42, 5, 6, -0.43, 67],
  [38, -0.12, 1.41, 14.12, 7, -4, 0.76, 66],
  [42, -0.07, 1.32, 9.46, 3, -2, 0.2, 65],
  [45, 0.1, 1.21, 6.22, 3.5, 1.5, -0.97, 62],
  [48, 0.44, 1.27, 4.08, 6, 6.7, -0.4, 57],
  [51, -0.17, 1.51, 3.24, 5, -3.5, 0.75, 53],
  [54, -1.43, 2.17, 3.1, -6, -21, 0.64, 54],
  [57, -1.85, 4.62, 3.39, -35, -25, -1, 58],
  [60, -0.93, 9.24, 3.82, -58, -11, -1.6, 62],
  [63, 0.56, 14.75, 4.67, -65, 4, -0.25, 66],
  [66, 1.72, 18.61, 6.92, -55, 11, 1.15, 64],
  [69, 2.36, 19.64, 10.08, -38, 13, 0.57, 61],
  [71, 2.51, 19.02, 11.62, -38, 14, -0.5, 59],
  [73, 2.57, 17.59, 12.065, -45, 22, -1.12, 58],
  [75, 2.58, 16.6, 12.125, -24, 31, -0.48, 55],
  [76.5, 2.55, 16.4, 12.115, -8.5, 34, 0.16, 54],
  [78, 2.57, 16.43, 12.102, -2, 39, 0.43, 57],
  [80, 2.62, 16.57, 12.1, 22, 51, 0.75, 66],
  [81.6, 2.69, 16.68, 12.09, 37, 29, -0.2, 71],
  [83, 2.72, 16.9, 12.14, 30, -3, -1.4, 72],
  [85, 2.43, 17.62, 12.77, 13, -31, -1.83, 68],
  [88, 0.08, 19.9, 16.25, -7, -42, -0.88, 61],
  [92, -7.56, 23.16, 24.77, -20, -37, 0.88, 55],
  [97, -23.5, 29.7, 39, -24, -34, 1.54, 48],
  [102, -46.5, 39.7, 57.65, -23, -39, 0.56, 41],
  [106, -61, 46, 67, -23, -42, 0.11, 36],
  [108, -64, 47, 68.5, -23, -43, 0, 35],
]

// Solve the non-uniform cubic spline once. Clamped endpoint velocities keep
// the establishing and closing frames steady without braking at each key.
function spline(keys, column) {
  const n = keys.length,
    b = [],
    c = [],
    d = []
  for (let i = 0; i < n; i++) {
    const v = keys[i][column],
      left = keys[i - 1],
      right = keys[i + 1]
    const h = left ? keys[i][0] - left[0] : 0,
      k = right ? right[0] - keys[i][0] : 0
    b[i] = 2 * (h + k)
    c[i] = k
    d[i] = 6 * ((right ? (right[column] - v) / k : 0) - (left ? (v - left[column]) / h : 0))
    if (i) {
      const w = h / b[i - 1]
      b[i] -= w * c[i - 1]
      d[i] -= w * d[i - 1]
    }
  }
  for (let i = n - 1; i >= 0; i--) d[i] = (d[i] - c[i] * (d[i + 1] ?? 0)) / b[i]
  return (i, t) => {
    const h = keys[i + 1][0] - keys[i][0],
      v = (t - keys[i][0]) / h,
      u = 1 - v
    return (
      u * keys[i][column] +
      v * keys[i + 1][column] +
      (((u * u * u - u) * d[i] + (v * v * v - v) * d[i + 1]) * h * h) / 6
    )
  }
}
const sample = rail[0].slice(1).map((_, i) => spline(rail, i + 1))
const { smootherstep: smooth, degToRad: rad, lerp, clamp } = MathUtils
export function sampleFlight(seconds) {
  const t = clamp(seconds, 0, flightLength)
  const i = Math.min(
    rail.length - 2,
    rail.findLastIndex((row) => row[0] <= t),
  )
  const [x, y, z, tilt, pan, bank, fov] = sample.map((f) => f(i, t))
  const zone = waypoints.find((m) => t < m.end) ?? waypoints.at(-1)
  const gate = (a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d))
  const alley = gate(28, 32, 41, 47),
    fabric = gate(72.25, 75.24, 77.7, 80.05)
  const mode =
    t < 12 || t >= 100
      ? 'axon'
      : t < 29
        ? 'facade'
        : t < 45
          ? 'alley'
          : t < 64
            ? 'court'
            : t < 87
              ? 'roof'
              : 'facade'
  const focus = lerp(Math.max(3.1, Math.hypot(x, y - 1.72, z - 0.15)), 4.2, gate(12, 20, 42, 47))
  return {
    ...zone,
    continuous: true,
    mode,
    eye: [x, y, z],
    angles: [rad(tilt), rad(pan), rad(bank)],
    fov,
    cut: 0,
    air: t - passage + overCity,
    alley,
    cloud: gate(56, 68, 86, 99),
    fit: 1.12 + 0.5 * (1 - gate(7, 21, 92, 103)),
    tracking: gate(78, 81, 84, 89),
    near: lerp(0.029, 0.53, 1 - gate(1, 16, 89, 105)),
    focus: 1 / lerp(1 / focus, 1 / Math.hypot(x - 2.112, y - 16.34, z - 11.566), fabric),
    iris: 1.3 * gate(13, 20, 55, 62) + 3.1 * fabric ** 2,
    fade: smooth(t, 0, 1.26) * smooth(flightLength - t, 0, 1.86),
  }
}
