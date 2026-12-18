import * as T from 'three'
import { canvasMap } from '../core/Batch.js'
import { settings, sectionInteriors } from './SectionInteriors.js'
import { ModelKit } from '../core/ModelKit.js'
import { FLOOR as F, random, zFor } from './plan.js'

// Dimensions shared with the structural floor openings and party walls.
export function layout(b) {
  const sx = b.x0 + Math.min(b.w - 1.04, b.stairs),
    sw = 1.84,
    sd = 0.98
  const walls = [b.x0 + 0.056, sx - sw / 2, sx + sw / 2, b.x1 - 0.056].sort((a, b) => a - b)
  const partitions = [...walls]
  // Keep three habitable bays in the featured tower for every floor-plan seed.
  if (b.id === 24) {
    const i = walls[1] - walls[0] >= walls[3] - walls[2] ? 1 : 3
    partitions.push((walls[i] + walls[i - 1]) / 2)
  } else
    for (let i = 1; i < walls.length; i++)
      if (walls[i] - walls[i - 1] > 3.04) partitions.push((walls[i] + walls[i - 1]) / 2)
  partitions.sort((a, b) => a - b)
  return { sx, sw, sd, partitions }
}

export const themes = ['clinic', 'kitchen', 'home']
export function planDioramas(plan) {
  const rooms = [],
    shafts = []
  const place = (id, k, theme, side = 0, court = false, delta = 0, setting) => {
    const b = plan.buildings[id],
      { sx, partitions: p } = layout(b)
    const bays = p
      .slice(1)
      .map((right, j) => ({ left: p[j], right, bay: j + 1 }))
      .filter(({ right, left }) => right - left > 0.98 && Math.abs((left + right) / 2 - sx) > 0.1)
    const { right, left, bay } =
      side > 0
        ? bays.at(-1)
        : side < 0
          ? bays[0]
          : setting
            ? bays[1]
            : bays.sort((a, b) => b.right - b.left - (a.right - a.left))[0]
    const front = court ? b.z1 - 0.022 : (b.row === 4 ? zFor(28) : b.z + 0.29) + delta
    rooms.push({
      id,
      k,
      theme,
      setting,
      court,
      bay,
      x: (right + left) / 2,
      y: k * F,
      w: right - left - 0.135,
      back: front - 1.33,
      front,
      limit: b.z1 + 0.009,
      phase: 0,
    })
  }
  // Populate all three bays of the primary section, including the two
  // floors that enter the frame on taller displays.
  for (const [row, uses] of settings.entries()) {
    for (const [i, setting] of uses.entries()) {
      const theme = setting === 'clinic' ? 0 : ['fish', 'noodles'].includes(setting) ? 1 : 2
      place(24, row + 2, theme, i === 0 ? -1 : i === 2 ? 1 : 0, false, 0, setting)
    }
  }
  // Keep the surrounding blocks on the original theme cycle.
  let cycle = 2
  for (const [id, levels] of [
    [0, [2, 6]],
    [5, [3, 5, 8]],
    [6, [2, 5]],
    [7, [2, 4]],
    [8, [3, 6]],
    [11, [2, 7]],
    [14, [2, 5]],
    [15, [3, 6]],
    [16, [4, 7]],
    [18, [2, 5]],
    [19, [3, 9]],
    [20, [4, 6]],
    [26, [4, 6]],
    [27, [1, 4, 8]],
    [28, [5]],
    [29, [2, 4]],
    [30, [2, 4, 6]],
    [35, [3, 5]],
  ]) {
    for (const k of levels)
      place(
        id,
        k,
        (id + k + cycle++) % 3,
        0,
        false,
        plan.buildings[id].row === 4 ? 0 : ((k % 3) - 1) * 0.41,
      )
  }
  for (const id of [9, 10]) for (const k of [2, 5]) place(id, k, (id + k) % 3, 1, true)
  for (const [i, room] of rooms
    .filter((o) => o.theme === 0)
    .slice(0, 7)
    .entries())
    room.phase = i + 1
  for (const id of [5, 8, 15, 19, 24, 30]) {
    const b = plan.buildings[id],
      { sx } = layout(b),
      r = random(b.seed)
    r()
    const sz = b.z + Math.min(b.d * 0.19, 0.69) * (r() - 0.5)
    shafts.push({ id, x: sx, z: sz, limit: b.z1 + 0.009, levels: b.levels })
  }
  // Closed gates and common passages extend the detailed shaft to the roof.
  const passages = []
  const bays = rooms.filter((s) => s.setting && s.k === 2)
  for (let k = 0; k < plan.buildings[24].levels; k++) {
    if (k >= 2 && k < 2 + settings.length) continue
    for (const { id, x, w, bay, back, front } of bays)
      passages.push({ id, x, w, bay, back, front, k, y: k * F })
  }
  return { rooms, shafts, passages }
}

const iron = '#474b42',
  tin = '#a5aca0',
  white = '#dfdac1',
  dark = '#191f1e',
  wood = '#764732',
  green = '#678573',
  tea = '#a16c37'
const cold = '#aeffde',
  amber = '#ffb159'
function prototype(kind) {
  const a = new ModelKit()
  const tube = (x, y, z, w, h, c, tag = 0) => a.tube(x, y, z, w, h, w, c, tag)
  const leg = (x, y, z, h, c = iron) => a.box(x, y + h / 2, z, 0.032, h, 0.032, c)
  const table = (x, z, w, d, h, c) => {
    a.box(x, h, z, w, 0.046, d, c)
    for (const s of [-1, 1])
      for (const q of [-1, 1]) leg(x + s * (w / 2 - 0.04), 0.018, z + q * (d / 2 - 0.04), h - 0.02)
  }
  if (kind === 3) {
    a.box(0, F, -0.071, 1.74, 2 * F, 0.026, '#42524b')
    for (let j = 0; j < 2; j++) {
      a.box(0.27, j * F + 0.426, -0.044, 0.61, 0.844, 0.027, '#27342f')
      a.box(0.266, j * F + 0.522, -0.022, 0.49, 0.471, 0.016, '#353936')
      a.box(0.475, j * F + 0.375, 0.006, 0.065, 0.019, 0.045, tin)
      a.box(-0.235, j * F + 0.189, 0.001, 0.18, 0.21, 0.082, '#453a2f')
    }
    for (let j = 0; j < 7; j++) {
      const x = -0.777 + j * 0.069
      tube(x, F, 0, j < 3 ? 0.058 : 0.026, 2 * F, [tin, wood, green, dark, dark, iron, dark][j])
      for (const y of [0.21, 0.94, 1.32, 1.99]) tube(x, y, 0, j < 3 ? 0.074 : 0.037, 0.037, iron)
    }
    for (let j = 0; j < 3; j++)
      a.wire(
        [
          [-0.66, 0.9, -0.01],
          [-0.27, 1.09, 0.05],
          [0.22, 1.03 + j * 0.026, 0.065],
          [0.72, 1.28, 0.04],
        ],
        0.012,
        dark,
      )
    a.box(0.46, 1.91, 0.04, 0.36, 0.1, 0.09, iron)
    a.box(0.46, 1.886, 0.1, 0.301, 0.051, 0.051, cold, 1)
    a.box(0.65, 0.48, 0.04, 0.245, 0.38, 0.081, '#494c46')
    for (let i = 0; i < 6; i++) a.box(0.65, 0.56 + i * 0.019, 0.085, 0.181, 0.009, 0.015, dark)
    return a.geometry()
  }
  // A room spans 2 x 1.33 in local coordinates. Pattern codes address real
  // tiled walls, floor inlays, crockery and exposed light sources.
  const lining = kind === 0 ? '#afbfb0' : kind === 1 ? '#73604d' : '#3c6261'
  a.box(0, 0.501, 0.016, 2, 0.996, 0.032, lining, kind === 2 ? 3 : 2)
  for (const s of [-1, 1]) {
    a.box(0.991 * s, 0.5, 0.66, 0.018, 0.99, 1.31, lining, kind === 2 ? 3 : 2)
    a.box(0.977 * s, 0.071, 0.655, 0.024, 0.112, 1.31, iron)
  }
  a.box(0, 0.012, 0.66, 1.98, 0.024, 1.32, kind === 2 ? '#785844' : '#67665a', 2)
  a.box(0, 0.975, 0.655, 1.985, 0.042, 1.31, '#34332b')
  a.box(0, 0.062, 0.042, 1.96, 0.089, 0.037, iron)
  if (kind === 0) {
    // Dental operatory, pivoting examination light, porcelain basin and instruments.
    a.box(0, 0.915, 0.73, 0.93, 0.052, 0.16, iron)
    for (const z of [0.685, 0.76]) a.box(0, 0.88, z, 0.818, 0.03, 0.03, cold, 1)
    for (let j = 0; j < 3; j++) {
      const x = -0.745 + j * 0.39
      a.box(x, 0.214, 0.214, 0.38, 0.368, 0.299, '#91a19a')
      for (let k = 0; k < 3; k++) {
        a.box(x, 0.117 + 0.101 * k, 0.371, 0.36, 0.094, 0.022, '#bdc6b9')
        a.box(x, 0.119 + 0.101 * k, 0.388, 0.131, 0.012, 0.011, iron)
      }
    }
    a.box(-0.356, 0.41, 0.204, 1.21, 0.049, 0.347, white)
    a.box(-0.567, 0.67, 0.105, 0.624, 0.352, 0.113, white)
    for (const x of [-0.716, -0.417]) a.box(x, 0.67, 0.169, 0.27, 0.302, 0.021, '#365558')
    for (let j = 0; j < 7; j++) {
      const x = -0.854 + j * 0.093
      tube(x, 0.565, 0.197, 0.048, 0.118, j % 3 ? white : tea)
      tube(x, 0.626, 0.197, 0.035, 0.022, '#913d29')
    }
    a.form('panel', 0.617, 0.825, 0.138, 0.489, 0.087, 1, white, 4)
    a.box(-0.884, 0.809, 0.184, 0.117, 0.173, 0.037, white)
    a.box(-0.884, 0.808, 0.205, 0.031, 0.115, 0.013, '#ac3327')
    a.box(-0.884, 0.808, 0.207, 0.089, 0.03, 0.013, '#ac3327')
    a.box(0.61, 0.591, 0.068, 0.45, 0.352, 0.041, dark)
    for (const x of [0.513, 0.709]) {
      a.box(x, 0.591, 0.097, 0.171, 0.289, 0.012, '#759295')
      for (let j = 0; j < 7; j++)
        a.ball(x, 0.499 + j * 0.03, 0.108, 0.083 + 0.01 * j, 0.016, 0.008, '#c9c8b9')
    }
    tube(0.041, 0.062, 0.808, 0.406, 0.08, iron)
    tube(0.041, 0.202, 0.808, 0.15, 0.276, tin)
    const seat = '#44766d'
    a.box(0.067, 0.34, 0.798, 0.397, 0.097, 0.361, seat)
    a.box(-0.217, 0.531, 0.798, 0.127, 0.478, 0.35, seat, 0, 0, 0, 0.498)
    a.box(-0.354, 0.745, 0.801, 0.129, 0.172, 0.201, seat, 0, 0, 0, 0.27)
    a.box(0.422, 0.291, 0.798, 0.376, 0.083, 0.32, seat, 0, 0, 0, -0.29)
    a.box(0.62, 0.19, 0.798, 0.09, 0.185, 0.256, iron, 0, 0, 0, 0.15)
    for (const z of [0.593, 1.005]) {
      a.rod([0.071, 0.357, z], [0.05, 0.482, z], 0.025, tin)
      a.box(-0.022, 0.488, z, 0.304, 0.038, 0.046, iron)
    }
    tube(-0.62, 0.34, 0.609, 0.045, 0.62, tin)
    a.rod([-0.62, 0.635, 0.61], [-0.33, 0.846, 0.749], 0.028, tin)
    a.rod([-0.33, 0.846, 0.749], [-0.11, 0.75, 0.783], 0.023, tin)
    a.ball(-0.104, 0.721, 0.79, 0.152, 0.084, 0.146, white)
    a.ball(-0.143, 0.691, 0.794, 0.098, 0.043, 0.104, cold, 1)
    tube(-0.548, 0.433, 0.79, 0.19, 0.063, white)
    tube(0.747, 0.181, 1.032, 0.034, 0.319, tin)
    tube(0.747, 0.326, 1.032, 0.226, 0.05, '#374740')
    for (let i = 0; i < 4; i++)
      a.rod(
        [0.747, 0.085, 1.032],
        [0.747 + 0.126 * Math.cos(i * 1.57), 0.038, 1.032 + 0.126 * Math.sin(i * 1.57)],
        0.028,
        iron,
      )
  } else {
    tube(0, 0.874, 0.717, 0.012, 0.208, dark)
    a.ball(0, 0.771, 0.717, 0.237, 0.105, 0.237, kind === 2 ? green : '#9e5432')
    a.ball(0, 0.708, 0.717, 0.093, 0.113, 0.093, amber, 1)
    if (kind === 1) {
      a.box(0.074, 0.564, 0.146, 1.701, 0.046, 0.244, wood)
      a.box(0.08, 0.787, 0.127, 1.691, 0.033, 0.212, wood)
      for (let i = 0; i < 11; i++) {
        const x = -0.688 + i * 0.143
        for (let j = 0; j < 2 + (i % 4); j++) tube(x, 0.612 + j * 0.023, 0.181, 0.106, 0.027, white)
        if (i % 3) tube(x, 0.865, 0.17, 0.071, 0.117, i % 2 ? tea : '#786444')
      }
      table(-0.14, 0.88, 1.637, 0.546, 0.377, '#ac9475')
      a.box(0.366, 0.189, 0.889, 0.381, 0.353, 0.44, '#564536')
      for (const [x, r] of [
        [0.362, 0.173],
        [-0.11, 0.136],
      ]) {
        tube(x, 0.513, 0.87, 2 * r, 0.232, tin)
        tube(x, 0.628, 0.87, 2 * r + 0.023, 0.031, white)
        tube(x, 0.645, 0.87, 2 * r - 0.02, 0.011, '#ba8846')
        for (const side of [-1, 1]) a.box(x + side * (r + 0.037), 0.567, 0.87, 0.085, 0.033, 0.051, iron)
      }
      for (let j = 0; j < 5; j++)
        for (let l = 0; l < 3; l++)
          a.ball(-0.822 + j * 0.066, 0.432, 0.731 + l * 0.086, 0.078, 0.075, 0.079, '#d8ba84')
      for (let i = 0; i < 12; i++) {
        const x = -0.925 + i * 0.023
        a.rod([x, 0.887, 0.525], [x, 0.57 + (i % 4) * 0.027, 0.532], 0.012, '#d6b980')
      }
      a.form('panel', 0.499, 0.873, 0.274, 0.637, 0.137, 1, white, 5)
      for (let i = 0; i < 4; i++) {
        const x = -0.799 + i * 0.097
        tube(x, 0.482, 1.072, 0.073, 0.174, i % 2 ? tea : '#774124')
        tube(x, 0.577, 1.072, 0.033, 0.053, i % 2 ? iron : amber)
        tube(x, 0.492, 1.072, 0.074, 0.06, white)
      }
      a.rod([0.382, 0.619, 0.91], [0.543, 0.832, 1.03], 0.015, iron)
      a.rod([-0.17, 0.634, 0.88], [-0.039, 0.784, 0.93], 0.014, wood)
      a.form('panel', -0.08, 0.228, 1.132, 0.298, 0.148, 1, white, 8)
      a.box(-0.08, 0.228, 1.123, 0.323, 0.177, 0.014, wood)
      tube(0.815, 0.177, 1.071, 0.237, 0.3, '#586e69')
      for (let i = 0; i < 3; i++) {
        a.box(-0.601, 0.105 + 0.08 * i, 1.075, 0.499, 0.075, 0.383, '#795537')
        a.box(-0.601, 0.11 + 0.08 * i, 1.269, 0.265, 0.041, 0.009, iron)
      }
    } else {
      for (const z of [0.145, 1.162]) for (const x of [-0.916, -0.401]) leg(x, 0.021, z, 0.895, wood)
      for (const h of [0.169, 0.626]) {
        a.box(-0.656, h, 0.655, 0.58, 0.064, 1.094, wood)
        a.box(-0.656, h + 0.05, 0.655, 0.523, 0.069, 1.037, '#c1b69d')
        a.box(-0.656, h + 0.12, 0.28, 0.42, 0.084, 0.201, white)
        a.box(-0.656, h + 0.103, 0.848, 0.537, 0.074, 0.55, h < 0.3 ? '#92594a' : '#536e79')
        for (let j = 0; j < 5; j++)
          a.box(-0.656, h + 0.143, 0.65 + j * 0.093, 0.534, 0.012, 0.012, '#bbaa90')
      }
      for (let j = 0; j < 5; j++) a.box(-0.505, 0.151 + j * 0.132, 1.183, 0.203, 0.029, 0.031, wood)
      a.box(0.295, 0.68, 0.068, 0.432, 0.328, 0.063, wood)
      a.form('panel', 0.295, 0.68, 0.106, 0.389, 0.287, 1, white, 6)
      a.form('panel', -0.151, 0.639, 0.051, 0.226, 0.311, 1, white, 7)
      a.tube(0.747, 0.79, 0.068, 0.229, 0.043, 0.229, wood, 0, Math.PI / 2)
      a.tube(0.747, 0.79, 0.091, 0.2, 0.008, 0.2, white, 0, Math.PI / 2)
      a.rod([0.747, 0.79, 0.101], [0.699, 0.761, 0.101], 0.012, dark)
      a.rod([0.747, 0.79, 0.101], [0.766, 0.863, 0.101], 0.01, dark)
      a.box(0.611, 0.22, 0.175, 0.534, 0.382, 0.223, wood)
      a.box(0.655, 0.489, 0.205, 0.25, 0.213, 0.201, iron)
      a.box(0.671, 0.495, 0.317, 0.183, 0.153, 0.024, '#97b1a8')
      table(0.272, 0.803, 0.61, 0.615, 0.308, wood)
      a.box(0.272, 0.338, 0.803, 0.55, 0.018, 0.552, '#29604c')
      for (let j = 0; j < 10; j++)
        for (const s of [-1, 1]) {
          a.box(0.076 + j * 0.044, 0.369, 0.803 + s * 0.213, 0.04, 0.055, 0.028, white)
          a.box(0.272 + s * 0.216, 0.369, 0.608 + j * 0.044, 0.026, 0.055, 0.041, '#afc69c')
        }
      for (let j = 0; j < 11; j++)
        a.box(
          0.17 + 0.062 * (j % 4),
          0.36,
          0.718 + Math.floor(j / 4) * 0.07,
          0.046,
          0.025,
          0.059,
          white,
          0,
          j * 0.58,
        )
      for (const [x, z] of [
        [0.27, 0.382],
        [-0.16, 0.792],
        [0.72, 0.81],
        [0.242, 1.2],
      ])
        table(x, z, 0.219, 0.214, 0.196, wood)
      for (let k = 0; k < 3; k++) {
        const x = 0.731 + k * 0.069
        tube(x, 0.087, 1.146, 0.055, 0.12, '#977433')
        tube(x, 0.164, 1.146, 0.029, 0.05, iron)
      }
    }
  }
  return a.geometry()
}

function interiorPrints() {
  return canvasMap(1024, 512, (c) => {
    c.fillStyle = '#ded3b2'
    c.fillRect(0, 0, 1024, 512)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (const [i, label, bg, fg] of [
      [0, '龍 城 牙 科', '#e0d8bf', '#99392e'],
      [1, '手 打 魚 蛋', '#903c28', '#f8dfaa'],
      [2, '家和萬事興', '#763124', '#edd09a'],
      [3, '1988', '#eee3c9', '#963426'],
      [4, '鮮 麵', '#d2b78d', '#652a1b'],
    ]) {
      c.save()
      c.translate((i % 2) * 512, Math.floor(i / 2) * 170)
      c.fillStyle = bg
      c.fillRect(0, 0, 512, 170)
      c.strokeStyle = fg
      c.lineWidth = 4
      c.strokeRect(11, 9, 490, 151)
      c.fillStyle = fg
      c.font = 'bold 89px "Songti TC",serif'
      if (i === 3) {
        c.font = 'bold 45px monospace'
        c.fillText(label, 256, 41, 415)
        c.fillStyle = '#453930'
        for (let x = 0; x < 7; x++)
          for (let y = 0; y < 4; y++) c.fillRect(x * 61 + 49, 74 + y * 20, 32, 9)
      } else c.fillText(label, 256, 92, 452)
      c.restore()
    }
  })
}
// One material program per theme. The same ballast controls the light source,
// wall falloff and the reflected colour of the examination chair.
function finish(kind, uniforms, planes) {
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    clippingPlanes: planes,
    side: kind === 3 ? T.FrontSide : T.DoubleSide,
  })
  mat.customProgramCacheKey = () => 'room' + kind
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    const attr =
      'varying vec3 localPos; varying vec3 wallN; varying float code; varying float phase;varying vec2 labelUV;varying float variant;'
    s.vertexShader =
      attr +
      'attribute float surface; attribute float ballast;attribute float roomId;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    localPos=position; wallN=normal; code=surface; phase=ballast;labelUV=uv;variant=roomId;
    if(roomId>.5){
      transformed.x*=-1.;
      if(surface>3.5)labelUV.x=1.-labelUV.x;
    }`,
      )
    s.fragmentShader =
      attr +
      'uniform float day,clockTime; uniform sampler2D wallNotes,patina;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 tint=${kind === 0 || kind === 3 ? 'vec3(.58,1.,.843)' : 'vec3(1.,.543,.222)'};
      vec3 offset=${['vec3(0.,.83,.73)', 'vec3(0.,.7,.717)', 'vec3(0.,.7,.717)', 'vec3(.46,1.885,.184)'][kind]}-localPos;
      float sq=dot(offset,offset);
      float wrap=.25+.75*max(0.,dot(normalize(wallN),normalize(offset)));
      float on=(.83+.32*variant)*(1.-day*${kind === 3 ? '.54' : '.967'});
      if(phase>.5){
        float t=mod(clockTime+phase*4.72,8.7+phase*1.127);
        float pulse=exp(-pow(abs(t-.19)*27.,2.))+.65*exp(-pow(abs(t-.294)*46.,2.));
        on*=1.-pulse*.33;
      }
      vec2 p=abs(wallN.y)>.5?localPos.xz:vec2(localPos.x+localPos.z,localPos.y);
      vec3 aging=texture2D(patina,p*1.23+vec2(variant*3.91,variant)).rgb;
      vec3 paint=diffuseColor.rgb*(.685+.34*aging.r+.17*aging.b);
      paint*=mix(vec3(1.04,.85,.78),vec3(.86,1.08,1.09),variant);
      if(code>3.5){
        float id=floor(code+.5)-4.;
        paint=texture2D(wallNotes,(vec2(mod(id,2.),2.-floor(id/2.))+labelUV*.979+.01)/vec2(2.,3.)).rgb;
      }else if(code>1.5){
        float water=1.-smoothstep(.19,.43,aging.g+.36*localPos.y);
        paint*=mix(vec3(.39,.3,.204),vec3(.7+aging.g*.47),1.-water);
        vec2 edge=abs(fract(p*vec2(7.,7.))-.5);
        float line=smoothstep(.455,.493,max(edge.x,edge.y));
        float tile=fract(dot(floor(p*7.),vec2(.318,.813))+variant);
        paint*=code<2.5?.897+tile*.15-.46*line:.92+.078*cos(p.x*92.)*sin(p.y*82.);
      }
      if(code>2.5&&code<3.5)paint*=mix(vec3(.87,1.,.9),vec3(1.41,.71,.66),variant);
      float ao=.41+.59*smoothstep(.0,.218,min(localPos.y+.022,1.019-abs(localPos.x)));
      if(${kind}!=3){
        ao*=.62+.38*smoothstep(.0,.131,.996-localPos.y);
        // Penumbra on the back wall below the shelves and above the skirting.
        float rear=1.-smoothstep(.044,.17,localPos.z);
        float under=1.-smoothstep(.0,.084,abs(localPos.y-.09));
        if(${kind}==1)under+=exp(-32.*min(abs(localPos.y-.501),abs(localPos.y-.741)));
        ao*=1.-.6*rear*under;
        if(localPos.y<.037)ao*=.48+.52*smoothstep(.23,.66,length(localPos.xz-vec2(.09,.81)));
      }
      if(${kind}==3) on*=smoothstep(.01,.45,localPos.y)*(1.-.84*smoothstep(2.04,2.2,localPos.y));
      outgoingLight=paint*ao*(vec3(.137,.159,.165)+day*.21+tint*on*wrap*1.41/(.28+sq*1.91));
      if(code>.5&&code<1.5) outgoingLight=paint*(.13+on*5.6);
      #include <opaque_fragment>
    `,
      )
  }
  return mat
}

// Alternate the furniture orientation without mirroring printed characters.
function variation(s) {
  return s.k === undefined ? 0 : ((s.id * 71 + s.k * 19) % 41) / 40
}
export class InteriorDiorama {
  constructor(scene, plan, slicer, notes = interiorPrints(), patina = null) {
    this.uniforms = {
      patina: { value: patina },
      wallNotes: { value: notes },
      day: { value: 0 },
      clockTime: { value: 0 },
    }
    this.slicer = slicer
    this.groups = []
    const { rooms, shafts } = plan.dioramas
    this.rooms = rooms
    this.shafts = shafts
    this.featured = rooms.filter((room) => room.setting)
    this.shaft = shafts.find((s) => s.id === 24)
    this.section = sectionInteriors(
      this.featured,
      this.shaft,
      plan.dioramas.passages,
      this.uniforms,
      slicer.planes,
    )
    scene.add(this.section.mesh)
    for (let kind = 0; kind < 4; kind++) {
      const slots =
        kind === 3
          ? shafts
              .filter((o) => o !== this.shaft)
              .flatMap((o) =>
                Array.from({ length: Math.floor(o.levels / 2) }, (_, i) => ({
                  ...o,
                  y: 2 * i * F,
                  back: o.z - 0.417,
                  w: 2,
                })),
              )
          : rooms.filter((o) => !o.setting && o.theme === kind)
      const geo = prototype(kind)
      const phases = new T.InstancedBufferAttribute(new Float32Array(slots.length), 1)
      geo.setAttribute('ballast', phases)
      geo.setAttribute('roomId', new T.InstancedBufferAttribute(new Float32Array(slots.length), 1))
      const mesh = new T.InstancedMesh(geo, finish(kind, this.uniforms, slicer.planes), slots.length)
      mesh.name = ['綠光牙科', '魚蛋麵檔', '麻將與上下舖', '樓梯管井'][kind]
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      scene.add(mesh)
      this.groups.push({ mesh, slots, phases, kind })
    }
    this.steam = this.makeSteam(
      rooms.filter((o) => o.theme === 1),
      slicer.planes,
    )
    scene.add(this.steam)
    this.visibleRooms = []
    this.frustum = new T.Frustum()
    this.bounds = new T.Sphere()
    this.previousView = new T.Matrix4()
    this.view = new T.Matrix4()
    this.look = new T.Vector3()
  }
  makeSteam(shops, planes) {
    const pos = [],
      seed = [],
      r = random(1818)
    for (const s of shops)
      for (let i = 0; i < 36; i++) {
        pos.push(
          s.x + ((!s.setting && variation(s) > 0.5 ? -1 : 1) * (i % 3 ? 0.362 : -0.11) * s.w) / 2,
          s.y + 0.639,
          s.back + 0.865,
        )
        seed.push(r(), r(), r(), s.court ? 24 : s.limit)
      }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('vapor', new T.Float32BufferAttribute(seed, 4))
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      clipping: true,
      clippingPlanes: planes,
      uniforms: { ...this.uniforms, px: { value: 50 }, cut: this.slicer.uniforms.cutZ },
      vertexShader: `
      #include <clipping_planes_pars_vertex>
      uniform float clockTime,px,cut; attribute vec4 vapor; varying float fade;
      void main(){
        float t=fract(vapor.x+clockTime*(.38+.36*vapor.z));
        float wave=vapor.y*6.283+t*4.;
        vec3 p=position+vec3((vapor.z-.5)*.158+.064*sin(wave)*t,t*.327,.061*cos(wave));
        fade=sin(3.14159*t)*step(cut,vapor.w);
        vec4 mvPosition=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mvPosition;
        gl_PointSize=clamp(px*(.064+.164*t),1.,68.);
        #include <clipping_planes_vertex>
      }`,
      fragmentShader: `
      #include <clipping_planes_pars_fragment>
      varying float fade;
      void main(){
        #include <clipping_planes_fragment>
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.84,.865,.796,fade*.128*(1.-smoothstep(.04,.5,d)));
      }`,
    })
    const p = new T.Points(g, m)
    p.frustumCulled = false
    p.name = '灶台热气'
    return p
  }
  update(time, day, px, camera) {
    this.uniforms.clockTime.value = time
    this.uniforms.day.value = day
    this.steam.material.uniforms.px.value = px
    const cut = this.slicer.plane.constant
    const m = this.view,
      sphere = this.bounds,
      frustum = this.frustum
    camera.updateMatrixWorld()
    m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (this.previousCut === cut && this.previousView.equals(m)) return
    this.previousCut = cut
    this.previousView.copy(m)
    frustum.setFromProjectionMatrix(m)
    const face = camera.getWorldDirection(this.look).z < 0.035
    this.visibleRooms.length = 0
    const gallery = this.section.mesh
    gallery.visible =
      face &&
      cut <= this.shaft.limit &&
      cut >= gallery.geometry.boundingBox.min.z &&
      frustum.intersectsBox(gallery.geometry.boundingBox)
    if (gallery.visible)
      for (const s of this.featured) {
        if (cut < s.back) continue
        sphere.center.set(s.x, s.y + 0.5, s.back + 0.66)
        sphere.radius = Math.hypot(s.w / 2, 0.5, 0.67)
        if (frustum.intersectsSphere(sphere)) this.visibleRooms.push(s)
      }
    for (const { mesh, slots, phases, kind } of this.groups) {
      let n = 0
      for (const s of slots) {
        if (!face || cut < s.back || (!s.court && cut > s.limit) || camera.position.z < s.back) continue
        sphere.center.set(s.x, s.y + 0.72, s.back + 0.59)
        sphere.radius = 2.1
        if (!frustum.intersectsSphere(sphere)) continue
        mesh.setMatrixAt(n, m.makeScale(s.w / 2, 1, 1).setPosition(s.x, s.y, s.back))
        mesh.geometry.attributes.roomId.setX(n, variation(s))
        phases.setX(n++, s.phase || 0)
        if (kind !== 3) this.visibleRooms.push(s)
      }
      mesh.visible = n > 0
      mesh.count = n
      if (n) {
        mesh.instanceMatrix.needsUpdate = true
        phases.needsUpdate = true
        mesh.geometry.attributes.roomId.needsUpdate = true
      }
      if (kind === 1) this.steam.visible = this.visibleRooms.some((s) => s.theme === 1)
    }
  }
}
