import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { layout, planDioramas, InteriorDiorama } from '../src/city/InteriorDiorama.js'
import { SectionSlicer } from '../src/city/SectionSlicer.js'
import { createPlan, zFor } from '../src/city/plan.js'
import { blendAt } from '../src/fx/AtmosphereSystem.js'
import { lampZ } from '../src/city/WetLanes.js'

const plan = createPlan()
plan.dioramas = planDioramas(plan)
test('room extents fit the actual slabs and omit the stair openings', () => {
  for (const seed of [1988, 3, 12, 13, 14, 2001]) {
    const p = createPlan(seed),
      { rooms, shafts } = planDioramas(p)
    assert.equal(rooms.length, 60)
    const hero = rooms.filter((s) => s.setting)
    assert.equal(hero.length, 18)
    for (let k = 2; k <= 7; k++) {
      assert.equal(new Set(hero.filter((s) => s.k === k).map((s) => s.bay)).size, 3)
    }
    assert.equal(new Set(hero.filter((s) => s.k >= 3 && s.k <= 6).map((s) => s.setting)).size, 12)
    assert.equal(shafts.length, 6)
    assert.equal(rooms.filter((r) => r.court).length, 4)
    assert.ok(rooms.filter((r) => r.phase).length >= 5 && rooms.filter((r) => r.phase).length <= 8)
    assert.equal(new Set(rooms.map((s) => [s.id, s.k, s.bay].join('/'))).size, rooms.length)
    for (const room of rooms) {
      const b = p.buildings[room.id],
        { partitions, sx, sw } = layout(b)
      assert.ok(room.k >= 0 && room.k < b.levels)
      assert.ok(room.back > b.z0 && room.front < b.z1)
      assert.ok(
        partitions[room.bay - 1] < room.x - room.w / 2 && partitions[room.bay] > room.x + room.w / 2,
      )
      assert.ok(Math.abs(sx - room.x) > (sw + room.w) / 2)
      if (room.phase) assert.equal(room.theme, 0)
    }
  }
})

test('the dioramas are spatial geometry, clipped, camera-facing and reversible', () => {
  const slicer = new SectionSlicer(new T.Scene(), [])
  const d = new InteriorDiorama(new T.Scene(), plan, slicer, new T.Texture())
  const camera = new T.OrthographicCamera(-32, 32, 22, -22, 0.01, 200)
  camera.position.set(0, 7, 70)
  camera.lookAt(0, 7, 0)
  const cut = (v) => {
    slicer.set(v)
    slicer.update(1, true)
    d.update(1, 0, 50, camera)
  }
  cut(28)
  const count = d.visibleRooms.length
  assert.equal(d.visibleRooms.filter((s) => s.id === 24).length, 18)
  assert.equal(d.steam.visible, true)
  const { mesh, field } = d.section
  assert.equal(mesh.material.clippingPlanes, slicer.planes)
  assert.ok(mesh.visible && field.isData3DTexture)
  assert.ok(field.image.data.some((n) => n === 255))
  assert.ok(field.image.data.some((n) => n === 0))
  assert.ok(mesh.geometry.attributes.position.count > 10000)
  assert.equal(
    new Set(mesh.geometry.attributes.bayId.array).size,
    18 + d.shaft.levels + plan.dioramas.passages.length,
  )
  for (const { mesh, kind } of d.groups) {
    assert.equal(mesh.material.clippingPlanes, slicer.planes)
    mesh.geometry.computeBoundingBox()
    assert.ok(mesh.geometry.boundingBox.max.z - mesh.geometry.boundingBox.min.z > 0.09)
    assert.ok(mesh.isInstancedMesh)
    // The featured shaft belongs to the detailed mesh at 28%. The generic
    // shaft group is submitted only when its own building is exposed.
    if (kind === 3) assert.equal(mesh.count, 0)
    else assert.ok(mesh.count > 0)
  }
  assert.equal(d.steam.material.clippingPlanes, slicer.planes)
  cut(10)
  assert.ok(d.groups.find((g) => g.kind === 3).mesh.count > 0)
  assert.equal(mesh.visible, false)
  cut(100)
  assert.equal(d.visibleRooms.length, 0)
  assert.ok(d.groups.every((g) => !g.mesh.visible))
  assert.equal(d.steam.visible, false)
  assert.equal(mesh.visible, false)
  cut(0)
  assert.equal(mesh.visible, false)
  assert.ok(d.visibleRooms.every((s) => s.court))
  cut(28)
  assert.equal(d.visibleRooms.length, count)
  assert.ok(mesh.visible)
  camera.position.set(0, 7, -70)
  camera.lookAt(0, 7, 0)
  cut(28)
  assert.equal(d.visibleRooms.length, 0)
})
test('the two light presets interpolate for 1.5 seconds and allow a reversal', () => {
  assert.equal(blendAt(0, 1, -0.1), 0)
  assert.equal(blendAt(0, 1, 0.75), 0.5)
  assert.equal(blendAt(0, 1, 1.5), 1)
  const interrupted = blendAt(0, 1, 0.91)
  assert.equal(blendAt(interrupted, 0, 0), interrupted)
  assert.equal(blendAt(interrupted, 0, 2), 0)
  for (let i = 0; i < 6; i++) assert.ok(lampZ(i) > 5 && lampZ(i) < zFor(0))
})
