import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { FLOOR, createPlan, zFor } from '../src/city/plan.js'
import { SectionSlicer } from '../src/city/SectionSlicer.js'
const plan = createPlan()
test('seed 1988 reproduces exactly 36 plots, different seeds vary', () => {
  assert.deepEqual(plan, createPlan(1988))
  assert.notDeepEqual(plan, createPlan(1989))
  assert.equal(plan.buildings.length, 36)
})
test('building envelope, clear primary lanes and open courtyard', () => {
  for (const b of plan.buildings) {
    assert.ok(b.levels >= 8 && b.levels <= 14 && b.h === b.levels * FLOOR)
    assert.ok(b.x0 >= -22 && b.z0 >= -22 && b.x1 <= 22 && b.z1 <= 22)
    assert.ok(b.x1 <= -0.77 || b.x0 >= 0.77)
    assert.ok(b.z1 <= -0.81 || b.z0 >= 0.81)
    assert.ok(b.x1 <= -5 || b.x0 >= 5 || b.z1 <= -5 || b.z0 >= 5)
    if ((Math.abs(b.x) < 7 && Math.abs(b.z) < 11) || (Math.abs(b.z) < 5 && Math.abs(b.x) < 13))
      assert.equal(b.levels, 14)
  }
})
test('secondary alleys never overlap, all neighbouring gaps in [0.4,1.8]', () => {
  for (const a of plan.buildings)
    for (const b of plan.buildings)
      if (a.id !== b.id) {
        const dx = Math.max(a.x0 - b.x1, b.x0 - a.x1),
          dz = Math.max(a.z0 - b.z1, b.z0 - a.z1)
        assert.ok(Math.max(dx, dz) >= 0.4 - 1e-6)
        for (const [distance, overlap] of [
          [dx, dz],
          [dz, dx],
        ])
          if (overlap < 0 && distance < 2.5) assert.ok(distance <= 1.8)
      }
})
test('bridges are supported, on floors 3, 6, 9 and outside the light well', () => {
  assert.deepEqual(new Set(plan.corridors.map((c) => c.level)), new Set([3, 6, 9]))
  for (const c of plan.corridors) {
    assert.ok(c.gap >= 0.4 && c.gap <= 1.8)
    assert.ok(c.level <= Math.min(plan.buildings[c.a].levels, plan.buildings[c.b].levels))
    assert.ok(Math.abs(c.x) > 5 || Math.abs(c.z) > 5)
  }
})
test('section endpoints, damping, bounded cap face count and rendering scopes', () => {
  const base = new Scene(),
    city = new Scene(),
    s = new SectionSlicer(base, [0, 1, 2, 0.1, -1, 1, 1])
  assert.equal(s.value, 28)
  assert.equal(s.caps.geometry.instanceCount, 1)
  assert.ok(zFor(0) > 22.4 && zFor(100) < -22.4)
  const references = s.caps.geometry
  s.set(110)
  for (let i = 0; i < 100; i++) {
    const prev = s.value
    s.update(1 / 60, false)
    assert.ok(s.value >= prev)
  }
  assert.equal(s.value, 100)
  assert.equal(s.caps.geometry, references)
  const log = []
  const mock = {
    clear() {},
    render(scene) {
      log.push([scene, this.clippingPlanes.length])
    },
  }
  s.render(mock, base, city, null)
  assert.deepEqual(log, [
    [base, 0],
    [city, 1],
  ])
})
