import * as T from 'three'
import { monsoonSky } from './MonsoonSky.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { random, clamp, PALETTE as P } from '../city/plan.js'

// Base and cut model share a single HDR colour/depth target. Never propagate
// the model's plane to the protected layer, the rain, or a fullscreen pass.
class LayerPass extends RenderPass {
  constructor(scene, camera, planes, clear = false) {
    super(scene, camera)
    this.planes = planes
    this.clear = clear
  }
  render(renderer, ...args) {
    const prev = renderer.clippingPlanes
    // Share the exact same sky, sun and landing light across the protected
    // and cut layers. The sun caches the city depth, the spot scans roof proxies
    // in the base pass. Neither shadow map is rendered twice.
    if (this.rig) {
      if (this.rig.group.parent !== this.scene) this.scene.add(this.rig.group)
      this.rig.key.castShadow = this.planes.length > 0
    }
    renderer.clippingPlanes = this.planes
    try {
      super.render(renderer, ...args)
    } finally {
      renderer.clippingPlanes = prev
    }
  }
}
export function blendAt(from, to, elapsed) {
  const p = clamp(elapsed / 1.5, 0, 1)
  return p === 1 ? to : T.MathUtils.lerp(from, to, p * p * (3 - 2 * p))
}

const film = {
  uniforms: {
    tDiffuse: { value: null },
    filmFade: { value: -1 },
    lensData: { value: new T.Vector4() },
    filmDepth: { value: null },
    previousFrame: { value: null },
    dissolve: { value: 0 },
    grain: { value: 0.035 },
    tick: { value: 0 },
    edge: { value: 0.134 },
  },
  vertexShader: `varying vec2 vUv;
 void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `
 uniform sampler2D tDiffuse,previousFrame;uniform float dissolve;
 uniform float grain,tick,edge,filmFade;
 uniform sampler2D filmDepth;
 uniform vec4 lensData;
 float rangeAt(vec2 p){
    return lensData.x*lensData.y/mix(lensData.y,lensData.x,texture2D(filmDepth,p).r);
 }
 varying vec2 vUv;
 void main(){
   vec4 raw=texture2D(tDiffuse,vUv);
   if(lensData.w>0.){
     float z=rangeAt(vUv);
     float radius=min(8.,abs(1.-lensData.z/z)*lensData.w);
     if(radius>.54){
       vec2 stepUV=vec2(radius*9./16.,radius)/1080.;
       vec4 sum=raw;
       float w=1.;
       for(int i=0;i<20;i++){
         float u=float(i)+.5, a=u*2.399963;
         vec2 p=vUv+stepUV*sqrt(u/20.)*vec2(cos(a),sin(a));
         float d=rangeAt(p);
         float weight=smoothstep(.0,.64,abs(1.-lensData.z/d)*lensData.w);
         sum+=weight*texture2D(tDiffuse,p);
         w+=weight;
       }
       raw=mix(raw,sum/w,smoothstep(.54,1.5,radius));
     }
   }
   if(dissolve>0.) raw=mix(raw,texture2D(previousFrame,vUv),dissolve);
   vec2 q=vUv*2.-1.;
   float a=clamp(raw.a,0.,1.);
   float intensity=1.-edge*smoothstep(.27,1.95,dot(q,q));
   gl_FragColor=vec4(raw.rgb*intensity/max(.03,a),a);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   vec2 p=gl_FragCoord.xy+vec2(tick,tick*.607);
   float noise=fract(52.982*fract(dot(p,vec2(.06711056,.00583715))))-.5;
   gl_FragColor.rgb=(gl_FragColor.rgb+noise*grain)*a;
   if(filmFade>=0.){
     vec2 haze=q-vec2(0.,.21);
     vec3 sky=mix(vec3(.025,.044,.056),vec3(.24,.319,.333),exp(-dot(haze,haze)*2.3));
     sky+=noise*.013;
     gl_FragColor=vec4((gl_FragColor.rgb+sky*(1.-a))*filmFade,1.);
   }
 }`,
}
function drips(plan, uniform, planes) {
  const r = random(744),
    p = [],
    state = []
  function add(x, y, z, life) {
    const phase = r(),
      speed = 0.32 + r() * 0.68
    p.push(x, y, z, x, y - 0.041, z)
    for (let i = 0; i < 2; i++) state.push(phase, speed, life)
  }
  for (const b of plan.buildings) {
    for (let n = 0; n < 29; n++) {
      const y = 1.1 * (1 + Math.floor(r() * b.levels)) - 0.05
      add(b.x0 + b.w * r(), y, b.z1 + 0.12, 1.09)
    }
  }
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 44; i++) {
      const a = (j * Math.PI) / 2,
        x = (i % 2 ? 1 : -1) * (j < 2 ? 0.69 + r() * 0.18 : 0.16 + r() * 0.25),
        z = 5.55 + r() * 16
      add(
        x * Math.cos(a) + z * Math.sin(a),
        j < 2 ? 3.51 : 1.104,
        -x * Math.sin(a) + z * Math.cos(a),
        j < 2 ? 3.47 : 1.05,
      )
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('life', new T.Float32BufferAttribute(state, 3))
  const m = new T.LineBasicMaterial({
    color: '#bbe3d6',
    transparent: true,
    depthWrite: false,
    clippingPlanes: planes,
  })
  m.onBeforeCompile = (s) => {
    s.uniforms.seconds = uniform
    s.vertexShader =
      'uniform float seconds; attribute vec3 life; varying float glint;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
     float t=fract(seconds*life.y+life.x);
     glint=1.-smoothstep(.48,.51,t);
     vec3 transformed=position-vec3(0.,min(t*t*4.,1.)*life.z,0.);`,
      )
    s.fragmentShader =
      'varying float glint;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    diffuseColor.a*=glint;
    #include <opaque_fragment>`,
      )
  }
  const drops = new T.LineSegments(g, m)
  drops.name = '屋檐滴水'
  drops.frustumCulled = false
  return drops
}

// Extra air at street level has a different depth and colour from the high mist.
// Apply after existing instanced UV/light hooks, without extra geometry passes.
function haze(scene, u) {
  const done = new Set()
  scene.traverse((o) => {
    const m = o.material
    if (!m || !m.fog || m.isShaderMaterial || done.has(m)) return
    done.add(m)
    const previous = m.onBeforeCompile,
      key = m.customProgramCacheKey()
    m.customProgramCacheKey = () => key + '-haze3'
    m.onBeforeCompile = function (s, ...rest) {
      previous.call(this, s, ...rest)
      Object.assign(s.uniforms, u)
      s.vertexShader =
        'uniform float retreat; varying vec3 hkWorld; varying float altitude;\n' +
        s.vertexShader.replace(
          '#include <fog_vertex>',
          `
       #include <fog_vertex>
       #ifdef USE_FOG
         vFogDepth=max(0.,vFogDepth-retreat);
       #endif
       vec4 hkP=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         hkP=instanceMatrix*hkP;
       #endif
       hkWorld=(modelMatrix*hkP).xyz;altitude=hkWorld.y;`,
        )
      s.fragmentShader =
        'varying vec3 hkWorld; uniform float mistDay,street; varying float altitude;\n' +
        s.fragmentShader.replace(
          '#include <fog_fragment>',
          `
       #include <fog_fragment>
       #ifdef USE_FOG
         float low=1.-smoothstep(.0,7.5,altitude);
         float layer=mix(.135*low,.019*(1.-low),mistDay)*(1.-street);
         float mist=layer*smoothstep(7.,98.,vFogDepth);
         gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(.026,.058,.062),vec3(.489,.564,.568),mistDay),mist);
       #endif`,
        )
    }
  })
}
export class AtmosphereSystem {
  constructor(engine) {
    this.e = engine
    const { renderer: r, camera, base, city, slicer, weather } = engine
    this.laneColor = new T.Color('#374948')
    this.seconds = { value: 0 }
    this.drops = drips(engine.generator.plan, this.seconds, slicer.planes)
    city.add(this.drops)
    this.haze = {
      retreat: { value: 0 },
      mistDay: { value: 0 },
      street: { value: 0 },
    }
    haze(city, this.haze)
    this.sky = monsoonSky({ seconds: this.seconds, day: this.haze.mistDay })
    base.add(this.sky)
    const target = new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      samples: 2,
      resolveDepthBuffer: true,
      depthTexture: new T.DepthTexture(1, 1),
    })
    const composer = (this.composer = new EffectComposer(r, target))
    this.layers = [
      new LayerPass(base, camera, slicer.empty, true),
      new LayerPass(city, camera, slicer.planes),
      new LayerPass(weather, camera, slicer.empty),
    ]
    this.layers[0].rig = this.layers[1].rig = engine.lights
    for (const pass of this.layers) composer.addPass(pass)
    const bloom = (this.bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.55, 0.65, 0.72))
    // Add only radiance. Preserve the scene's coverage for the CSS night sky.
    Object.assign(bloom.blendMaterial, {
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
    })
    composer.addPass(bloom)
    this.film = new ShaderPass(film)
    this.film.material.depthWrite = false
    this.film.material.depthTest = false
    composer.addPass(this.film)
    this.transition = null
  }
  // Freeze just the outgoing HDR frame on a lens change, never render two
  // copies of the city. Interpolate in linear light before film grain and ACES.
  dissolve() {
    const source = this.film.uniforms.tDiffuse.value
    if (!source || this.e.reduced) return
    const r = this.e.renderer
    this.old ??= new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
    this.old.setSize(source.image.width, source.image.height)
    r.initRenderTarget(this.old)
    r.copyTextureToTexture(source, this.old.texture)
    this.film.uniforms.previousFrame.value = this.old.texture
    this.film.uniforms.dissolve.value = 1
    this.fadeTime = 0
  }
  blend(dt) {
    const u = this.film.uniforms.dissolve
    if (!u.value) return false
    this.fadeTime += dt
    u.value = 1 - T.MathUtils.smoothstep(this.fadeTime, 0, 0.53)
    return true
  }
  resize() {
    const r = this.e.renderer,
      size = r.getDrawingBufferSize(new T.Vector2())
    this.e.lanes.reflection.resize(size.x, size.y)
    this.composer.setSize(size.x, size.y)
    const scale = this.e.quality === 'smooth' ? 0.4 : 0.61
    this.bloom.setSize(Math.ceil(size.x * scale), Math.ceil(size.y * scale))
  }
  switchTo(goal) {
    this.e.dayGoal = goal
    this.transition = { from: this.e.day, to: goal, start: performance.now() }
    if (this.e.reduced) this.transition.start -= 1500
  }
  advance(now) {
    const t = this.transition
    if (!t) return
    this.e.atmosphere(blendAt(t.from, t.to, (now - t.start) * 0.001))
    if (now - t.start >= 1500) this.transition = null
  }
  light(t) {
    const e = this.e,
      alley = e.tour?.active ? e.mode === 'alley' : e.street.active
    this.haze.mistDay.value = t
    this.haze.street.value = alley ? 1 : 0
    {
      const { sky, key } = e.lights
      sky.intensity = 1.88 + 1.78 * t
      key.intensity = 2.45 + 0.88 * t
      sky.color.set('#bacfca').lerp(new T.Color('#cedadd'), t)
      key.color.set('#ede8da').lerp(new T.Color('#d3dfdf'), t)
    }
    e.base.fog.color.set(P.night).lerp(new T.Color('#919e9f'), t)
    e.base.fog.density = 0.0031 + 0.00027 * t
    e.city.fog.color.copy(e.base.fog.color).lerp(new T.Color('#0a171c'), e.focus * (1 - t * 0.7))
    e.city.fog.density = e.base.fog.density + 0.022 * e.focus * (1 - t * 0.58)
    if (alley) {
      e.base.fog.color.set('#374948').lerp(new T.Color('#99a6a1'), t)
      e.city.fog.color.copy(e.base.fog.color)
      e.city.fog.density = e.base.fog.density = 0.071 - 0.017 * t
    }
    e.renderer.toneMappingExposure = alley ? 1.17 : 1.07 + 0.084 * t
    e.rain.material.opacity = 0.114 * (1 - t)
    e.rain.visible = !e.reduced && t < 0.998 && !alley
    this.drops.visible = !e.reduced && t < 0.998 && e.slicer.value < 99.9
    this.drops.material.opacity = (alley ? 0.36 : 0.28) * (1 - t)
    this.film.uniforms.edge.value = alley ? 0.25 : 0.134
    e.courtyard.day.value = t
    e.courtyard.lamps.forEach((l) => (l.intensity = 3.05 - t * 2.61))
  }
  // The aircraft shot has no edits. Blend the wet street microclimate as
  // the eye goes under the marquee and out into the open courtyard.
  flightLight(w) {
    const e = this.e
    this.haze.street.value = w
    e.base.fog.color.set(P.night).lerp(this.laneColor, w)
    e.city.fog.color.copy(e.base.fog.color)
    e.city.fog.density = e.base.fog.density = 0.0031 + 0.0679 * w
    e.renderer.toneMappingExposure = 1.07 + 0.1 * w
    e.rain.visible = !e.reduced && w < 1
    e.rain.material.opacity = 0.114 * (1 - w)
    this.drops.material.opacity = 0.28 + 0.08 * w
    this.film.uniforms.edge.value = 0.134 + w * 0.116
  }
  render(camera, time) {
    this.haze.retreat.value = camera.retreat || 0
    for (const p of this.layers) p.camera = camera
    this.layers[2].enabled = this.e.rain.visible
    this.seconds.value = time
    const weather = this.e.tour?.current?.cloud ?? (this.e.mode === 'roof' ? 1 : 0)
    this.sky.visible = weather > 0
    this.sky.material.uniforms.coverage.value = weather
    this.film.uniforms.tick.value = Math.floor(time * 18) % 131
    this.e.renderer.clippingPlanes = this.e.slicer.empty
    const s = this.e.tour?.current,
      u = this.film.uniforms
    u.filmFade.value = s?.fade ?? -1
    u.lensData.value.set(camera.near, camera.far, s?.focus ?? 1, s?.iris ?? 0)
    u.filmDepth.value = this.composer.readBuffer.depthTexture
    this.composer.render()
  }
}
