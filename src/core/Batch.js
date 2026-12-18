import * as T from 'three'
const cube = new T.BoxGeometry(1, 1, 1)
const pipe = new T.CylinderGeometry(0.5, 0.5, 1, 10)
const color = new T.Color(),
  dummy = new T.Object3D(),
  axis = new T.Vector3(0, 1, 0)
const materials = () => new Map()

// A batch emits one instanced draw per geometry/finish, including all fasteners.
export class Batch {
  constructor(parent) {
    this.parent = parent
    this.groups = materials()
    this.defaultMat = new T.MeshLambertMaterial()
    this.unlit = new T.MeshBasicMaterial()
    this.caps = []
  }
  put(geo, mat, c) {
    if (!this.groups.has(mat)) this.groups.set(mat, new Map())
    const bin = this.groups.get(mat)
    if (!bin.has(geo)) bin.set(geo, { matrices: [], colors: [] })
    const { matrices, colors } = bin.get(geo)
    dummy.updateMatrix()
    matrices.push(...dummy.matrix.elements)
    color.set(c)
    colors.push(color.r, color.g, color.b)
  }
  box(x, y, z, w, h, d, c, mat = this.defaultMat, rx = 0, ry = 0, rz = 0) {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(rx, ry, rz, 'YXZ')
    this.put(cube, mat, c)
  }
  solid(x, y, z, w, h, d, c, mat = this.defaultMat, intensity = 1) {
    this.box(x, y, z, w, h, d, c, mat)
    this.caps.push(x, y, w, h, z - d / 2, z + d / 2, intensity)
  }
  cylinder(x, y, z, r, h, c, mat = this.defaultMat) {
    dummy.position.set(x, y, z)
    dummy.scale.set(2 * r, h, 2 * r)
    dummy.rotation.set(0, 0, 0)
    this.put(pipe, mat, c)
  }
  rod(a, b, r, c, mat = this.defaultMat, round = false) {
    const v = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)),
      l = v.length()
    dummy.position.fromArray(a).addScaledVector(v, 0.5)
    dummy.scale.set(r, l, r)
    dummy.quaternion.setFromUnitVectors(axis, v.normalize())
    this.put(round ? pipe : cube, mat, c)
  }
  finish({ shadow = false, receive = true } = {}) {
    for (const [mat, geos] of this.groups)
      for (const [geo, g] of geos) {
        const mesh = new T.InstancedMesh(geo, mat, g.matrices.length / 16)
        mesh.instanceMatrix.array.set(g.matrices)
        mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(g.colors), 3)
        mesh.castShadow = shadow && !mat.isMeshBasicMaterial
        mesh.receiveShadow = receive
        mesh.computeBoundingSphere()
        this.parent.add(mesh)
      }
    this.groups.clear()
  }
}

// Quads with independent atlas coordinates. Local x is the façade's horizontal.
export class Sheets {
  constructor() {
    this.pos = []
    this.uv = []
    this.ids = []
    this.rgb = []
  }
  add(x, y, z, w, h, yaw, rect = [0, 0, 1, 1], tint = 0xffffff) {
    const dx = w * 0.5 * Math.cos(yaw),
      dz = -w * 0.5 * Math.sin(yaw),
      i = this.pos.length / 3
    this.pos.push(
      x - dx,
      y - h / 2,
      z - dz,
      x + dx,
      y - h / 2,
      z + dz,
      x + dx,
      y + h / 2,
      z + dz,
      x - dx,
      y + h / 2,
      z - dz,
    )
    const [u, v, s, t] = rect
    this.uv.push(u, v, s, v, s, t, u, t)
    this.ids.push(i, i + 1, i + 2, i, i + 2, i + 3)
    color.set(tint)
    for (let j = 0; j < 4; j++) this.rgb.push(color.r, color.g, color.b)
  }
  finish(parent, mat) {
    if (!this.ids.length) return
    const g = new T.BufferGeometry()
    for (const [key, data, n] of [
      ['position', this.pos, 3],
      ['uv', this.uv, 2],
      ['color', this.rgb, 3],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(data, n))
    g.setIndex(this.ids)
    g.computeVertexNormals()
    mat.vertexColors = true
    const mesh = new T.Mesh(g, mat)
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
}
export function canvasMap(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  draw(ctx, w, h)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
