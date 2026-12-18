import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { market, planShops } from '../src/city/ArcadeFootprint.js'
import { AlleyShopfronts } from '../src/city/AlleyShopfronts.js'
import { SectionSlicer } from '../src/city/SectionSlicer.js'
import { RoadReflection } from '../src/fx/RoadReflection.js'
import { StreetCamera } from '../src/core/StreetCamera.js'

test('four runs of contiguous shopfronts and exact use and occupancy mix', () => {
  for (const seed of [1988, 2001, 1967, 17]) {
    const rows = planShops(seed)
    assert.deepEqual(rows, planShops(seed))
    assert.equal(rows.length, 20)
    assert.equal(rows.filter((x) => x.open).length, 14)
    assert.deepEqual(
      Array.from('ABCDEF', (c) => rows.filter((x) => x.kind === c).length),
      [4, 4, 3, 3, 2, 4],
    )
    for (const arm of [0, 1])
      for (const side of [-1, 1]) {
        let edge = market.end
        for (const s of rows.filter((o) => o.arm === arm && o.side === side)) {
          assert.ok(s.width >= 2.6 && s.width <= 3.8)
          assert.ok(Math.abs(s.mid + s.width / 2 - edge) < 1e-5)
          edge -= s.width
          assert.ok(Math.abs(Math.abs(arm ? s.z : s.x) - market.face) < 1e-5)
        }
        assert.ok(Math.abs(edge - market.start) < 1e-5)
      }
  }
})

test('true geometry leaves an unobstructed aisle and can be cut and restored', () => {
  const scene = new T.Scene(),
    slicer = new SectionSlicer(new T.Scene(), [])
  const texture = new T.Texture()
  const shops = new AlleyShopfronts(
    scene,
    { shopTextures: () => ({ shutter: texture, relief: texture, light: texture }) },
    slicer,
  )
  assert.ok(shops.clearWidth >= 1.6)
  const field = shops.uniforms.streetField.value
  assert.ok(field.isData3DTexture)
  assert.equal(field.format, T.RGFormat)
  const occupancy = field.image.data
  for (const street of [
    occupancy.subarray(0, occupancy.length / 2),
    occupancy.subarray(occupancy.length / 2),
  ]) {
    assert.ok(street.some((n) => n > 0))
    assert.ok(street.some((n) => n === 0))
  }
  assert.ok(shops.group.children.length < 35)
  assert.equal(shops.batches.find(({ mesh }) => mesh.material === shops.materials.pool).mount.length, 14)
  shops.group.traverse((o) => {
    assert.ok(!o.isLight)
    if (o.material) assert.equal(o.material.clippingPlanes, slicer.planes)
    if (o.isMesh) assert.ok(o.isInstancedMesh)
  })
  const counts = []
  for (const p of [0, 28, 50, 100, 50, 28, 0]) {
    slicer.set(p)
    slicer.update(1, true)
    shops.update(p, p / 100, slicer.plane.constant)
    assert.equal(shops.group.visible, p !== 100)
    let n = 0
    for (const { mesh, mount } of shops.batches) {
      assert.equal(mesh.count, mount.filter((z) => z <= slicer.plane.constant).length)
      n += mesh.count
    }
    counts.push(n)
  }
  const outside = new T.Frustum()
  outside.planes[0].set(new T.Vector3(-1, 0, 0), -5)
  shops.update(0, 0, 10, 180, outside)
  assert.equal(shops.group.visible, false)
  shops.update(0, 0, 10, 180)
  assert.ok(shops.group.visible)
  assert.equal(counts[3], 0)
  assert.deepEqual(counts, [...counts].reverse())
  assert.ok(counts[0] > counts[1] && counts[1] > counts[2])
})
test('both camera paths have the same walking constraints', () => {
  const s = Object.create(StreetCamera.prototype)
  s.camera = new T.PerspectiveCamera()
  s.keys = new Set()
  for (const arm of [0, 1]) {
    s.reset(arm)
    assert.equal(s.camera.position.y, 1.55)
    assert.ok(Math.abs(T.MathUtils.radToDeg(s.pitch) - 8) < 1e-5)
    s.keys.add('KeyW')
    s.keys.add('KeyA')
    s.update(15, true)
    assert.ok(s.distance >= market.start)
    assert.ok(s.shift < 0 && s.shift > -0.8)
    s.keys.clear()
    s.keys.add('KeyS')
    s.keys.add('KeyD')
    s.update(15, true)
    assert.ok(s.distance <= market.end)
    assert.ok(s.shift > 0 && s.shift < 0.8)
  }
})

test('reflections align with both shifted street cameras, cache still frames and restore the main pass', () => {
  const material = new T.MeshBasicMaterial()
  const detail = new T.BoxGeometry()
  const low = new T.PlaneGeometry()
  const mesh = new T.Mesh(detail, material)
  const scene = new T.Scene()
  scene.add(mesh)
  const water = new RoadReflection({
    batches: [{ mesh, low, detail }],
    uniforms: { streetField: {}, shopClock: {} },
  })
  water.resize(3200, 2400)
  assert.ok(water.target.width <= 640 && water.target.height <= 486)
  const eye = new T.PerspectiveCamera(72, 1.5, 0.014, 65)
  eye.setViewOffset(1500, 1000, 0, 91, 1500, 1000)
  const main = {}
  let active = main,
    calls = 0
  const renderer = {
    getRenderTarget: () => active,
    setRenderTarget: (t) => {
      active = t
    },
    clear() {},
    render(city, cam) {
      assert.equal(city, scene)
      assert.equal(active, water.target)
      assert.ok(cam.layers.test(mesh.layers))
      assert.equal(mesh.geometry, low)
      calls++
    },
  }
  for (const arm of [0, 1]) {
    eye.position.set(arm ? 20 : 0, 1.55, arm ? 0 : 20)
    eye.rotation.set(0.14, (arm * Math.PI) / 2 + 0.16, 0, 'YXZ')
    water.render(renderer, scene, eye, 0)
    water.render(renderer, scene, eye, 0)
    assert.equal(calls, arm + 1)
    const point = new T.Vector3(arm ? 16 : 0, 0.016, arm ? 0 : 16)
    const a = point.clone().project(eye),
      b = point.applyMatrix4(water.uniforms.mirrorVP.value)
    assert.ok(Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y + b.y) < 1e-6)
    assert.equal(active, main)
    assert.equal(mesh.geometry, detail)
  }
  water.render(renderer, scene, eye, 1)
  assert.equal(calls, 3)
  renderer.render = () => {
    throw new Error('reflection failed')
  }
  assert.throws(() => water.render(renderer, scene, eye, 0.5), /reflection failed/)
  assert.equal(active, main)
  assert.equal(mesh.geometry, detail)
  water.target.dispose()
})
