import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomBatch, M } from './SectionLighting.js'
import { FLOOR as F, random } from './plan.js'
import { canvasMap } from '../core/Batch.js'

const pi = Math.PI,
  half = pi / 2,
  sides = [-1, 1]
const wood = '#895638',
  black = '#171e1c',
  steel = '#aaa99e',
  iron = '#464c46',
  cream = '#ddd1ac',
  rust = '#713522',
  mint = '#547469',
  jade = '#9be0c6',
  amber = '#ffc278',
  red = '#ae3826',
  blue = '#416070'
const soft = new RoundedBoxGeometry(1, 1, 1, 1, 0.185)
const ring = new T.TorusGeometry(0.5, 0.026, 5, 20)
const bowl = new T.CylinderGeometry(0.5, 0.21, 1, 14)
const shade = new T.CylinderGeometry(0.119, 0.5, 1, 18, 1, true)
const wheel = new T.CylinderGeometry(0.5, 0.5, 1, 22)
const curtain = new T.PlaneGeometry(1, 1, 26, 9)
const verts = curtain.attributes.position
for (let i = 0; i < verts.count; i++) {
  const x = verts.getX(i),
    y = verts.getY(i)
  verts.setXYZ(
    i,
    x * (1 - 0.11 * y),
    y + 0.032 * Math.sin(x * 26) * (0.5 - y),
    0.052 * Math.cos(36 * x + 1.4 * y) + 0.008 * Math.sin(13 * y - 9 * x),
  )
}
curtain.computeVertexNormals()

// Each row is one complete floor, from the second storey up. The three
// habitable bays are selected independently of the shaft's horizontal position.
export const settings = [
  ['tailor', 'home', 'herbal'],
  ['store', 'wash', 'kitchen'],
  ['herbal', 'shrine', 'noodles'],
  ['mahjong', 'radio', 'clinic'],
  ['fish', 'tailor', 'bunks'],
  ['wash', 'store', 'home'],
]
const lamps = {
  tailor: [-0.26, 0.768, 0.745, '#ffe1a0', 0.98],
  home: [0.29, 0.76, 0.734, amber, 0.85],
  herbal: [-0.21, 0.829, 0.726, '#ffce8b', 1.06],
  store: [0.09, 0.836, 0.748, '#ffdeae', 0.77],
  wash: [0.23, 0.856, 0.711, '#afe1d1', 0.76],
  kitchen: [-0.33, 0.761, 0.615, '#ffcb8b', 1.14],
  shrine: [-0.43, 0.718, 0.693, '#ffac6c', 0.49],
  noodles: [0.32, 0.741, 0.749, '#ffbb73', 1.33],
  mahjong: [0.134, 0.687, 0.766, '#ffd399', 1.24],
  radio: [-0.31, 0.78, 0.657, '#acd7c4', 0.57],
  clinic: [-0.142, 0.758, 0.695, '#a4efd3', 1.07],
  fish: [-0.04, 0.794, 0.78, '#ffca88', 1.15],
  bunks: [0.308, 0.781, 0.697, '#ffd59f', 0.75],
}

function labels() {
  if (typeof document === 'undefined') return new T.Texture()
  const entries = [
    '林氏牙醫',
    '永安藥行',
    '生記魚蛋',
    '雲吞麵',
    '家和萬事興',
    '修理電器',
    '香 燭',
    '永興士多',
    '改 衣',
    '紅 茶',
    '南 乳',
    '跌打酒',
    '手打魚蛋',
    '福',
    '出 口',
    '勿棄垃圾',
    ...Array.from({ length: 12 }, (_, i) => String(i)),
    '1988',
  ]
  return canvasMap(1024, 1024, (c) => {
    entries.forEach((txt, i) => {
      c.save()
      c.translate((i % 4) * 256, Math.floor(i / 4) * 128)
      const fg = [0, 3, 5, 6, 8, 10, 15, 28].includes(i) ? '#872822' : '#f0dab0'
      c.fillStyle =
        fg === '#872822'
          ? '#d3c8a9'
          : [1, 7, 9, 14].includes(i)
            ? '#15392e'
            : i >= 16
              ? '#283934'
              : '#842515'
      c.fillRect(0, 0, 256, 128)
      c.strokeStyle = c.fillStyle = fg
      c.lineWidth = 3
      c.strokeRect(7, 7, 242, 114)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold 85px "Kaiti TC","STKaiti","Songti TC",serif'
      c.fillText(txt, 128, 69, 222)
      c.restore()
    })
  })
}
class SetBuilder extends RoomBatch {
  part(g, x, y, z, w, h, d, c, m, rx = 0, ry = 0, rz = 0) {
    const t = this.transform
    t.position.set(x, y, z)
    t.scale.set(w, h, d)
    t.rotation.set(rx, ry, rz, 'YXZ')
    this.put(g, c, m)
  }
  round(x, y, z, w, h, d, c, m = M.paint, rz = 0) {
    this.part(soft, x, y, z, w, h, d, c, m, 0, 0, rz)
  }
  loop(x, y, z, d, c = steel, rx = 0, m = M.steel) {
    this.part(ring, x, y, z, d, d, d, c, m, rx)
  }
  disc(x, y, z, d, h, c = iron, m = M.steel, rx = 0) {
    this.part(wheel, x, y, z, d, h, d, c, m, rx)
  }
  sign(x, y, z, w, h, id, angle = 0) {
    this.box(x, y, z, w + 0.012, h + 0.012, 0.012, wood, M.wood, 0, 0, angle)
    this.form('panel', x, y, z + 0.008, w, h, 1, cream, M.paper + id, 0, 0, angle)
  }
  drop(x, y, z, w, h, c, m = M.cloth) {
    this.part(curtain, x, y, z, w, h, 0.47, c, m)
    this.rod([x - w * 0.53, y + h * 0.51, z], [x + w * 0.53, y + h * 0.51, z], 0.009, iron, M.steel)
  }
  bottle(x, y, z, h, c = rust, style = -1) {
    const d = 0.336 * h
    this.tube(x, y + 0.32 * h, z, d, h * 0.64, d, c, M.china)
    this.ball(x, y + 0.622 * h, z, d, h * 0.27, d, c, M.china)
    this.tube(x, y + 0.817 * h, z, d * 0.49, h * 0.276, d * 0.49, c, M.china)
    this.tube(x, y + 0.97 * h, z, d * 0.6, h * 0.066, d * 0.6, red, M.steel)
    if (style >= 0)
      this.form('panel', x, y + h * 0.346, z + 0.51 * d, d * 0.83, h * 0.35, 1, cream, M.paper + style)
  }
  chair(x, z, c = red) {
    this.disc(x, 0.196, z, 0.201, 0.038, c, M.paint)
    for (const u of sides)
      for (const v of sides)
        this.rod(
          [x + 0.067 * u, 0.185, z + 0.061 * v],
          [x + 0.081 * u, 0.027, z + 0.08 * v],
          0.021,
          c,
          M.paint,
        )
    this.loop(x, 0.091, z, 0.167, c, half, M.paint)
  }
  table(x, z, w, d, h, c = wood) {
    this.box(x, h, z, w, 0.035, d, c, M.wood)
    this.box(x, h - 0.043, z, w - 0.021, 0.048, d - 0.027, wood, M.wood)
    for (const s of sides)
      for (const t of sides)
        this.box(
          x + s * (w / 2 - 0.034),
          h * 0.5,
          z + t * (d / 2 - 0.031),
          0.034,
          h - 0.013,
          0.034,
          iron,
          M.steel,
        )
  }
  window(x, y, w, h, z = 0.054) {
    this.openings[this.slot].set(x, y, w, h)
    this.box(x, y, z, w + 0.04, h + 0.04, 0.029, black, M.steel)
    for (let j = 0; j < 5; j++) {
      this.box(
        x + ((j - 2) * w) / 5,
        y,
        z + 0.018,
        w * 0.18,
        h,
        0.012,
        j % 2 ? '#537a74' : '#69877f',
        M.window,
      )
      this.box(x + ((j - 2) * w) / 5, y, z + 0.03, 0.006, h, 0.006, iron)
    }
    for (const s of [-1, 0, 1])
      this.box(x, y + s * h * 0.485, z + 0.031, w + 0.04, s ? 0.021 : 0.013, 0.017, iron, M.steel)
    this.box(x, y - h * 0.5, z + 0.052, w + 0.086, 0.032, 0.094, wood, M.wood)
  }
  cable(x, y, z, xx, yy, zz, sag = 0.074, d = 0.008, c = black) {
    this.wire(
      [
        [x, y, z],
        [(x + xx) * 0.49, (y + yy) * 0.5 - sag, (z + zz) * 0.5],
        [xx, yy, zz],
      ],
      d,
      c,
      M.paint,
      8,
    )
  }
  fan(x, y, z, r) {
    this.disc(x, y, z - 0.025, 0.075, 0.072, steel, M.steel, half)
    for (let i = 0; i < 3; i++) {
      const t = (i * 2 * pi) / 3
      this.ball(
        x + r * 0.46 * Math.cos(t),
        y + r * 0.46 * Math.sin(t),
        z,
        0.82 * r,
        0.41 * r,
        0.024,
        mint,
        M.steel,
        0,
        0,
        t + 0.44,
      )
    }
    for (const d of [2, 1.42, 0.72]) this.loop(x, y, z + 0.033, r * d)
    for (let i = 0; i < 9; i++)
      this.rod(
        [x, y, z + 0.044],
        [x + r * Math.cos(i * 0.698), y + r * Math.sin(i * 0.698), z + 0.027],
        0.005,
        steel,
        M.steel,
      )
    this.disc(x, y, z + 0.048, 0.048, 0.02, cream, M.paint, half)
  }
  tv(x, y, z, d) {
    this.round(x, y + d * 0.367, z, d, d * 0.72, d * 0.524, '#443b30', M.wood)
    this.round(x - d * 0.071, y + d * 0.387, z + d * 0.251, d * 0.718, d * 0.554, d * 0.126, black)
    this.round(
      x - d * 0.074,
      y + d * 0.386,
      z + d * 0.285,
      d * 0.644,
      d * 0.474,
      d * 0.119,
      '#73a1ac',
      M.screen,
    )
    for (const j of [0.5, 0.33])
      this.disc(x + 0.369 * d, y + j * d, z + 0.275 * d, 0.078 * d, 0.018, cream, M.steel, half)
    for (const u of sides)
      this.rod([x, y + d * 0.722, z], [x + 0.173 * u, y + d * 0.722 + 0.142, z], 0.006, steel, M.steel)
  }
}

function shell(a, s, r) {
  const type = s.setting,
    [x, y, z, tint, power] = lamps[type]
  a.begin(s, [x, y, z], tint, power, s.phase)
  const kitchen = ['kitchen', 'noodles', 'wash', 'fish'].includes(type)
  const tile = kitchen || type === 'clinic'
  const paint =
    type === 'clinic'
      ? '#c1c7b9'
      : tile
        ? type === 'wash'
          ? '#6e9188'
          : '#a69870'
        : ['#5a736c', '#a59170', '#556c65', '#879480'][s.k % 4]
  a.box(0, 0.5, 0.016, 2, 0.999, 0.032, paint, tile ? M.tile : M.paint)
  a.box(0, 0.015, 0.662, 2, 0.03, 1.324, tile ? '#736858' : '#77523d', tile ? M.tile : M.planks)
  a.box(0, 0.981, 0.662, 2, 0.036, 1.324, '#564b40', M.paint)
  for (const u of sides) {
    a.box(0.985 * u, 0.5, 0.679, 0.03, 1, 1.294, paint, tile ? M.tile : M.paint)
    a.box(0.957 * u, 0.073, 0.665, 0.028, 0.091, 1.33, iron, M.paint)
    a.box(0.913 * u, 0.921, 0.67, 0.056, 0.077, 1.33, wood, M.wood)
  }
  if (!tile) a.box(0, 0.211, 0.044, 1.95, 0.36, 0.022, '#3d534e', M.planks)
  a.box(0, 0.079, 0.062, 1.97, 0.089, 0.025, iron, M.paint)
  const long = ['clinic', 'radio', 'wash', 'store', 'herbal'].includes(type)
  if (long) {
    const w = type === 'clinic' ? 0.943 : 0.582
    for (const u of sides)
      a.rod([x + u * w * 0.366, 0.975, z], [x + u * w * 0.366, y + 0.06, z], 0.007, steel)
    a.box(x, y + 0.068, z, w + 0.06, 0.037, 0.098, iron, M.steel)
    for (const u of sides) a.tube(x, y + 0.04, z + u * 0.024, 0.022, w, 0.022, tint, M.lamp, 0, 0, half)
  } else {
    a.rod([x, 0.98, z], [x, y + 0.058, z], 0.011, black)
    a.part(shade, x, y + 0.066, z, 0.266, 0.094, 0.266, r() > 0.36 ? mint : rust, M.steel)
    a.loop(x, y + 0.02, z, 0.267, iron, half)
    a.ball(x, y + 0.003, z, 0.061, 0.089, 0.061, tint, M.lamp)
  }
  a.cable(x, 0.942, z, -0.905, 0.928, 1.1, 0.064)
  a.cable(-0.91, 0.906, 1.13, -0.932, 0.88, 0.09, 0.09 + r() * 0.13)
  // A narrow rebate separates the room lining from the structural cut face.
  for (const u of sides) {
    a.box(u * 0.97, 0.49, 1.29, 0.046, 0.956, 0.067, iron, M.steel)
    for (const y of [0.13, 0.72]) a.box(u * 0.972, y, 1.314, 0.052, 0.033, 0.017, rust, M.steel)
  }
  a.box(0, 0.933, 1.294, 1.924, 0.046, 0.069, wood, M.wood)
  a.box(0, 0.034, 1.295, 1.934, 0.021, 0.048, iron, M.steel)
  if (s.k % 2 === 0) a.cable(-0.962, 0.919, 1.247, 0.187, 0.919, 1.199, 0.038, 0.007)
  a.box(-0.92, 0.664, 0.28, 0.068, 0.113, 0.088, iron, M.steel)
  // Visible conduits come forward of the rear wall at different depths.
  const q = s.k % 2 ? -1 : 1
  for (let j = 0; j < 2; j++) {
    a.tube(
      q * (0.93 - j * 0.047),
      0.5,
      0.114,
      0.022 + j * 0.011,
      0.952,
      0.022 + j * 0.011,
      j ? iron : rust,
      M.steel,
    )
    for (const y of [0.17, 0.713])
      a.tube(q * (0.93 - j * 0.047), y, 0.114, 0.042, 0.025, 0.042, steel, M.steel)
  }
  for (let j = 0; j < 4; j++) {
    const z = 0.22 + 0.242 * j
    a.box(-q * 0.949, 0.679, z, 0.018, 0.137, 0.104, j % 2 ? cream : '#d5ac77', M.cloth, 0, 0, 0.026 * j)
  }
}

function clinic(a, s, r) {
  a.window(-0.643, 0.655, 0.446, 0.319)
  a.drop(-0.848, 0.634, 0.208, 0.192, 0.474, '#618378', M.stripe)
  a.sign(0.583, 0.689, 0.143, 0.462, 0.101, 0)
  for (let j = 0; j < 4; j++) {
    const x = -0.695 + 0.458 * j
    a.box(x, 0.213, 0.216, 0.445, 0.36, 0.321, '#bac5b3', M.paint)
    for (let i = 0; i < 3; i++) {
      a.box(x, 0.103 + i * 0.114, 0.382, 0.427, 0.103, 0.029, '#bdcbbf', M.paint)
      a.rod(
        [x - 0.062, 0.115 + i * 0.114, 0.409],
        [x + 0.062, 0.115 + i * 0.114, 0.409],
        0.013,
        iron,
        M.steel,
      )
    }
  }
  a.box(-0.003, 0.418, 0.221, 1.891, 0.046, 0.384, '#dedbc4', M.china)
  for (let i = 0; i < 9; i++)
    a.bottle(
      0.307 + i * 0.069,
      0.441,
      0.243 + r() * 0.073,
      0.105 + 0.087 * r(),
      [rust, cream, mint][i % 3],
      10,
    )
  for (let i = 0; i < 3; i++) a.disc(-0.285 + i * 0.149, 0.513, 0.182, 0.118, 0.142, cream, M.china)
  a.box(-0.028, 0.611, 0.092, 0.388, 0.295, 0.061, black, M.steel)
  for (const side of sides) {
    a.box(-0.031 + side * 0.089, 0.611, 0.129, 0.151, 0.244, 0.018, '#558c82', M.window)
    for (let j = 0; j < 8; j++)
      a.ball(
        -0.029 + side * 0.089,
        0.52 + j * 0.025,
        0.14,
        0.092 + 0.028 * Math.cos(j),
        0.013,
        0.006,
        '#b5dbc8',
        M.china,
      )
  }
  // Upholstered sections pivot around the seat. Arm rests, the footboard,
  // porcelain spittoon and scissor lamp are separate solids.
  a.disc(0.092, 0.063, 0.808, 0.436, 0.061, iron, M.steel)
  a.disc(0.092, 0.167, 0.808, 0.145, 0.16, steel, M.steel)
  a.disc(0.092, 0.254, 0.808, 0.255, 0.05, iron, M.steel)
  const leather = '#255e57'
  for (const [x, y, w, t] of [
    [0.081, 0.316, 0.361, 0.066],
    [0.318, 0.489, 0.472, 1.023],
    [0.462, 0.706, 0.129, 1.26],
    [-0.207, 0.242, 0.322, 0.376],
  ]) {
    const d = w < 0.14 ? 0.166 : 0.317
    a.round(x + 0.019 * Math.sin(t), y - 0.03, 0.806, w, 0.073, d + 0.03, cream, M.paint, t)
    a.round(x - 0.012 * Math.sin(t), y + 0.022, 0.806, w, 0.085, d, leather, M.leather, t)
    a.disc(x + 0.012, y - 0.012, 0.813 + d * 0.55, 0.043, 0.025, steel, M.steel, half)
  }
  a.round(-0.378, 0.172, 0.801, 0.127, 0.035, 0.36, black, M.leather, 0.07)
  for (const z of [0.621, 1.005]) {
    a.rod([0.129, 0.278, z], [0.081, 0.426, z], 0.018, steel, M.steel)
    a.round(0.036, 0.446, z, 0.274, 0.038, 0.049, '#273a34', M.leather, -0.03)
    a.rod([0.087, 0.31, z], [0.02, 0.434, z], 0.017, steel, M.stainless)
  }
  a.rod([0.531, 0.138, 0.681], [0.531, 0.801, 0.681], 0.028, steel, M.steel)
  a.rod([0.529, 0.717, 0.682], [0.711, 0.88, 0.709], 0.027, steel, M.steel)
  for (const y of [0.861, 0.895])
    a.rod([0.711, y, 0.709], [0.139, y - 0.166, 0.935], 0.014, cream, M.paint)
  a.disc(0.14, 0.695, 0.934, 0.07, 0.054, iron, M.steel, half)
  a.round(0.103, 0.63, 0.941, 0.197, 0.109, 0.14, '#bccbbf', M.paint, -0.48)
  a.round(0.087, 0.598, 1.018, 0.136, 0.061, 0.018, '#c8e4ce', M.lamp, -0.48)
  a.cable(0.125, 0.701, 0.955, 0.554, 0.786, 0.712, 0.088, 0.009)
  a.cable(0.53, 0.573, 0.651, 0.63, 0.502, 1.081, 0.254, 0.013, cream)
  a.rod([0.651, 0.036, 1.022], [0.651, 0.431, 1.022], 0.041, iron, M.steel)
  a.part(bowl, 0.651, 0.465, 1.022, 0.196, 0.084, 0.19, cream, M.china)
  a.wire(
    [
      [0.7, 0.451, 0.974],
      [0.722, 0.59, 0.97],
      [0.65, 0.599, 1.011],
      [0.65, 0.569, 1.02],
    ],
    0.012,
    steel,
    M.steel,
  )
  for (const u of sides) {
    a.box(-0.624, 0.267 + u * 0.117, 1.017, 0.416, 0.026, 0.252, steel, M.steel)
    for (const v of sides) {
      a.tube(-0.624 + u * 0.184, 0.23, 1.017 + v * 0.106, 0.014, 0.36, 0.014, steel, M.steel)
      a.disc(-0.624 + u * 0.184, 0.064, 1.017 + v * 0.106, 0.053, 0.02, black, 0, half)
    }
  }
  for (let j = 0; j < 4; j++) a.disc(-0.757 + j * 0.083, 0.445, 1.016, 0.068, 0.092, steel, M.stainless)
  a.sign(-0.728, 0.254, 0.402, 0.136, 0.155, 28, 0.058)
}

function pharmacy(a, s, r) {
  a.box(-0.295, 0.518, 0.149, 1.236, 0.778, 0.197, '#41261b', M.wood)
  for (let k = 0; k < 6; k++)
    for (let i = 0; i < 8; i++) {
      const x = -0.822 + i * 0.151,
        y = 0.207 + k * 0.121,
        z = 0.259 + (r() > 0.942 ? 0.086 : 0)
      a.box(x, y, z, 0.14, 0.11, 0.088, r() > 0.41 ? '#7a4b32' : '#5f3826', M.wood)
      a.box(x, y + 0.019, z + 0.046, 0.069, 0.031, 0.007, '#d2b689', M.paper + 11)
      a.loop(x, y - 0.021, z + 0.051, 0.028, '#d2ac59', 0, M.brass)
    }
  a.sign(-0.324, 0.733, 0.412, 0.626, 0.115, 1, 0.007)
  a.window(0.623, 0.624, 0.448, 0.405)
  for (const y of [0.36, 0.61]) {
    a.box(0.624, y, 0.211, 0.539, 0.032, 0.242, wood, M.wood)
    for (let j = 0; j < 5; j++)
      a.bottle(0.406 + j * 0.103, y + 0.019, 0.217, 0.12 + r() * 0.081, r() > 0.55 ? cream : rust, 11)
  }
  a.table(-0.178, 0.838, 1.47, 0.418, 0.399)
  a.box(-0.175, 0.22, 1.011, 1.355, 0.299, 0.027, wood, M.wood)
  for (let j = 0; j < 5; j++)
    a.box(-0.72 + j * 0.272, 0.22, 1.035, 0.236, 0.266, 0.018, '#754931', M.wood)
  a.sign(-0.19, 0.22, 1.057, 0.518, 0.154, 11)
  for (let j = 0; j < 4; j++)
    a.bottle(-0.762 + j * 0.129, 0.42, 0.774, 0.24 + r() * 0.095, j % 2 ? rust : mint, 11)
  a.rod([0.119, 0.421, 0.875], [0.119, 0.694, 0.875], 0.021, '#dbb679', M.brass)
  a.rod([-0.087, 0.668, 0.875], [0.339, 0.705, 0.875], 0.013, steel, M.brass)
  for (const u of sides) {
    for (const v of sides)
      a.rod(
        [0.121 + u * 0.198, 0.686 + u * 0.017, 0.875],
        [0.121 + u * 0.198 + v * 0.074, 0.513 + u * 0.018, 0.875],
        0.005,
        cream,
      )
    a.part(bowl, 0.121 + u * 0.198, 0.514 + u * 0.018, 0.875, 0.166, 0.04, 0.127, '#deb271', M.brass)
  }
  a.chair(0.672, 0.989, wood)
}

function cook(a, s, r) {
  const family = s.setting === 'kitchen',
    shop = s.setting === 'noodles'
  const c = family ? mint : wood
  a.window(family ? 0.455 : -0.523, 0.598, 0.683, 0.409)
  a.table(0, 0.218, 1.823, 0.321, 0.349, c)
  const side = family ? -1 : 1
  for (const h of [0.47, 0.704]) {
    a.box(side * 0.456, h, 0.151, 0.862, 0.027, 0.228, wood, M.wood)
    for (let j = 0; j < 7; j++) {
      const x = (0.119 + j * 0.112) * side
      if (j < 4 && h > 0.5) {
        for (let k = 0; k < 3 + (j % 2); k++)
          a.part(bowl, x, h + 0.04 + k * 0.026, 0.158, 0.106, 0.056, 0.1, cream, M.china)
      } else
        a.bottle(
          x,
          h + 0.017,
          0.148 + r() * 0.047,
          0.117 + r() * 0.073,
          j % 2 ? rust : mint,
          9 + (j % 3),
        )
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = -side * (0.209 + i * 0.079)
    a.rod([x, 0.802, 0.347], [x, 0.523 + r() * 0.091, 0.347], 0.009, iron, M.steel)
    a.disc(x, 0.522, 0.348, 0.067, 0.014, steel, M.steel, half)
  }
  a.sign(0.462 * side, 0.723, 0.347, 0.688, 0.116, shop ? 3 : family ? 9 : 12, -0.012)
  a.fan(-side * 0.749, 0.779, 0.258, 0.143)
  if (family) {
    a.table(0.292, 0.848, 0.754, 0.448, 0.33)
    for (let i = 0; i < 4; i++)
      a.part(
        bowl,
        0.129 + 0.19 * (i % 2),
        0.391,
        0.744 + 0.193 * (i >> 1),
        0.146,
        0.087,
        0.14,
        cream,
        M.china,
      )
    a.bottle(0.541, 0.349, 0.878, 0.209, mint, 9)
    for (const u of sides) a.chair(0.297 + u * 0.511, 0.826, u < 0 ? red : blue)
    a.round(-0.628, 0.311, 0.676, 0.466, 0.56, 0.457, '#a8ad91', M.paint)
    a.box(-0.628, 0.408, 0.916, 0.454, 0.017, 0.019, iron, M.steel)
    a.sign(-0.619, 0.268, 0.91, 0.169, 0.177, 28, 0.054)
    a.disc(-0.59, 0.674, 0.698, 0.221, 0.148, steel, M.stainless)
    return
  }
  a.table(-0.04, 0.826, 1.546, 0.575, 0.394)
  for (const x of [-0.11, 0.362]) {
    const radius = x < 0 ? 0.119 : 0.161
    a.disc(x, 0.439, 0.87, radius * 1.91, 0.056, iron, M.steel)
    a.disc(x, 0.523, 0.87, radius * 2, 0.168, '#978e7f', M.stainless)
    for (const y of [0.473, 0.569, 0.614]) a.loop(x, y, 0.87, radius * 2.04, steel, half)
    a.disc(x, 0.612, 0.87, radius * 1.82, 0.009, '#ae612a', M.china)
    for (const u of sides) a.loop(x + u * (radius + 0.022), 0.574, 0.868, 0.055, steel, half)
    a.rod([x, 0.58, 0.87], [x + 0.134, 0.762, 0.96], 0.015, wood, M.wood)
  }
  for (let i = 0; i < 3; i++) {
    a.box(-0.042, 0.101 + i * 0.096, 0.939, 0.42, 0.084, 0.295, wood, M.wood)
    a.box(-0.042, 0.105 + i * 0.096, 1.092, 0.247, 0.023, 0.014, black)
  }
  a.box(0.444, 0.207, 1.034, 0.419, 0.267, 0.119, wood, M.wood)
  a.sign(0.451, 0.215, 1.098, 0.384, 0.188, shop ? 3 : 2, -0.023)
  a.disc(-0.578, 0.177, 0.885, 0.261, 0.282, iron, M.stainless)
  a.chair(0.781, 1.082, red)
  if (shop) {
    for (const x of [-0.784, -0.342])
      for (const z of [0.672, 1.066]) a.tube(x, 0.635, z, 0.015, 0.443, 0.015, steel, M.steel)
    for (const y of [0.43, 0.632, 0.846]) {
      a.box(-0.558, y, 0.866, 0.458, 0.024, 0.421, steel, M.steel)
      if (y < 0.8)
        for (let j = 0; j < 15; j++)
          a.ball(
            -0.73 + (j % 5) * 0.082,
            y + 0.048,
            0.986 - ((j / 5) | 0) * 0.094,
            0.066,
            0.069,
            0.073,
            y < 0.5 ? '#c16932' : '#d6ba80',
            M.china,
          )
    }
    a.sign(-0.57, 0.571, 1.079, 0.416, 0.071, 2)
  } else {
    for (let j = 0; j < 10; j++)
      a.rod(
        [-0.779 + j * 0.019, 0.9, 0.724],
        [-0.772 + j * 0.019, 0.593 + r() * 0.116, 0.724],
        0.012,
        '#d3a96c',
      )
    for (let j = 0; j < 4; j++) a.bottle(-0.67 + j * 0.086, 0.413, 0.998, 0.143 + 0.065 * r(), rust, 10)
    a.box(-0.557, 0.432, 0.746, 0.427, 0.03, 0.22, cream)
  }
}

function home(a, s, r) {
  const mahjong = s.setting === 'mahjong',
    bunks = s.setting === 'bunks'
  const side = bunks ? -1 : 1
  a.window(-side * 0.426, 0.591, 0.827, 0.51)
  for (const u of sides)
    a.drop(
      -side * 0.426 + u * 0.366,
      0.596,
      0.156,
      0.226,
      0.553,
      bunks ? '#905245' : '#788a79',
      M.stripe,
    )
  if (mahjong) {
    a.sign(0.474, 0.703, 0.076, 0.693, 0.151, 4)
    a.box(0.487, 0.222, 0.191, 0.872, 0.352, 0.284, wood, M.wood)
    a.tv(0.74, 0.404, 0.187, 0.327)
    a.fan(-0.71, 0.7, 0.306, 0.157)
  } else {
    // Mattress, folded quilts, two iron headboards and a ladder.
    const bx = 0.59 * side
    for (const u of sides)
      for (const v of sides)
        a.tube(bx + 0.319 * u, 0.477, 0.663 + v * 0.474, 0.026, 0.886, 0.026, iron, M.steel)
    for (const h of [0.157, 0.619]) {
      a.box(bx, h, 0.652, 0.671, 0.042, 1.016, wood, M.wood)
      a.round(bx, h + 0.052, 0.654, 0.625, 0.08, 0.98, '#b8ab86', M.cloth)
      a.round(bx, h + 0.122, 0.332, 0.475, 0.085, 0.258, cream, M.stripe, 0.028)
      const quilt = h < 0.2 ? blue : '#924839'
      for (let j = 0; j < 7; j++)
        a.round(
          bx + (j - 3) * 0.084,
          h + 0.112 + r() * 0.038,
          0.904,
          0.116,
          0.089,
          0.437,
          quilt,
          M.cloth,
          (r() - 0.5) * 0.24,
        )
      a.drop(bx + 0.114, h + 0.032, 1.213, 0.309, 0.191, quilt, M.stripe)
      a.rod([bx - 0.31, h + 0.19, 1.127], [bx + 0.31, h + 0.19, 1.127], 0.019, steel, M.steel)
    }
    for (let j = 0; j < 6; j++)
      a.rod(
        [bx - 0.33 * side, 0.118 + j * 0.11, 0.803],
        [bx - 0.33 * side, 0.118 + j * 0.11, 1.131],
        0.015,
        iron,
        M.steel,
      )
    a.table(-bx, 0.243, 0.576, 0.307, 0.289)
    a.tv(-bx, 0.309, 0.263, 0.391)
    a.sign(-0.092 * side, 0.607, 0.107, 0.154, 0.21, 28, -0.055)
    a.cable(-0.91, 0.9, 0.86, 0.94, 0.862, 1.126, 0.031, 0.006)
    for (let j = 0; j < 3; j++)
      a.drop(
        bx + (j - 1) * 0.171,
        0.755,
        1.041,
        0.142,
        0.195 + r() * 0.107,
        [cream, blue, rust][j],
        M.cloth,
      )
  }
  const x = mahjong ? 0.021 : -side * 0.326
  a.table(x, 0.829, 0.671, 0.594, 0.303)
  if (mahjong) {
    a.box(x, 0.332, 0.829, 0.635, 0.018, 0.556, '#245646', M.cloth)
    for (const u of sides)
      for (let j = 0; j < 12; j++) {
        a.box(x - 0.211 + j * 0.038, 0.372, 0.829 + u * 0.207, 0.033, 0.054, 0.023, cream, M.china)
        a.box(x + u * 0.25, 0.372, 0.641 + j * 0.034, 0.023, 0.054, 0.029, mint, M.china)
      }
    for (let j = 0; j < 16; j++)
      a.box(
        x - 0.097 + r() * 0.21,
        0.353,
        0.731 + r() * 0.188,
        0.029,
        0.021,
        0.042,
        cream,
        M.china,
        0,
        r() * pi,
      )
    for (const [u, v] of [
      [-0.545, 0],
      [0.546, 0.014],
      [-0.113, 0.361],
      [0.028, -0.414],
    ])
      a.chair(x + u, 0.837 + v, u > 0 ? wood : red)
    a.bottle(-0.447, 0.03, 1.113, 0.223, mint, 9)
    a.bottle(-0.536, 0.03, 1.172, 0.186, rust, 9)
  } else {
    a.chair(x + 0.009, 1.195, red)
    a.bottle(x - 0.131, 0.328, 0.84, 0.205, rust, 10)
    a.bottle(x - 0.211, 0.33, 0.812, 0.163, mint, 11)
    a.part(bowl, x + 0.133, 0.369, 0.958, 0.132, 0.091, 0.139, cream, M.china)
    a.box(x + 0.105, 0.337, 0.747, 0.218, 0.026, 0.184, '#b79c72', M.cloth, 0, -0.22)
  }
}

function workshop(a, s, r) {
  const radio = s.setting === 'radio'
  a.window(0.419, 0.59, 0.834, 0.421)
  a.sign(-0.546, 0.692, 0.313, 0.559, 0.119, radio ? 5 : 8, -0.02)
  for (const y of [0.31, 0.549]) {
    a.box(-0.493, y, 0.17, 0.867, 0.035, 0.257, wood, M.wood)
    for (let j = 0; j < 9; j++) {
      const x = -0.858 + j * 0.089,
        h = 0.089 + r() * 0.087
      if (radio)
        a.box(
          x,
          y + 0.016 + h / 2,
          0.163,
          0.074,
          h,
          0.145,
          [iron, mint, '#a08e69', rust][j % 4],
          M.paint,
        )
      else a.tube(x, y + 0.079, 0.173, 0.08, 0.124, 0.08, [cream, rust, blue, mint][j % 4], M.cloth)
    }
  }
  a.table(-0.093, 0.723, 1.315, 0.479, 0.36)
  a.chair(0.324, 1.07, radio ? wood : blue)
  a.box(-0.791, 0.15, 0.52, 0.238, 0.234, 0.353, wood, M.wood)
  if (radio) {
    a.tv(-0.411, 0.383, 0.689, 0.431)
    a.tv(0.652, 0.039, 0.85, 0.498)
    a.box(0.229, 0.491, 0.685, 0.436, 0.207, 0.285, wood, M.wood)
    a.box(0.229, 0.544, 0.833, 0.365, 0.05, 0.014, '#d6a454', M.window)
    for (let j = 0; j < 13; j++) a.box(0.106 + 0.018 * j, 0.463, 0.835, 0.01, 0.063, 0.015, black)
    for (const u of sides) a.disc(0.229 + u * 0.156, 0.452, 0.843, 0.051, 0.019, cream, M.steel, half)
    for (let j = 0; j < 5; j++)
      a.cable(
        -0.671,
        0.437,
        0.801,
        0.186 + j * 0.036,
        0.416,
        0.898,
        0.167 + r() * 0.176,
        0.008,
        j % 2 ? black : rust,
      )
    a.fan(0.699, 0.69, 0.25, 0.162)
  } else {
    a.round(-0.178, 0.397, 0.742, 0.56, 0.04, 0.208, black, M.steel)
    a.round(-0.367, 0.522, 0.746, 0.114, 0.242, 0.11, '#293833', M.steel)
    a.round(-0.17, 0.619, 0.753, 0.462, 0.083, 0.109, iron, M.steel)
    a.round(0.052, 0.569, 0.748, 0.085, 0.147, 0.082, black, M.steel)
    a.rod([0.042, 0.516, 0.764], [0.042, 0.415, 0.764], 0.009, steel, M.steel)
    a.loop(-0.432, 0.59, 0.803, 0.171, iron)
    a.rod([-0.36, 0.601, 0.822], [-0.44, 0.131, 0.833], 0.013, black)
    a.box(-0.391, 0.096, 0.743, 0.263, 0.024, 0.192, iron, M.steel, 0.24)
    a.drop(0.054, 0.309, 0.98, 0.32, 0.189, cream, M.stripe)
    for (let j = 0; j < 5; j++)
      a.round(
        0.349,
        0.406 + j * 0.031,
        0.681,
        0.237,
        0.034,
        0.251,
        [rust, mint, blue, cream, iron][j],
        M.cloth,
      )
    for (let j = 0; j < 5; j++)
      a.tube(
        0.628 + j * 0.064,
        0.349,
        0.352,
        0.065,
        0.677,
        0.065,
        [cream, red, blue, mint, cream][j],
        M.stripe,
        0,
        0,
        -0.13 + j * 0.046,
      )
  }
}

function laundry(a, s, r) {
  a.window(-0.146, 0.629, 1.173, 0.436)
  a.box(0.358, 0.284, 0.297, 0.908, 0.316, 0.492, '#8f9886', M.tile)
  a.box(0.358, 0.433, 0.314, 1.005, 0.062, 0.554, '#cccab1', M.china)
  a.wire(
    [
      [0.345, 0.44, 0.231],
      [0.351, 0.641, 0.218],
      [0.304, 0.647, 0.309],
      [0.301, 0.55, 0.318],
    ],
    0.023,
    steel,
    M.steel,
  )
  a.round(-0.524, 0.354, 0.539, 0.542, 0.657, 0.476, '#bdb794')
  a.disc(-0.521, 0.326, 0.789, 0.371, 0.054, steel, M.steel, half)
  a.disc(-0.521, 0.326, 0.823, 0.29, 0.043, black, M.screen, half)
  for (let j = 0; j < 3; j++)
    a.disc(-0.676 + 0.137 * j, 0.589, 0.786, 0.051, 0.034, steel, M.steel, half)
  a.cable(-0.938, 0.938, 1.087, 0.907, 0.898, 0.969, 0.091, 0.009)
  for (let j = 0; j < 7; j++) {
    const x = -0.727 + j * 0.237,
      h = 0.176 + r() * 0.261,
      y = 0.824 + x * x * 0.108
    a.drop(
      x,
      y - h * 0.5,
      1.012 - 0.059 * x,
      0.167 + r() * 0.065,
      h,
      [blue, cream, rust, cream, mint, blue, cream][j],
      j % 2 ? M.cloth : M.stripe,
    )
    a.box(x - 0.051, y, 1.044 - 0.059 * x, 0.021, 0.055, 0.028, wood, M.wood, 0, 0, 0.182)
  }
  for (const [x, c] of [
    [0.168, blue],
    [0.564, rust],
  ]) {
    a.part(bowl, x, 0.114, 0.898, 0.401, 0.154, 0.39, c, M.paint)
    a.loop(x, 0.197, 0.898, 0.401, c, half, M.paint)
    for (let j = 0; j < 3; j++)
      a.round(
        x,
        0.194 + j * 0.031,
        0.908,
        0.259,
        0.049,
        0.17,
        [cream, mint, blue][j],
        M.cloth,
        r() * 0.34,
      )
  }
}

function shrine(a, s, r) {
  a.openings[a.slot].set(-0.376, 0.485, 0.257, 0)
  a.box(0, 0.5, 0.077, 1.24, 0.837, 0.052, '#48251c', M.wood)
  a.sign(0.02, 0.657, 0.119, 0.326, 0.351, 13)
  for (const u of sides) {
    a.tube(0.539 * u, 0.529, 0.154, 0.068, 0.811, 0.068, rust, M.wood)
    a.box(0.322 * u, 0.661, 0.128, 0.061, 0.412, 0.01, red, M.paint)
    for (let j = 0; j < 7; j++)
      a.box(0.322 * u, 0.496 + 0.052 * j, 0.137, 0.041, 0.029, 0.008, '#eab664', M.brass)
    a.disc(u * 0.376, 0.389, 0.254, 0.104, 0.068, '#cb8d52', M.brass)
    a.ball(u * 0.376, 0.485, 0.257, 0.084, 0.14, 0.084, '#e35326', M.red)
  }
  a.table(0.012, 0.317, 1.137, 0.316, 0.362, '#773422')
  a.box(0, 0.209, 0.43, 1.048, 0.247, 0.052, '#622f23', M.wood)
  for (let j = 0; j < 6; j++)
    a.rod([0, 0.395, 0.369], [(j - 2.4) * 0.023, 0.603 + r() * 0.041, 0.372], 0.006, rust)
  a.part(bowl, 0, 0.429, 0.368, 0.169, 0.122, 0.161, '#e6b55c', M.brass)
  a.sign(0.749, 0.608, 0.098, 0.211, 0.226, 28, 0.033)
  a.drop(-0.801, 0.542, 0.423, 0.279, 0.723, '#754436')
  a.table(-0.063, 1.007, 0.704, 0.352, 0.247)
  for (let i = 0; i < 5; i++)
    a.ball(-0.29 + r() * 0.405, 0.301, 0.974, 0.071, 0.069, 0.069, '#d78b34', M.china)
  a.chair(0.596, 1.1, wood)
}

function store(a, s, r) {
  for (let i = 0; i < 4; i++) {
    const y = 0.115 + i * 0.188
    a.box(0, y, 0.196, 1.81, 0.028, 0.309, wood, M.wood)
    for (let j = 0; j < 16; j++) {
      const x = -0.819 + j * 0.108,
        h = 0.074 + r() * 0.084
      if (r() < 0.12) continue
      const c = [iron, mint, rust, cream, blue, '#af874f'][Math.floor(r() * 6)]
      if (j % 3 === 0) a.bottle(x, y + 0.018, 0.221, h, c, 9 + (j % 3))
      else {
        a.box(x, y + 0.016 + h / 2, 0.252, 0.095, h, 0.149, c, M.paint)
        a.form('panel', x, y + 0.014 + h * 0.47, 0.33, 0.074, h * 0.593, 1, cream, M.paper + 9 + (j % 3))
      }
    }
  }
  a.sign(0.296, 0.695, 0.398, 0.607, 0.124, 7)
  a.table(0.16, 0.854, 1.333, 0.384, 0.407)
  a.box(0.156, 0.221, 1.021, 1.29, 0.328, 0.051, wood, M.wood)
  a.sign(0.106, 0.232, 1.054, 0.324, 0.138, 9, -0.029)
  for (let i = 0; i < 6; i++) {
    const x = -0.332 + 0.129 * i
    const h = 0.149 + r() * 0.072
    a.disc(x, 0.425 + h * 0.5, 0.855, 0.107, h, i % 2 ? rust : mint, M.china)
    a.disc(x, 0.431 + h, 0.855, 0.119, 0.019, red, M.paint)
  }
  a.round(0.604, 0.497, 0.85, 0.227, 0.121, 0.189, mint, M.steel)
  a.part(bowl, 0.613, 0.582, 0.863, 0.297, 0.052, 0.228, steel, M.steel)
  a.drop(-0.742, 0.616, 0.621, 0.307, 0.527, '#b2906a', M.stripe)
}

function stair(a, shaft, k, r) {
  const dir = k % 2 ? 1 : -1
  const light = k % 2 ? 0.42 : -0.21
  const amberFloor = k % 3 === 0
  const tint = amberFloor ? '#ffc698' : '#a8e5cd'
  const back = shaft.z - 0.489
  a.begin({ x: shaft.x, y: k * F, w: 1.82, back }, [light, 0.813, 0.245], tint, k % 2 ? 0.99 : 0.21)
  a.box(0, 0.55, 0.014, 1.997, 1.1, 0.028, '#777262', M.paint)
  a.box(0, 0.246, 0.031, 1.99, 0.49, 0.012, '#415b50', M.tile)
  a.box(0, 0.496, 0.045, 1.984, 0.026, 0.015, cream, M.paint)
  // Door leaf, barred transom and a distribution box at each landing.
  const dx = dir * 0.297
  a.box(dx, 0.41, 0.055, 0.629, 0.819, 0.043, iron, M.steel)
  a.box(dx, 0.397, 0.08, 0.563, 0.784, 0.019, k % 3 ? '#3d584e' : '#774d39', M.paint)
  a.box(dx, 0.638, 0.099, 0.469, 0.203, 0.018, k % 2 ? '#557f71' : '#7f6941', M.window)
  for (let j = -3; j <= 3; j++) a.box(dx + j * 0.061, 0.633, 0.116, 0.012, 0.226, 0.012, black, M.steel)
  a.rod([dx + 0.151, 0.356, 0.121], [dx + 0.219, 0.356, 0.121], 0.018, steel, M.steel)
  a.box(0, -0.021, 0.127, 1.97, 0.051, 0.182, iron, M.paint)
  a.box(-0.443 * dir, 0.564, 0.095, 0.172, 0.239, 0.107, iron, M.steel)
  for (let i = 0; i < 6; i++) a.box(-0.443 * dir, 0.589 - i * 0.017, 0.157, 0.126, 0.007, 0.009, black)
  for (let i = 0; i < 4; i++) {
    const x = -0.878 + i * 0.063
    a.tube(x, 0.55, 0.136, 0.05 - i * 0.007, 1.11, 0.05 - i * 0.007, i % 2 ? rust : steel, M.steel)
    for (const y of [0.139, 0.699])
      a.tube(x, y, 0.136, 0.068 - i * 0.007, 0.033, 0.068 - i * 0.007, iron, M.steel)
  }
  a.sign(-0.525 * dir, 0.811, 0.157, 0.192, 0.146, 16 + k)
  if (k % 3 === 0) a.sign(0.711, 0.527, 0.164, 0.249, 0.122, 15, 0.042)
  for (let j = 0; j < 3; j++) a.cable(-0.915, 0.93, 0.174, 0.891, 0.984, 0.235, 0.044 + j * 0.029, 0.013)
  a.wire(
    [
      [-0.741, 0.037, 0.15],
      [-0.693, 0.318, 0.183],
      [-0.701, 0.845, 0.167],
      [light, 0.862, 0.191],
    ],
    0.013,
    black,
    M.steel,
  )
  if (k % 2) {
    a.box(light, 0.856, 0.167, 0.341, 0.057, 0.078, iron, M.steel)
    a.tube(light, 0.834, 0.207, 0.033, 0.311, 0.033, tint, M.lamp, 0, 0, half)
    for (let i = -3; i <= 3; i++) a.box(light + i * 0.042, 0.839, 0.232, 0.006, 0.056, 0.009, iron)
  }
  for (const u of sides) {
    const y = u === -dir ? 0 : F
    if (y === 0) a.box(u * 0.866, y - 0.044, 0.556, 0.268, 0.088, 0.831, '#756953', M.paint)
  }
  if (k === shaft.levels - 1) return
  for (let i = 0; i < 11; i++) {
    const x = dir * (i - 5) * 0.147,
      y = 0.059 + i * 0.099
    a.box(x, y, 0.551, 0.158, 0.038, 0.692, '#867966', M.paint)
    a.box(x - dir * 0.071, y + 0.006, 0.55, 0.019, 0.043, 0.703, iron, M.steel)
    a.box(x, y - 0.008, 0.204, 0.14, 0.037, 0.023, '#817460', M.steel)
    if (i % 2 === 0)
      for (const z of [0.242, 0.848]) a.rod([x, y, z], [x, y + 0.305, z], 0.014, iron, M.steel)
  }
  for (const z of [0.242, 0.848]) {
    a.rod([-dir * 0.815, -0.036, z], [dir * 0.815, 1.059, z], 0.052, iron, M.steel)
    for (const y of [0.303, 0.156])
      a.rod(
        [-dir * 0.818, y - 0.026, z],
        [dir * 0.818, y + 1.076, z],
        y > 0.2 ? 0.031 : 0.011,
        y > 0.2 ? wood : steel,
        y > 0.2 ? M.wood : M.steel,
      )
    for (const u of sides) {
      const y = u === -dir ? 0 : F
      if (y === F && k < shaft.levels - 2) continue
      a.rod([u * 0.821, y, z], [u * 0.821, y + 0.298, z], 0.027, iron, M.steel)
      a.rod([u * 0.821, y + 0.292, z], [u * 0.978, y + 0.292, z], 0.03, wood, M.wood)
    }
  }
  if (r() > 0.4) a.sign(0.723, 0.281, 0.108, 0.195, 0.129, 14, -0.02)
}

const furnish = {
  home,
  bunks: home,
  mahjong: home,
  herbal: pharmacy,
  store,
  shrine,
  radio: workshop,
  tailor: workshop,
  clinic,
  fish: cook,
  noodles: cook,
  kitchen: cook,
  wash: laundry,
}
// The floors beyond the central six have a common gangway between
// individual security gates and the exposed service pipes.
function passage(a, s, r) {
  const i = (s.k * 5 + s.bay) % 7,
    warm = i === 1 || i === 5,
    lit = warm || i === 2 || i === 3
  const x = r() * 0.929 - 0.464,
    tint = warm ? amber : jade
  const ground = s.k === 0 ? 0.113 : 0
  a.begin(s, [x, 0.79, 0.789], tint, lit ? 0.76 : 0.103)
  a.box(0, 0.487, 0.132, 2, 0.973, 0.061, i % 2 ? '#7d7869' : '#566962', M.paint)
  a.box(0, 0.243, 0.172, 1.988, 0.481, 0.031, mint, M.tile)
  a.box(0, 0.015 + ground, 0.703, 1.992, 0.03, 1.214, '#494d45', M.tile)
  a.box(0, 0.973, 0.703, 1.986, 0.062, 1.211, iron, M.paint)
  for (const u of sides) {
    a.box(u * 0.979, 0.5, 0.74, 0.035, 0.988, 1.1, iron, M.paint)
    a.tube(u * 0.919, 0.487, 0.479, 0.044, 0.949, 0.044, u > 0 ? rust : iron, M.steel)
    a.box(u * 0.81, 0.57, 0.213, 0.188, 0.24, 0.067, iron, M.steel)
    a.cable(u * 0.813, 0.661, 0.24, u * 0.926, 0.931, 0.761, 0.118, 0.021)
  }
  const dx = i % 2 ? 0.311 : -0.303
  a.window(-dx * 1.38, 0.595, 0.496, 0.325, 0.227)
  a.box(dx, 0.447, 0.229, 0.739, 0.84, 0.094, i % 3 ? mint : rust, M.wood)
  for (let j = 0; j < 12; j++) {
    const u = dx - 0.33 + j * 0.059
    a.box(u, 0.435, 0.311, 0.012, 0.776, 0.021, iron, M.steel)
    if (j < 11)
      for (const v of sides)
        a.rod([u, 0.287, 0.313], [u + 0.059, 0.287 + v * 0.113, 0.313], 0.009, steel, M.steel)
  }
  for (const y of [0.17, 0.51, 0.82]) a.box(dx, y, 0.326, 0.775, 0.02, 0.026, iron, M.steel)
  a.sign(dx, 0.714, 0.357, 0.17, 0.118, 16 + s.k)
  if (lit) {
    a.box(x, 0.844, 0.768, 0.449, 0.044, 0.111, iron, M.steel)
    a.tube(x, 0.809, 0.789, 0.024, 0.428, 0.024, tint, M.lamp, 0, 0, half)
  }
  for (let j = 0; j < 3; j++)
    a.rod(
      [-0.972, 0.889, 0.45 + j * 0.108],
      [0.972, 0.889, 0.45 + j * 0.108],
      j ? 0.029 : 0.053,
      j ? iron : rust,
      M.steel,
    )
  a.cable(-0.962, 0.921, 1.117, 0.952, 0.912, 0.987, 0.126, 0.013)
  if (i === 1 || i === 3 || i === 6) {
    for (let j = 0; j < 4; j++)
      a.drop(
        -0.652 + 0.194 * j,
        0.702,
        1.038,
        0.175,
        0.268 + r() * 0.129,
        [blue, rust, cream, mint][j],
        M.stripe,
      )
  }
  for (let j = 0; j < 1 + (i % 3); j++)
    a.box(-0.714 + 0.028 * j, 0.126 + ground + j * 0.177, 0.858, 0.339, 0.167, 0.32, wood, M.wood)
  if (i % 2 === 0) a.disc(0.726, 0.19 + ground, 0.728, 0.26, 0.319, iron, M.steel)
  if (i % 3) {
    a.box(0, 0.372 + ground, 1.169, 1.93, 0.03, 0.046, rust, M.wood)
    for (let j = 0; j < 13; j++)
      a.tube(-0.917 + j * 0.152, 0.207 + ground, 1.161, 0.013, 0.369, 0.013, iron, M.steel)
  }
}
export function sectionInteriors(slots, shaft, passages, uniforms, planes) {
  const a = new SetBuilder()
  const r = random(shaft.id + 1988)
  for (const room of slots) {
    shell(a, room, r)
    furnish[room.setting](a, room, r)
  }
  for (let k = 0; k < shaft.levels; k++) stair(a, shaft, k, r)
  for (const s of passages) passage(a, s, r)
  return a.finish(uniforms, planes, labels())
}
