import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { arcadeGLSL } from './ArcadeFootprint.js'
import { clamp, zFor } from './plan.js'

export function keptCount(sorted, cut) {
  let lo = 0,
    hi = sorted.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (sorted[mid] <= cut) lo = mid + 1
    else hi = mid
  }
  return lo
}

// Render the protected layer with clipping disabled, then the clipped city into
// the same colour/depth buffers. A plane in world coordinates is shared by all
// city materials, including instanced, textured and line geometry.
export class SectionSlicer {
  constructor(baseScene, records) {
    this.value = this.goal = 28
    this.plane = new T.Plane(new T.Vector3(0, 0, -1), zFor(28))
    this.planes = [this.plane]
    this.empty = []
    this.attachments = []
    this.records = records
    const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1))
    this.uniforms = {
      cutZ: { value: this.plane.constant },
      day: { value: 0 },
      focus: { value: 0 },
      travel: { value: 0 },
    }
    const mat = new T.ShaderMaterial({
      uniforms: this.uniforms,
      side: T.DoubleSide,
      vertexShader: `
      uniform float cutZ;
      attribute vec4 bounds;
      attribute vec3 span;
      varying vec2 vUv;
      varying float light; varying vec3 capPos;
      void main(){
        vUv=uv;
        light=span.z;
        if(cutZ<span.x||cutZ>=span.y){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec3 p=vec3(bounds.xy+position.xy*bounds.zw,cutZ+.003+.006*span.z);
        capPos=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      varying vec2 vUv;
      varying float light; varying vec3 capPos;
      uniform float day,focus,travel;
      float mineral(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      ${arcadeGLSL}
      void main(){
        if(insideArcade(capPos)) discard;
        // Work in the actual cutting plane so the aggregate and tool
        // marks stay fixed while the exhibit moves under the camera.
        vec2 xy=capPos.xy;
        vec2 pixels=min(vUv,1.-vUv)/max(fwidth(vUv),vec2(.00001));
        float px=min(pixels.x,pixels.y);
        float lod=1.-smoothstep(.012,.071,max(fwidth(xy.x),fwidth(xy.y)));
        float chip=mineral(floor(xy*84.));
        float grit=mineral(floor(xy*193.));
        float tool=.5+.5*cos((xy.x+xy.y)*131.);
        float matrix=.89+.14*mineral(floor(xy*8.))+
          lod*(.21*(grit-.5)+.16*(chip-.5)-.17*step(.89,chip)-.067*tool);
        vec3 face=mix(vec3(.171,.143,.102),vec3(.249,.245,.217),day);
        // A warm top / left arris and a recessed, dark bottom edge.
        // Use screen derivatives for a consistent hairline across zooms.
        vec2 leading=vec2(vUv.x,1.-vUv.y)/max(fwidth(vUv),vec2(.00001));
        float bevel=1.-smoothstep(.08,1.32,px);
        float key=1.-smoothstep(.01,.46,min(leading.x,leading.y)-px);
        vec3 champagne=mix(vec3(.39,.268,.127),vec3(.395,.338,.236),day);
        vec3 material=face*matrix*(1.-bevel*.52);
        material+=bevel*champagne*(.14+.86*key)*(.98+travel*.68);
        material*=.81+.19*light;
        gl_FragColor=vec4(material*(1.-focus*.71),1.);
        #include <colorspace_fragment>
      }`,
    })
    this.caps = new T.Mesh(geo, mat)
    this.addSkins([])
    this.caps.frustumCulled = false
    this.caps.name = '剖切楼板与承重墙的实体截面'
    baseScene.add(this.caps)
    const parts = [],
      paint = new T.MeshBasicMaterial({ color: 0xb89865, toneMapped: false })
    for (const side of [-1, 1]) {
      const rule = new T.Mesh(new T.BoxGeometry(2.17, 0.019, 0.027), paint)
      rule.position.set(side * 23.36, 0.022, 0)
      rule.updateMatrix()
      parts.push(rule.geometry.applyMatrix4(rule.matrix))
      const mark = new T.Mesh(new T.ConeGeometry(0.116, 0.3, 3), paint)
      mark.rotation.z = (side * Math.PI) / 2
      mark.position.set(side * 24.24, 0.081, 0)
      mark.updateMatrix()
      parts.push(mark.geometry.applyMatrix4(mark.matrix))
    }
    const guide = new T.Mesh(mergeGeometries(parts), paint)
    this.guide = guide
    guide.position.z = this.plane.constant
    baseScene.add(guide)
  }
  // Append the actual skin spans after the façade openings have been
  // resolved. Preserve door and light-well gaps, including oblique views.
  addSkins(extra) {
    const bounds = [],
      span = []
    this.records = this.records.concat(extra)
    for (let i = 0; i < this.records.length; i += 7) {
      bounds.push(...this.records.slice(i, i + 4))
      span.push(...this.records.slice(i + 4, i + 7))
    }
    const g = this.caps.geometry
    g.instanceCount = span.length / 3
    g.setAttribute('bounds', new T.InstancedBufferAttribute(new Float32Array(bounds), 4))
    g.setAttribute('span', new T.InstancedBufferAttribute(new Float32Array(span), 3))
  }
  bind(scene) {
    scene.traverse((o) => {
      if (!o.material) return
      for (const m of [o.material].flat()) {
        m.clippingPlanes = this.planes
        m.clipShadows = true
        if (m.isShaderMaterial) m.clipping = true
      }
    })
  }
  registerInstances(batches) {
    for (const { mesh, mount } of batches) {
      mesh.material.clippingPlanes = this.planes
      mesh.material.clipShadows = true
      mesh.count = keptCount(mount, this.plane.constant)
      this.attachments.push({ mesh, mount })
    }
  }
  set(v) {
    this.goal = clamp(Number(v), 0, 100)
  }
  update(dt, reduced) {
    const travel = this.uniforms.travel
    const last = travel.value
    travel.value = reduced
      ? 0
      : T.MathUtils.damp(last, Math.min(1, Math.abs(this.goal - this.value) * 0.55), 11, dt)
    if (travel.value < 0.001) travel.value = 0
    if (this.goal === this.value) return last !== travel.value
    this.needsShadowRefresh = true
    this.value = T.MathUtils.damp(this.value, this.goal, reduced ? 500 : 24, dt)
    if (Math.abs(this.goal - this.value) < 0.008) this.value = this.goal
    this.uniforms.cutZ.value = this.plane.constant = this.guide.position.z = zFor(this.value)
    for (const { mesh, mount } of this.attachments)
      mesh.count = keptCount(mount, this.plane.constant)
    this.guide.visible = this.value > 0.03 && this.value < 99.97
    return true
  }
  render(renderer, base, city, camera) {
    renderer.clippingPlanes = this.empty
    renderer.clear()
    renderer.render(base, camera)
    renderer.clippingPlanes = this.planes
    renderer.render(city, camera)
  }
}
