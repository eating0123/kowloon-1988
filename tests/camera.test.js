import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { ExhibitCamera } from '../src/core/ExhibitCamera.js'

const corners = []
for (const x of [-26, 26])
  for (const y of [-2, 20]) for (const z of [-26, 26]) corners.push(new T.Vector3(x, y, z))
function eye(r, azimuth, elevation, target, zoom) {
  const camera = new T.OrthographicCamera(-37, 37, 65, -65, 0.08, 400)
  camera.zoom = zoom
  camera.setViewOffset(440, 780, 0, 11, 440, 780)
  camera.position.setFromSphericalCoords(r, Math.PI / 2 - elevation, azimuth).add(target)
  camera.lookAt(target)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  return camera
}
function assertSafe(render, orbit) {
  const original = orbit.position.clone()
  render.frame(orbit)
  assert.ok(original.equals(orbit.position))
  for (const corner of corners) {
    const a = corner.clone().project(orbit),
      b = corner.clone().project(render)
    assert.ok(Math.abs(a.x - b.x) < 1e-7 && Math.abs(a.y - b.y) < 1e-7)
    assert.ok(b.z > -1 && b.z < 1)
  }
}

test('the original 0% portrait corner is clipped by the control camera, intact on screen', () => {
  const orbit = eye(22.8, -0.72, 0.295, new T.Vector3(0, 10.7, 0), 1.73)
  const corner = new T.Vector3(-22, 7, 22)
  assert.ok(corner.clone().project(orbit).z < -1)
  const render = new ExhibitCamera()
  assertSafe(render, orbit)
  assert.ok(corner.project(render).z > -1)
  assert.ok(render.retreat > 0)
})

test('orbit depth protects the plinth, roofs and elevations across extreme pans, zooms and tilts', () => {
  const render = new ExhibitCamera()
  for (const r of [22.8, 26.25, 28.9, 90])
    for (const zoom of [0.57, 1.73, 9, 36])
      for (const target of [new T.Vector3(-9.76, 5.34, 9.51), new T.Vector3(22, 4, -22)])
        for (let i = 0; i < 48; i++)
          assertSafe(render, eye(r, (i * Math.PI) / 24, (i % 3) * 0.63, target, zoom))
  assertSafe(render, eye(90, 0.45, 0.361, new T.Vector3(), 1))
  assert.equal(render.retreat, 0)
})
