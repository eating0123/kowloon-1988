import * as T from 'three'
import { canvasMap, Sheets } from '../core/Batch.js'
import { Joinery, finish as M } from '../materials/YamenFinish.js'
import { random } from './plan.js'

const pi = Math.PI,
  { sin, cos } = Math
const wood = '#593627',
  red = '#79362a',
  dark = '#39261d',
  brass = '#ae8549',
  stone = '#888578',
  jade = '#3b5450'
const pick = (r, a) => a[Math.floor(r() * a.length)]
const wallStone = ['#65706d', '#62655e', '#596361', '#6c7371', '#646a64', '#747976']
const slate = ['#465557', '#53635f', '#445152', '#515d60', '#586261', '#535550']
function footing(a, r) {
  a.box(0, 0.063, 0, 9.97, 0.14, 9.97, '#384641')
  a.box(0, 0.232, -1.67, 8.76, 0.19, 5.14, '#464943')
  for (let i = 0; i < 11; i++)
    for (let j = 0; j < 6; j++)
      a.box((i - 5) * 0.792, 0.35, 0.452 - 0.85 * j, 0.786, 0.06, 0.842, pick(r, wallStone))
  for (const side of [-1, 1]) {
    a.box(side * 3.095, 0.267, 0.93, 2.53, 0.228, 0.294, '#58584f')
    a.box(side * 3.095, 0.374, 0.93, 2.55, 0.042, 0.32, stone)
  }
  for (let j = 0; j < 3; j++) {
    const z = 1.565 - 0.265 * j,
      y = 0.187 + j * 0.077
    for (let k = -2; k <= 2; k++) {
      const x = k * 0.72,
        c = pick(r, ['#817d71', '#7a786d', '#868273'])
      a.box(x, y, z, 0.714, 0.077, 0.31, c)
      a.box(x, y + 0.029, z + 0.147, 0.713, 0.023, 0.041, '#9a9484')
    }
    for (const s of [-1, 1]) a.box(s * 1.865, y + 0.024, z, 0.137, 0.128, 0.269, '#716d61')
  }
  for (const s of [-1, 1]) {
    a.box(s * 1.864, 0.319, 1.3, 0.168, 0.069, 0.892, stone, 0, 0.287)
    a.box(s * 3.99, 1.53, -1.86, 0.25, 2.32, 4.71, '#595e59', 1)
    for (let i = 0; i < 12; i++)
      a.box(s * 3.99, 2.69 + 0.079 * i, -1.86, 0.25, 0.084, 4.59 - i * 0.363, pick(r, wallStone), 1)
    a.box(s * 2.59, 1.448, -0.547, 2.74, 2.148, 0.231, '#44463e', 1)
    for (let i = 0; i < 19; i++) {
      const y = 0.431 + i * 0.1115
      for (let j = 0; j < 9; j++) {
        const left = Math.max(1.22, 1.22 + 0.36 * (j - (i % 2) * 0.5))
        const right = Math.min(3.95, 1.22 + 0.36 * (j + 1 - (i % 2) * 0.5))
        if (right - left < 0.01) continue
        a.box(
          s * (left + right) * 0.5,
          y,
          -0.425 + r() * 0.006,
          right - left - 0.009,
          0.104,
          0.069,
          pick(r, wallStone),
          1,
        )
      }
    }
    for (let j = 0; j < 5; j++)
      a.box(s * (1.47 + 0.544 * j), 0.485, -0.351, 0.539, 0.218, 0.18, '#62645c')
  }
  a.box(0, 1.54, -3.98, 8.09, 2.32, 0.17, dark, 3)
}

// Inclined rows of concave pans and overlapping convex covers. Each course
// has its own lip, irregular colour and drip edge, with round end caps below.
function roof(a, r) {
  const ridge = -1.816,
    run = 2.793,
    span = 8.548,
    pitch = span / 53
  const height = (t) => 3.667 - 1.357 * t + 0.314 * t * t
  const material = new Map()
  function course(cover, row) {
    const k = (cover ? 16 : 0) + row
    if (material.has(k)) return material.get(k)
    const t = row / 14,
      g = new T.PlaneGeometry(1, 1, cover ? 8 : 6, 3)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i),
        v = 0.5 - p.getY(i),
        f = t + v / 14
      const x = cover ? 0.0515 * sin(pi * u) : u * pitch * 1.02
      const rise = cover ? 0.036 + 0.053 * cos(pi * u) : 0.025 * u * u * 4
      const z = (run * v) / 14 + 0.017 * v
      p.setXYZ(i, x, height(f) - height(t) + rise + 0.024 * v - (v === 1 ? 0.012 : 0), z)
    }
    g.computeVertexNormals()
    material.set(k, g)
    return g
  }
  const end = new T.CylinderGeometry(0.057, 0.058, 0.045, 16),
    lip = new T.TorusGeometry(0.047, 0.006, 4, 16)
  for (const s of [-1, 1]) {
    const yaw = s > 0 ? 0 : pi
    for (let j = 0; j < 14; j++) {
      const t = j / 14,
        y = height(t),
        z = ridge + s * run * t
      const next = height(t + 1 / 14)
      a.box(
        0,
        (y + next) * 0.5 - 0.062,
        z + (s * run) / 28,
        8.641,
        0.101,
        0.232,
        '#323f40',
        M.ceramic,
        s * Math.atan2(y - next, run / 14),
      )
      for (let i = 0; i < 54; i++) {
        const x = -span * 0.5 + i * pitch
        a.sculpt(course(true, j), x, y + r() * 0.007, z, pick(r, slate), M.ceramic, 0, yaw)
        if (i < 53)
          a.sculpt(course(false, j), x + pitch / 2, y, z, pick(r, slate), M.ceramic, 0, yaw)
        if (j === 13) {
          a.sculpt(end, x, 2.68, ridge + s * (run + 0.011), '#364441', M.ceramic, pi / 2)
          a.sculpt(lip, x, 2.68, ridge + s * (run + 0.036), '#788079', M.ceramic)
          a.ball(x, 2.68, ridge + s * (run + 0.033), 0.039, 0.039, 0.021, '#687570', M.ceramic)
        }
      }
    }
    a.box(0, 2.55, ridge + s * (run - 0.028), 8.75, 0.116, 0.145, '#3b2e26', 3)
    a.box(0, 2.485, ridge + s * (run - 0.028), 8.79, 0.026, 0.152, '#735137', 3)
    for (let i = -21; i <= 21; i++) {
      a.box(i * 0.197, 2.577, ridge + s * (run - 0.32), 0.09, 0.133, 0.86, wood, 3, s * 0.264)
      a.box(i * 0.197, 2.476, ridge + s * (run + 0.086), 0.078, 0.085, 0.061, jade, 3, s * 0.264)
    }
    const x = s * 4.361
    for (let j = 0; j < 20; j++) {
      const t = j / 20,
        h = height(t) + 0.122
      for (const d of [-1, 1]) {
        const from = [x, h, ridge + d * t * run],
          to = [x, height(t + 0.05) + 0.122, ridge + d * (t + 0.05) * run]
        a.rod(from, to, 0.176, '#59605b', M.rock)
        a.rod([x, h + 0.096, from[2]], [x, to[1] + 0.096, to[2]], 0.106, '#333f40', M.ceramic)
      }
    }
    for (const d of [-1, 1])
      a.wire(
        [
          [x, 2.851, ridge + d * 2.54],
          [x, 2.84, ridge + d * 2.764],
          [x, 2.889, ridge + d * 2.84],
        ],
        0.092,
        jade,
        2,
      )
    for (let j = 0; j < 7; j++) {
      const t = j / 6
      a.box(
        s * (4.136 + 0.041 * j),
        3.839 + t * t * 0.273,
        ridge,
        0.114,
        0.229 - 0.014 * j,
        0.281 - 0.019 * j,
        jade,
        2,
      )
    }
  }
  a.box(0, 3.762, ridge, 8.797, 0.226, 0.281, '#5a6058', 2)
  a.box(0, 3.887, ridge, 8.828, 0.079, 0.319, '#374b4b', 2)
  for (let k = -19; k <= 19; k++) {
    a.tube(k * 0.219, 3.944, ridge, 0.184, 0.226, 0.184, pick(r, slate), 2, 0, 0, pi / 2)
    a.box(k * 0.219, 3.776, ridge + 0.142, 0.194, 0.109, 0.031, k % 2 ? '#67716a' : '#70736a', 2)
  }
}

function panel(a, x, y, z, w, h, door = false) {
  a.box(x, y, z, w, h, 0.083, dark, 4)
  a.box(x, y, z + 0.046, w - 0.09, h - 0.113, 0.016, door ? '#241a14' : '#cca060', door ? 3 : 6)
  for (const s of [-1, 1]) {
    a.box(x + s * (w / 2 - 0.026), y, z + 0.082, 0.054, h, 0.114, wood, 4)
    a.box(x, y + s * (h / 2 - 0.032), z + 0.082, w, 0.069, 0.115, wood, 3)
    a.box(x + s * (w / 2 - 0.063), y, z + 0.107, 0.015, h - 0.111, 0.037, '#936744', 4)
  }
  const step = (w - 0.12) / 6
  for (let i = -2; i <= 2; i++) a.box(x + step * i, y, z + 0.086, 0.021, h - 0.12, 0.052, wood, 4)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 2; j++)
      a.box(x, y + s * (h * 0.5 - 0.183 - 0.126 * j), z + 0.091, w - 0.107, 0.021, 0.05, wood, 3)
    for (let j = -2; j <= 2; j++) {
      a.box(
        x + j * step + step / 2,
        y + s * (h / 2 - 0.123),
        z + 0.091,
        0.018,
        0.097,
        0.051,
        wood,
        4,
      )
      if (j % 2 === 0)
        a.box(x + j * step, y + s * (h / 2 - 0.243), z + 0.114, step * 0.62, 0.026, 0.031, wood, 3)
    }
    a.box(x, y + s * 0.115, z + 0.083, w - 0.091, 0.019, 0.051, '#613e2e', 3)
  }
}
function parlour(a) {
  // A real recess behind the parted pair of doors.
  a.box(0, 1.49, -3.07, 2.29, 2.196, 0.062, '#372619', 3)
  a.box(0, 0.829, -2.19, 1.72, 0.101, 0.61, '#734833', 3)
  for (const s of [-1, 1]) {
    a.box(0.64 * s, 0.61, -2.17, 0.073, 0.49, 0.49, wood, 4)
    a.tube(0.33 * s, 1.061, -2.124, 0.049, 0.365, 0.049, '#913a1f', 4)
    a.ball(0.33 * s, 1.268, -2.124, 0.027, 0.082, 0.027, '#ffb05c', 9)
    a.box(s * 1.116, 1.34, -1.57, 0.086, 1.91, 2.27, dark, 3)
    a.box(s * 1.136, 1.42, -0.249, 0.14, 2.104, 0.282, wood, 4)
    // Door hinges sit at the reveals. One leaf catches a little more light.
    a.at(s * 1.078, 0, -0.278, s * (s > 0 ? -0.305 : -0.616))
    const x = -s * 0.514
    a.box(x, 1.32, 0, 1.028, 1.849, 0.118, '#4e2b20', 4)
    panel(a, x, 1.673, 0.041, 0.92, 0.912, true)
    for (let j = -2; j <= 2; j++)
      a.box(x + j * 0.171, 0.812, 0.077, 0.168, 0.632, 0.044, j % 2 ? '#683b29' : '#5a2d21', 4)
    for (const t of [-1, 1]) {
      a.box(x + 0.449 * t, 0.815, 0.117, 0.07, 0.695, 0.074, wood, 4)
      a.box(x, 0.82 + 0.302 * t, 0.125, 0.921, 0.066, 0.081, wood, 3)
      a.box(x, 0.82 + 0.248 * t, 0.128, 0.781, 0.027, 0.037, '#885235', 3)
      a.box(x + 0.37 * t, 0.82, 0.128, 0.026, 0.49, 0.039, '#885235', 4)
    }
    a.box(x, 0.828, 0.102, 0.651, 0.404, 0.031, '#633120', 3)
    const handle = x - 0.348 * s
    a.tube(handle, 1.135, 0.19, 0.159, 0.038, 0.159, '#77532b', 5, pi / 2)
    a.tube(handle, 1.135, 0.218, 0.103, 0.04, 0.103, brass, 5, pi / 2)
    a.ball(handle, 1.132, 0.252, 0.05, 0.047, 0.067, '#e2b770', 5)
    a.sculpt(new T.TorusGeometry(0.065, 0.011, 7, 22), handle, 1.071, 0.26, '#c89955', 5, -0.16)
    for (let j = 0; j < 8; j++)
      a.ball(
        handle + 0.062 * sin((j * pi) / 4),
        1.135 + 0.062 * cos((j * pi) / 4),
        0.213,
        0.018,
        0.018,
        0.017,
        brass,
        5,
      )
    for (let j = 0; j < 3; j++)
      a.box(-s * 0.938, 0.569 + j * 0.694, 0.168, 0.156, 0.055, 0.024, '#584833', 5)
    a.at()
    for (const t of [-1, 1]) panel(a, s * 2.562 + 0.477 * t, 1.472, -0.303, 0.95, 1.123)
    for (const y of [0.847, 2.096]) {
      a.box(2.56 * s, y, -0.253, 2.09, 0.115, 0.321, '#584032', 3)
      a.box(2.56 * s, y - 0.056, -0.185, 2.14, 0.036, 0.245, '#765840', 3)
    }
    for (const t of [-1, 1])
      a.box(2.56 * s + t * 0.982, 1.477, -0.284, 0.092, 1.194, 0.175, wood, 4)
  }
  a.box(0, 0.411, -0.234, 2.25, 0.099, 0.293, stone)
}

function portico(a) {
  for (const x of [-3.854, -1.254, 1.254, 3.854]) {
    a.tube(x, 1.45, 0.464, 0.218, 2.16, 0.218, '#792f20', 4)
    for (const [h, d, ht, c] of [
      [0.429, 0.392, 0.102, stone],
      [0.503, 0.332, 0.053, '#5d6056'],
      [0.563, 0.364, 0.066, stone],
      [0.621, 0.259, 0.078, '#373b36'],
      [0.667, 0.252, 0.017, brass],
      [2.082, 0.249, 0.032, '#46271b'],
      [2.139, 0.268, 0.061, wood],
    ])
      a.tube(x, h, 0.464, d, ht, d, c, h < 0.6 ? 0 : 4)
    for (let j = 0; j < 3; j++) {
      a.box(
        x,
        2.176 + j * 0.112,
        0.446,
        0.304 + j * 0.159,
        0.113,
        0.398 + j * 0.092,
        [wood, jade, red][j],
        3,
      )
      a.box(x, 2.196 + j * 0.11, 0.648 + 0.046 * j, 0.274 + j * 0.143, 0.022, 0.022, brass, 5)
    }
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++)
        a.box(
          x + s * (0.15 + j * 0.073),
          2.154 + j * 0.046,
          0.413,
          0.157,
          0.125,
          0.182,
          '#593023',
          3,
        )
      a.wire(
        [
          [x + s * 0.091, 2.012, 0.529],
          [x + s * 0.16, 2.122, 0.529],
          [x + s * 0.373, 2.18, 0.529],
          [x + s * 0.478, 2.274, 0.529],
        ],
        0.052,
        '#69412b',
        3,
        8,
      )
    }
  }
  for (const [y, d, ht, c] of [
    [2.27, 0.213, 0.219, wood],
    [2.397, 0.276, 0.067, '#45504a'],
    [2.453, 0.304, 0.052, red],
  ])
    a.box(0, y, 0.422, 8.457, ht, d, c, 3)
  for (const s of [-1, 1]) {
    a.box(s * 2.552, 2.297, 0.537, 1.947, 0.123, 0.037, '#30433d', 3)
    for (let j = -5; j <= 5; j++)
      a.box(
        s * 2.552 + j * 0.163,
        2.295,
        0.566,
        0.062,
        0.062,
        0.016,
        j % 2 ? '#997950' : '#735738',
        5,
        0,
        0,
        0.785,
      )
  }
  a.box(0, 2.267, 0.669, 1.996, 0.505, 0.123, dark, 3)
  for (const s of [-1, 1]) {
    a.box(s * 0.969, 2.267, 0.74, 0.035, 0.477, 0.045, '#936b3b', 5)
    a.box(0, 2.267 + s * 0.231, 0.741, 1.975, 0.031, 0.048, '#986e3f', 5)
  }
}

function inscription(group, a, r) {
  const ink = canvasMap(1536, 1024, (c) => {
    c.fillStyle = '#211c16'
    c.fillRect(0, 0, 1536, 1024)
    const paint = (ch, x, y, size) => {
      c.font = '700 ' + size + 'px "Kaiti TC","STKaiti","Songti TC",serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = '#060604'
      c.fillText(ch, x + 4, y + 6)
      const pat = c.createLinearGradient(x, y - size * 0.45, x, y + size * 0.44)
      for (const [t, col] of [
        [0, '#987039'],
        [0.3, '#e2bb71'],
        [0.7, '#bb9154'],
        [1, '#73532d'],
      ])
        pat.addColorStop(t, col)
      c.fillStyle = pat
      c.fillText(ch, x, y)
    }
    c.strokeStyle = '#755733'
    c.lineWidth = 5
    c.strokeRect(16, 16, 1504, 351)
    c.lineWidth = 2
    c.strokeRect(27, 26, 1481, 329)
    ;[...'門衙龍九'].forEach((s, i) => paint(s, 244 + 347 * i, 202, 273))
    for (let i = 0; i < 2; i++) {
      c.fillStyle = '#692d20'
      c.fillRect(112 * i, 397, 109, 625)
      c.strokeStyle = '#884932'
      c.strokeRect(i * 112 + 6, 403, 95, 607)
      ;[...(i === 0 ? '國泰民安' : '風調雨順')].forEach((ch, j) =>
        paint(ch, 54 + 112 * i, 478 + 143 * j, 87),
      )
    }
    for (let i = 0; i < 59000; i++) {
      c.fillStyle = r() < 0.79 ? 'rgba(21,13,7,.23)' : 'rgba(211,185,135,.15)'
      c.fillRect(r() * 1536, r() * 1024, 0.81 + r() * 3, r() * 3)
    }
  })
  const signs = new Sheets()
  signs.add(0, 2.267, 0.737, 1.907, 0.426, 0, [0, 0.625, 1, 1])
  for (const s of [-1, 1]) {
    a.box(s * 1.136, 1.368, -0.094, 0.148, 1.486, 0.054, red, 4)
    const start = s < 0 ? 0 : 112
    signs.add(s * 1.136, 1.369, -0.065, 0.138, 1.411, 0, [
      start / 1536,
      0.007,
      (start + 109) / 1536,
      0.608,
    ])
  }
  const m = new T.MeshLambertMaterial({ map: ink, emissiveMap: ink, emissive: 0x99805b })
  signs.finish(group, m)
}

function lantern(a, x, r) {
  const y = 1.861,
    z = 0.879
  const ring = (t) =>
    0.104 + 0.116 * Math.pow(Math.max(0, sin(t * pi)), 0.614) + 0.002 * cos(t * 58 * pi)
  const surface = new T.LatheGeometry(
    Array.from({ length: 88 }, (_, i) => new T.Vector2(ring(i / 87), (i / 87 - 0.5) * 0.491)),
    40,
  )
  a.sculpt(surface, x, y, z, '#d68935', 7)
  a.tube(x, 2.32, z, 0.014, 0.401, 0.014, dark, 4)
  for (const s of [-1, 1]) {
    a.tube(x, y + s * 0.251, z, 0.252, 0.055, 0.252, wood, 3)
    a.tube(x, y + s * 0.276, z, 0.19, 0.038, 0.19, '#57391f', 5)
    a.tube(x, y + s * 0.238, z, 0.257, 0.009, 0.257, brass, 5)
  }
  for (let j = 0; j < 12; j++) {
    const u = (pi * j) / 6
    a.wire(
      Array.from({ length: 10 }, (_, i) => {
        const t = i / 9,
          d = ring(t) + 0.002
        return [x + d * cos(u), y + (t - 0.5) * 0.491, z + d * sin(u)]
      }),
      0.0036,
      '#9c572c',
      3,
      15,
    )
  }
  a.tube(x, 1.535, z, 0.027, 0.091, 0.027, brass, 5)
  a.ball(x, 1.498, z, 0.057, 0.056, 0.057, '#8e2921', 4)
  for (let i = 0; i < 19; i++) {
    const t = (i * pi * 2) / 19
    a.rod(
      [x + 0.011 * cos(t), 1.487, z + 0.011 * sin(t)],
      [x + 0.023 * cos(t) + 0.017, 1.283 + r() * 0.056, z + 0.024 * sin(t)],
      0.0053,
      i % 3 ? '#92291b' : '#bc6132',
      4,
    )
  }
}
function courtyardPlants(a, r) {
  for (const s of [-1, 1]) {
    for (const [x, z, q] of [
      [3.417, 1.52, 0.8],
      [3.829, 2.015, 1.12],
      [4.062, 3.18, 0.74],
    ]) {
      const h = q * 0.411
      const pot = new T.LatheGeometry(
        [
          [0.19, 0],
          [0.259, h - 0.089],
          [0.29, h - 0.068],
          [0.291, h - 0.017],
          [0.247, h - 0.015],
          [0.219, h - 0.122],
        ].map(([t, y]) => new T.Vector2(t * q, y)),
        20,
      )
      a.sculpt(pot, s * x, 0.15, z, pick(r, ['#663d27', '#3d5650', '#664637']), 0)
      a.tube(s * x, 0.15 + h - 0.07, z, 0.47 * q, 0.088, 0.47 * q, '#292317')
      for (let j = 0; j < 32; j++) {
        const g = new T.PlaneGeometry(1, 1, 2, 6),
          p = g.attributes.position
        const reach = (0.18 + 0.34 * r()) * q,
          height = (0.23 + 0.44 * r()) * q,
          w = 0.045 + r() * 0.098
        for (let i = 0; i < p.count; i++) {
          const t = p.getY(i) + 0.5,
            off = p.getX(i)
          p.setXYZ(
            i,
            w * off * sin(pi * t),
            height * sin(2.22 * t) - Math.abs(off) * 0.045,
            reach * t * t,
          )
        }
        g.computeVertexNormals()
        a.sculpt(
          g,
          s * x,
          h + 0.103,
          z,
          pick(r, ['#4c613e', '#495733', '#385038', '#737043']),
          8,
          0,
          2 * pi * r(),
        )
      }
    }
    // Stone drain runs and irregular leaves on the damp paving.
    for (let j = 0; j < 28; j++) {
      const x = (2.34 + r() * 1.91) * s,
        z = 1.89 + r() * 2.69
      a.ball(
        x,
        0.154,
        z,
        0.025 + r() * 0.084,
        0.011,
        0.022 + r() * 0.038,
        pick(r, ['#695733', '#665037', '#4b4e31']),
        8,
        0,
        r() * pi,
      )
    }
  }
}

export class YamenCourtyard {
  constructor(scene) {
    const court = new T.Group(),
      r = random(1898),
      a = new Joinery()
    this.group = court
    court.name = '清代衙門 · 天井'
    this.lamps = []
    this.day = { value: 0 }
    scene.add(court)
    footing(a, r)
    roof(a, r)
    parlour(a)
    portico(a)
    inscription(court, a, r)
    courtyardPlants(a, r)
    const glow = canvasMap(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      g.addColorStop(0, '#ffcd76b0')
      g.addColorStop(0.39, '#ff902128')
      g.addColorStop(1, '#e1650000')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
    })
    for (const x of [-1.76, 1.76]) {
      lantern(a, x, r)
      const light = new T.PointLight(0xffac62, 3.05, 5.2, 1.62)
      light.position.set(x, 1.83, 1.04)
      court.add(light)
      this.lamps.push(light)
      const halo = new T.Sprite(
        new T.SpriteMaterial({
          map: glow,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
          opacity: 0.267,
        }),
      )
      halo.position.set(x, 1.878, 1.09)
      halo.scale.setScalar(1.53)
      court.add(halo)
    }
    this.shell = a.assemble(this.day)
    court.add(this.shell)
  }
}
