import { TourDirector } from './TourDirector.js'
import { rainOnRoofs } from '../materials/RoofWeather.js'
import { KaiTakFlyover } from '../fx/KaiTakFlyover.js'
import { CinemaCamera } from './CinemaCamera.js'
import { ExhibitCamera } from './ExhibitCamera.js'
import { AtmosphereSystem } from '../fx/AtmosphereSystem.js'
import { StreetCamera } from './StreetCamera.js'
import { AlleyShopfronts } from '../city/AlleyShopfronts.js'
import { WetLanes } from '../city/WetLanes.js'
import { InteriorDiorama } from '../city/InteriorDiorama.js'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { MonolithGenerator } from '../city/MonolithGenerator.js'
import { YamenCourtyard } from '../city/YamenCourtyard.js'
import { SectionSlicer } from '../city/SectionSlicer.js'
import { FacadeDetails } from '../city/FacadeDetails.js'
import { plinth } from '../city/Plinth.js'
import { random, PALETTE as P } from '../city/plan.js'

const V = (x, y, z) => new T.Vector3(x, y, z)
const presets = {
  axon: { eye: [60, 41, 60], at: [0, 7.45, 0], size: 0.972 },
  section: { eye: [0.05, 7.98, 80], at: [0, 7.55, 0], size: 1.53 },
  corner: { eye: [-14.837, 15.986, 16.347], at: [0, 10.7, 0], size: 1.74 },
  front: { eye: [0, 7.4, 86], at: [0, 7.4, 0], size: 1.19 },
  plan: { eye: [0, 94, 0.01], at: [0, 0, 0], size: 1 },
  facade: { eye: [-1, 7.9, 51], at: [-9.1, 5.86, 22.07], size: 6.9 },
  aerials: { eye: [13.9, 24.8, 15.4], at: [2.9, 16.37, -8.6], size: 4.46 },
  rooms: { eye: [-5.79, 9.34, 38.3], at: [-9.76, 5.34, 9.51], size: 8.72 },
  hall: { eye: [1.65, 8.7, 25], at: [0, 1.83, -0.51], size: 4.86 },
}
function rig() {
  const sky = new T.HemisphereLight('#d1e0df', '#77716b', 1.43)
  const key = new T.DirectionalLight('#e4e7de', 2.18)
  key.position.set(-28, 52, 32)
  key.castShadow = true
  Object.assign(key.shadow.camera, {
    left: -34,
    right: 34,
    bottom: -35,
    top: 35,
    near: 1,
    far: 135,
  })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.bias = -0.00018
  key.shadow.normalBias = 0.026
  key.shadow.autoUpdate = false
  key.shadow.needsUpdate = true
  const group = new T.Group()
  group.add(key, sky)
  return { key, sky, group }
}
export class Engine {
  constructor(container) {
    this.container = container
    const renderer = (this.renderer = new T.WebGLRenderer({
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
    }))
    renderer.localClippingEnabled = true
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.outputColorSpace = T.SRGBColorSpace
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFSoftShadowMap
    renderer.autoClear = false
    renderer.setClearColor(0x000000, 0)
    renderer.info.autoReset = false
    container.appendChild(renderer.domElement)
    const camera = (this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.08, 400))
    this.exhibitCamera = new ExhibitCamera()
    this.base = new T.Scene()
    this.city = new T.Scene()
    this.base.fog = new T.FogExp2(P.night, 0.0041)
    this.city.fog = this.base.fog.clone()
    this.lights = rig()
    this.generator = new MonolithGenerator(this.city)
    plinth(this.base, this.generator.plan)
    this.courtyard = new YamenCourtyard(this.base)
    this.slicer = new SectionSlicer(this.base, this.generator.caps)
    this.exterior = new FacadeDetails(this.city, this.generator.plan, this.slicer)
    // The shadow pass uses local clipping because global renderer planes are
    // disabled inside Three's shadow pass. All solid attachments use the same plane for colour and shadow passes.
    rainOnRoofs(this.generator, this.exterior)
    this.generator.concrete.clippingPlanes = this.slicer.planes
    this.generator.concrete.clipShadows = true
    this.generator.roof.clippingPlanes = this.slicer.planes
    this.generator.roof.clipShadows = true
    this.diorama = new InteriorDiorama(
      this.city,
      this.generator.plan,
      this.slicer,
      undefined,
      this.exterior.m.shopTextures().grime,
    )
    this.shops = new AlleyShopfronts(this.city, this.exterior.m, this.slicer)
    this.lanes = new WetLanes(this.base, this.city, this.exterior.m, this.slicer, this.shops)
    this.slicer.bind(this.city)
    this.flyover = new KaiTakFlyover(this)
    this.street = new StreetCamera(renderer.domElement)
    const interrupt = () => this.interrupt()
    this.lens = new CinemaCamera(renderer.domElement, interrupt)
    for (const type of ['pointerdown', 'wheel'])
      renderer.domElement.addEventListener(type, interrupt, { capture: true, passive: true })
    window.addEventListener('keydown', (e) => {
      if (
        this.street.active &&
        (e.code.startsWith('Arrow') || ['KeyA', 'KeyD', 'KeyS', 'KeyW'].includes(e.code))
      )
        interrupt()
    })
    this.controls = new OrbitControls(camera, renderer.domElement)
    const controls = this.controls
    controls.enableDamping = true
    controls.dampingFactor = 0.092
    controls.minPolarAngle = 0.00012
    controls.maxPolarAngle = Math.PI * 0.499
    controls.minZoom = 0.57
    controls.maxZoom = 36
    controls.zoomSpeed = 1.12
    controls.rotateSpeed = 0.65
    controls.panSpeed = 0.72
    controls.maxTargetRadius = 32
    controls.addEventListener('start', () => {
      this.flight = null
      this.interacting = true
      this.onOrbit?.()
    })
    controls.addEventListener('end', () => {
      this.interacting = false
    })
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.mode = 'axon'
    this.focus = 0
    this.day = this.dayGoal = 0
    this.last = performance.now()
    this.frames = []
    this.quality = 'fine'
    this.ratioCap = 2
    this.mobile = container.clientWidth < 700
    this.makeRain()
    this.fx = new AtmosphereSystem(this)
    this.tour = new TourDirector(this)
    this.resize = () => {
      const w = Math.max(1, container.clientWidth),
        h = Math.max(1, container.clientHeight)
      this.mobile = w < 700
      const aspect = w / h
      const v = Math.max(55, 70 / aspect) * 1.075
      camera.top = v / 2
      camera.bottom = -v / 2
      camera.left = (-v * aspect) / 2
      camera.right = -camera.left
      camera.setViewOffset(w, h, 0, Math.round(h * (this.mobile ? 0.014 : 0.024)), w, h)
      camera.updateProjectionMatrix()
      const smooth = this.quality === 'smooth'
      this.maxRatio = Math.min(
        devicePixelRatio,
        2,
        this.ratioCap,
        Math.sqrt((smooth ? 945000 : 2310000) / (w * h)),
      )
      this.lens.resize(aspect)
      if (
        !this.tour.active &&
        !this.flight &&
        !this.userView &&
        !this.slowOrbit &&
        !this.street.active &&
        !this.lens.active
      ) {
        this.frameMode(this.mode, true)
      }
      renderer.setPixelRatio(this.maxRatio)
      renderer.setSize(w, h)
      this.street.resize(aspect)
      this.fx.resize()
      this.dirty = true
    }
    this.resize()
    window.addEventListener('resize', this.resize)
    this.goto('axon', true)
    document.addEventListener('visibilitychange', () => {
      this.last = performance.now()
    })
    this.atmosphere(0)
    this.draw()
    renderer.setAnimationLoop(this.tick)
  }
  makeRain() {
    const r = random(44),
      count = this.mobile ? 600 : 1440,
      pts = [],
      offsets = []
    for (let i = 0; i < count; i++) {
      const x = (r() - 0.5) * 85,
        z = (r() - 0.5) * 85,
        y = r() * 80 - 40,
        l = 0.19 + r() * 0.56
      pts.push(x, y, z, x + 0.19 * l, y + l, z)
      offsets.push(y, y)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    g.setAttribute('anchor', new T.Float32BufferAttribute(offsets, 1))
    this.rainTime = { value: 0 }
    const m = new T.LineBasicMaterial({
      transparent: true,
      opacity: 0.116,
      color: '#adc5c1',
      depthWrite: false,
    })
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uSeconds = this.rainTime
      shader.vertexShader =
        'uniform float uSeconds; attribute float anchor;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        float drop=mod(anchor-uSeconds*8.4+42.,80.)-42.;
        vec3 transformed=position+vec3(.19,1.,0.)*(drop-anchor);
      `,
        )
    }
    this.rain = new T.LineSegments(g, m)
    this.rain.frustumCulled = false
    this.weather = new T.Scene()
    this.weather.add(this.rain)
  }
  interrupt() {
    if (this.tour.active) return
    this.flight = null
    this.street.tracking = false
    this.lens.moving = false
    this.fx.film.uniforms.dissolve.value = 0
    this.slow(false)
    this.userView = true
    this.dirty = true
  }
  slow(active) {
    this.slowOrbit = active
    this.controls.autoRotate = active
    this.controls.autoRotateSpeed = 0.39
    this.onSlow?.(active)
  }
  setQuality(quality) {
    this.quality = quality
    const smooth = quality === 'smooth'
    this.frames = []
    this.ratioCap = smooth ? 1 : 2
    for (const rt of [this.fx.composer.renderTarget1, this.fx.composer.renderTarget2]) {
      rt.samples = smooth ? 0 : 2
      rt.dispose()
    }
    this.resize()
  }
  goto(mode, instant = false) {
    const skip = instant || this.reduced
    const inside = ['alley', 'court', 'roof'].includes(mode)
    if (!skip && (inside || this.lens.active || this.street.active)) this.fx.dissolve()
    // Flush the last inertial delta before any programmed movement.
    this.controls.enableDamping = false
    this.controls.update(0)
    this.controls.enableDamping = true
    this.slow(false)
    this.userView = false
    this.lens.start(mode, skip)
    if (mode === 'roof') this.flyover.call(1)
    const walking = mode === 'alley'
    this.mode = mode
    this.street.active = walking
    this.controls.enabled = !inside
    document.body.classList.toggle('street', walking)
    document.body.classList.toggle(
      'courtyard',
      ['court', 'hall', 'facade', 'roof', 'rooms', 'alley', 'aerials'].includes(mode),
    )
    document.body.classList.toggle('roof-view', mode === 'roof')
    this.atmosphere(this.day)
    if (inside) {
      if (walking) this.street.enter(skip)
      this.flight = null
      this.slicer.update(1, true)
      this.lights.key.shadow.needsUpdate = true
      return
    }
    this.frameMode(mode, skip)
  }
  frameMode(mode, instant) {
    const p = presets[mode]
    const camera = this.camera,
      c = this.controls
    const portrait = this.container.clientHeight > this.container.clientWidth * 1.12
    const to = V(...p.at),
      pos = mode === 'axon' && portrait ? V(60, 55, 60) : V(...p.eye)
    const end = new T.Spherical().setFromVector3(pos.sub(to)).makeSafe()
    const from = new T.Spherical().setFromVector3(camera.position.clone().sub(c.target))
    if (!instant)
      end.theta =
        from.theta + Math.atan2(Math.sin(end.theta - from.theta), Math.cos(end.theta - from.theta))
    this.flight = {
      t: 0,
      from,
      end,
      at: c.target.clone(),
      to,
      zoom: camera.zoom,
      size:
        mode === 'plan'
          ? portrait
            ? 1.18
            : 0.783
          : mode === 'section'
            ? Math.min(1.59, (camera.right - camera.left) / 48)
            : mode === 'hall' && portrait
              ? 5.87
              : mode === 'rooms' && portrait
                ? 8.5
                : p.size,
      mode,
    }
    if (instant || this.reduced) this.fly(2)
    this.dirty = true
  }
  fly(dt) {
    const f = this.flight
    f.t = Math.min(f.t + dt / (f.mode === 'hall' ? 1.28 : 0.93), 1)
    const t = f.t * f.t * (3 - 2 * f.t),
      mix = (a, b) => T.MathUtils.lerp(a, b, t)
    this.controls.target.lerpVectors(f.at, f.to, t)
    const { from, end } = f
    this.camera.position
      .setFromSphericalCoords(
        mix(from.radius, end.radius),
        mix(from.phi, end.phi),
        mix(from.theta, end.theta),
      )
      .add(this.controls.target)
    this.camera.zoom = Math.exp(mix(Math.log(f.zoom), Math.log(f.size)))
    this.camera.updateProjectionMatrix()
    this.camera.lookAt(this.controls.target)
    if (f.t === 1) this.flight = null
  }
  atmosphere(t) {
    this.day = t
    this.generator.atmosphere(t)
    this.exterior.atmosphere(t)
    this.slicer.uniforms.day.value = t
    this.fx.light(t)
    this.dirty = true
  }
  draw() {
    const r = this.renderer,
      shot = this.tour.current,
      street = shot ? shot.mode === 'alley' : this.street.active
    const camera = shot
      ? this.tour.eye
      : street || this.lens.active
        ? this.lens.renderEye.copy(street ? this.street.camera : this.lens.camera, false)
        : this.exhibitCamera.frame(this.camera, this.flyover.group.visible ? 92 : 42)
    this.flyover.tremor(camera)
    const time = shot ? this.tour.elapsed : this.reduced ? 0 : this.last * 0.001
    const px =
      shot?.mode === 'axon' && !shot?.continuous
        ? 21
        : camera.isPerspectiveCamera
          ? 180
          : (this.container.clientHeight * camera.zoom * r.getPixelRatio()) /
            (camera.top - camera.bottom)
    this.exterior.parts.fabricClock.value = time
    this.diorama.update(time, this.day, px, camera)
    // At the apartment cut the only exposed facade details are background
    // wirework in the alleys. Use the same lighter wire meshes as the overview.
    const inRooms =
      !street &&
      this.mode === 'rooms' &&
      !camera.isPerspectiveCamera &&
      camera.zoom >= 6 &&
      camera.forward.z < -0.93 &&
      this.diorama.section.mesh.visible &&
      this.slicer.plane.constant <= this.diorama.featured[0].front + 1.27 &&
      Math.abs(this.controls.target.x - this.diorama.shaft.x) < 4.2
    // Inside the run of shops, occluded upper storeys can use the lighter
    // street batch. Change detail only while the canopy fills the view.
    const enclosed = street && (!shot?.continuous || (time > 31.7 && time < 39.4))
    this.exterior.parts.resolution(
      enclosed ||
        shot?.mode === 'rooms' ||
        inRooms ||
        ((this.mode === 'section' || this.mode === 'axon' || this.quality === 'smooth') && px < 80)
        ? 19
        : px,
    )
    const intact = this.slicer.value === 0
    const loft = shot?.continuous
      ? time > 71.8 && time < 85.6
      : this.mode === 'roof' && (shot || this.lens.camera.rotation.x > -0.26) && intact
    const well =
      this.mode === 'court' &&
      intact &&
      camera.position.y < 15.45 &&
      (!shot?.continuous || time > 46.5)
    const framed = inRooms && !this.userView && !this.flight
    this.exterior.visibility(
      enclosed ? 'walk' : loft ? 'loft' : well ? 'well' : framed ? 'rooms' : 'all',
    )
    if (this.slicer.needsShadowRefresh) {
      this.lights.key.shadow.needsUpdate = true
      this.slicer.needsShadowRefresh = false
    }
    this.generator.exposeInteriors(this.slicer.plane.constant)
    this.shops.update(
      time,
      this.day,
      this.slicer.plane.constant,
      px,
      street ? null : this.diorama.frustum,
    )
    if (loft) this.shops.group.visible = false
    this.lanes.update(this.day, shot?.continuous ? -1 : street ? (shot ? 0 : this.street.arm) : -1)
    this.fx.drops.visible = !this.reduced && this.day < 0.998 && this.slicer.value < 99.9
    this.exterior.group.visible = this.slicer.value < 99.95
    r.info.reset()
    if (street || (shot?.continuous && time >= 24 && time <= 48))
      this.lanes.reflection.render(r, this.city, camera, this.day)
    this.fx.render(camera, time)
    this.peakDrawCalls = Math.max(this.peakDrawCalls || 0, r.info.render.calls)
    this.dirty = false
  }
  tick = (now) => {
    const delta = (now - this.last) / 1000,
      dt = Math.min(0.075, Math.max(0.001, delta))
    this.last = now
    if (document.hidden) return
    if (this.tour.active) return this.tour.advance(delta)
    const target = this.mode === 'hall' ? 1 : 0
    if (this.focus !== target) {
      this.focus = T.MathUtils.damp(this.focus, target, 5, dt)
      if (Math.abs(this.focus - target) < 0.001 || this.reduced) this.focus = target
      this.atmosphere(this.day)
    }
    this.fx.advance(now)
    if (this.flyover.update(Math.max(0, delta), this.day, this.reduced)) this.dirty = true
    if (this.fx.blend(dt)) this.dirty = true
    if (this.lens.active) {
      this.lens.update(dt)
      this.dirty = true
    }
    if (this.street.active) {
      this.street.update(dt, this.reduced)
      this.dirty = true
    }
    if (this.flight) {
      this.fly(dt)
      this.dirty = true
    }
    if (this.controls.enabled && this.controls.update(dt)) this.dirty = true
    if (this.slicer.update(dt, this.reduced)) {
      this.dirty = true
      this.onSlice?.(this.slicer.value)
    }
    if (this.rain.visible) {
      this.rainTime.value = now * 0.001
      this.dirty = true
    }
    if (this.dirty || (!this.reduced && this.diorama.steam.visible)) this.draw()
    if (
      delta < 0.2 &&
      delta > 0 &&
      (this.rain.visible ||
        this.street.active ||
        this.flyover.group.visible ||
        this.interacting ||
        this.slowOrbit)
    ) {
      this.frames.push(delta)
      if (this.frames.length === 60) {
        const avg = this.frames.reduce((a, b) => a + b, 0) / 60
        if (avg > 0.0185 && this.renderer.getPixelRatio() > 0.76) {
          this.ratioCap = Math.max(0.74, this.renderer.getPixelRatio() * 0.86)
          this.resize()
        }
        this.frames.length = 0
      }
    }
  }
}
