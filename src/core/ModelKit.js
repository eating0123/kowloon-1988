import * as T from 'three'

// Build each reusable miniature once. Keep per-face colour and surface code
// beside the vertex data so metal, ceramic, skin and emitters share a draw.
const unit = {
  box: new T.BoxGeometry(),
  tube: new T.CylinderGeometry(0.5, 0.5, 1, 10),
  ball: new T.SphereGeometry(0.5, 10, 7),
  panel: new T.PlaneGeometry(),
}
const up = new T.Vector3(0, 1, 0),
  v = new T.Vector3(),
  color = new T.Color(),
  nmat = new T.Matrix3()
export class ModelKit {
  constructor() {
    this.p = []
    this.n = []
    this.c = []
    this.uv = []
    this.i = []
    this.tags = []
    this.transform = new T.Object3D()
    this.origin = new T.Matrix4()
  }
  at(x = 0, y = 0, z = 0, yaw = 0) {
    this.origin.makeRotationY(yaw).setPosition(x, y, z)
  }
  put(g, c, tag = 0) {
    this.transform.updateMatrix()
    const mat = new T.Matrix4().multiplyMatrices(this.origin, this.transform.matrix)
    nmat.getNormalMatrix(mat)
    color.set(c)
    const first = this.p.length / 3,
      { position, normal, uv } = g.attributes
    for (let j = 0; j < position.count; j++) {
      v.fromBufferAttribute(position, j).applyMatrix4(mat)
      this.p.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, j).applyNormalMatrix(nmat)
      this.n.push(v.x, v.y, v.z)
      this.uv.push(uv.getX(j), uv.getY(j))
      this.c.push(color.r, color.g, color.b)
      this.tags.push(tag)
    }
    if (g.index) for (const idx of g.index.array) this.i.push(first + idx)
    else for (let j = 0; j < position.count; j++) this.i.push(first + j)
  }
  form(type, x, y, z, w, h, d, c, tag = 0, rx = 0, ry = 0, rz = 0) {
    const t = this.transform
    t.position.set(x, y, z)
    t.scale.set(w, h, d)
    t.rotation.set(rx, ry, rz, 'YXZ')
    this.put(unit[type], c, tag)
  }
  box(...a) {
    this.form('box', ...a)
  }
  tube(...a) {
    this.form('tube', ...a)
  }
  ball(...a) {
    this.form('ball', ...a)
  }
  rod(start, end, d, c, tag = 0) {
    const a = new T.Vector3(...start),
      b = new T.Vector3(...end),
      dir = b.clone().sub(a),
      t = this.transform
    t.position.lerpVectors(a, b, 0.5)
    t.scale.set(d, dir.length(), d)
    t.quaternion.setFromUnitVectors(up, dir.normalize())
    this.put(unit.tube, c, tag)
  }
  wire(points, d, c, tag = 0, steps = 12) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    const g = new T.TubeGeometry(curve, steps, d / 2, 5, false)
    this.transform.position.set(0, 0, 0)
    this.transform.rotation.set(0, 0, 0)
    this.transform.scale.setScalar(1)
    this.put(g, c, tag)
    g.dispose()
  }
  geometry() {
    const geo = new T.BufferGeometry()
    for (const [k, a, n] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['uv', this.uv, 2],
      ['color', this.c, 3],
      ['surface', this.tags, 1],
    ])
      geo.setAttribute(k, new T.Float32BufferAttribute(a, n))
    geo.setIndex(this.i)
    geo.computeBoundingSphere()
    return geo
  }
}
