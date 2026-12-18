import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { ModelKit } from '../core/ModelKit.js'
import { market, planShops, reserveArcade } from './ArcadeFootprint.js'
import { S, shopMaterials } from '../materials/ShopMaterials.js'
import { random } from './plan.js'
import { bakeStreetField, roofGaps } from './StreetLightField.js'
import { lampZ } from './WetLanes.js'

const pi = Math.PI,
  half = pi / 2
const steel = '#a19d89',
  iron = '#535852',
  black = '#191c1b',
  rust = '#663f30',
  wood = '#805538',
  jade = '#94E8C6',
  amber = '#F2A149',
  cream = '#d1c8ac',
  blue = '#345467',
  red = '#94352b',
  green = '#24483c',
  chalk = '#e9e2ca'
const sides = [-1, 1]
const pick = (r, a) => a[Math.floor(r() * a.length)]

function fluted(shutter) {
  const g = shutter ? new T.PlaneGeometry(1, 1, 1, 128) : new T.PlaneGeometry(1, 1, 136, 1)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const coord = shutter ? p.getY(i) : p.getX(i)
    p.setZ(i, -Math.cos((coord + 0.5) * pi * (shutter ? 64 : 68)) * (shutter ? 0.012 : 0.017))
  }
  g.computeVertexNormals()
  return g
}
const shapes = {
  cushion: new RoundedBoxGeometry(1, 1, 1, 2, 0.162),
  wheel: new T.TorusGeometry(0.5, 0.025, 5, 32),
  hood: new T.CylinderGeometry(0.16, 0.5, 1, 20, 1, true),
  pole: new T.CylinderGeometry(0.5, 0.5, 1, 24, 1, true),
  beam: new T.CylinderGeometry(0.04, 0.5, 1, 20, 1, true),
  roof: fluted(false),
  shutter: fluted(true),
}
const ink = '#ffffff'
const transparent = [S.glass, S.frosted, S.beam, S.plastic]

// At exhibit scale a pipe is less than one pixel across. Keep its
// location and extent while reducing the number of radial segments.
function distantGeometry(proto, detail) {
  let low
  if (proto === shapes.cushion) low = new T.BoxGeometry()
  else if (proto === shapes.wheel) low = new T.TorusGeometry(0.5, 0.036, 3, 10)
  else if (proto === shapes.shutter || proto === shapes.roof) low = new T.PlaneGeometry()
  else if (proto.type === 'SphereGeometry') low = new T.SphereGeometry(0.5, 5, 4)
  else if (proto.type === 'CylinderGeometry' && proto.parameters.radialSegments === 10)
    low = new T.CylinderGeometry(0.5, 0.5, 1, 4, 1, true)
  if (!low) return detail
  for (const key of ['shopInfo', 'shopStyle']) low.setAttribute(key, detail.attributes[key])
  return low
}

class ShopBatch extends ModelKit {
  constructor() {
    super()
    this.batches = new Map()
    this.pots = []
    this.clearance = Infinity
    this.bounds = new T.Box3()
  }
  site(shop) {
    const { x, z, yaw, open, kind } = shop
    this.at(x, 0, z, yaw)
    this.room = [x, z, yaw, open ? ' ABCDE'.indexOf(kind) : 0]
    this.shop = shop
  }
  put(geo, color, code = 0) {
    this.transform.updateMatrix()
    const mat = new T.Matrix4().multiplyMatrices(this.origin, this.transform.matrix)
    const finish = transparent.includes(code)
      ? 'glass'
      : code === S.shutter
        ? 'shutter'
        : code === S.pool
          ? 'pool'
          : code === S.mirror
            ? 'mirror'
            : code >= S.print
              ? 'paper'
              : geo === shapes.roof || geo === shapes.hood
                ? 'sheet'
                : 'opaque'
    const key = finish + geo.uuid
    if (!this.batches.has(key)) this.batches.set(key, { geo, finish, rows: [] })
    if (!geo.boundingBox) geo.computeBoundingBox()
    const box = geo.boundingBox.clone().applyMatrix4(mat)
    this.bounds.union(box)
    let mount = box.min.z
    if (this.shop && code !== S.pool && box.min.y < 2.08) {
      const { arm, side } = this.shop,
        axis = arm ? 'z' : 'x'
      const sign = arm ? -side : side
      const edge = sign * (sign < 0 ? box.max[axis] : box.min[axis])
      this.clearance = Math.min(this.clearance, edge)
    }
    // Remove projections anchored to the discarded, north-facing frontage.
    if (this.shop?.arm === 1 && this.shop.side === -1 && this.transform.position.z > 0)
      mount = Math.max(mount, this.shop.z - 0.045)
    this.batches.get(key).rows.push({ mat, color, code, info: this.room, mount })
  }
  shape(key, x, y, z, w, h, d, c, k = 0, rx = 0, ry = 0, rz = 0) {
    const t = this.transform
    t.position.set(x, y, z)
    t.scale.set(w, h, d)
    t.rotation.set(rx, ry, rz, 'YXZ')
    this.put(shapes[key], c, k)
  }
  ring(x, y, z, d, c, k = 0, rx = 0, ry = 0) {
    this.shape('wheel', x, y, z, d, d, d, c, k, rx, ry)
  }
  panel(x, y, z, w, h, code, ry = 0, rz = 0, c = ink) {
    this.form('panel', x, y, z, w, h, 1, c, code, 0, ry, rz)
  }
  print(x, y, z, w, h, slot, ry = 0, rz = 0) {
    this.panel(x, y, z, w, h, S.print + slot, ry, rz)
  }
  wire(points, d, c = black, k = 0, steps = 9) {
    const pts = new T.CatmullRomCurve3(points.map((a) => new T.Vector3(...a))).getPoints(steps)
    for (let i = 1; i < pts.length; i++) this.rod(pts[i - 1].toArray(), pts[i].toArray(), d, c, k)
  }
  pour(x, y, z) {
    this.pots.push(new T.Vector3(x, y, z).applyMatrix4(this.origin))
  }
  finish(group, materials, slicer) {
    const batches = []
    for (const { geo, finish, rows } of this.batches.values()) {
      rows.sort((a, b) => a.mount - b.mount)
      const g = geo.clone(),
        count = rows.length
      const obj = new T.InstancedMesh(g, materials[finish], count)
      const room = new Float32Array(count * 4),
        code = new Float32Array(count),
        mount = new Float32Array(count)
      rows.forEach((v, i) => {
        obj.setMatrixAt(i, v.mat)
        obj.setColorAt(i, new T.Color(v.color))
        room.set(v.info, 4 * i)
        code[i] = v.code
        mount[i] = v.mount
      })
      g.setAttribute('shopInfo', new T.InstancedBufferAttribute(room, 4))
      g.setAttribute('shopStyle', new T.InstancedBufferAttribute(code, 1))
      obj.name = '街鋪 · ' + finish + ' · ' + geo.type
      if (!obj.material.transparent) obj.renderOrder = geo.type === 'BoxGeometry' ? -6 : -5
      obj.computeBoundingSphere()
      group.add(obj)
      batches.push({ mesh: obj, mount, detail: g, low: distantGeometry(geo, g) })
    }
    slicer.registerInstances(batches)
    return batches
  }
}

function frontage(a, shop, r) {
  const { kind, open, width: w, side } = shop,
    b = w / 2
  const h = market.height,
    d = market.depth
  const type = kind === 'C' ? S.china : kind === 'A' || kind === 'B' ? S.tile : S.wall
  const tint =
    kind === 'C' ? chalk : kind === 'A' ? '#bbcfb5' : kind === 'D' ? '#8a7759' : '#a6a58b'
  // Inner faces are exactly 1.80 behind the entrance. Each bay retains
  // independent jambs and reveals, even behind a closed shutter.
  a.box(0, 0.048, -0.88, w - 0.005, 0.08, 1.96, '#897f67', S.china)
  a.box(0, h / 2, -d - 0.04, w - 0.005, h, 0.08, tint, type)
  a.box(0, h + 0.105, -0.861, w - 0.006, 0.21, 1.99, '#827967', S.wall)
  a.box(0, 3.22, -0.29, w - 0.01, 0.27, 0.61, '#78796e', S.wall)
  a.box(0, 3.74, -0.112, w - 0.003, 1.066, 0.222, '#635f54', S.wall)
  a.box(0, 0.078, 0.048, w - 0.02, 0.11, 0.21, '#79766b', S.zinc)
  for (const s of sides) {
    a.box(s * (b - 0.052), 1.49, -0.887, 0.098, 2.82, 1.818, tint, type)
    a.box(s * (b - 0.079), 1.51, 0.055, 0.154, 3.018, 0.227, '#777869', S.wall)
    a.box(s * (b - 0.182), 1.32, 0.023, 0.043, 2.51, 0.076, iron, S.zinc)
    a.box(s * (b - 0.108), 0.19, -0.89, 0.026, 0.19, 1.73, green, S.zinc)
    a.box(s * (b - 0.121), 2.385, -0.874, 0.045, 0.072, 1.76, iron, S.steel)
  }
  a.box(0, 0.174, -1.787, w - 0.19, 0.18, 0.041, green, S.zinc)
  const id = { A: 0, B: 1, C: open ? 2 : 5, D: 3, E: 4, F: pick(r, [5, 6, 7]) }[kind]
  const signY = 2.49 + r() * 0.08
  a.box(0, signY, 0.103, w - 0.21, 0.484, 0.155, rust, S.zinc)
  a.print(0, signY, 0.183, w - 0.267, 0.43, id)
  const top = 2.956 + r() * 0.15,
    pitch = 0.205 + r() * 0.17,
    material = pick(r, [S.canvas, S.plastic, S.zinc])
  const cloth = material === S.canvas ? cream : material === S.plastic ? '#827966' : '#666961'
  a.shape('roof', 0, top - 0.105, 0.376, w - 0.032, 0.78, 1, cloth, material, -half + pitch)
  const lip = top - 0.105 - 0.39 * Math.sin(pitch)
  a.box(0, lip, 0.747, w - 0.03, 0.048, 0.052, iron, S.zinc)
  if (material === S.canvas) a.box(0, lip - 0.072, 0.729, w - 0.05, 0.14, 0.018, cream, S.canvas)
  for (const s of sides) {
    const x = s * (b - 0.21)
    a.rod([x, top - 0.054, 0.01], [x, lip - 0.016, 0.739], 0.03, iron, S.zinc)
    a.rod([x, 2.45, 0.014], [x, lip - 0.036, 0.66], 0.021, steel, S.zinc)
    a.wire(
      [
        [x, 3.03, 0.08],
        [x + 0.07, lip - 0.14, 0.47],
        [x - 0.038, lip - 0.1 - r() * 0.34, 0.512],
        [x - 0.075, lip, 0.66],
      ],
      0.012,
    )
  }
  // Blade signs face both directions along the alley.
  const sx = side * (b - 0.327),
    sy = 1.9 + 0.29 * r()
  const bladeHeight = kind === 'C' ? 1.265 : kind === 'B' ? 1.048 : 1.128
  for (const y of [sy - 0.481, sy + 0.483]) {
    a.box(sx, y, 0.348, 0.043, 0.047, 0.631, rust, S.zinc)
    a.rod([sx, y - 0.169, 0.066], [sx, y, 0.44], 0.024, iron, S.zinc)
  }
  a.box(sx, sy, 0.447, 0.115, bladeHeight, 0.468, iron, S.zinc)
  a.rod([sx, sy + bladeHeight * 0.5, 0.576], [sx, lip, 0.697], 0.018, iron, S.steel)
  for (const s of sides) {
    a.print(sx + s * 0.059, sy, 0.447, 0.428, bladeHeight - 0.042, id + 8, s * half)
    for (const t of sides) {
      a.box(sx + s * 0.064, sy, 0.447 + t * 0.218, 0.021, bladeHeight, 0.015, iron, S.steel)
      a.box(
        sx + s * 0.064,
        sy + t * (bladeHeight * 0.5 - 0.01),
        0.447,
        0.018,
        0.019,
        0.453,
        iron,
        S.zinc,
      )
      for (const edge of sides)
        a.tube(
          sx + s * 0.078,
          sy + t * (bladeHeight * 0.5 - 0.041),
          0.447 + edge * 0.187,
          0.018,
          0.011,
          0.018,
          steel,
          S.steel,
          0,
          0,
          half,
        )
    }
  }
  const drop = !open ? 2.36 : kind === 'A' ? 0.5 + r() * 0.33 : 0.137 + r() * 0.12
  a.shape('shutter', 0, 2.47 - drop / 2, 0.069, w - 0.379, drop, 1, '#a6aaa6', S.shutter)
  a.box(0, 2.47 - drop, 0.077, w - 0.356, 0.064, 0.093, iron, S.zinc)
  if (open) {
    const cold = kind === 'C' || kind === 'A'
    a.form(
      'panel',
      0,
      0.02,
      0.614,
      w * 0.881,
      2.78,
      1,
      cold ? (kind === 'A' ? '#cde4d7' : jade) : amber,
      S.pool,
      -half,
    )
    if (kind === 'D') {
      a.tube(0, 2.66, -0.72, 0.019, 0.49, 0.019, black)
      a.ball(0, 2.36, -0.72, 0.109, 0.155, 0.109, amber, S.bulb)
    } else {
      a.box(0, 2.771, -0.91, 1.48, 0.084, 0.21, '#797a68', S.zinc)
      for (const k of sides)
        a.rod(
          [-0.683, 2.704, -0.91 + k * 0.056],
          [0.683, 2.704, -0.91 + k * 0.056],
          0.042,
          kind === 'C' ? jade : kind === 'A' ? '#fff0ca' : '#ffcc89',
          kind === 'C' ? S.tube : S.white,
        )
    }
    a.print(b - 0.102, 1.52, -1.111, 0.322, 0.431, 25, -half)
  } else {
    for (let i = 0; i < 3; i++)
      a.print(
        i === 0 ? -0.74 : i === 1 ? 0.6 : -0.415,
        1.02 + r() * 0.74,
        0.088 + i * 0.001,
        0.28 + r() * 0.069,
        0.385 + r() * 0.13,
        18 + (i % 2),
        0,
        (r() - 0.5) * 0.256,
      )
    a.print(-b + 0.111, 1.18, 0.172, 0.21, 0.33, 19, 0, -0.09)
    a.box(0, 0.17, 0.136, 0.081, 0.14, 0.05, '#6b573a', S.steel)
    a.ring(0, 0.25, 0.141, 0.067, steel, S.steel)
    for (let j = 0; j < 3; j++)
      a.box(
        b - 0.32 - j * 0.153,
        0.505 + j * 0.061,
        0.241,
        0.135,
        0.91 + j * 0.13,
        0.058,
        wood,
        S.timber,
        -0.19,
        0,
        0.14 + j * 0.06,
      )
  }
}

function stool(a, x, z, tint, lift = 0) {
  const y = 0.383 + lift
  a.shape('pole', x, y, z, 0.319, 0.068, 0.319, tint, S.enamel)
  a.tube(x, y + 0.024, z, 0.297, 0.022, 0.297, tint, S.enamel)
  a.ring(x, y + 0.03, z, 0.268, tint, 0, half)
  a.ring(x, y - 0.142, z, 0.255, tint, 0, half)
  for (const dx of sides)
    for (const dz of sides)
      a.rod(
        [x + 0.08 * dx, y - 0.033, z + 0.08 * dz],
        [x + 0.12 * dx, 0.092 + lift, z + 0.12 * dz],
        0.041,
        tint,
      )
}

function bottle(a, x, y, z, c, h = 0.255) {
  a.tube(x, y + h * 0.298, z, 0.071, h * 0.584, 0.071, c, S.bottle)
  a.ball(x, y + h * 0.581, z, 0.072, h * 0.248, 0.072, c, S.bottle)
  a.tube(x, y + h * 0.79, z, 0.036, h * 0.42, 0.036, c, S.bottle)
  a.tube(x, y + h, z, 0.04, 0.019, 0.04, cream, S.steel)
  a.tube(x, y + h * 0.33, z, 0.073, h * 0.26, 0.073, cream)
  a.print(x, y + h * 0.33, z + 0.0375, 0.056, h * 0.223, 32)
  a.tube(x, y + 0.012, z, 0.072, 0.014, 0.072, c, S.bottle)
}

function grocery(a, b, r) {
  const palette = [green, '#b37035', red, cream, '#727a4e', blue, '#baa66e']
  for (const x of [-1.17, -0.011, 1.17]) a.box(x, 1.08, -1.56, 0.054, 1.972, 0.364, wood, S.timber)
  for (let j = 0; j < 3; j++) {
    const y = 0.356 + j * 0.56
    a.box(0, y, -1.548, 2.53, 0.06, 0.401, wood, S.timber)
    for (let i = 0; i < 18; i++) {
      const x = -1.087 + 0.128 * i,
        tint = pick(r, palette),
        h = 0.193 + r() * 0.143
      if (j === 2 && i < 10) bottle(a, x, y + 0.032, -1.433, tint, h + 0.064)
      else if (i % 5 < 2) {
        for (let q = 0; q < 2; q++) {
          const v = y + 0.127 + q * 0.184
          a.tube(x, v, -1.474, 0.107, 0.183, 0.107, tint)
          a.tube(x, v + 0.077, -1.474, 0.113, 0.016, 0.113, steel, S.steel)
          a.print(x, v, -1.416, 0.092, 0.112, 32 + Math.floor(r() * 4))
        }
      } else {
        a.box(x, y + 0.034 + h * 0.5, -1.462, 0.117, h, 0.191, tint)
        a.print(x, y + 0.034 + h * 0.5, -1.364, 0.11, h * 0.82, 32 + Math.floor(r() * 4))
      }
    }
  }
  const x = b - 0.561
  a.shape('cushion', x, 1.004, -0.248, 0.722, 1.836, 0.684, '#b6b79f', S.cooler)
  for (const y of [0.208, 1.892]) a.box(x, y, 0.084, 0.723, 0.036, 0.151, iron, S.zinc)
  a.box(x, 0.984, 0.045, 0.721, 1.682, 0.153, iron, S.steel)
  for (let j = 0; j < 5; j++)
    a.box(x, 0.145 + j * 0.029, 0.128, 0.574, 0.011, 0.037, black, S.steel)
  a.box(x, 0.985, 0.119, 0.633, 1.412, 0.042, green)
  a.box(x, 1.76, 0.129, 0.616, 0.217, 0.029, '#dbf2de', S.fridge)
  a.print(x, 1.767, 0.148, 0.535, 0.21, 20)
  for (let j = 0; j < 4; j++) {
    const y = 0.313 + 0.325 * j
    a.box(x, y, 0.211, 0.651, 0.028, 0.182, steel, S.steel)
    for (let i = 0; i < 5; i++)
      bottle(
        a,
        x - 0.224 + i * 0.112,
        y + 0.017,
        0.193,
        pick(r, [green, '#90412a', '#c68b39', blue]),
      )
  }
  for (const s of sides) {
    a.box(x + s * 0.333, 0.968, 0.216, 0.052, 1.406, 0.245, iron, S.steel)
    a.box(x + s * 0.286, 0.965, 0.264, 0.022, 1.31, 0.019, '#dbf5ef', S.fridge)
  }
  a.panel(x, 0.969, 0.335, 0.612, 1.382, S.glass)
  for (let j = 0; j < 10; j++)
    a.box(x - 0.365, 0.312 + 0.021 * j, -0.27, 0.012, 0.01, 0.415, iron, S.zinc)
  a.print(x - 0.369, 1.138, -0.281, 0.268, 0.391, 18, -half, 0.088)
  for (const y of [0.837, 1.26]) a.box(x - 0.247, y, 0.372, 0.044, 0.034, 0.078, steel, S.steel)
  a.tube(x - 0.247, 1.048, 0.41, 0.035, 0.451, 0.035, cream, S.steel)
  a.print(x - 0.366, 0.814, -0.178, 0.125, 0.146, 35, -half, -0.093)
  a.print(x - 0.366, 1.484, -0.254, 0.182, 0.19, 34, -half, 0.052)
  for (const y of [0.28, 1.657]) a.box(x, y, 0.33, 0.671, 0.044, 0.036, steel, S.steel)
  // Returnable bottles in two worn wooden cases on the compressor.
  for (let j = 0; j < 2; j++) {
    const ly = 1.985 + 0.136 * j,
      dx = x - 0.014 * j
    a.box(dx, ly, -0.197, 0.581, 0.118, 0.391, wood, S.timber)
    for (const y of [-0.06, 0.06])
      a.box(dx, ly + y, -0.197, 0.59, 0.024, 0.405, '#977c54', S.timber)
    for (const u of sides) a.box(dx + u * 0.243, ly, 0.015, 0.039, 0.14, 0.029, iron, S.zinc)
    a.print(dx, ly, 0.003, 0.231, 0.093, 32)
  }
  for (let j = 0; j < 6; j++)
    bottle(a, x - 0.213 + j * 0.087, 2.087, -0.213, j % 3 ? green : '#7c4d31', 0.24)

  a.box(-0.46, 0.495, -0.528, 1.43, 0.83, 0.396, wood, S.timber)
  a.box(-0.46, 0.94, -0.51, 1.49, 0.065, 0.471, '#9d835d', S.timber)
  // Tongue-and-groove counter with an enamel scale and a shop ledger.
  for (let i = 0; i < 12; i++) {
    const x = -1.115 + 0.119 * i
    a.box(x, 0.485, -0.321, 0.116, 0.772, 0.024, i % 4 === 1 ? '#784a2e' : '#906342', S.timber)
    for (const y of [0.142, 0.835]) a.tube(x, y, -0.307, 0.012, 0.009, 0.012, iron, S.zinc, half)
  }
  for (const y of [0.103, 0.876]) a.box(-0.46, y, -0.301, 1.434, 0.049, 0.045, '#6e442c', S.timber)
  a.print(-0.116, 0.526, -0.305, 0.332, 0.404, 32, 0, -0.036)
  a.print(-0.917, 0.587, -0.304, 0.239, 0.294, 34, 0, 0.042)
  const sx = 0.045
  a.shape('cushion', sx, 1.008, -0.486, 0.329, 0.069, 0.31, green, S.enamel)
  a.shape('cushion', sx, 1.132, -0.512, 0.236, 0.223, 0.186, '#436a56', S.enamel)
  a.tube(sx, 1.146, -0.407, 0.223, 0.074, 0.223, cream, S.plain, half)
  a.ring(sx, 1.146, -0.37, 0.218, steel, S.steel)
  for (let i = -13; i <= 13; i++) {
    const t = i * 0.197,
      h = i % 3 === 0 ? 0.027 : 0.014
    a.box(
      sx + Math.sin(t) * 0.089,
      1.146 + Math.cos(t) * 0.089,
      -0.368,
      0.004,
      h,
      0.004,
      black,
      S.plain,
      0,
      0,
      -t,
    )
  }
  a.rod([sx, 1.141, -0.363], [sx - 0.016, 1.22, -0.363], 0.006, red)
  a.tube(sx, 1.146, -0.362, 0.022, 0.01, 0.022, iron, S.steel, half)
  a.tube(sx, 1.267, -0.493, 0.071, 0.066, 0.071, iron, S.steel)
  a.shape('hood', sx, 1.316, -0.493, 0.314, 0.059, 0.314, '#b9b7ac', S.steel, pi)
  a.ring(sx, 1.345, -0.493, 0.315, steel, S.steel, half)
  for (let j = 0; j < 4; j++)
    a.box(
      -0.264,
      0.981 + 0.009 * j,
      -0.453,
      0.184,
      0.009,
      0.233,
      j ? '#d5c5a2' : red,
      S.plain,
      0,
      0.08 - j * 0.054,
    )
  a.rod([-0.336, 1.021, -0.533], [-0.213, 1.021, -0.401], 0.014, '#b58031')
  for (let j = 0; j < 6; j++) {
    const x = -1.067 + (j % 4) * 0.165 + (j > 3 ? 0.067 : 0)
    const z = j > 3 ? -0.617 : -0.408 + 0.023 * Math.sin(4 * j)
    const h = 0.175 + r() * 0.101 + (j > 3 ? 0.069 : 0)
    a.shape('pole', x, 0.973 + h / 2, z, 0.14, h, 0.14, pick(r, palette), S.enamel)
    a.ring(x, 0.985, z, 0.136, steel, S.steel, half)
    a.tube(x, 0.977 + h, z, 0.149, 0.027, 0.149, j === 2 ? green : red, S.enamel)
    a.print(x, 0.969 + h * 0.53, z + 0.071, 0.098, 0.122, 32 + (j % 4), 0, (j - 2) * 0.026)
  }
  stool(a, -0.67, 0.235, red)
  stool(a, -0.67, 0.235, blue, 0.127)
}

function noodles(a, b, r) {
  const offset = a.origin.clone()
  a.origin.multiply(new T.Matrix4().makeTranslation(-0.45, 0, 0))
  const x = 0.19
  a.box(x, 0.554, 0.05, 1.46, 0.786, 0.737, '#919084', S.steel)
  a.shape('cushion', x, 0.961, 0.052, 1.529, 0.071, 0.813, '#b9b7ac', S.steel)
  a.box(x, 0.947, 0.458, 1.505, 0.044, 0.023, iron, S.zinc)
  for (const u of sides) {
    a.box(x + u * 0.71, 0.548, 0.421, 0.026, 0.764, 0.042, steel, S.steel)
    for (let j = 0; j < 5; j++)
      a.tube(x + u * 0.707, 0.237 + j * 0.145, 0.444, 0.018, 0.012, 0.018, iron, S.zinc, half)
  }
  a.box(x, 0.52, 0.428, 1.352, 0.606, 0.029, green, S.zinc)
  a.print(x, 0.545, 0.446, 1.256, 0.444, 21)
  for (const s of sides)
    for (const u of sides) a.ring(x + s * 0.553, 0.143, 0.041 + u * 0.306, 0.179, iron, S.steel)
  // Side display case and a separate open boiling well.
  for (const sx of [0.237, 0.9])
    for (const z of [-0.214, 0.379]) a.tube(sx, 1.335, z, 0.029, 0.714, 0.029, steel, S.steel)
  a.panel(0.57, 1.32, 0.384, 0.667, 0.643, S.glass)
  a.panel(0.907, 1.32, 0.089, 0.578, 0.648, S.glass, half)
  a.shape('cushion', 0.57, 1.704, 0.086, 0.737, 0.052, 0.654, '#767971', S.steel)
  for (const y of [1.018, 1.308, 1.683]) {
    a.box(0.57, y, 0.387, 0.706, 0.026, 0.037, iron, S.steel)
    a.box(0.906, y, 0.085, 0.034, 0.027, 0.625, steel, S.steel)
  }
  // Nested rice bowls, a crock of chopsticks and a pair of cruets.
  for (let j = 0; j < 5; j++) {
    a.shape('hood', 0.69, 1.766 + j * 0.026, 0.148, 0.186, 0.069, 0.186, cream, S.china, pi)
    a.ring(0.69, 1.796 + j * 0.026, 0.148, 0.184, blue, S.enamel, half)
  }
  a.tube(0.395, 1.806, 0.21, 0.12, 0.155, 0.12, red, S.enamel)
  for (let j = 0; j < 17; j++) {
    const x = 0.395 + (r() - 0.5) * 0.078,
      z = 0.21 + (r() - 0.5) * 0.072
    a.rod(
      [x, 1.848, z],
      [x + (r() - 0.5) * 0.065, 2.014 + r() * 0.069, z + (r() - 0.5) * 0.052],
      0.008,
      j % 5 ? '#b89663' : rust,
    )
  }
  bottle(a, 0.364, 1.732, -0.116, '#6a2718', 0.227)
  bottle(a, 0.457, 1.732, -0.124, '#7c5330', 0.197)
  for (let j = 0; j < 2; j++) {
    const y = 1.026 + j * 0.286
    a.shape('cushion', 0.57, y, 0.094, 0.615, 0.026, 0.481, iron, S.steel)
    for (const s of sides) {
      a.box(0.57, y + 0.029, 0.094 + s * 0.234, 0.617, 0.054, 0.014, '#a49983', S.steel)
      a.box(0.57 + s * 0.302, y + 0.029, 0.094, 0.014, 0.056, 0.471, steel, S.steel)
    }
    for (let i = 0; i < 65; i++) {
      const upper = i >= 40
      const x = 0.312 + (i % 8) * 0.071 + r() * 0.024 + Number(upper) * 0.02
      const z = 0.265 - 0.084 * (Math.floor(i / 8) % 5) + r() * 0.019 - Number(upper) * 0.027
      const d = 0.061 + r() * 0.022
      const c = pick(r, j ? ['#d9ba7f', '#bb9b6b', '#ceab77'] : ['#b56f31', '#aa5b2b', '#c58441'])
      const height = y + 0.046 + (upper ? 0.055 : 0) + r() * 0.015
      if (upper && ((i * 13 + j * 5) % 19 < 5 || i % 8 === 7)) continue
      a.ball(x, height, z, d, 0.066, d * 1.025, c, S.food)
    }
  }
  const pot = -0.166
  a.shape('pole', pot, 1.104, 0.09, 0.497, 0.224, 0.497, '#9a9e96', S.steel)
  for (const y of [1.014, 1.037, 1.189, 1.208]) a.ring(pot, y, 0.09, 0.49, iron, S.steel, half)
  for (const s of sides) a.box(pot + s * 0.242, 1.161, 0.09, 0.043, 0.064, 0.051, iron, S.steel)
  for (let j = 0; j < 13; j++) {
    const theta = pi * 2 * r(),
      d = r() * 0.184
    a.ball(
      pot + d * Math.sin(theta),
      1.221,
      0.09 + d * Math.cos(theta),
      0.039,
      0.016,
      0.048,
      '#b17d36',
      S.food,
    )
  }
  a.tube(pot, 1.218, 0.09, 0.465, 0.013, 0.465, '#673f18', S.broth)
  a.ring(pot, 1.23, 0.09, 0.505, '#c7c1ab', S.steel, half)
  for (const s of sides) a.ring(pot + s * 0.273, 1.17, 0.09, 0.097, iron, S.steel, half)
  a.rod([-0.21, 1.18, 0.18], [-0.502, 1.525, 0.23], 0.016, steel, S.steel)
  a.pour(pot, 1.22, 0.09)
  a.tube(-0.14, 2.554, 0.192, 0.018, 0.723, 0.018, black)
  a.tube(-0.14, 2.227, 0.192, 0.11, 0.162, 0.11, iron, S.zinc)
  a.shape('hood', -0.14, 2.145, 0.192, 0.49, 0.16, 0.49, green, S.enamel)
  a.ring(-0.14, 2.068, 0.192, 0.46, iron, S.steel, half)
  a.ball(-0.14, 2.063, 0.192, 0.122, 0.153, 0.122, amber, S.bulb)
  a.shape('beam', -0.14, 1.586, 0.192, 0.93, 0.915, 0.93, amber, S.beam)
  a.origin.copy(offset)
  a.print(0.662, 1.79, -1.785, 0.717, 0.908, 16)
  a.print(-b + 0.104, 1.427, -0.846, 0.374, 0.493, 34, half, -0.046)
  a.box(0.796, 0.52, -1.492, 1.093, 0.871, 0.505, '#65513d', S.timber)
  a.box(0.796, 0.979, -1.492, 1.118, 0.073, 0.544, iron, S.steel)
  for (let j = 0; j < 5; j++)
    bottle(a, 0.519 + j * 0.116, 1.024, -1.39, j % 2 ? green : '#804628', 0.185 + r() * 0.116)
  for (let j = 0; j < 4; j++) {
    a.box(0.923, 0.245 + j * 0.19, -1.225, 0.639, 0.172, 0.035, wood, S.timber)
    a.box(0.922, 0.283 + j * 0.19, -1.192, 0.145, 0.034, 0.035, steel, S.steel)
  }
  a.tube(-0.644, 0.81, -1.097, 0.768, 0.064, 0.768, '#a79c84', S.steel)
  for (const s of sides)
    a.rod(
      [-0.644 + s * 0.235, 0.098, -1.201],
      [-0.644 - s * 0.236, 0.789, -1.051],
      0.036,
      iron,
      S.steel,
    )
  for (const [u, z] of [
    [-1.173, -0.97],
    [-0.125, -1.16],
    [-0.843, -0.532],
  ])
    stool(a, u, z, red)
  for (let j = 0; j < 2; j++) bottle(a, -0.811 + j * 0.086, 0.844, -1.221, j ? red : green, 0.183)
  a.shape('hood', -0.474, 0.91, -1.045, 0.215, 0.121, 0.215, cream, S.china, pi)
}

function chair(a, x, z, dental) {
  const leather = dental ? '#416158' : '#693827'
  a.tube(x, 0.154, z, 0.552, 0.111, 0.552, iron, S.steel)
  a.tube(x, 0.337, z, 0.151, 0.295, 0.151, steel, S.steel)
  a.shape('cushion', x, 0.497, z, 0.541, 0.158, 0.51, leather)
  a.shape('cushion', x, 0.871, z - 0.344, 0.529, 0.727, 0.144, leather, 0, dental ? -0.47 : -0.19)
  for (const s of sides)
    a.rod(
      [x + s * 0.204, 0.602, z - 0.202],
      [x + s * 0.204, 1.154, z - (dental ? 0.49 : 0.32)],
      0.009,
      '#af855d',
    )
  const rear = dental ? -0.55 : -0.432
  a.box(x, 1.234, z + rear, 0.052, 0.271, 0.061, steel, S.steel)
  a.shape('cushion', x, 1.339, z + rear, 0.323, 0.153, 0.152, leather)
  for (const s of sides) {
    a.rod(
      [x + s * 0.26, 0.452, z + 0.191],
      [x + s * 0.309, 0.742, z + 0.191],
      0.026,
      steel,
      S.steel,
    )
    a.shape('cushion', x + s * 0.305, 0.737, z, 0.082, 0.064, 0.461, black)
    a.rod([x + s * 0.19, 0.455, z + 0.202], [x + s * 0.19, 0.249, z + 0.57], 0.026, steel, S.steel)
  }
  a.box(x, 0.267, z + 0.54, 0.469, 0.06, 0.159, black)
  if (dental) a.shape('cushion', x, 0.388, z + 0.36, 0.443, 0.129, 0.381, leather, 0, 0.47)
}

function dentist(a, b) {
  const pane = b - 0.337
  // Two sliding leaves, with a clear view into the treatment bay.
  for (const s of sides) {
    const x = s * (pane * 0.5 + 0.165),
      z = -0.041 + s * 0.035
    a.panel(x, 1.207, z, pane, 2.196, S.frosted)
    for (const u of sides) {
      a.box(x + u * pane * 0.5, 1.207, z, 0.038, 2.196, 0.047, iron, S.steel)
      a.box(x, 1.207 + u * 1.074, z, pane, 0.055, 0.045, iron, S.steel)
    }
    a.box(x, 0.481, z, pane, 0.074, 0.042, steel, S.steel)
    a.box(x - s * (pane * 0.5 - 0.112), 1.062, z + 0.035, 0.023, 0.27, 0.043, steel, S.steel)
  }
  a.print(-pane * 0.5 - 0.165, 1.455, 0.021, 0.635, 0.875, 17)
  chair(a, 0.097, -0.786, true)
  a.box(0.042, 2.085, -1.756, 0.89, 0.505, 0.056, '#deebe0', S.fridge)
  for (const s of sides) a.box(s * 0.16, 2.083, -1.719, 0.212, 0.27, 0.011, '#4d675d', S.zinc)
  a.tube(-0.367, 1.034, -1.297, 0.054, 1.804, 0.054, steel, S.steel)
  a.rod([-0.367, 1.903, -1.297], [0.161, 2.032, -0.753], 0.047, cream, S.steel)
  a.rod([0.161, 2.032, -0.753], [0.097, 1.737, -0.566], 0.037, iron, S.steel)
  a.ball(0.09, 1.697, -0.539, 0.331, 0.171, 0.188, steel, S.steel)
  a.ball(0.09, 1.661, -0.496, 0.25, 0.113, 0.14, '#ccffdf', S.fridge)
  for (const y of [0.291, 0.65, 0.944]) a.box(0.891, y, -0.757, 0.564, 0.036, 0.396, steel, S.steel)
  for (const s of sides)
    for (const u of sides) {
      a.tube(0.891 + s * 0.249, 0.55, -0.757 + u * 0.17, 0.019, 0.834, 0.019, steel, S.steel)
      a.ring(0.891 + s * 0.249, 0.143, -0.757 + u * 0.17, 0.104, black)
    }
  for (let i = 0; i < 4; i++)
    a.box(0.717 + i * 0.064, 0.97, -0.732, 0.021, 0.019, 0.189, steel, S.steel, 0, 0.207 * i)
  for (let j = 0; j < 5; j++)
    bottle(a, -1.132 + j * 0.087, 1.055, -1.539, j === 2 ? green : cream, 0.172)
  a.box(-0.92, 0.566, -1.512, 0.805, 0.975, 0.461, '#a4af98', S.zinc)
}

function fan(a, x, y, z) {
  a.tube(x, y + 0.037, z, 0.293, 0.062, 0.293, green)
  a.tube(x, y + 0.249, z, 0.047, 0.405, 0.047, iron, S.steel)
  for (const d of [0.179, 0.327, 0.441]) a.ring(x, y + 0.463, z + 0.068, d, iron, S.steel)
  a.tube(x, y + 0.463, z, 0.119, 0.231, 0.119, cream, S.zinc, half)
  for (let i = 0; i < 16; i++) {
    const theta = (pi * i) / 8
    a.rod(
      [x, y + 0.463, z + 0.122],
      [x + 0.218 * Math.cos(theta), y + 0.463 + 0.218 * Math.sin(theta), z + 0.062],
      0.007,
      iron,
    )
    if (i % 4 === 0)
      a.ball(
        x + 0.12 * Math.cos(theta),
        y + 0.463 + 0.12 * Math.sin(theta),
        z + 0.028,
        0.217,
        0.102,
        0.043,
        blue,
        0,
        0,
        0,
        theta + 0.38,
      )
  }
}
function repair(a, b, r) {
  a.box(0, 0.902, -1.395, 2.56, 0.102, 0.681, wood, S.timber)
  for (const s of sides)
    for (const u of sides)
      a.box(1.134 * s, 0.45, -1.396 + 0.25 * u, 0.091, 0.86, 0.091, wood, S.timber)
  for (let i = 0; i < 6; i++) {
    const x = -0.521 + r() * 1.034
    a.box(x, 1.12, -1.48, 0.226, 0.316, 0.171, iron, S.zinc, 0, r() - 0.5)
    a.tube(x, 1.363, -1.48, 0.074, 0.254, 0.074, steel, S.steel)
  }
  for (let j = 0; j < 4; j++) {
    const x = -0.938 + j * 0.564
    a.rod([x, 2.168, -1.805], [x, 2.168, -1.552], 0.029, steel, S.zinc)
    for (let k = 0; k < 5; k++)
      a.ring(x, 1.921 + k * 0.011, -1.731 + k * 0.039, 0.493 - k * 0.015, k === 0 ? rust : black)
    a.wire(
      [
        [x - 0.216, 1.974, -1.503],
        [x - 0.325, 1.376, -1.5],
        [x, 1.221, -1.31],
      ],
      0.017,
    )
  }
  for (let i = 0; i < 7; i++) {
    const x = -b + 0.197 + i * 0.091
    a.rod([x, 0.1, -0.636], [x + 0.09, 1.525 + 0.62 * r(), -0.875], 0.073, steel, S.zinc)
  }
  for (const [x, y, z, on] of [
    [-0.429, 0.113, 0.004, false],
    [0.283, 0.098, -0.115, false],
    [-0.374, 0.636, -0.047, true],
    [0.813, 0.97, -1.25, false],
  ]) {
    a.shape('cushion', x, y + 0.252, z, 0.661, 0.498, 0.443, wood, S.timber)
    a.box(x, y + 0.249, z + 0.224, 0.638, 0.439, 0.024, black)
    a.shape('cushion', x - 0.046, y + 0.249, z + 0.241, 0.482, 0.36, 0.023, '#484b45', S.steel)
    a.panel(x - 0.046, y + 0.249, z + 0.256, 0.449, 0.327, on ? S.tv : S.steel, 0, 0, '#303b38')
    for (const k of [0.292, 0.392])
      a.tube(x + 0.253, y + k, z + 0.265, 0.068, 0.057, 0.068, iron, S.steel, half)
    for (let j = 0; j < 6; j++)
      a.box(x + 0.253, y + 0.084 + j * 0.021, z + 0.241, 0.101, 0.009, 0.011, steel)
  }
  fan(a, 0.776, 0.093, -0.003)
  fan(a, -0.916, 0.966, -1.253)
  a.print(-b + 0.108, 1.484, -0.488, 0.393, 0.568, 28, half)
}

function barber(a, b) {
  a.box(0, 1.669, -1.737, 2.561, 1.3, 0.084, steel, S.steel)
  a.panel(0, 1.669, -1.688, 2.471, 1.212, S.mirror)
  a.box(0, 0.927, -1.532, 2.633, 0.08, 0.482, wood, S.timber)
  for (const s of sides) {
    chair(a, s * 0.605, -0.692, false)
    a.box(s * 1.162, 0.48, -1.576, 0.266, 0.824, 0.335, wood, S.timber)
    for (let j = 0; j < 4; j++)
      bottle(
        a,
        s * (0.879 + j * 0.089),
        0.973,
        -1.509,
        j % 2 === 0 ? cream : green,
        0.223 - j * 0.014,
      )
    a.tube(s * 0.98, 2.411, -1.618, 0.122, 0.124, 0.122, '#ffca8c', S.white)
  }
  a.print(-b + 0.106, 1.489, -0.823, 0.391, 0.591, 26, half)
  const x = b - 0.23
  for (const s of sides) {
    a.box(x, 1.604 + s * 0.489, 0.213, 0.067, 0.057, 0.414, iron, S.zinc)
    a.tube(x, 1.604 + s * 0.456, 0.434, 0.269, 0.11, 0.269, steel, S.steel)
    a.ball(x, 1.604 + s * 0.521, 0.434, 0.246, 0.151, 0.246, iron, S.steel)
  }
  a.shape('pole', x, 1.604, 0.434, 0.197, 0.851, 0.197, ink, S.barber)
  a.shape('pole', x, 1.604, 0.434, 0.231, 0.842, 0.231, ink, S.glass)
}

function bicycle(a, x, z) {
  const y = 0.398
  for (const u of [-0.53, 0.53]) {
    a.ring(x + u, y, z, 0.705, black)
    a.ring(x + u, y, z, 0.667, steel, S.steel)
    a.tube(x + u, y, z, 0.069, 0.105, 0.069, iron, S.steel, half)
    for (let j = 0; j < 14; j++)
      a.rod(
        [x + u, y, z],
        [x + u + 0.331 * Math.cos((j * pi) / 7), y + 0.331 * Math.sin((j * pi) / 7), z],
        0.0046,
        steel,
        S.steel,
      )
  }
  const node = [
    [-0.53, y],
    [-0.096, 0.337],
    [-0.213, 0.818],
    [0.351, 0.832],
    [0.53, y],
    [0.293, 1.007],
    [-0.249, 0.948],
    [-0.678, 0.818],
  ]
  for (const [i, j] of [
    [0, 1],
    [0, 2],
    [1, 2],
    [2, 6],
    [1, 3],
    [2, 3],
    [4, 5],
    [0, 7],
    [7, 2],
  ]) {
    const start = [node[i][0] + x, node[i][1], z],
      end = [node[j][0] + x, node[j][1], z]
    a.rod(start, end, 0.032, i === 4 ? steel : black, S.steel)
  }
  a.shape('cushion', x - 0.241, 0.963, z, 0.241, 0.071, 0.142, '#3b261c', 0, 0, 0, -0.041)
  a.box(x - 0.564, 0.819, z, 0.418, 0.021, 0.142, iron, S.zinc)
  a.wire(
    [
      [x + 0.168, 1.049, z - 0.199],
      [x + 0.324, 1.04, z - 0.124],
      [x + 0.291, 0.999, z],
      [x + 0.324, 1.048, z + 0.124],
      [x + 0.168, 1.051, z + 0.199],
    ],
    0.026,
    steel,
    S.steel,
  )
  a.ring(x - 0.096, 0.337, z + 0.03, 0.184, iron, S.steel)
  a.rod([x - 0.096, 0.337, z + 0.053], [x - 0.034, 0.218, z + 0.095], 0.02, steel, S.steel)
  a.box(x - 0.034, 0.218, z + 0.098, 0.075, 0.034, 0.104, black)
  for (const u of sides)
    a.rod(
      [x - 0.51, y + 0.031 * u, z + 0.031],
      [x - 0.096, 0.337 + 0.091 * u, z + 0.031],
      0.009,
      iron,
    )
}

function foam(a, x, z, layers) {
  for (let j = 0; j < layers; j++) {
    const y = 0.157 + j * 0.235
    a.box(x, y, z, 0.55, 0.229, 0.392, '#c4c3ac', S.foam)
    a.box(x, y + 0.085, z, 0.571, 0.043, 0.411, '#d4d2c0')
    for (const s of sides) a.box(x + 0.169 * s, y, z, 0.034, 0.232, 0.413, blue)
  }
}
function crate(a, x, z, c) {
  a.box(x, 0.079, z, 0.484, 0.028, 0.35, c)
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      a.box(x, 0.101 + 0.077 * i, z + s * 0.168, 0.498, 0.025, 0.021, c)
      a.box(x + s * 0.239, 0.101 + 0.077 * i, z, 0.021, 0.025, 0.351, c)
    }
    for (let i = -4; i <= 4; i++) a.box(x + 0.06 * i, 0.226, z + s * 0.169, 0.018, 0.258, 0.018, c)
    for (let i = -2; i <= 2; i++) a.box(x + s * 0.24, 0.226, z + i * 0.055, 0.018, 0.258, 0.018, c)
  }
}

function kerb(a, shop, r, i) {
  const b = shop.width / 2,
    x = b - 0.084
  for (let j = 0; j < 3; j++) {
    const u = x - 0.048 * j
    a.tube(u, 1.687, 0.207, 0.033, 3.315, 0.033, j ? black : rust, S.zinc)
    a.wire(
      [
        [u, 3.18, 0.196],
        [u - 0.113, 3.493, 0.209],
        [u - 0.326, 3.612, 0.077],
        [-b, 3.573 + j * 0.039, 0.077],
      ],
      0.021,
      black,
    )
    a.tube(u, 0.504, 0.211, 0.051, 0.061, 0.049, iron, S.zinc)
    const y = 1.371 + j * 0.318
    a.box(x - 0.089, y, 0.255, 0.218, 0.284, 0.121, '#686655', S.zinc)
    a.tube(x - 0.089, y + 0.043, 0.323, 0.107, 0.044, 0.107, black, S.steel, half)
    a.tube(x - 0.089, y + 0.043, 0.35, 0.081, 0.016, 0.081, '#acaa94', S.steel, half)
    for (let k = 0; k < 3; k++)
      a.box(x - 0.131 + k * 0.047, y - 0.081, 0.318, 0.018, 0.03, 0.021, black)
  }
  a.rod([x, 0.601, 0.164], [x, 0.601, 0.429], 0.044, rust, S.zinc)
  a.tube(x, 0.572, 0.433, 0.043, 0.112, 0.043, rust, S.zinc)
  a.tube(x, 0.642, 0.354, 0.016, 0.082, 0.016, iron, S.steel)
  a.rod([x - 0.042, 0.681, 0.354], [x + 0.042, 0.681, 0.354], 0.012, red, S.zinc)
  a.ring(x, 0.681, 0.354, 0.084, red, S.zinc, half)
  a.box(-b + 0.575, 0.026, 0.491, 0.902, 0.014, 0.241, black)
  for (let j = 0; j < 19; j++)
    a.box(-b + 0.148 + j * 0.0475, 0.037, 0.491, 0.022, 0.014, 0.241, iron, S.zinc)
  if (!shop.open) {
    if (i % 2 === 0 || i === 15) bicycle(a, -0.213, 0.412)
    else {
      for (const s of sides)
        a.rod(
          [-0.47 + s * 0.221, 0.045, 0.584],
          [-0.798 + s * 0.221, 1.83, 0.126],
          0.049,
          steel,
          S.steel,
        )
      for (let j = 0; j < 7; j++)
        a.box(
          -0.509 - j * 0.045,
          0.247 + j * 0.249,
          0.533 - j * 0.063,
          0.443,
          0.039,
          0.075,
          steel,
          S.steel,
          -0.23,
          0,
          0.17,
        )
    }
    foam(a, b - 0.413, 0.49, 2 + (i % 2))
  } else if (shop.kind === 'B') {
    foam(a, -b + 0.457, 0.364, 2)
    crate(a, b - 0.392, 0.358, blue)
  } else if (i % 3 === 0) {
    crate(a, -b + 0.406, 0.429, i % 2 ? red : blue)
  } else {
    const u = -b + 0.393
    a.tube(u, 0.334, 0.38, 0.407, 0.604, 0.407, '#555b52', S.zinc)
    for (const y of [0.089, 0.547, 0.642]) a.ring(u, y, 0.38, 0.418, iron, S.zinc, half)
    a.tube(u, 0.64, 0.38, 0.391, 0.024, 0.391, black)
    a.ball(u, 0.638, 0.38, 0.352, 0.241, 0.354, '#252825', S.steel)
  }
}

function thresholds(a, shop) {
  const r = random(shop.seed + 603)
  const b = shop.width / 2
  const edge = (shop.side > 0 ? 1 : -1) * (b - 0.3)
  // Old electrical drops, joints, valves and an enamel number on each pier.
  const u = -b + 0.082
  a.rod([u, 0.106, 0.233], [u, 3.04, 0.233], 0.078, '#594f42', S.zinc)
  for (const y of [0.214, 0.876, 1.75, 2.61]) {
    a.tube(u, y, 0.233, 0.102, 0.048, 0.102, steel, S.zinc)
    a.box(u, y, 0.163, 0.134, 0.032, 0.098, iron, S.steel)
  }
  for (let j = 0; j < 3; j++) {
    const y = 0.33 + r() * 1.01
    a.wire(
      [
        [u, 2.96, 0.31],
        [u + 0.051 * j, y + 0.72, 0.34],
        [u - 0.061 * j, y + 0.18, 0.337],
        [u - 0.01, y + 0.033, 0.3],
        [u + 0.078, y + 0.47, 0.212],
      ],
      0.012,
      black,
      0,
      12,
    )
  }
  // A few slivers of paper, grit, bottle caps and string caught at the grate.
  for (let j = 0; j < 19; j++) {
    const x = (r() - 0.5) * (shop.width - 0.15),
      z = 0.205 + 0.412 * r(),
      t = r()
    const c = pick(r, ['#97866b', '#595241', '#837a64', '#614735', '#474e3c'])
    if (t < 0.1) a.tube(x, 0.035, z, 0.032, 0.012, 0.032, r() > 0.5 ? red : cream, S.zinc)
    else if (t < 0.28)
      a.box(
        x,
        0.024,
        z,
        0.012 + r() * 0.035,
        0.004,
        0.038 + r() * 0.034,
        c,
        S.foam,
        r() * 0.08,
        r() * 3,
        r() * 0.092,
      )
    else a.ball(x, 0.024, z, 0.012 + r() * 0.026, 0.009, 0.009 + r() * 0.029, c, S.foam, 0, r() * 3)
  }
  if (shop.open) {
    const y = 2.164
    a.wire(
      [
        [edge, 0.99, 0.132],
        [edge - 0.05, y - 0.53, 0.211],
        [edge + 0.08, y, 0.16],
        [edge * 0.56, 2.323, 0.18],
      ],
      0.019,
      black,
    )
    for (let j = 0; j < 5; j++)
      a.box(edge * (1 - j * 0.024), y - 0.111 * j, 0.21, 0.035, 0.019, 0.148, iron, S.zinc)
  }
}

function services(a, arm) {
  const r = random(503 + arm)
  a.at(0, 0, 0, arm * half)
  a.shop = null
  a.room = [0, 0, arm * half, 6]
  let last = market.start
  const cover = (z, end) => a.box(0, 4.215, (z + end) / 2, 3.14, 0.117, end - z, '#45483e', S.wall)
  for (const gap of roofGaps) {
    cover(last, gap - 0.72)
    last = gap + 0.72
    a.box(-1.38, 4.215, gap, 0.38, 0.117, 1.44, iron, S.wall)
    a.box(0.65, 4.215, gap, 1.84, 0.117, 1.44, iron, S.wall)
    a.box(-0.73, 4.236, gap, 0.92, 0.038, 1.44, '#cfdece', S.skylight)
    for (let j = -2; j <= 2; j++)
      a.box(-0.73, 4.154, gap + j / 3.8, 0.96, 0.047, 0.047, iron, S.zinc)
    a.box(-0.76, 4.137, gap, 0.032, 0.069, 1.452, iron, S.zinc)
  }
  cover(last, market.end)
  for (let j = 0; j < 6; j++) {
    const z = lampZ(j),
      x = j % 2 === 0 ? -0.282 : 0.241
    a.box(0, 3.922, z, 3.15, 0.178, 0.144, iron, S.zinc)
    for (const u of sides)
      a.rod([x + u * 0.471, 3.93, z], [x + u * 0.471, 3.407, z], 0.024, iron, S.zinc)
    a.box(x, 3.398, z, 1.313, 0.102, 0.203, iron, S.zinc)
    a.rod([x - 0.552, 3.29, z], [x + 0.552, 3.29, z], 0.058, '#bdffec', S.tube)
    for (const u of sides) {
      a.box(x + u * 0.604, 3.303, z, 0.079, 0.145, 0.169, steel, S.zinc)
      a.rod(
        [x - 0.614, 3.227, z + u * 0.055],
        [x + 0.614, 3.227, z + u * 0.055],
        0.009,
        iron,
        S.steel,
      )
    }
    for (let i = -5; i <= 5; i++) a.ring(x + i * 0.109, 3.299, z, 0.182, iron, 0, 0, half)
    const t = z + 0.716
    a.rod([-1.573, 3.553, t], [1.574, 3.553, t], 0.093, iron, S.zinc)
    for (let k = 0; k < 8; k++) {
      const u = t + 0.017 + k * 0.11,
        y = 3.316 + r() * 0.484
      a.wire(
        [
          [-1.55, 3.975, u - 0.18],
          [r() - 0.924, y + 0.036, u + 0.178],
          [0.566 + r() * 0.42, y, u + 0.105],
          [1.564, 3.859, u + 0.448],
        ],
        0.017 + r() * 0.02,
        k === 0 ? rust : black,
        0,
        11,
      )
    }
    for (const s of sides) {
      const u = s * (0.743 + r() * 0.178)
      for (let i = 0; i < 4; i++)
        a.wire(
          [
            [u, 3.89, t],
            [u * 0.8, 3.31 + i * 0.041, t + 0.166],
            [u * 0.71, 3.225 + i * 0.039, t + 0.624],
            [u, 3.851, t + 0.866],
          ],
          0.019,
          black,
        )
      a.tube(s * 0.78, 3.51, t, 0.053, 0.191, 0.053, rust, S.zinc)
    }
  }
  for (const s of sides)
    for (let j = 0; j < 7; j++) {
      const u = s * (0.476 + 0.119 * j),
        y = 3.67 + 0.029 * j
      a.rod(
        [u, y, 5.411],
        [u, y, 21.961],
        j === 3 ? 0.129 : 0.045 + r() * 0.044,
        j % 3 === 0 ? rust : iron,
        S.zinc,
      )
      for (let i = 0; i < 5; i++)
        a.tube(u, y, 6 + 3.258 * i, 0.149, 0.077, 0.149, iron, S.zinc, half)
    }
  for (let j = 0; j < 9; j++) {
    const z = 6.4 + j * 1.72 + r() * 0.81
    const sag = 2.72 + 0.59 * r()
    const lead = r() - 0.41
    for (let k = 0; k < 3 + (j % 3); k++) {
      const t = z + k * 0.033
      a.wire(
        [
          [-1.55, 3.34, t - 0.2],
          [-0.69, 3.04, t + 0.02],
          [lead, sag + k * 0.071, t + 0.31],
          [1.54, 3.39, t - 0.31],
        ],
        0.012 + k * 0.002,
        black,
        0,
        13,
      )
    }
    const x = j % 2 ? -0.724 : 0.716
    a.box(x, 3.29, z, 0.15, 0.23, 0.17, iron, S.zinc)
    a.wire(
      [
        [x, 3.86, z],
        [x, 3.25, z],
        [x * 0.92, 2.74, z + 0.15],
        [x * 0.97, 2.706, z + 0.35],
        [x, 3.31, z + 0.6],
      ],
      0.024,
      black,
      0,
      18,
    )
  }
  const dx = arm ? 0.245 : -0.317
  a.box(dx, 2.891, 17.57, 1.015, 0.407, 0.074, iron, S.zinc)
  a.print(dx, 2.891, 17.611, 0.985, 0.379, 23 + arm)
  for (const s of sides)
    a.rod([dx + s * 0.415, 3.084, 17.57], [dx + s * 0.415, 3.859, 17.57], 0.019, iron, S.zinc)
}

function steam(pots, u, planes) {
  const r = random(1988),
    points = [],
    phase = []
  for (const p of pots)
    for (let j = 0; j < 26; j++) {
      points.push(p.x + (r() - 0.5) * 0.167, p.y, p.z + (r() - 0.5) * 0.167)
      phase.push(r(), r() * 6.28)
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('seed', new T.Float32BufferAttribute(phase, 2))
  const m = new T.ShaderMaterial({
    uniforms: u,
    clipping: true,
    clippingPlanes: planes,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      attribute vec2 seed; uniform float shopClock;
      varying float alpha;
      void main(){
        float age=fract(seed.x+shopClock*(.318+.014*seed.y));
        vec3 p=position;
        p.y+=age*.83;
        p.xz+=vec2(sin(age*4.+seed.y+shopClock*.39),cos(age*5.+seed.y))*(.039+.123*age);
        vec4 mvPosition=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mvPosition;
        gl_PointSize=clamp(159.*projectionMatrix[1][1]*(.34+age)/(isOrthographic?1.:max(.1,-mvPosition.z)),1.,132.);
        alpha=sin(pow(age,.71)*3.14159)*.092;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      varying float alpha;uniform float shopDay;
      void main(){
        #include <clipping_planes_fragment>
        vec2 q=gl_PointCoord-.5;
        gl_FragColor=vec4(.88,.83,.702,alpha*(1.-shopDay*.46)*exp(-15.*dot(q,q)));
      }`,
  })
  const mesh = new T.Points(geometry, m)
  mesh.name = '粉麵檔 · 鍋上水汽'
  mesh.frustumCulled = false
  return mesh
}

export class AlleyShopfronts {
  constructor(city, textures, slicer) {
    reserveArcade(city, slicer)
    this.group = new T.Group()
    this.group.renderOrder = -1
    this.group.name = '光明街 · 龍津路 / 街鋪'
    this.uniforms = { shopClock: { value: 0 }, shopDay: { value: 0 } }
    this.materials = shopMaterials(textures.shopTextures(), this.uniforms, slicer.planes)
    this.plan = planShops()
    const a = new ShopBatch(),
      build = { A: grocery, B: noodles, C: dentist, D: repair, E: barber }
    this.plan.forEach((shop, i) => {
      const r = random(shop.seed)
      a.site(shop)
      frontage(a, shop, r)
      if (shop.open) build[shop.kind](a, shop.width / 2, r)
      kerb(a, shop, r, i)
      thresholds(a, shop)
    })
    this.clearWidth = 2 * a.clearance
    for (const arm of [0, 1]) services(a, arm)
    this.bounds = a.bounds.expandByScalar(0.05)
    this.clippedBounds = new T.Box3()
    this.uniforms.streetField = { value: bakeStreetField(a.batches) }
    this.batches = a.finish(this.group, this.materials, slicer)
    this.steam = steam(a.pots, this.uniforms, slicer.planes)
    this.group.add(this.steam)
    city.add(this.group)
  }
  update(time, day, cut, pixels = 180, frustum = null) {
    const distant = pixels < (this.distant ? 37 : 31)
    if (distant !== this.distant) {
      this.distant = distant
      for (const { mesh, low, detail } of this.batches) {
        mesh.geometry = distant ? low : detail
        // Small wire coils and button heads are subpixel at gallery scale.
        mesh.visible = !(distant && ['TorusGeometry', 'SphereGeometry'].includes(detail.type))
      }
    }
    this.uniforms.shopClock.value = time
    this.uniforms.shopDay.value = day
    this.materials.pool.opacity = 0.236 - 0.054 * day
    // The instance spheres cover both streets. A box truncated by the actual
    // slice lets the room camera reject both streets in one operation.
    const box = this.clippedBounds.copy(this.bounds)
    box.max.z = Math.min(cut, box.max.z)
    this.group.visible = !box.isEmpty() && (!frustum || frustum.intersectsBox(box))
  }
}
