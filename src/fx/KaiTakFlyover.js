import * as T from 'three'
import { airframe } from './Jumbo.js'
import { ModelKit } from '../core/ModelKit.js'
import { random } from '../city/plan.js'

export const period = 18,
  overCity = 5.2
const v = (x, y, z) => new T.Vector3(x, y, z)
const ease = T.MathUtils.smoothstep
// Z bends towards starboard as the descent flattens over the roofs.
export function approach(t) {
  const x = (t - overCity) * 12.25
  const z = x * (-0.365 + 0.0038 * x)
  const bank = 0.119 + 0.065 * Math.exp(-((x + 13) ** 2) / 420)
  return {
    x,
    y: 26.36 - 0.014 * x,
    z,
    yaw: Math.atan(0.365 - 0.0076 * x),
    bank,
    pitch: 0.045,
    visibility: ease(t, 0, 1.12) * (1 - ease(t, 9.2, 10.4)),
    shake: 1 - ease(Math.abs(t - overCity), 0.01, 1),
  }
}

// Both shafts and the soft lamp coronas share one transparent draw.
// Integrate the density along the eye ray inside a widening cone. Off-axis
// views, including the orthographic exhibit lens, have different path lengths.
function shafts(uniforms) {
  const pos = [],
    ids = [],
    lights = [],
    uv = []
  function vertex(p, l, u = 0, w = 0) {
    pos.push(...p)
    lights.push(...l)
    uv.push(u, w)
  }
  for (const s of [-1, 1]) {
    const start = pos.length / 3,
      l = [1.84, -0.43, s * 1.61, 0]
    const dir = v(0.77, -1, 0).normalize(),
      across = v(-dir.y, dir.x, 0)
    for (let j = 0; j <= 28; j++) {
      const a = (j * Math.PI) / 14
      for (const d of [0, 23]) {
        const radius = 0.087 + 0.116 * d
        const q = v(...l)
          .addScaledVector(dir, d)
          .addScaledVector(across, radius * Math.cos(a))
        q.z += radius * Math.sin(a)
        vertex(q.toArray(), l)
      }
      const a0 = start + j * 2
      if (j) ids.push(a0 - 2, a0 - 1, a0, a0, a0 - 1, a0 + 1)
    }
  }
  for (const l of [
    [1.84, -0.43, -1.61, 1],
    [1.84, -0.43, 1.61, 1],
    [-4.04, 0.32, -8.67, 2],
    [-4.04, 0.32, 8.67, 3],
    [0.86, -1.047, 0, 4],
    [2.38, 0.957, 0, 4],
  ]) {
    const k = pos.length / 3
    for (const p of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      vertex(l.slice(0, 3), l, ...p)
    ids.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  const geo = new T.BufferGeometry()
  for (const [a, d, n] of [
    ['position', pos, 3],
    ['lamp', lights, 4],
    ['uv', uv, 2],
  ])
    geo.setAttribute(a, new T.Float32BufferAttribute(d, n))
  geo.setIndex(ids)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    blendSrcAlpha: T.OneFactor,
    blendDstAlpha: T.OneMinusSrcAlphaFactor,
    uniforms,
    vertexShader: `
    attribute vec4 lamp;
    uniform vec3 aim;
    varying vec3 rel,ray;
    varying float kind;
    varying vec2 q;
    void main(){
      // Rotate both shafts about their own lamp, keeping the common
      // photometric axis in step with the spot's world-space direction.
      vec3 D=normalize(vec3(.77,-1.,0.));
      vec3 side=normalize(cross(aim,vec3(0.,0.,-1.)));
      vec3 local=position-lamp.xyz;
      rel=aim*dot(local,D)+side*dot(local,vec3(-D.y,D.x,0.))+cross(aim,side)*local.z;
      vec4 mv=modelViewMatrix*vec4(lamp.xyz+rel,1.);
      kind=lamp.w; q=uv;

      ray=(isOrthographic?vec3(0.,0.,-1.):mv.xyz)*mat3(modelViewMatrix);
      if(kind>.5){
        mv.xy+=uv*(kind<1.5?1.16:.65);
        mv.z+=.136;
      }
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader: `
    varying vec3 rel,ray;
    varying float kind;
    varying vec2 q;
    uniform float day,pulse,visibility;uniform vec3 aim;
    void main(){
      vec3 rgb;
      if(kind>.5){
        float r=length(q);
        float halo=exp(-4.7*r)*(1.-smoothstep(.6,1.,r));
        float flare=exp(-abs(q.y)*67.)*max(0.,1.-r);
        vec3 tint=kind<1.5?vec3(1.,.952,.81):abs(kind-3.)<.2?vec3(.17,1.,.58):vec3(1.,.064,.011);
        rgb=tint*(.68*halo+.43*flare+1.07*exp(-18.*r))*(kind>3.5?pulse*1.8:1.);
      }else{
        vec3 D=aim,R=normalize(ray);
        float h=dot(rel,D),k=dot(R,D),radius=.087+.116*h;
        vec3 b=rel-D*h,u=R-D*k;
        float A=dot(u,u)-.013456*k*k, B=dot(b,u)-radius*.116*k;
        if(B>0.)discard;
        float len=min(23.,-2.*B/max(.0001,A));
        if(k>0.)len=min(len,(23.-h)/k);
        else if(k<0.)len=min(len,-h/k);
        float integral=0.;
        for(int j=0;j<12;j++){
          float d=(float(j)+.5)*len/12.;
          float axial=h+k*d;
          float r=length(b+u*d)/(.087+.116*axial);
          integral+=exp(-3.7*r*r)*(1.-smoothstep(5.,22.,axial))/(1.+axial*.53);
        }
        rgb=vec3(.89,.962,1.)*integral*len*.067;
      }
      rgb*=visibility*(1.-day*.53);
      gl_FragColor=vec4(rgb,clamp(1.32*max(max(rgb.r,rgb.g),rgb.b),0.,1.));
    }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.renderOrder = 5
  mesh.name = '双束着陆灯 · 雨雾散射'
  return mesh
}

// Use the actual roof fixtures for moving shadows. The small shadow map
// only needs roofs, aerials and tank/hut profiles, not all the apartment kits.
function roofCasters(e) {
  const kit = new ModelKit(),
    m = new T.Matrix4(),
    box = new T.BoxGeometry()
  for (const b of e.generator.plan.buildings) kit.box(b.x, b.h - 0.081, b.z, b.w, 0.14, b.d, 0)
  for (const { mesh, type } of e.exterior.parts.batches) {
    if (!['aerial', 'tank', 'box', 'pipe'].includes(type)) continue
    for (let i = 0; i < mesh.userData.instanceTotal; i++) {
      mesh.getMatrixAt(i, m)
      const a = m.elements
      if (a[13] < 8.7) continue
      m.decompose(kit.transform.position, kit.transform.quaternion, kit.transform.scale)
      const s = kit.transform.scale
      if (type === 'aerial') kit.put(e.exterior.parts.farGeometry.aerial, 0)
      else if (
        (type === 'tank' && s.y > 0.36) ||
        (type === 'box' && s.y > 0.56 && s.z > 0.6) ||
        (type === 'pipe' && s.y > 1.1 && s.y < 3.4)
      )
        kit.put(box, 0)
    }
  }
  const mat = new T.ShaderMaterial({
    vertexShader: 'void main(){gl_Position=vec4(2.,2.,2.,1.);}',
    fragmentShader: 'void main(){discard;}',
    clipping: true,
    colorWrite: false,
    depthWrite: false,
    shadowSide: T.DoubleSide,
    clippingPlanes: e.slicer.planes,
    clipShadows: true,
  })
  const mesh = new T.Mesh(kit.geometry(), mat)
  mesh.name = '天台投影 · 仅深度'
  mesh.castShadow = true
  return mesh
}

// Synthesized low-frequency rumble. No remote recording or autoplay permission.
class Turbines {
  toggle() {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
        r = random(747)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = r() * 2 - 1
      const fan = ctx.createBufferSource()
      fan.buffer = noise
      fan.loop = true
      this.filter = ctx.createBiquadFilter()
      this.filter.type = 'lowpass'
      this.master = ctx.createGain()
      this.pan = ctx.createStereoPanner()
      this.master.gain.value = 0
      fan.connect(this.filter).connect(this.master).connect(this.pan).connect(ctx.destination)
      fan.start()
      this.whine = ctx.createOscillator()
      const tone = ctx.createGain()
      tone.gain.value = 0.013
      this.whine.connect(tone).connect(this.master)
      this.whine.start()
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.update(0, 0)
      })
    }
    this.enabled = !this.enabled
    if (this.enabled) this.ctx.resume()
    else this.update(0, 0)
    return this.enabled
  }
  update(x, level) {
    if (!this.ctx) return
    const t = this.ctx.currentTime,
      passing = Math.tanh(x * 0.072)
    this.master.gain.setTargetAtTime(this.enabled ? level * 0.57 : 0, t, 0.07)
    this.filter.frequency.setTargetAtTime(150 + level * 550, t, 0.09)
    this.whine.frequency.setTargetAtTime(170 - 39 * passing, t, 0.06)
    this.pan.pan.setTargetAtTime(passing * 0.77, t, 0.09)
  }
}

export class KaiTakFlyover {
  constructor(e) {
    this.sound = new Turbines()
    this.group = new T.Group()
    this.group.name = '启德进近 · 13'
    this.uniforms = {
      aim: { value: v(0, -1, 0) },
      day: { value: 0 },
      pulse: { value: 0 },
      visibility: { value: 0 },
    }
    this.group.add(airframe(this.uniforms), shafts(this.uniforms))
    this.casters = roofCasters(e)
    e.base.add(this.group, this.casters)
    const spot = (this.spot = new T.SpotLight('#fffaeb', 0, 44, 0.404, 0.67, 1.82))
    spot.name = '着陆灯 · 天井扫光'
    spot.castShadow = true
    spot.shadow.mapSize.set(512, 512)
    spot.shadow.camera.near = 0.55
    spot.shadow.bias = -0.00065
    spot.shadow.normalBias = 0.032
    spot.shadow.autoUpdate = false
    spot.shadow.needsUpdate = true
    e.lights.group.add(spot, spot.target)
    this.age = -3
    this.shake = 0
    this.group.visible = this.casters.visible = false
  }
  call(delay = 0) {
    this.age = -delay
  }
  update(dt, day, reduced) {
    const previous = this.group.visible
    this.age += dt
    if (this.age >= period) this.age %= period
    const t = this.age,
      active = t >= 0 && t < overCity * 2
    const s = this.spot
    this.group.visible = active
    this.shake = 0
    this.casters.visible = false
    s.intensity = 0
    if (!active) {
      if (previous) this.sound.update(0, 0)
      return previous
    }
    const p = approach(t),
      g = this.group
    g.position.set(p.x, p.y, p.z)
    g.rotation.set(p.bank, p.yaw, p.pitch, 'YZX')
    const phase = t % 0.97
    this.uniforms.day.value = day
    this.uniforms.pulse.value = Math.exp(-((phase - 0.14) ** 2) * 278)
    this.uniforms.visibility.value = p.visibility
    s.position.set(1.84, -0.43, 0).applyQuaternion(g.quaternion).add(g.position)
    // Steepen the scan at the opening. A fixed grazing direction would
    // strike the inside wall and never reach the tiles at the bottom.
    const well = 1 - ease(Math.abs(p.x + 6), 2.5, 19)
    const aim = this.uniforms.aim.value.set(0.77 - 0.569 * well, -1, 0.12 * well).normalize()
    s.target.position.copy(aim).applyQuaternion(g.quaternion).multiplyScalar(12).add(s.position)
    const power = (1 - ease(Math.abs(s.target.position.x), 24, 35)) * p.visibility
    s.intensity = power * (904 - 503 * day)
    if (power > 0) {
      s.shadow.needsUpdate = true
      this.casters.visible = true
    }
    this.shake = reduced ? 0 : p.shake
    this.sound.update(p.x, p.visibility / (1 + Math.pow(p.x / 13, 2)))
    return true
  }
  // The render camera is a copy. Never feed vibration back into the controls.
  tremor(camera) {
    const a = this.shake,
      t = this.age
    if (!a) return
    const m = camera.projectionMatrix.elements
    const offset = camera.isOrthographicCamera ? 12 : 8
    m[offset] += a * (0.0009 * Math.sin(129 * t) + 0.00053 * Math.sin(73 * t))
    m[offset + 1] += a * (0.00114 * Math.sin(107 * t) + 0.00057 * Math.cos(83 * t))
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
}
