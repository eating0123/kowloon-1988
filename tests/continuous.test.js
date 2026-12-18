import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sampleFlight, waypoints, flightLength, passage } from '../src/core/ContinuousFlight.js'
import { createPlan } from '../src/city/plan.js'
import { approach } from '../src/fx/KaiTakFlyover.js'

const vector = (s) => [...s.eye, ...s.angles, s.fov, s.near, s.alley, s.cloud, s.focus, s.iris]

test('chapter markers introduce no edits or velocity discontinuities', () => {
  const dt = 0.0001
  for (const { start: t } of waypoints.slice(1)) {
    const l = vector(sampleFlight(t - dt)),
      m = vector(sampleFlight(t)),
      r = vector(sampleFlight(t + dt))
    m.forEach((v, k) => {
      assert.ok(
        Math.abs((r[k] + l[k] - 2 * v) / dt) < 0.003,
        'velocity at ' + t + ' / channel ' + k,
      )
    })
  }
  assert.equal(sampleFlight(-2).fade, 0)
  assert.deepEqual(sampleFlight(1000), sampleFlight(flightLength))
})

test('all 3240 poses clear the buildings, follow one uncut path and meet the jet once', () => {
  const blocks = createPlan().buildings
  let prev = null,
    crossings = 0
  for (let i = 0; i < flightLength * 30; i++) {
    const t = i / 30,
      s = sampleFlight(t),
      [x, y, z] = s.eye
    assert.ok(vector(s).every(Number.isFinite))
    assert.equal(s.cut, 0)
    if (t > 1.3 && t < flightLength - 1.9) assert.equal(s.fade, 1)
    assert.ok(y > 1)
    assert.equal(
      blocks.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y < b.h + 0.08),
      false,
    )
    if (t >= 30 && t < 45) assert.ok(Math.abs(x) < 0.27 && y < 1.55)
    if (t >= 74.6 && t <= 83) assert.ok(z > 11.8 && z < 12.2 && y > 16.28)
    if (prev) {
      assert.ok(Math.hypot(...s.eye.map((v, k) => v - prev.eye[k])) < 0.22)
      assert.ok(Math.max(...s.angles.map((v, k) => Math.abs(v - prev.angles[k]))) < 0.014)
      if (approach(prev.air).x < 0 && approach(s.air).x >= 0) crossings++
    }
    prev = s
  }
  assert.equal(crossings, 1)
  assert.ok(Math.abs(approach(sampleFlight(passage).air).x) < 0.001)
  assert.ok(sampleFlight(passage).angles[0] > 0.48)
})
