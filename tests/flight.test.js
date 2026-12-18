import * as T from 'three'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { approach, overCity, period, KaiTakFlyover } from '../src/fx/KaiTakFlyover.js'
import { CinemaCamera } from '../src/core/CinemaCamera.js'
import { createPlan } from '../src/city/plan.js'

function aircraft() {
  return new KaiTakFlyover({
    base: new T.Scene(),
    generator: { plan: createPlan() },
    lights: { group: new T.Group() },
    slicer: { planes: [new T.Plane()] },
    exterior: { parts: { batches: [] } },
  })
}

test('the aircraft passes the centre in a descending right turn every 18 s, with a restartable rooftop cue', () => {
  const f = aircraft()
  assert.equal(period, 18)
  f.call(1)
  f.update(0.99, 0, false)
  assert.equal(f.group.visible, false)
  f.update(0.01 + overCity, 0, false)
  assert.ok(Math.abs(f.group.position.x) < 1e-7)
  assert.ok(Math.abs(f.group.position.z) < 1e-7)
  const pos = f.group.position.clone()
  assert.ok(f.spot.isSpotLight && f.spot.intensity > 0 && f.spot.castShadow)
  assert.ok(f.shake > 0)
  f.update(1.01, 0, false)
  assert.equal(f.shake, 0)
  assert.ok(f.group.position.y < pos.y)
  f.update(period - 1.01, 0, true)
  assert.ok(f.group.position.distanceTo(pos) < 1e-6)
  assert.equal(f.shake, 0)
  assert.ok(approach(4).yaw > approach(6).yaw)
  assert.ok(approach(5).bank > 0)
  f.call()
  f.update(11, 0, false)
  assert.equal(f.group.visible, false)
  assert.equal(f.spot.intensity, 0)
  assert.equal(f.casters.visible, false)
})

test('the lowest transformed gear or wing clears the 14-storey aerial envelope by 5–7 units', () => {
  const f = aircraft(),
    g = f.group.children[0].geometry
  assert.ok(g.index.count > 45000)
  const pos = g.attributes.position
  const highest = 14 * 1.1 + 3.243 + 0.2
  for (let j = -22; j <= 22; j++) {
    f.age = overCity + j / 12.25
    f.update(0, 0, false)
    f.group.updateMatrix()
    const a = f.group.matrix.elements
    let y = Infinity
    for (let i = 0; i < pos.count; i++) {
      y = Math.min(y, a[1] * pos.getX(i) + a[5] * pos.getY(i) + a[9] * pos.getZ(i) + a[13])
    }
    assert.ok(y - highest >= 5 && y - highest <= 7, 'clearance at ' + j + ' = ' + (y - highest))
  }
})

test('the steep centre scan reaches the open light well without crossing a residential block', () => {
  const f = aircraft()
  f.age = overCity - 6 / 12.25
  f.update(0, 0, false)
  const a = f.spot.position,
    b = f.spot.target.position
  for (const h of [15.4, 10, 4, 2]) {
    const pt = a.clone().lerp(b, (a.y - h) / (a.y - b.y))
    assert.ok(Math.abs(pt.x) < 5 && Math.abs(pt.z) < 5)
  }
})

test('the courtyard dive enters through the well, and shake never feeds back into the camera', () => {
  const lens = new CinemaCamera({ addEventListener() {} }, () => {})
  lens.start('court', false)
  for (let i = 0; i < 160; i++) {
    lens.update(1 / 60)
    const { x, y, z } = lens.camera.position
    if (y < 16.3) assert.ok(Math.abs(x) < 5.3 && Math.abs(z) < 5.3)
  }
  lens.start('roof', true)
  const f = aircraft(),
    cam = lens.camera
  f.call()
  f.update(overCity, 0, false)
  const p = cam.projectionMatrix.clone()
  const copy = lens.renderEye.copy(cam, false)
  f.tremor(copy)
  assert.ok(!p.equals(copy.projectionMatrix))
  assert.ok(p.equals(cam.projectionMatrix))
  assert.ok(copy.position.equals(cam.position))
})
