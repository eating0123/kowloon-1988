import test from 'node:test'
import assert from 'node:assert/strict'
import { sewing } from '../src/city/Laundry.js'
import { duration, flyby, sampleTour, shots } from '../src/core/TourDirector.js'
import { approach } from '../src/fx/KaiTakFlyover.js'
import { score } from '../src/fx/HarbourScore.js'

test('three garment LODs keep a shaped silhouette and depth below the line', () => {
  for (const type of ['shirt', 'trousers', 'towel']) {
    let last = 0
    for (const detail of [0, 1, 2]) {
      const g = sewing(type, detail)
      g.computeBoundingBox()
      const { min, max } = g.boundingBox
      assert.ok(max.z - min.z > 0.14 && min.y < -0.9 && max.y > -0.1, type)
      assert.ok(g.attributes.position.count > last)
      for (const name of ['position', 'normal', 'surface']) {
        const attr = g.attributes[name]
        assert.ok(attr.array.every(Number.isFinite))
        assert.equal(attr.count, g.attributes.position.count)
      }
      last = g.attributes.position.count
      g.dispose()
    }
  }
})

test('all 2100 frames have finite poses and move continuously within each shot', () => {
  assert.equal(duration, 70)
  assert.equal(shots.length, 9)
  let prev
  for (let i = 0; i < duration * 30; i++) {
    const s = sampleTour(i / 30)
    assert.ok([s.fov, s.focus, s.fade, ...s.eye, ...(s.at || s.angles)].every(Number.isFinite))
    assert.ok(s.focus > 0 && s.fov > 0 && s.fade >= 0 && s.fade <= 1)
    if (s.index === prev?.index)
      assert.ok(Math.hypot(...s.eye.map((x, k) => x - prev.eye[k])) < 0.26)
    if (s.mode === 'alley') assert.ok(Math.abs(s.eye[0]) < 0.3 && s.eye[1] < 1.6 && s.eye[2] > 5)
    if (s.mode === 'court') assert.ok(Math.max(Math.abs(s.eye[0]), Math.abs(s.eye[2])) < 5)
    if (s.mode === 'rooms') assert.equal(s.cut, 28)
    prev = s
  }
  for (const s of shots) {
    assert.equal(sampleTour(s.start).index, s.index)
    assert.equal(sampleTour(s.end - 0.001).index, s.index)
  }
  assert.equal(sampleTour(0).fade, 0)
  assert.equal(sampleTour(duration).fade, 0)
  assert.equal(sampleTour(flyby).mode, 'roof')
  assert.ok(Math.abs(approach(sampleTour(flyby).air).x) < 1e-10)
})

test('film ambience is deterministic stereo, has headroom and fades at the splice', () => {
  const a = score(2, 1, 8000),
    b = score(2, 1, 8000)
  assert.deepEqual(a, b)
  assert.notDeepEqual(a[0], a[1])
  for (const c of a) {
    assert.equal(c.length, 16000)
    assert.ok(c.every((x) => Math.abs(x) < 0.9))
    assert.ok(Math.abs(c[0]) + Math.abs(c.at(-1)) < 0.001)
  }
})
