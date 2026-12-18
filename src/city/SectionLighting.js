import * as T from 'three'
import { ModelKit } from '../core/ModelKit.js'

// Each of the featured rooms owns a 64 × 32 × 44 cell in the same 3D texture.
// Occupancy is built in local space before placement, so a light in one room
// cannot illuminate a neighbour through a party wall. One sample is 1/32 unit.
const W = 64,
  H = 32,
  D = 44,
  cols = 4,
  rows = 6,
  layers = 2
export const M = {
  lamp: 1,
  tile: 2,
  steel: 3,
  wood: 4,
  paint: 5,
  cloth: 6,
  stripe: 7,
  china: 8,
  window: 9,
  screen: 10,
  leather: 11,
  stainless: 12,
  planks: 13,
  red: 14,
  brass: 15,
  paper: 20,
}

export class RoomBatch extends ModelKit {
  constructor() {
    super()
    this.indices = []
    this.cells = new Uint8Array(W * cols * H * rows * D * layers)
    this.bays = []
    this.openings = []
    this.keys = []
    this.colours = []
    this.inverse = new T.Matrix4()
    this.bounds = new T.Box3()
  }
  begin(room, light, c, power, phase = 0) {
    this.slot = this.bays.length
    if (this.slot >= cols * rows * layers) throw new Error('Section light atlas full')
    this.bays.push(new T.Vector4(room.x, room.y, room.back, room.w / 2))
    this.openings.push(new T.Vector4(0, 0, 0, 0))
    this.keys.push(new T.Vector4(...light, power))
    const tint = new T.Color(c)
    this.colours.push(new T.Vector4(tint.r, tint.g, tint.b, phase))
  }
  put(g, c, tag = 0) {
    super.put(g, c, tag)
    for (let i = 0; i < g.attributes.position.count; i++) this.indices.push(this.slot)
    // Tiny wires, glazing and emitters should not block their own light.
    const scale = this.transform.scale
    if (
      tag === M.lamp ||
      tag >= M.paper ||
      tag === M.window ||
      g.type === 'PlaneGeometry' ||
      g.type === 'TubeGeometry' ||
      g.type === 'TorusGeometry' ||
      Math.min(scale.x, scale.y, scale.z) < 0.012
    )
      return
    if (!g.boundingBox) g.computeBoundingBox()
    const { min, max } = this.bounds.copy(g.boundingBox).applyMatrix4(this.transform.matrix)
    const e = this.inverse.copy(this.transform.matrix).invert().elements
    const round = g.type === 'CylinderGeometry' || g.type === 'SphereGeometry'
    const x0 = Math.max(0, Math.floor((1 + min.x) * 32)),
      x1 = Math.min(W, Math.ceil((1 + max.x) * 32))
    const y0 = Math.max(0, Math.floor(min.y * 32)),
      y1 = Math.min(H, Math.ceil(max.y * 32))
    const z0 = Math.max(0, Math.floor(min.z * 32)),
      z1 = Math.min(D, Math.ceil(max.z * 32))
    const slotOffset =
      (this.slot % cols) * W +
      (Math.floor(this.slot / cols) % rows) * W * cols * H +
      Math.floor(this.slot / (cols * rows)) * W * cols * H * rows * D
    for (let k = z0; k < z1; k++)
      for (let j = y0; j < y1; j++)
        for (let i = x0; i < x1; i++) {
          const x = (i + 0.5) / 32 - 1,
            y = (j + 0.5) / 32,
            z = (k + 0.5) / 32
          const u = e[0] * x + e[4] * y + e[8] * z + e[12],
            v = e[1] * x + e[5] * y + e[9] * z + e[13],
            w = e[2] * x + e[6] * y + e[10] * z + e[14]
          if (
            Math.abs(u) > 0.55 ||
            Math.abs(v) > 0.55 ||
            Math.abs(w) > 0.55 ||
            (round && u * u + w * w > 0.265)
          )
            continue
          this.cells[slotOffset + i + W * cols * (j + H * rows * k)] = 255
        }
  }
  finish(uniforms, planes, prints) {
    // Furniture covers a large part of the rear wall. Submit opaque triangles
    // from the opening backwards so depth rejection can skip invisible shading.
    const order = Array.from({ length: this.i.length / 3 }, (_, i) => i * 3)
    const z = new Float32Array(order.length)
    for (const i of order)
      z[i / 3] =
        this.p[3 * this.i[i] + 2] + this.p[3 * this.i[i + 1] + 2] + this.p[3 * this.i[i + 2] + 2]
    order.sort((a, b) => z[b / 3] - z[a / 3])
    const unsorted = this.i
    this.i = new Array(unsorted.length)
    for (let j = 0; j < order.length; j++) {
      const i = order[j]
      this.i[3 * j] = unsorted[i]
      this.i[3 * j + 1] = unsorted[i + 1]
      this.i[3 * j + 2] = unsorted[i + 2]
    }
    const geometry = this.geometry()
    geometry.setAttribute('bayId', new T.Uint8BufferAttribute(this.indices, 1))
    const field = new T.Data3DTexture(this.cells, W * cols, H * rows, D * layers)
    field.format = T.RedFormat
    field.minFilter = T.LinearMipmapLinearFilter
    field.magFilter = T.LinearFilter
    field.generateMipmaps = true
    field.needsUpdate = true
    const material = new T.MeshBasicMaterial({
      vertexColors: true,
      clippingPlanes: planes,
      side: T.DoubleSide,
      fog: false,
    })
    const positions = this.bays,
      keys = this.keys,
      colours = this.colours
    const constants = {
      bayOrigin: { value: positions },
      opening: { value: this.openings },
      lamp: { value: keys },
      lampRGB: { value: colours },
      occupancy: { value: field },
      ink: { value: prints },
    }
    material.customProgramCacheKey = () => 'section-life-' + positions.length
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms, constants)
      const n = positions.length
      s.vertexShader =
        varyings +
        'attribute float bayId,surface; uniform vec4 bayOrigin[' +
        n +
        '],lamp[' +
        n +
        '],lampRGB[' +
        n +
        '],opening[' +
        n +
        '];\n' +
        s.vertexShader.replace('#include <begin_vertex>', vertex)
      s.fragmentShader =
        varyings + helpers + s.fragmentShader.replace('#include <opaque_fragment>', finish)
    }
    // Positioning is in the vertex shader. Use world space bounds for culling.
    geometry.boundingBox = new T.Box3()
    for (const { x, y, z, w } of positions) {
      geometry.boundingBox.expandByPoint(new T.Vector3(x - w, y - 0.1, z))
      geometry.boundingBox.expandByPoint(new T.Vector3(x + w, y + 1.25, z + 1.38))
    }
    geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new T.Sphere())
    const mesh = new T.Mesh(geometry, material)
    mesh.renderOrder = -4
    mesh.name = '生活剖面 · 逐户布景与楼梯'
    return { mesh, field }
  }
}
const varyings = `
  varying vec3 room,faceN;
  varying vec4 lightKey,bounce,aperture;
  varying vec2 grainUV; varying vec3 tileOffset;
  varying float surfaceId,unit;
`
const vertex = `
  int idx=int(bayId+.5);
  vec4 bay=bayOrigin[idx];
  aperture=opening[idx];lightKey=lamp[idx];bounce=lampRGB[idx];
  room=position; faceN=normal; grainUV=uv;
  tileOffset=vec3(mod(bayId,4.)*.25,mod(floor(bayId*.25),6.)/6.,floor(bayId/24.)*.5);
  surfaceId=surface;unit=bayId;
  vec3 transformed=bay.xyz+position*vec3(bay.w,1.,1.);
`
const helpers = `
  uniform float day,clockTime;
  uniform highp sampler3D occupancy;
  uniform sampler2D patina,ink;
  float density(vec3 p,float lod){
    vec3 q=vec3(p.x+1.,p.y,p.z);
    vec3 edge=vec3(.016*exp2(lod));
    vec3 st=clamp(q,edge,vec3(2.,1.,1.375)-edge);
    return textureLod(occupancy,tileOffset+st/vec3(8.,6.,2.75),lod).r;
  }
  float hash21(vec2 p){
    vec3 v=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
  }
  float shade(vec3 p,vec3 n,vec3 d){
    vec3 o=p+n*.041;
    float blockers=0.;
    for(int i=1;i<=9;i++){
      float t=float(i)*.095;
      blockers+=density(o+d*t,.2+t*1.36);
    }
    return .065+.935*exp(-2.28*blockers);
  }
`
const finish = `
  vec3 n=normalize(faceN);
  vec3 p=room;
  float tag=floor(surfaceId+.5);
  vec3 eye=normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]));
  vec2 uv=abs(n.y)>.68?p.xz:abs(n.x)>.68?p.zy:p.xy;
  vec2 off=vec2(unit*.187,unit*.726);
  vec3 stain=texture2D(patina,uv*1.79+off).rgb;
  vec3 micro=texture2D(patina,uv*4.52+off).rgb;
  vec3 c=diffuseColor.rgb;
  float spec=.033,metal=0.;
  float age=.55*stain.g+.23*stain.b+.22*micro.r;
  vec3 emit=vec3(0.);
  vec3 ray=lightKey.xyz-p;
  vec3 L=normalize(ray);
  float intensity=lightKey.w*(1.-.91*day);
  if(bounce.w>.0){
    float t=mod(clockTime+bounce.w*4.72,8.7+bounce.w*1.127);
    intensity*=1.-.31*exp(-pow(abs(t-.19)*27.,2.))-.18*exp(-pow(abs(t-.28)*56.,2.));
  }
  if(tag>=20.){
    float id=tag-20.;
    vec2 cell=vec2(mod(id,4.),7.-floor(id/4.));
    c=texture2D(ink,(cell+.012+.976*grainUV)/vec2(4.,8.)).rgb;
    c*=.76+stain.r*.37;
  }else if(tag==1.) {
    emit=c*intensity*3.42;
  }else if(tag==2.||tag==13.){
    vec2 g=uv*(tag==2.?vec2(12.,12.):vec2(1.72,14.));
    vec2 d=abs(fract(g)-.5);
    float cell=1.-smoothstep(.435,.5,max(d.x,d.y));
    c*=mix(.29,.71+.38*hash21(floor(g)+off),cell);
    if(tag==13.)c*=.52+.77*texture2D(patina,uv*vec2(.77,13.)).r;
    float loss=1.-smoothstep(.28,.34,age+.065*p.y);
    c=mix(c,vec3(.079,.052,.038),loss);
    spec=.23*cell;
    if(tag==2.){
      vec2 bevel=(fract(g)-.5)*smoothstep(.388,.465,d);
      n=normalize(n+.27*(abs(n.y)>.5?vec3(bevel.x,0.,bevel.y):abs(n.x)>.5?vec3(0.,bevel.y,bevel.x):vec3(bevel,0.)));
    }
  }else if(tag==3.||tag==15.||tag==12.){
    metal=1.;spec=.86;
    c*=.42+.63*micro.r;
    vec3 oxide=vec3(.198,.066,.029);
    if(tag!=12.) c=mix(oxide,c,smoothstep(.247,.312,age));
    metal*=smoothstep(.24,.38,age);
  }else if(tag==4.){
    vec2 woodUV=abs(n.x)>.7?uv.yx:uv;
    float ring=texture2D(patina,woodUV*vec2(.86,11.7)+off).r;
    c*=.13+1.21*ring+.098*sin(233.*woodUV.y+stain.b*4.);
    c=mix(c,vec3(.36,.257,.121),.29*smoothstep(.68,.83,stain.g));
    spec=.11;
  }else if(tag==5.){
    c*=.49+.76*stain.g+.31*micro.b;
    c=mix(vec3(.061,.038,.021),c,smoothstep(.24,.35,age+p.y*.11));
  }else if(tag==6.||tag==7.){
    vec2 threads=sin(uv*340.);
    c*=.79+.32*micro.r+.06*threads.x*threads.y;
    if(tag==7.) c*=.58+.42*smoothstep(.07,.14,abs(fract(uv.x*26.)-.5));
  }else if(tag==8.||tag==11.) {
    spec=tag==8.?.41:.24;
    c*=.59+.51*stain.r;
    metal=tag==8.?.41:.15;
  }else if(tag==9.) {
    float grime=mix(.54,1.,smoothstep(.28,.52,stain.r));
    emit=c*(.67+day*1.44)*grime*(.31+1.07*grainUV.y);
    spec=.29;
  }else if(tag==10.){
    vec2 q=grainUV-.5;
    float scan=.79+.13*sin(grainUV.y*124.+floor(clockTime*14.));
    float noise = hash21(floor(grainUV*vec2(89.,72.))+floor(clockTime*13.));
    float sync=smoothstep(.029,.12,abs(fract(grainUV.y+clockTime*.083)-.5));
    emit=c*scan*max(.16,1.-2.82*dot(q,q))*(.36+.69*noise)*(.63+.37*sync);

  }else if(tag==14.){
    emit=c*(.18+intensity*1.83)*(1.+.21*sin(56.*p.y))*(.4+pow(abs(dot(eye,n)),6.)*2.4);
  }
  c*=.67+.41*age+.22*micro.r;
  float ao=1.03-.77*density(p+n*.044,.57)-.65*density(p+n*.084,1.46)-.51*density(p+n*.148,2.21);
  ao=clamp(ao,.14,1.);
  float visibility=shade(p,n,ray);
  float direct=(.08+.92*max(0.,dot(n,L)))*visibility/(.27+dot(ray,ray)*1.85);
  vec3 light=bounce.rgb*intensity;
  vec3 cool=vec3(.438,.692,.706);
  float front=smoothstep(.55,1.3,p.z);
  // A single projected window and its mullions cast raking light across the floor.
  vec3 spill=vec3(0.);
  if(aperture.z>0.){
    vec2 hit=(p.xy+vec2(.33,.627)*(p.z-.08)-aperture.xy)/aperture.zw;
    float softness=.042+.11*p.z;
    float area=1.-smoothstep(.48-softness,.53+softness,max(abs(hit.x),abs(hit.y)));
    float grill=smoothstep(.024,.096+softness,abs(fract(hit.x*5.)-.5));
    float across=smoothstep(.013,.064+softness*.49,abs(hit.y));
    float sideLit=max(0.,dot(n,normalize(vec3(.33,.627,-1.))));
    float reach=1.-.83*density(p+vec3(.046,.088,-.14)+n*.026,1.);
    spill=cool*(.28+1.94*day)*area*(.17+grill*across)*sideLit*reach;
    vec2 dist=(p.xy-aperture.xy);
    spill+=cool*(.055+.091*day)/(.25+dot(dist,dist)+p.z*p.z*2.1);
  }
  if(aperture.z<0.){
    vec3 toBulb=vec3(abs(p.x),p.y,p.z)-aperture.xyz*vec3(-1.,1.,1.);
    spill+=vec3(1.,.245,.06)*(.007+intensity*.028)/(.02+dot(toBulb,toBulb));
  }
  vec3 ambient=vec3(.064,.084,.091)+light*.083+day*vec3(.121,.158,.175)+spill;
  ambient+=cool*(.08+.21*day)*front*(.38+.62*max(0.,n.z));
  vec3 gloss=pow(max(.0,dot(normalize(L+eye),n)),35.)*light*visibility;
  vec3 refl=reflect(-eye,n);
  float sheen=exp(-19.*abs(refl.y-.32+.07*(micro.r-.5)));
  gloss+=metal*(vec3(.037,.056,.064)+cool*(.15*smoothstep(-.1,.75,refl.y)+.31*sheen));
  gloss+=metal*light*.42*pow(max(0.,1.-abs(dot(eye,n))),3.);
  // Vertical highlights on curved enamel, tanks and plated steel.
  float stripe=exp(-28.*abs(refl.x+.41+.065*micro.b))+.49*exp(-31.*abs(refl.x-.81));
  vec3 roomLight=(cool*.3+light*.74)*(.34+.64*age);
  gloss+=metal*roomLight*stripe;
  gloss+=metal*roomLight*.22*(.7+.28*sin(17.*refl.x+6.4*refl.z))*(.5+.57*refl.y);
  if (tag==3.||tag==12.) gloss+=light*.083*exp(-4.*abs(refl.y-.26))*(.26+micro.r);
  if (tag>=20.) ambient+=vec3(.113,.112,.089);
  float haze=pow(max(.0,1.-min(1.,length(ray)*2.7)),3.);
  emit+=light*.174*haze;
  if(tag==15.)gloss*=vec3(1.,.69,.25);
  outgoingLight=(c*(ambient+light*direct*1.58)+spec*gloss)*ao+emit;
  #include <opaque_fragment>
`
