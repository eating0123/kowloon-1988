import * as T from 'three'
import { cotton, sewing } from './Laundry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { HKTextureFactory, SHOP_NAMES } from '../materials/HKTextureFactory.js'
import { FLOOR as F, random } from './plan.js'

const P = Math.PI,
  pick = (r, a) => a[Math.floor(r() * a.length)]
const iron = ['#928f7e', '#718685', '#616f6b', '#696b60', '#82877a', '#867765', '#477273']
const laundry = [
  '#b4ac93',
  '#d8cfb7',
  '#9d5745',
  '#a39d8b',
  '#51737a',
  '#c5b598',
  '#836958',
  '#4c595d',
  '#d4ccbb',
]
const dark = '#252b29',
  oxide = '#674533',
  steel = '#797c70'
const v = (...p) => new T.Vector3(...p)
const white = 0xffffff,
  UV = [0, 0, 1, 1],
  unitY = v(0, 1, 0)

// A seeded permutation fixes the total number of lights without a regular pattern.
export function schedule(n, fraction, r) {
  const flags = Array.from({ length: n }, (_, i) => i < Math.round(n * fraction))
  for (let j = n - 1; j > 0; j--) {
    const k = Math.floor(r() * (j + 1))
    ;[flags[j], flags[k]] = [flags[k], flags[j]]
  }
  return flags
}
// Merge once per prototype, never per building. Open space between real bars
// stays transparent from every direction, including a grazing view from below.
function ironwork(type, far = false) {
  const parts = []
  const bar = (x, y, z, w, h, d) => {
    if (!far) {
      parts.push(new T.BoxGeometry(w, h, d).translate(x, y, z))
      return
    }
    // For sub-pixel metalwork, triangular open struts retain depth and silhouette.
    const strut = new T.CylinderGeometry(0.568, 0.568, 1, 3, 1, true)
    if (w >= h && w >= d) strut.rotateZ(P / 2)
    else if (d >= h) strut.rotateX(P / 2)
    parts.push(strut.scale(w, h, d).translate(x, y, z))
  }
  const rod = (x, y, z, w, h, d) =>
    parts.push(
      new T.CylinderGeometry(0.5, 0.5, 1, far ? 3 : 4, 1, true).scale(w, h, d).translate(x, y, z),
    )
  if (type === 'cage' || type === 'rail') {
    const low = type === 'rail'
    for (const s of [-1, 1]) {
      bar(s * 0.49, 0.49, 0.978, 0.018, 0.98, 0.044)
      for (const k of [0.04, 0.36, 0.96]) bar(s * 0.49, k, 0.5, 0.014, 0.021, 1)
      for (const k of far ? [0.5] : [0.33, 0.66]) rod(s * 0.49, 0.5, k, 0.012, 0.95, 0.031)
    }
    for (let j = 1; j < (far ? 6 : 13); j++)
      rod((j / (far ? 6 : 13) - 0.5) * 0.98, 0.5, 0.979, far ? 0.021 : 0.0104, 0.95, 0.029)
    for (const k of low ? [0.055, 0.81, 0.966] : [0.045, 0.315, 0.383, 0.932, 0.981])
      bar(0, k, 0.979, 1, 0.019, 0.041)
    if (!low && !far) for (const x of [-0.232, 0.235]) bar(x, 0.5, 0.979, 0.014, 0.968, 0.04)
  } else if (type === 'fence') {
    for (let k = 0; k < 19; k++) rod(k / 18 - 0.5, 0.5, 0, k % 6 ? 0.005 : 0.017, 1, 0.018)
    for (const y of [0.1, 0.4, 0.7, 1]) bar(0, y, 0, 1, 0.017, 0.018)
  } else if (type === 'frame' && far) {
    // Front strips remain legible below one pixel. The back is occluded
    // by the glass and the enclosing wall.
    for (const i of [-1, 1]) {
      parts.push(new T.PlaneGeometry(0.022, 1).translate(i * 0.492, 0, 0.41))
      parts.push(new T.PlaneGeometry(1, 0.034).translate(0, i * 0.49, 0.49))
    }
  } else if (type === 'frame') {
    for (const i of [-1, 1]) {
      bar(i * 0.494, 0, 0, 0.019, 1, 0.76)
      bar(0, i * 0.49, 0, 1, 0.033, 1)
    }
    if (!far) {
      bar(0.01, 0, 0, 0.018, 1, 0.78)
      bar(0, 0.229, 0, 1, 0.022, 0.79)
    }
  } else if (type === 'aerial') {
    bar(0, 0, 0, 1, 0.018, 0.018)
    for (let k = 0; k < 9; k++) bar(k * 0.112 - 0.45, 0, 0, 0.012, 0.012, 0.83 - k * 0.069)
    for (const s of [-1, 1]) bar(-0.394, 0.041 * s, 0, 0.01, 0.01, 0.764)
  }
  const geo = mergeGeometries(parts, false)
  for (const p of parts) p.dispose()
  return geo
}
function corrugation(canvas) {
  const g = new T.PlaneGeometry(1, 1, canvas ? 26 : 46, canvas ? 3 : 1),
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      t = 0.5 - p.getY(i)
    const pleat = canvas ? Math.sin((x + 0.5) * 13 * P) * 0.009 : ((i % 47) % 2) * 0.015
    p.setXYZ(i, x, pleat - 0.028 * Math.sin(P * t), t)
  }
  g.computeVertexNormals()
  return g
}
function vegetation() {
  const g = new T.PlaneGeometry(1, 1, 2, 3),
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5
    p.setXYZ(
      i,
      p.getX(i) * (0.06 + Math.sin(P * t)),
      Math.sin(t * 2.27),
      0.78 * t * t + 0.073 * Math.abs(p.getX(i)),
    )
  }
  g.computeVertexNormals()
  return g
}
function prototypes() {
  return {
    box: new T.BoxGeometry(),
    face: new T.PlaneGeometry(),
    pipe: new T.CylinderGeometry(0.5, 0.5, 1, 8),
    tank: new T.CylinderGeometry(0.5, 0.5, 1, 18),
    tub: new T.LatheGeometry(
      [
        [0, 0],
        [0.355, 0],
        [0.5, 0.91],
        [0.501, 1],
        [0.445, 1],
        [0.347, 0.17],
        [0, 0.17],
      ].map((a) => new T.Vector2(...a)),
      10,
    ),
    cage: ironwork('cage'),
    rail: ironwork('rail'),
    fence: ironwork('fence'),
    frame: ironwork('frame'),
    aerial: ironwork('aerial'),
    tin: corrugation(false),
    awning: corrugation(true),
    shirt: sewing('shirt'),
    trousers: sewing('trousers'),
    towel: sewing('towel'),
    leaf: vegetation(),
    clothesline: new T.TubeGeometry(
      new T.QuadraticBezierCurve3(v(-0.5, 0, 0), v(0, -0.365, 0), v(0.5, 0, 0)),
      42,
      0.00275,
      5,
      false,
    ),
    cable: new T.TubeGeometry(
      new T.QuadraticBezierCurve3(v(-0.5, 0, 0), v(0, -0.365, 0), v(0.5, 0, 0)),
      14,
      0.0063,
      5,
      false,
    ),
  }
}

// Static UV rectangles and emissive intensities live in instance attributes.
// Reuse built-in PBR shaders and their clipping, fog, ACES and shadow chunks.
function instancedMaps(mat) {
  const powered = !!mat.emissiveMap
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec4 hkRect;\n' +
      (powered ? 'attribute float hkLight; varying float vLight;\n' : '') +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
       vMapUv=hkRect.xy+uv*hkRect.zw;
       #ifdef USE_ROUGHNESSMAP
         vRoughnessMapUv=vMapUv;
       #endif
       #ifdef USE_BUMPMAP
         vBumpMapUv=vMapUv;
       #endif
       #ifdef USE_EMISSIVEMAP
         vEmissiveMapUv=vMapUv;
         vLight=hkLight;
       #endif`,
      )
    if (powered)
      shader.fragmentShader =
        'varying float vLight;\n' +
        shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n totalEmissiveRadiance*=vLight;',
        )
  }
  mat.customProgramCacheKey = () => (powered ? 'HK-emissive' : 'HK-surface')
}

// Instance transforms are ordered by the deepest surviving mounting point.
// Native planes clip partial cross-sections. A prefix count also removes an
// entire back-facing fitting as soon as the wall it hangs from is gone.
class Fabricator {
  constructor(scene, slicer, materials) {
    this.scene = scene
    this.slicer = slicer
    this.m = materials
    this.farGeometry = Object.fromEntries(
      ['rail', 'cage', 'frame', 'aerial', 'fence'].map((k) => [k, ironwork(k, true)]),
    )
    this.farGeometry.tub = new T.CylinderGeometry(0.48, 0.36, 1, 6).translate(0, 0.5, 0)
    this.farGeometry.pipe = new T.CylinderGeometry(0.5, 0.5, 1, 5)
    this.fabricClock = { value: 0 }
    this.cotton = cotton(this.fabricClock)
    this.fineCloth = {}
    for (const kind of ['shirt', 'trousers', 'towel']) {
      this.farGeometry[kind] = sewing(kind, 0)
      this.fineCloth[kind] = sewing(kind, 2)
    }
    this.protos = prototypes()
    this.groups = new Map()
    this.batches = []
    this.local = new T.Object3D()
    this.origin = new T.Matrix4()
    this.mount = -22
    this.world()
  }
  resolution(pixelsPerUnit) {
    const far =
      this.coarse === undefined
        ? pixelsPerUnit < 34
        : this.coarse
          ? pixelsPerUnit < 37
          : pixelsPerUnit < 31
    if (far === this.coarse) return
    this.coarse = far
    for (const batch of this.batches) {
      // Concrete and projecting balcony slabs cover the sun map.
      batch.mesh.castShadow =
        batch.shadow &&
        (this.m.walls.includes(batch.mesh.material) ||
          (batch.type === 'box' && batch.mesh.material === this.m.iron) ||
          (!far && batch.type === 'cage'))
      const low = this.farGeometry[batch.type]
      if (!low || batch.mesh.material.map) continue
      batch.mesh.geometry = far ? low : this.protos[batch.type]
    }
    this.slicer.needsShadowRefresh = true
  }
  world() {
    this.origin.identity()
    this.mount = -22
  }
  wall(x, z, yaw) {
    this.origin.makeRotationY(yaw)
    this.origin.setPosition(x, 0, z)
  }
  add(type, c, mat, shadow = true, rect = UV, light = 0) {
    const key = type + ':' + mat.id + ':' + shadow
    if (!this.groups.has(key)) this.groups.set(key, { type, mat, shadow, items: [] })
    this.local.updateMatrix()
    const matrix = new T.Matrix4().multiplyMatrices(this.origin, this.local.matrix)
    // A wind-folded hem can extend behind the line. Stop drawing that garment
    // once its top-centre attachment or the supporting wall has been removed.
    const hanging = type === 'shirt' || type === 'trousers' || type === 'towel'
    const z = hanging ? Math.max(this.mount, matrix.elements[14]) : this.mount
    this.groups.get(key).items.push({ matrix, c, rect, light, z })
  }
  shape(
    type,
    x,
    y,
    z,
    w,
    h,
    d,
    c,
    mat = this.m.objects,
    shadow = true,
    rx = 0,
    ry = 0,
    rz = 0,
    rect = UV,
    light = 0,
  ) {
    const o = this.local
    o.position.set(x, y, z)
    o.rotation.set(rx, ry, rz, 'YXZ')
    o.scale.set(w, h, d)
    this.add(type, c, mat, shadow, rect, light)
  }
  box(x, y, z, w, h, d, c, mat = this.m.objects, shadow = true, rx = 0, ry = 0, rz = 0) {
    this.shape('box', x, y, z, w, h, d, c, mat, shadow, rx, ry, rz)
  }
  face(x, y, z, w, h, mat, rect = UV, light = 0, c = white) {
    this.shape('face', x, y, z, w, h, 1, c, mat, false, 0, 0, 0, rect, light)
  }
  cylinder(x, y, z, diameter, h, c, mat = this.m.iron, shadow = true) {
    this.shape('pipe', x, y, z, diameter, h, diameter, c, mat, shadow)
  }
  rod(a, b, d, c, mat = this.m.iron, shadow = false) {
    const A = v(...a),
      B = v(...b),
      delta = B.clone().sub(A)
    this.local.position.lerpVectors(A, B, 0.5)
    this.local.scale.set(d, delta.length(), d)
    this.local.quaternion.setFromUnitVectors(unitY, delta.normalize())
    this.add('box', c, mat, shadow)
  }
  cable(a, b, scale = 1, c = '#161a19', type = 'cable') {
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dz)
    if (l < 0.1) return
    const o = this.local
    o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    o.scale.set(l, scale, scale)
    o.rotation.set(0, -Math.atan2(dz, dx), 0)
    this.add(type, c, this.m.objects, false)
    const group = this.groups.get(type + ':' + this.m.objects.id + ':false')
    group.items.at(-1).matrix.elements[1] = dy
  }
  finish() {
    for (const { type, mat, shadow, items } of this.groups.values()) {
      items.sort((a, b) => a.z - b.z)
      const count = items.length,
        proto = this.protos[type],
        g = mat.map ? proto.clone() : proto
      const mesh = new T.InstancedMesh(g, mat, count),
        mount = new Float32Array(count),
        col = new T.Color()
      const rect = mat.map ? new Float32Array(count * 4) : null,
        power = mat.emissiveMap ? new Float32Array(count) : null
      items.forEach((rec, i) => {
        mesh.setMatrixAt(i, rec.matrix)
        mesh.setColorAt(i, col.set(rec.c))
        mount[i] = rec.z
        if (rect) rect.set(rec.rect, i * 4)
        if (power) power[i] = rec.light
      })
      if (rect) {
        g.setAttribute('hkRect', new T.InstancedBufferAttribute(rect, 4))
        instancedMaps(mat)
        if (power) g.setAttribute('hkLight', new T.InstancedBufferAttribute(power, 1))
      }
      // Let the opaque perimeter reject hidden fragments before shading small fittings.
      if (this.m.walls.includes(mat)) mesh.renderOrder = -2
      mesh.castShadow = shadow
      mesh.receiveShadow = true
      mesh.name = 'HK · ' + type + ' · ' + (mat.name || mat.type)
      mesh.computeBoundingSphere()
      mesh.userData.instanceTotal = count
      this.scene.add(mesh)
      this.batches.push({ mesh, mount, type, shadow })
    }
    this.groups.clear()
    this.slicer.registerInstances(this.batches)
  }
}

export function elevations(plan) {
  const faces = []
  for (const b of plan.buildings)
    for (let i = 0; i < 4; i++) {
      const alongX = i % 2 === 1,
        axis = alongX ? 'x' : 'z',
        across = alongX ? 'z' : 'x',
        dir = i < 2 ? 1 : -1
      const pos = b[axis + (dir > 0 ? '1' : '0')],
        width = alongX ? b.d : b.w
      const x = alongX ? pos : b.x,
        z = alongX ? b.z : pos
      let gap = Infinity
      for (const other of plan.buildings) {
        if (other === b) continue
        const d = (other[axis + (dir > 0 ? '0' : '1')] - pos) * dir
        if (d <= 0) continue
        const overlap =
          Math.min(other[across + '1'], b[across + '1']) -
          Math.max(other[across + '0'], b[across + '0'])
        if (overlap > 0.07) gap = Math.min(gap, d)
      }
      const r = random(b.seed * 4 + i + 118),
        n = Math.max(2, Math.round(width / (1.155 + r() * 0.35)))
      faces.push({
        b,
        x,
        z,
        i,
        width,
        n,
        gap,
        dir,
        alongX,
        yaw: (i * P) / 2,
        r,
        edge: gap > 9,
        open: gap > 1.22,
      })
    }
  return faces
}

export class FacadeDetails {
  constructor(scene, plan, slicer, materials = new HKTextureFactory()) {
    this.group = new T.Group()
    this.group.name = '外墙、铁笼与天台'
    scene.add(this.group)
    this.m = materials
    const a = (this.parts = new Fabricator(this.group, slicer, this.m))
    this.stats = {
      windows: 0,
      lit: 0,
      cages: 0,
      airConditioners: 0,
      awnings: 0,
      signs: 0,
      lightboxes: 0,
      antennas: 0,
      tanks: 0,
      huts: 0,
      lofts: 0,
      washing: 0,
      cables: 0,
      drains: 0,
      plants: 0,
    }
    this.skinCaps = []
    const faces = elevations(plan)
    const apertures = plan.dioramas?.rooms.filter((o) => o.court) || []
    for (const f of faces) f.openings = f.i === 0 ? apertures.filter((o) => o.id === f.b.id) : []
    const ledges = faces.reduce((n, f) => n + f.n * f.b.levels - f.openings.length, 0)
    this.lighting = schedule(ledges, 0.35, random(5151))
    const signs = faces.filter((f) => f.edge || f.gap > 1.35)
    this.litSigns = schedule(signs.length, 0.3, random(2190))
    for (const face of faces) this.elevation(face)
    slicer.addSkins(this.skinCaps)
    a.world()
    for (const b of plan.buildings) this.roof(b)
    this.cables(plan)
    a.finish()
    this.stats.drawBatches = a.batches.length
    this.stats.instances = a.batches.reduce((n, b) => n + b.mount.length, 0)
  }
  // Near-view subsets share materials and copy only visible instance
  // attributes once, including independent atlas UVs.
  // The order is still ascending in Z, so section changes remain reversible.
  visibleBatches(view) {
    const result = []
    const m = this.m
    const keep = new Set([...m.walls, m.windows, m.bloom, m.enamel])
    const matrix = new T.Matrix4(),
      color = new T.Color()
    for (const { mesh, mount, type } of this.parts.batches) {
      if (view === 'walk' && !keep.has(mesh.material) && !['cage', 'rail', 'frame'].includes(type))
        continue
      const ids = []
      for (let i = 0; i < mount.length; i++) {
        mesh.getMatrixAt(i, matrix)
        const e = matrix.elements
        if (view === 'loft') {
          // At a steep upward look the roof and parapet form the horizon.
          const half = 0.5 * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]))
          if (e[13] + half >= 13.18 || m.walls.includes(mesh.material)) ids.push(i)
          continue
        }
        if (view === 'rooms') {
          if (e[12] < 1.6 && e[12] > -20 && e[14] < 16.1) ids.push(i)
          continue
        }
        if (view === 'well') {
          if (Math.max(Math.abs(e[12]), Math.abs(e[14])) <= 8.4 || m.walls.includes(mesh.material))
            ids.push(i)
          continue
        }
        const dist = Math.max(Math.abs(e[12]), Math.abs(e[14]))
        if (dist < 4.1 || dist > 6.2) continue
        // The old frontage at the lane mouths has been replaced.
        if (
          e[13] < 4.26 &&
          ((Math.abs(e[12]) < 3.5 && e[14] > 4) || (Math.abs(e[14]) < 3.5 && e[12] > 4))
        )
          continue
        ids.push(i)
      }
      if (!ids.length) continue
      const g =
        view === 'loft' && this.parts.fineCloth[type]
          ? this.parts.fineCloth[type]
          : mesh.geometry.clone()
      for (const key of ['hkRect', 'hkLight']) {
        const a = g.getAttribute(key)
        if (!a) continue
        const short = new T.InstancedBufferAttribute(
          new Float32Array(ids.length * a.itemSize),
          a.itemSize,
        )
        ids.forEach((k, i) => short.copyAt(i, a, k))
        g.setAttribute(key, short)
      }
      const proxy = new T.InstancedMesh(g, mesh.material, ids.length)
      ids.forEach((k, i) => {
        mesh.getMatrixAt(k, matrix)
        mesh.getColorAt(k, color)
        proxy.setMatrixAt(i, matrix)
        proxy.setColorAt(i, color)
      })
      proxy.renderOrder = mesh.renderOrder
      proxy.name = view + ' · ' + mesh.name
      proxy.receiveShadow = mesh.receiveShadow
      proxy.castShadow = mesh.castShadow
      proxy.customDepthMaterial = mesh.customDepthMaterial
      this.group.add(proxy)
      result.push({ mesh: proxy, mount: Float32Array.from(ids, (k) => mount[k]) })
    }
    this.parts.slicer.registerInstances(result)
    return result
  }
  walking(active) {
    this.visibility(active ? 'walk' : 'all')
    this.courtView = this.sets.walk
  }
  visibility(view) {
    if (this.view === view) return
    this.sets ??= { all: this.parts.batches }
    this.sets[view] ??= this.visibleBatches(view)
    for (const { mesh } of this.sets[this.view || 'all']) mesh.visible = false
    for (const { mesh } of this.sets[view]) mesh.visible = true
    this.view = view
    this.parts.slicer.needsShadowRefresh = true
  }
  atmosphere(day) {
    this.m.atmosphere(day)
  }
  elevation(face) {
    const { b, x, z, yaw, n, i, r, width, gap, dir, alongX, open, edge } = face
    const a = this.parts,
      m = this.m,
      u = width / n,
      metal = pick(r, iron)
    const variant = (b.id * 3 + i) % 4
    a.wall(x, z, yaw)
    a.mount = alongX ? b.z0 : z
    // One continuous concrete skin. Streaks flow uninterrupted past each floor.
    const paint = pick(r, ['#e4ddd0', '#cdcbc0', '#c6c1af', '#f0ecdf']),
      s0 = r(),
      t0 = r()
    const skin = (l, right, lo, hi) => {
      if (right - l < 0.002 || hi - lo < 0.002) return
      const mid = (l + right) / 2,
        w = right - l
      const cx = x + dir * (alongX ? -0.034 : mid),
        cz = z - dir * (alongX ? mid : 0.034)
      const dz = alongX ? w / 2 : 0.039
      a.mount = alongX ? b.z0 : z - (dir > 0 ? 0.073 : 0)
      this.skinCaps.push(
        cx,
        (lo + hi) / 2,
        alongX ? 0.078 : w,
        hi - lo,
        Math.max(cz - dz, a.mount),
        cz + dz,
        0.57,
      )
      a.shape(
        'box',
        (l + right) * 0.5,
        (lo + hi) * 0.5,
        -0.034,
        right - l,
        hi - lo,
        0.078,
        paint,
        m.walls[variant],
        true,
        0,
        0,
        0,
        [s0 + (l + width / 2) / 4.8, t0 + lo / 6.3, (right - l) / 4.8, (hi - lo) / 6.3],
      )
    }
    let bottom = 0.004
    const half = (width - 0.007) * 0.5
    // Real openings in the courtyard-facing skin, with a low safety rail.
    for (const o of face.openings) {
      const l = o.x - x - o.w / 2,
        right = l + o.w
      skin(-half, half, bottom, o.y + 0.061)
      skin(-half, l, o.y + 0.061, o.y + 0.959)
      skin(right, half, o.y + 0.061, o.y + 0.959)
      bottom = o.y + 0.959
      for (const t of [0.126, 0.307])
        a.box(o.x - x, o.y + t, 0.069, o.w, 0.023, 0.027, metal, m.iron, false)
      for (let j = 0; j <= 8; j++)
        a.box(l + (o.w * j) / 8, o.y + 0.179, 0.068, 0.013, 0.251, 0.019, metal, m.iron, false)
    }
    skin(-half, half, bottom, b.h - 0.004)
    a.mount = alongX ? b.z0 : z
    const support = (u, w) => (alongX ? Math.max(b.z0, z - dir * u - w * 0.49) : z)
    for (let f = 0; f <= b.levels; f++) {
      a.box(0, f * F + (f ? -0.052 : 0.064), 0.05, width + 0.009, 0.091, 0.123, metal, m.rust)
    }
    // Where an alley is too tight, only one bank gets a full cage.
    const allowance =
      gap > 1.22 ? 0.55 : gap >= 0.91 ? gap * 0.5 - 0.044 : dir === 1 ? gap - 0.263 : 0
    const cageStyle = pick(r, iron)
    for (let j = 0; j < n; j++) {
      const cx = (j - (n - 1) / 2) * u,
        run = r(),
        ww = u * (0.65 + r() * 0.195)
      const bay = allowance >= 0.35 && (open ? run < 0.9 : run < 0.64)
      for (let f = 0; f < b.levels; f++) {
        if (face.openings.some((o) => o.k === f && j === Math.floor((o.x - b.x0) / u))) continue
        a.mount = support(cx, u)
        const y = f * F,
          lit = this.lighting[this.stats.windows++]
        if (lit) this.stats.lit++
        const kind = lit ? (r() < 0.43 ? 2 : 3) : r() < 0.44 ? 0 : 1,
          id = kind * 16 + Math.floor(r() * 16)
        const rr = [
          ((id % 8) + 0.012) / 8,
          1 - (Math.floor(id / 8) + 0.985) / 8,
          0.976 / 8,
          0.97 / 8,
        ]
        const wh = 0.59 + r() * 0.18,
          wy = y + 0.558
        a.face(cx, wy, 0.018, ww, wh, m.windows, rr, lit ? 0.6 + r() * 0.57 : 0.034)
        a.shape('frame', cx, wy, 0.04, ww + 0.038, wh + 0.034, 0.074, metal, m.iron, false)
        a.box(cx, wy - wh / 2 - 0.042, 0.057, ww + 0.105, 0.057, 0.153, '#726f62', m.objects, false)
        const cage = bay && f > 0 && r() < (edge ? 0.9 : 0.75)
        const depth = 0.35 + r() * (Math.min(0.55, allowance) - 0.35)
        if (lit) {
          const mountDepth = cage ? depth + 0.018 : 0.182
          a.face(
            cx,
            wy + 0.025,
            mountDepth,
            u * 1.42,
            1.31,
            m.bloom,
            UV,
            0,
            kind === 2 ? '#94e8c6' : '#f09e46',
          )
        }
        if (cage) this.balcony(cx, y, u, depth, r, cageStyle)
        if ((!cage || r() < 0.13) && r() < (open ? 0.48 : 0.29)) {
          const sx = cx + (r() > 0.5 ? 1 : -1) * (u * 0.5 - 0.221)
          a.mount = support(sx, 0.24)
          this.aircon(sx, y + 0.189, cage ? depth - 0.22 : 0, r)
        }
        if ((gap > 1.22 || (dir > 0 && gap > 0.85)) && r() < (cage ? 0.39 : 0.14)) {
          a.mount = support(cx, u * 0.86)
          this.awning(cx, y + 0.975, u * 0.99, cage ? depth + 0.018 : 0.31 + r() * 0.171, r)
        }
      }
      if ((j === 0 || r() < 0.35) && gap > 0.57) {
        const off = cx - u * 0.47 + 0.017
        a.mount = support(off, 0.08)
        this.drains(off, b.h, r)
      }
    }
    if (edge || gap > 1.35) {
      const k = this.stats.signs,
        vertical = k % 3 !== 1
      const w = vertical ? 0.62 : Math.min(2.94, width * 0.69)
      const u = (width - w) * ((r() > 0.5 ? 1 : -1) * (vertical ? 0.39 : 0.18))
      a.mount = alongX ? z - dir * u - (vertical ? 0 : w * 0.37) : z
      // Preserve headroom above both covered pedestrian lanes.
      const sy = vertical
        ? Math.max(edge ? 2.52 : 3.03, 2.52 + r() * Math.max(1, b.h - 5.8))
        : edge
          ? 1.04
          : 1.855
      const near = b.row === 5 && i === 0
      this.sign(
        u,
        near && b.col === 2 ? 6.01 : sy,
        w,
        vertical,
        k,
        r,
        near && b.col === 2 ? 0 : null,
      )
    }
  }
  balcony(x, y, w, d, r, style) {
    const a = this.parts,
      m = this.m,
      full = r() > 0.23,
      metal = r() < 0.68 ? style : pick(r, iron)
    this.stats.cages++
    const height = full ? 0.952 : 0.437
    a.box(x, y + 0.042, d / 2, w - 0.017, 0.079, d, '#888477', m.rust)
    a.box(x, y + 0.096, d - 0.011, w - 0.019, 0.046, 0.053, oxide, m.iron, false)
    a.shape(full ? 'cage' : 'rail', x, y + 0.072, 0, w - 0.026, height, d, metal, m.iron)
    if (full) a.box(x, y + 0.996, d * 0.5, w - 0.025, 0.037, d, metal, m.rust)
    // The washing is hung between the glazing and the outer steel mesh.
    if (r() < 0.83) {
      const lineZ = d * (0.55 + r() * 0.24),
        lineY = y + 0.727 + r() * 0.158
      a.rod([x - w * 0.48, lineY, lineZ], [x + w * 0.48, lineY, lineZ], 0.012, dark)
      if (!full)
        for (const s of [-1, 1])
          a.rod([x + s * w * 0.48, lineY, 0.018], [x + s * w * 0.48, lineY, lineZ], 0.022, metal)
      const n = 2 + Math.floor(r() * 4)
      for (let k = 0; k < n; k++)
        if (r() < 0.85)
          this.clothes(
            x + w * ((k + 0.5) / n - 0.5) * 0.89,
            lineY,
            lineZ,
            Math.min((w * 0.85) / n, 0.31),
            r,
          )
    }
    if (r() < 0.72) {
      const wide = 0.21 + r() * 0.27,
        at = x + (r() - 0.5) * (w - wide - 0.13)
      const ht = 0.115 + r() * 0.142
      a.box(
        at,
        y + 0.085 + ht / 2,
        d * 0.46,
        wide,
        ht,
        d * 0.51,
        pick(r, ['#8f7952', '#6a563c', '#716451', '#5e6356']),
        m.objects,
        false,
      )
      a.box(
        at,
        y + 0.084 + ht,
        d * 0.46,
        wide + 0.019,
        0.026,
        d * 0.55,
        '#978461',
        m.objects,
        false,
      )
      if (r() < 0.48)
        a.shape(
          'tub',
          at,
          y + 0.105 + ht,
          d * 0.5,
          0.245,
          0.102,
          0.245,
          pick(r, laundry),
          m.sheet,
          false,
        )
    }
    if (r() < 0.45) {
      const xx = x + (r() < 0.5 ? -1 : 1) * w * 0.33
      a.shape(
        'tub',
        xx,
        y + 0.091,
        d * 0.53,
        0.273,
        0.116,
        0.273,
        pick(r, ['#966151', '#587681', '#b5ac95', '#617b73']),
        m.sheet,
        false,
      )
    }
    if (r() < 0.13) this.plant(x - w * 0.28, y + 0.088, d * 0.55, 0.74, r)
  }
  clothes(x, y, z, size, r, slope = 0) {
    this.stats.washing++
    const a = this.parts,
      m = this.m,
      shape = pick(r, ['shirt', 'shirt', 'trousers', 'towel', 'towel'])
    const length =
      shape === 'trousers'
        ? 0.37 + r() * 0.11
        : shape === 'shirt'
          ? 0.219 + r() * 0.059
          : 0.2 + r() * 0.242
    a.shape(
      shape,
      x,
      y,
      z,
      size * (shape === 'shirt' ? 0.99 + r() * 0.102 : 0.83 + r() * 0.17),
      length,
      size,
      pick(r, laundry),
      a.cotton,
      false,
      (r() - 0.5) * 0.17,
      (r() - 0.5) * (shape === 'shirt' ? 0.32 : 0.047),
      shape === 'shirt' ? (r() - 0.5) * 0.17 : slope + (r() - 0.5) * 0.026,
    )
  }
  aircon(x, y, offset, r) {
    const a = this.parts,
      m = this.m,
      w = 0.31 + r() * 0.116,
      d = 0.175 + r() * 0.044,
      h = 0.186 + r() * 0.091
    const outlet = this.stats.airConditioners++
    if (y > F) {
      const len = 0.49 + (outlet % 7) * 0.09
      a.face(x + w * 0.39, y - h * 0.5 - len * 0.5, 0.01, 0.167, len, m.drips, [
        ((outlet % 4) + 0.02) / 4,
        0,
        0.24,
        1,
      ])
    }
    a.box(
      x,
      y,
      offset + d / 2,
      w,
      h,
      d,
      pick(r, ['#c3bba1', '#cabfa4', '#9c998a', '#b1ab95']),
      m.rust,
    )
    a.face(x, y, offset + d + 0.004, w - 0.046, h - 0.05, m.ac)
    a.box(x, y - h / 2 - 0.018, offset + d * 0.5, w + 0.04, 0.026, d + 0.025, oxide, m.iron, false)
    for (const s of [-1, 1]) {
      a.rod(
        [x + s * w * 0.385, y - h * 0.5 - 0.013, offset + d],
        [x + s * w * 0.385, y - h * 0.5 - 0.086, offset],
        0.018,
        oxide,
      )
    }
    if (r() < 0.61)
      a.cylinder(
        x + w * 0.39,
        y - h * 0.5 - 0.033,
        offset + 0.09,
        0.023,
        0.096,
        pipeColor,
        m.iron,
        false,
      )
  }
  awning(x, y, w, d, r) {
    const a = this.parts,
      m = this.m,
      cloth = r() < 0.48
    this.stats.awnings++
    const c = pick(r, ['#d4cbb2', '#d9ccad', '#b87863', '#79979b', '#8a9c90'])
    a.shape(
      cloth ? 'awning' : 'tin',
      x,
      y,
      0,
      w,
      1,
      d,
      c,
      cloth ? m.stripes : m.tin,
      true,
      0.185 + r() * 0.123,
    )
    for (const s of [-1, 1])
      a.rod(
        [x + s * w * 0.433, y - 0.32, 0.025],
        [x + s * w * 0.433, y - 0.129, d * 0.88],
        0.015,
        oxide,
      )
  }
  drains(x, h, r) {
    const a = this.parts,
      m = this.m
    const count = r() > 0.37 ? 2 : 3
    for (let k = 0; k < count; k++) {
      const u = x + k * 0.053,
        diam = k === 0 ? 0.058 : 0.034,
        dz = 0.133 + 0.026 * k
      this.stats.drains++
      a.cylinder(u, h / 2, dz, diam, h + 0.09, k ? pipeColor : pick(r, iron), m.rust)
      for (let y = 0.31; y < h; y += 2.2) {
        a.cylinder(u, y, dz, diam * 1.34, 0.048, oxide, m.iron, false)
        if (k === 0) a.box(u + 0.038, y, dz * 0.5, 0.154, 0.027, dz, dark, m.iron, false)
      }
      a.rod([u, h, dz], [u, h + 0.096, -0.18], diam * 0.84, iron[2])
    }
  }
  sign(x, y, w, vertical, k, r, override) {
    const a = this.parts,
      m = this.m,
      h = vertical ? 2.52 + r() * 0.79 : 0.699
    const lit = this.litSigns[k],
      idx = override ?? (Math.floor(k / 3) + (k % 3 === 2 ? 4 : 0)) % SHOP_NAMES.length
    this.stats.signs++
    if (lit) this.stats.lightboxes++
    const d = 0.541,
      frame = pick(r, ['#736351', '#5d6256', '#724a36'])
    // Two steel outriggers per board, with gussets and a closed painted back.
    for (const s of [-1, 1]) {
      const xx = x + (vertical ? 0 : w * 0.37 * s),
        yy = y + (vertical ? h * 0.388 * s : 0)
      a.box(xx, yy, 0.241, 0.066, 0.065, 0.487, frame, m.rust)
      a.box(xx, yy - 0.063, 0.031, 0.128, 0.232, 0.041, oxide, m.iron)
      a.rod([xx, yy - 0.165, 0.025], [xx, yy, 0.431], 0.033, oxide)
    }
    a.box(x, y, d - 0.051, w + 0.061, h + 0.06, 0.13, frame, m.rust)
    a.face(x, y, d + 0.019, w, h, m.enamel, m.signUV[idx + (vertical ? 0 : 9)], lit ? 0.92 : 0)
    if (lit) a.face(x, y, d + 0.029, w * 1.42, h * 1.24, m.bloom, UV, 0, '#b9a377')
    for (const q of [-1, 1]) {
      a.box(x + q * (w / 2 + 0.011), y, d + 0.017, 0.032, h + 0.05, 0.04, frame, m.rust, false)
      a.box(x, y + q * (h / 2 + 0.01), d + 0.017, w + 0.06, 0.032, 0.04, frame, m.rust, false)
    }
  }
  plant(x, y, z, scale, r) {
    const a = this.parts,
      m = this.m
    this.stats.plants++
    a.shape(
      'tub',
      x,
      y,
      z,
      0.24 * scale,
      0.205 * scale,
      0.24 * scale,
      pick(r, ['#70503f', '#725340', '#807457']),
      m.objects,
      false,
    )
    for (let i = 0; i < 8; i++)
      a.shape(
        'leaf',
        x,
        y + 0.145 * scale,
        z,
        0.108 * scale,
        (0.147 + r() * 0.194) * scale,
        (0.148 + r() * 0.142) * scale,
        pick(r, ['#4b5944', '#4c654a', '#697452', '#385647']),
        m.sheet,
        false,
        0,
        i * 2.4,
      )
  }
  roof(b) {
    const a = this.parts,
      m = this.m,
      r = random(b.seed + 448),
      { x, z, x0, x1, z0, z1, w, d, h } = b
    const mount = (z) => {
      a.mount = Math.max(b.z0, z)
    }
    const alcove = r() > 0.5 ? 1 : -1
    // A parapet-mounted mesh, interrupted where access hatches and tanks sit.
    for (const s of [-1, 1]) {
      const zz = z + s * (d * 0.5 - 0.116)
      for (let j = 0; j < 3; j++) {
        if (r() > 0.83) continue
        mount(zz)
        a.shape(
          'fence',
          x + ((j - 1) * (w - 0.31)) / 3,
          h + 0.205,
          zz,
          (w - 0.31) / 3,
          0.35 + r() * 0.24,
          1,
          steel,
          m.iron,
          false,
        )
      }
      mount(z0 + 0.108)
      a.shape(
        'fence',
        x + s * (w / 2 - 0.112),
        h + 0.207,
        z,
        d - 0.216,
        0.427,
        1,
        '#585e56',
        m.iron,
        false,
        0,
        P / 2,
      )
    }
    // Place huts and tanks in separate strips, leaving a roof passage.
    const ww = Math.min(w * 0.48, 1.43 + r() * 1.23),
      dd = Math.min(d * 0.439, 1.09 + r() * 0.82)
    const hx = x + alcove * (w * 0.5 - ww * 0.5 - 0.42),
      hz = z0 + 0.41 + dd / 2 + (((b.id * 17) % 11) / 11) * Math.max(0, d * 0.39 - 1.24)
    const hh = 0.718 + r() * 0.364
    mount(hz - dd / 2)
    this.stats.huts++
    const plank = pick(r, ['#796752', '#766957', '#6c6d61', '#7b6f58'])
    a.box(hx, h + hh / 2, hz, ww, hh, dd, plank, m.rust)
    for (let j = 0; j < Math.floor(ww / 0.162); j++)
      a.box(
        hx - ww / 2 + j * 0.162 + 0.029,
        h + hh / 2,
        hz + dd / 2 + 0.013,
        0.018,
        hh,
        0.026,
        '#493d32',
        m.iron,
        false,
      )
    a.box(hx - 0.23, h + hh * 0.43, hz + dd / 2 + 0.042, 0.365, 0.85 * hh, 0.056, '#413a2e')
    a.box(hx + 0.291, h + hh * 0.581, hz + dd / 2 + 0.052, 0.331, 0.258, 0.032, '#323b36')
    a.face(
      hx + 0.291,
      h + hh * 0.581,
      hz + dd / 2 + 0.073,
      0.28,
      0.224,
      m.windows,
      [0.001, 0.126, 0.121, 0.122],
      r() > 0.6 ? 0.73 : 0.008,
    )
    a.shape(
      'tin',
      hx,
      h + hh + 0.159,
      hz - dd / 2 - 0.105,
      ww + 0.185,
      1,
      dd + 0.23,
      pick(r, ['#898e86', '#796e5f', '#6e8280', '#734e45']),
      m.tin,
      true,
      0.074,
      0,
      0,
      [(b.id * 0.367) % 1, (b.id * 0.873) % 1, 0.86, 1.03],
    )
    for (let j = 0; j < 2; j++) {
      const px = hx + (j - 0.5) * ww * 0.78
      a.rod([px, h + hh - 0.08, hz + dd * 0.46], [px, h + hh + 0.127, hz - dd * 0.53], 0.047, oxide)
    }
    const nr = Math.min(Math.floor((d - 0.63) / 1.13), 2 + Math.floor(r() * 3))
    for (let i = 0; i < nr; i++) {
      const px = x - alcove * (w * 0.5 - 0.736 - r() * 0.145),
        pz = z0 + 0.866 + 1.134 * i
      const diameter = 0.68 + r() * 0.329,
        ht = 0.652 + r() * 0.431
      mount(pz - diameter * 0.39)
      this.stats.tanks++
      const col = pick(r, ['#70898c', '#a1aca1', '#c0baaa', '#825237', '#9c5d3f', '#527477'])
      for (const s of [-1, 1])
        a.box(
          px + s * diameter * 0.303,
          h + 0.131,
          pz,
          0.113,
          0.262,
          diameter * 0.85,
          iron[2],
          m.rust,
        )
      a.shape('tank', px, h + 0.241 + ht / 2, pz, diameter, ht, diameter, col, m.rust)
      for (const f of [0.022, 0.195, 0.539, 0.826, 0.98])
        a.shape(
          'tank',
          px,
          h + 0.24 + f * ht,
          pz,
          diameter + 0.04,
          0.034,
          diameter + 0.04,
          f < 0.5 ? dark : steel,
          m.iron,
          false,
        )
      a.cylinder(px, h + 0.267 + ht, pz, diameter * 0.52, 0.058, col, m.rust, false)
      a.cylinder(px + diameter * 0.525, h + 0.497, pz, 0.046, 0.988, pipeColor, m.rust, false)
      a.box(px + diameter * 0.438, h + 0.984, pz, 0.211, 0.052, 0.052, pipeColor, m.iron, false)
    }
    if (w > 4.3 || r() > 0.38) {
      const px = hx,
        pz = z1 - 0.713
      mount(pz - 0.384)
      this.stats.lofts++
      a.box(px, h + 0.216, pz, 1.21, 0.432, 0.792, '#77654d', m.rust)
      a.shape('cage', px, h + 0.43, pz - 0.36, 1.18, 0.56, 0.73, '#8d8e79', m.iron)
      a.box(px, h + 0.717, pz - 0.343, 1.153, 0.538, 0.048, '#382e22')
      for (const xx of [-0.33, 0, 0.33]) {
        a.box(px + xx, h + 0.52, pz - 0.11, 0.31, 0.18, 0.287, plank)
        a.box(px + xx, h + 0.551, pz + 0.056, 0.217, 0.101, 0.022, dark)
      }
      a.shape(
        'tin',
        px,
        h + 1.062,
        pz - 0.444,
        1.346,
        1,
        0.924,
        '#777b72',
        m.tin,
        true,
        0.12,
        0,
        0,
        [(b.id * 0.271) % 1, (b.id * 0.816) % 1, 0.74, 0.81],
      )
    }
    // Fishing-line wire arrays and the shirt/pant silhouettes share a sag curve.
    const ropes = d > 5 ? 2 : 1
    for (let j = 0; j < ropes; j++) {
      const zc = z1 - 1.37 - j * 0.664,
        start = x0 + 0.342,
        end = x1 - 0.286,
        top = h + 1.207 + r() * 0.476
      mount(zc)
      for (const u of [start, end])
        a.cylinder(u, (top + h) / 2, zc, 0.031, top - h + 0.152, steel, m.iron, false)
      a.cable([start, top, zc], [end, top, zc], 1.23, '#625c48', 'clothesline')
      for (let k = 0; k < Math.floor((end - start) / 0.372); k++) {
        const x0 = start + 0.26 + k * 0.37,
          t = (x0 - start) / (end - start)
        if (r() < 0.34) continue
        this.clothes(
          x0,
          top - 1.23 * 0.73 * t * (1 - t),
          zc,
          0.295,
          r,
          Math.atan((0.898 * (2 * t - 1)) / (end - start)),
        )
      }
    }
    const count = (b.levels >= 13 ? 6 : 3) + Math.floor(r() * 4)
    for (let i = 0; i < count; i++) {
      const xx = x0 + 0.27 + r() * (w - 0.54),
        zz = z0 + 0.207 + r() * (d - 0.416),
        height = 1.233 + r() * 2.01
      mount(zz)
      const tint = pick(r, ['#899189', '#aeaa96', '#7d8b84', '#505953'])
      a.cylinder(xx, h + height * 0.5, zz, 0.026, height, tint, m.iron, false)
      a.cylinder(xx, h + 0.155, zz, 0.083, 0.314, oxide, m.rust, false)
      a.shape(
        'aerial',
        xx,
        h + height - 0.039,
        zz,
        0.852 + r() * 0.777,
        1,
        0.68 + r() * 0.511,
        tint,
        m.iron,
        false,
        r() * 0.28 - 0.14,
        r() * P,
        0.018 + r() * 0.21,
      )
      this.stats.antennas++
      if (i % 2 === 0) {
        const dd = xx > x ? -0.416 : 0.416
        a.rod([xx, h + height * 0.55, zz], [xx + dd, h + 0.08, zz], 0.016, dark)
      }
    }
    for (let i = 0; i < 5; i++) {
      const xx = x + (r() - 0.5) * (w - 0.9),
        zz = z1 - 0.229 - r() * 0.247
      mount(zz - 0.083)
      if (i < 2) this.plant(xx, h + 0.025, zz, 0.87 + r() * 0.63, r)
      a.box(
        xx,
        h + 0.018,
        zz,
        0.12 + r() * 0.54,
        0.047,
        0.12 + r() * 0.19,
        pick(r, ['#48513b', '#3c493c', '#555c45']),
        m.objects,
        false,
      )
    }
    for (let j = 0; j < 4; j++) {
      const xx = x0 + 0.22 + r() * (w - 0.44)
      mount(z0 + 0.14)
      a.box(xx, h + 0.054, z, 0.039, 0.048, d - 0.285, j % 2 ? oxide : pipeColor, m.iron, false)
    }
  }
  cables(plan) {
    const a = this.parts,
      r = random(885)
    for (const br of plan.corridors) {
      const { alongX, x, z, gap, level } = br
      const y = (level - 1) * F + 0.953,
        count = 2 + Math.floor(r() * 4)
      for (let i = 0; i < count; i++) {
        const stretch = gap / 2 + 0.018,
          delta = 0.81 + r() * 0.69
        const s = alongX
          ? [x - stretch, y + i * 0.055, z - delta * 0.5]
          : [x - delta * 0.5, y + i * 0.055, z - stretch]
        const e = alongX
          ? [x + stretch, y + i * 0.061 + 0.105, z + delta * 0.5]
          : [x + delta * 0.5, y + i * 0.061 + 0.105, z + stretch]
        a.mount = Math.min(s[2], e[2]) + 0.026
        a.cable(s, e, 1.1 + r() * 0.94)
        this.stats.cables++
      }
    }
    // Pairs of sagging street cables run out from separate wall brackets.
    const frontage = plan.buildings.filter((b) => b.row === 5).sort((a, b) => a.x - b.x)
    for (let j = 1; j < frontage.length; j++) {
      const left = frontage[j - 1],
        right = frontage[j]
      for (const level of [2, 5, 8]) {
        if (level >= left.levels || level >= right.levels) continue
        const y = level * F - 0.079,
          x1 = left.x1 - left.w * 0.33,
          x2 = right.x0 + right.w * 0.25
        const start = [x1, y, left.z1 + 0.553],
          end = [x2, y + (j % 2 ? 0.27 : -0.08), right.z1 + 0.557]
        for (const [p, block] of [
          [start, left],
          [end, right],
        ]) {
          a.mount = block.z1
          a.rod([p[0], p[1], block.z1], p, 0.034, oxide, this.m.iron, true)
        }
        a.mount = Math.min(left.z1, right.z1)
        for (let k = 0; k < 2; k++) {
          a.cable(start, end, 1.12 + k * 0.42)
          this.stats.cables++
        }
      }
    }
    const keys = new Set(),
      poles = new Set()
    for (const c of plan.corridors) {
      const key = c.a + '-' + c.b
      if (keys.has(key)) continue
      keys.add(key)
      const left = plan.buildings[c.a],
        right = plan.buildings[c.b]
      const s = [left.x, left.h + 1.33, left.z],
        e = [right.x, right.h + 1.33, right.z]
      for (const [block, p] of [
        [left, s],
        [right, e],
      ]) {
        if (poles.has(block.id)) continue
        poles.add(block.id)
        a.mount = p[2]
        a.cylinder(p[0], block.h + 0.701, p[2], 0.052, 1.405, steel, this.m.iron, false)
      }
      for (let i = 0; i < (c.a % 2 ? 2 : 1); i++) {
        a.mount = Math.min(s[2], e[2])
        a.cable(s, e, 1.28 + 0.37 * i, '#202522')
        this.stats.cables++
      }
    }
  }
}
const pipeColor = '#705c47'
