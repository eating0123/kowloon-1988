import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createPlan, random, zFor } from '../src/city/plan.js'
import { FacadeDetails, schedule, elevations } from '../src/city/FacadeDetails.js'
import { SectionSlicer, keptCount } from '../src/city/SectionSlicer.js'
import { SHOP_NAMES } from '../src/materials/HKTextureFactory.js'

// Build the actual instance buffers in Node. Only the browser's canvas painting
// is replaced here. Unique atlas coordinates also identify every shop layout.
const finish = (mapped = false, lights = false) => {
  const map = mapped ? new T.Texture() : null
  return new T.MeshStandardMaterial({ map, emissiveMap: lights ? map : null })
}
const m = {
  walls: Array.from({ length: 4 }, () => finish(true)),
  iron: finish(),
  rust: finish(true),
  objects: finish(),
  sheet: finish(),
  tin: finish(true),
  windows: finish(true, true),
  enamel: finish(true, true),
  ac: finish(true),
  drips: finish(true),
  stripes: finish(true),
  bloom: finish(true),
  signUV: Array.from({ length: 18 }, (_, i) => [i, 0, 1, 1]),
}
const plan = createPlan()
const slicer = new SectionSlicer(new T.Scene(), [])
const scene = new T.Scene()
const detail = new FacadeDetails(scene, plan, slicer, m)
const {
  stats,
  parts: { batches },
} = detail
const batchFor = (material) => batches.find((b) => b.mesh.material === material)

test('all elevations, light schedule and both layouts of the nine shop names', () => {
  const faces = elevations(plan)
  assert.equal(faces.length, plan.buildings.length * 4)
  assert.equal(
    faces.reduce((n, f) => n + f.b.levels * f.n, 0),
    stats.windows,
  )
  assert.deepEqual(detail.lighting, schedule(stats.windows, 0.35, random(5151)))
  assert.equal(stats.lit, Math.round(stats.windows * 0.35))
  assert.equal(stats.lightboxes, Math.round(stats.signs * 0.3))
  assert.equal(SHOP_NAMES.length, 9)
  const signs = batchFor(m.enamel).mesh.geometry
  const ids = new Set()
  for (let i = 0; i < stats.signs; i++) ids.add(signs.attributes.hkRect.getX(i))
  assert.equal(ids.size, 18)
  assert.equal(signs.attributes.hkLight.array.filter((x) => x > 0).length, stats.lightboxes)
  assert.equal(batchFor(m.ac).mount.length, stats.airConditioners)
  for (const wall of m.walls) assert.equal(batchFor(wall).mount.length, plan.buildings.length)
})

test('deep, open iron cages and tube cable bundles remain true 3D meshes at both detail levels', () => {
  const cage = batches.find((b) => b.type === 'cage').mesh
  const rail = batches.find((b) => b.type === 'rail').mesh
  const cable = batches.find((b) => b.type === 'cable').mesh
  assert.ok(cable.geometry instanceof T.TubeGeometry)
  assert.ok(cable.userData.instanceTotal >= stats.cables)
  let balconies = 0
  for (const mesh of [cage, rail]) {
    const matrix = new T.Matrix4()
    for (let i = 0; i < mesh.userData.instanceTotal; i++) {
      mesh.getMatrixAt(i, matrix)
      const depth = new T.Vector3().setFromMatrixColumn(matrix, 2).length()
      if (depth > 0.7) continue // pigeon lofts share the steel prototype
      assert.ok(depth >= 0.35 - 1e-6 && depth <= 0.55 + 1e-6)
      balconies++
    }
  }
  assert.equal(balconies, stats.cages)
  for (const scale of [21, 48, 23, 93]) {
    detail.parts.resolution(scale)
    for (const mesh of [cage, rail]) {
      mesh.geometry.computeBoundingBox()
      const sz = mesh.geometry.boundingBox.getSize(new T.Vector3())
      assert.ok(sz.x > 0.95 && sz.y > 0.93 && sz.z > 0.95)
    }
  }
})

test('shared colour and shadow planes plus binary mounting cutoffs survive reversals', () => {
  assert.equal(keptCount([1, 1, 1, 2], 1), 3)
  assert.equal(keptCount([], 0), 0)
  assert.equal(slicer.attachments.length, batches.length)
  for (const { mesh, mount } of batches) {
    assert.ok(mesh.isInstancedMesh)
    assert.equal(mesh.material.clippingPlanes, slicer.planes)
    assert.equal(mesh.material.clipShadows, true)
    assert.ok(mount.every((a, i) => !i || mount[i - 1] <= a))
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
  }
  for (const pct of [0, 1, 1.2, 8, 28, 41, 57, 75, 92, 99.9, 100, 75, 41, 28, 0]) {
    slicer.set(pct)
    slicer.update(1, true)
    let total = 0
    for (const { mesh, mount } of batches) {
      assert.equal(
        mesh.count,
        mount.reduce((n, z) => n + Number(z <= zFor(pct)), 0),
      )
      total += mesh.count
    }
    if (pct === 100) assert.equal(total, 0)
    if (pct === 0) assert.equal(total, stats.instances)
  }
})

test('bent garment edges cannot outlive the point where they hang on a line', () => {
  for (const { mesh, mount, type } of batches) {
    if (!['shirt', 'trousers', 'towel'].includes(type)) continue
    for (let i = 0; i < mount.length; i++)
      assert.ok(mount[i] >= mesh.instanceMatrix.array[16 * i + 14] - 1e-5)
  }
})

test('walking mode retains the courtyard and restores the full facade on exit', () => {
  detail.parts.resolution(19)
  detail.walking(true)
  const court = detail.courtView
  assert.ok(court.length > 0 && court.length < batches.length)
  assert.ok(batches.every(({ mesh }) => !mesh.visible))
  assert.ok(court.every(({ mesh }) => mesh.visible && mesh.material.clippingPlanes === slicer.planes))
  assert.ok(court.some(({ mesh }) => mesh.material === m.windows))
  for (const { mesh, mount } of court) {
    for (const attribute of ['hkRect', 'hkLight']) {
      const a = mesh.geometry.getAttribute(attribute)
      if (a) assert.equal(a.count, mount.length)
    }
  }
  detail.walking(false)
  assert.ok(court.every(({ mesh }) => !mesh.visible))
  assert.ok(batches.every(({ mesh }) => mesh.visible))
  detail.walking(true)
  assert.equal(detail.courtView, court)
  detail.walking(false)
})
