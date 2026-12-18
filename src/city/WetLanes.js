import * as T from 'three'
import { RoadReflection } from '../fx/RoadReflection.js'
import { lightFieldGLSL } from './StreetLightField.js'
import { ModelKit } from '../core/ModelKit.js'
import { canvasMap } from '../core/Batch.js'
import { random } from './plan.js'

const PI = Math.PI
const chalk = '#c0bb9f',
  rust = '#683825',
  iron = '#424842',
  dark = '#242925',
  pipe = '#7d8178'
const bays = 6,
  pitch = 2.76,
  start = 5.41
export const lampZ = (i) => start + 0.5 + i * pitch
export const streetNames = ['光明街', '龍津路']

// A common height / water mask drives pigment, bump and the green channel
// of roughness. Deep depressions are darker and have a tighter reflection.
export function pavement(court) {
  const size = 512,
    r = random(court ? 533 : 644)
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = size
  const c = sheet.getContext('2d', { willReadFrequently: true })
  c.fillStyle = '#444'
  c.fillRect(0, 0, size, size)
  for (let i = 0; i < 380; i++) {
    const x = r() * size,
      y = r() * size,
      rx = 5 + r() ** 2 * 68,
      ry = 3 + r() ** 2 * 51
    c.fillStyle = r() > 0.34 ? '#ffffff29' : '#00000058'
    for (const u of [-size, 0, size])
      for (const v of [-size, 0, size]) {
        c.beginPath()
        c.ellipse(x + u, y + v, rx, ry, 0, 0, PI * 2)
        c.fill()
      }
  }
  const mask = c.getImageData(0, 0, size, size).data
  c.clearRect(0, 0, size, size)
  c.lineWidth = 1.7
  c.strokeStyle = '#fff'
  for (let n = 0; n < 42; n++) {
    let x = r() * size,
      y = r() * size
    c.beginPath()
    c.moveTo(x, y)
    for (let j = 0; j < 16; j++) {
      x += r() * 15 - 6
      y += r() * 9
      c.lineTo(x, y)
    }
    c.stroke()
  }
  const cracks = c.getImageData(0, 0, size, size).data
  const maps = [0, 1, 2].map(() => c.createImageData(size, size))
  const [paint, rough, relief] = maps.map((m) => m.data)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = 4 * (x + y * size),
        grid = court ? Math.min(x % 256, y % 128) : 999
      const grit = (r() - 0.5) * 35,
        fleck = r() > 0.974 ? 26 : 0
      const seam = grid < 2 + r() * 1.9 ? 1 : cracks[i + 3] / 265
      const basin = mask[i] / 255 + 0.07 * Math.sin(0.137 * y + 0.08 * x) + grit * 0.003
      const wet = T.MathUtils.smoothstep(basin, 0.3, 0.64)
      const a = (court ? 106 : 75) + grit + fleck - 29 * wet - 28 * seam
      for (let k = 0; k < 3; k++) {
        paint[i + k] = a + [0, 5, 2][k]
        rough[i + k] = 211 - 191 * wet + grit
        relief[i + k] = 139 + grit * (1 - 0.89 * wet) + fleck - 59 * seam
      }
      paint[i + 3] = rough[i + 3] = relief[i + 3] = 255
    }
  return maps.map((m, i) => {
    const t = canvasMap(size, size, (ctx) => ctx.putImageData(m, 0, 0))
    t.wrapS = t.wrapT = T.RepeatWrapping
    if (i) t.colorSpace = T.NoColorSpace
    t.repeat.set(court ? 5 : 0.85, court ? 3.5 : 8.3)
    return t
  })
}

function wetFloor(court, u, shops = false) {
  const [map, roughnessMap, bumpMap] = pavement(court)
  const mat = new T.MeshStandardMaterial({
    map,
    roughnessMap,
    bumpMap,
    bumpScale: court ? 0.022 : 0.011,
    roughness: 1,
    metalness: 0.16,
  })
  if (shops) for (const tex of [map, bumpMap, roughnessMap]) tex.repeat.x = 1.64
  mat.customProgramCacheKey = () =>
    shops ? 'commercial-road' : court ? 'stone-reflection' : 'asphalt-reflection'
  // Intersect the reflected view ray with the actual height of each luminous
  // strip, painted sign or lantern. Perturb it with the wet relief and expand
  // the footprint lengthwise for the grazing streak on rough asphalt.
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader =
      'varying vec3 ground;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n ground=position;',
      )
    const reflection = shops
      ? lightFieldGLSL +
        `
      uniform float puddleClock;
      uniform sampler2D shopMirror;
      uniform mat4 mirrorVP;
      float rainHash(vec2 p){
        return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
      }
      vec2 rainRing(vec2 p){
        vec2 cell=floor(p);
        vec2 jitter=vec2(rainHash(cell),rainHash(cell.yx+1.23));
        float age=fract(puddleClock*.859+.39*jitter.x+.61*jitter.y);
        vec2 delta=fract(p)-(.24+.52*jitter);
        float r=length(delta);
        float wave=r-.22*age;
        float envelope=1.-smoothstep(.005,.036,abs(wave));
        return delta/(.01+r)*sin(wave*176.)*envelope*(1.-age);
      }
    `
      : ''
    s.fragmentShader =
      reflection +
      `varying vec3 ground;
    uniform mat4 modelMatrix; uniform float day,cutZ;
    float streak(vec2 p,vec3 eye,vec2 lamp,float h,vec2 smear,float wet,vec2 rip){
      vec2 mirror=p+(p-eye.xz)*h/max(.1,eye.y);
      vec2 d=(mirror-lamp+rip*(1.7-wet))/smear;
      float f=1./(1.+dot(d,d));
      return f*(.083+wet*wet*1.61);
    }
    ` +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    vec2 p=ground.xy;
    vec3 eye=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz);
    eye=vec3(eye.x,eye.z,eye.y);
    if(isOrthographic){
      vec3 q=transpose(mat3(modelMatrix))*vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
      eye=vec3(p.x,0.,p.y)+vec3(q.x,q.z,q.y)*60.;
    }
    float wet=1.-roughnessFactor;
    vec2 ripple=vec2(texture2D(bumpMap,vBumpMapUv).r-.5,texture2D(bumpMap,vBumpMapUv.yx).r-.52);
    ripple+=vec2(sin(p.y*117.+p.x*66.),cos(p.x*65.-p.y*213.))*.047;
    vec3 shine=vec3(0.);
    ${
      court
        ? `
      for(int j=0;j<2;j++){
        vec2 lp=vec2(j==0?-1.76:1.76,-.875);
        shine+=vec3(1.,.365,.068)*streak(p,eye,lp,1.74,vec2(.17,.6),wet,ripple*2.8)*1.48;
        shine+=vec3(.33,.112,.021)*exp(-length(p-lp)*1.51);
      }
      vec2 q=vec2(abs(p.x),-p.y);
      float pots=min(length(q-vec2(3.417,1.52)),min(length(q-vec2(3.829,2.015)),length(q-vec2(4.062,3.18))));
      float contact=mix(.14,1.,smoothstep(.12,.52,pots));
      contact*=.33+.67*smoothstep(.0,.36,q.y-(q.x<1.95?1.71:1.07));
      float rainCyan=smoothstep(.285,.88,wet)*(.43+.57*abs(ripple.x));
      outgoingLight=(outgoingLight*.52+vec3(.041,.081,.089)*rainCyan+shine*(1.-day*.92))*contact;

    `
        : `
      vec3 pool=vec3(.045,.065,.069);
      p.y=8.28-p.y;eye.z=8.28-eye.z;
      for(int j=0;j<6;j++){
        vec2 lamp=vec2(j%2==0?-.282:.241,.5+float(j)*2.76);
        vec3 pos=(modelMatrix*vec4(lamp.x,8.28-lamp.y,0.,1.)).xyz;
        if(pos.z>cutZ)continue;
        vec3 col=vec3(.46,.803,.73);
        shine+=col*streak(p,eye,lamp,${shops ? '3.29,vec2(.165,.96)' : '1.026,vec2(.118,.67)'},wet,ripple*1.73)*.90;
        pool+=col*.74/(1.+4.*dot(p-lamp,p-lamp));
        if(j==1||j==4){
          vec2 signPos=vec2(j==4?.46:-.46,lamp.y-.85);
          shine+=vec3(.78,.083,.019)*streak(p,eye,signPos,.743,vec2(.092,.56),wet,ripple*1.29);
        }
      }
      float edgeAO=1.-smoothstep(${shops ? '.87,1.55' : '.29,.57'},abs(p.x))*.75;
      outgoingLight=(diffuseColor.rgb*(pool+day*.26)+shine)*edgeAO;
      ${
        shops
          ? `
        if(!isOrthographic) {
          vec3 wp=(modelMatrix*vec4(ground,1.)).xyz;
          float east=step(4.5,wp.x);
          vec3 local=toStreet(wp,east),walker=toStreet(cameraPosition,east);
          float contactShade=contact(local,vec3(0.,1.,0.),east);
          float puddle=smoothstep(.04,.83,wet);
          vec4 proj=mirrorVP*vec4(wp,1.);
          vec2 mirrorUV=proj.xy/max(.001,proj.w)*.5+.5;
          vec2 floorUV=vBumpMapUv;
          vec2 aggregate=vec2(texture2D(bumpMap,floorUV*3.67).r,texture2D(bumpMap,floorUV.yx*2.79).r)-.53;
          vec2 rings=rainRing(p*1.43)*(1.-day);
          vec2 field=(ripple+aggregate*.55)*(1.-puddle*.84);
          field+=rings*.066;
          vec2 dd=vec2(field.x*.154,field.y*.397);
          vec2 uv=clamp(mirrorUV+dd,.002,.998);
          float fade=smoothstep(0.,.065,min(uv.y,1.-uv.y));
          vec2 blur=vec2(.0008,.002+.016*(1.-puddle));
          vec3 reflection=texture2D(shopMirror,uv).rgb*.40;
          reflection+=.20*(texture2D(shopMirror,uv-blur).rgb+texture2D(shopMirror,uv+blur).rgb);
          reflection+=.10*(texture2D(shopMirror,uv-blur*2.45).rgb+texture2D(shopMirror,uv+blur*2.45).rgb);
          vec3 dir=normalize(walker-local);
          float fresnel=.20+.8*pow(clamp(1.-dir.y,0.,1.),3.);
          vec3 streetSky=skyFootprint(local)*mix(vec3(.41,.72,.78),vec3(4.61,3.53,2.31),day);
          vec3 grit=diffuseColor.rgb*(.32+.95*aggregate.x+.81*aggregate.y);
          vec3 asphalt=grit*(pool*1.3+day*.48+streetSky*1.57)*(.98-.63*puddle);
          float sheen=(.24+1.03*puddle)*fresnel*fade;
          outgoingLight=contactShade*(asphalt+reflection*sheen+shine*.34+streetSky*.068)*sqrt(edgeAO);
          outgoingLight+=scatteredLight(walker,local,day);
        }`
          : ''
      }
    `
    }
    #include <opaque_fragment>
    `,
      )
  }
  return mat
}
function printAtlas() {
  const words = [
    '光明街',
    '龍津路',
    '魚蛋工場',
    '跌打醫館',
    '小心地滑',
    '禁止堆物',
    '長興號',
    '龍城冰室',
    '二十七',
    '十二號',
    '大眾茶室',
    '五金水電',
  ]
  return canvasMap(1536, 512, (c, w, h) => {
    const r = random(7782)
    for (let i = 0; i < words.length; i++) {
      const sx = (i % 6) * 256,
        sy = Math.floor(i / 6) * 256
      c.fillStyle = ['#163e39', '#24483c', '#7b251b', '#88251d', '#b79952', '#b3b19b'][i % 6]
      c.fillRect(sx, sy, 256, 256)
      c.strokeStyle = c.fillStyle = i % 6 < 4 ? '#ded5af' : '#352d22'
      c.lineWidth = 5
      c.strokeRect(sx + 10, sy + 10, 236, 236)
      c.font = 'bold 79px "Songti TC", "PingFang TC",serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      const name = words[i]
      if (i < 2) {
        c.save()
        c.translate(sx + 128, sy + 135)
        c.scale(1, 1.86)
        c.font = 'bold 72px "Songti TC",serif'
        c.fillText(name, 0, 0, 229)
        c.restore()
      } else
        for (let j = 0; j < name.length; j++)
          c.fillText(name[j], sx + 76 + 104 * (j % 2), sy + 80 + 98 * Math.floor(j / 2))
      for (let j = 0; j < 440; j++) {
        c.fillStyle = r() < 0.5 ? '#2314076b' : '#f5ebc144'
        c.fillRect(sx + r() * 249, sy + r() * 245, r() * 5, r() * 11)
      }
    }
  })
}
function laneMaterial(m, u, planes) {
  const mat = new T.MeshBasicMaterial({ vertexColors: true, clippingPlanes: planes })
  const ink = printAtlas()
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, {
      skin: { value: m.walls[1].map },
      paper: { value: ink },
      wear: { value: m.rust.map },
    })
    const vary = 'varying vec3 pos,N; varying float tag; varying vec2 coords;'
    s.vertexShader =
      vary +
      'attribute float surface;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n pos=position; N=normal;tag=surface;coords=uv;',
      )
    s.fragmentShader =
      vary +
      'uniform mat4 modelMatrix; uniform float day,cutZ; uniform sampler2D skin,paper,wear;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    vec3 tint=diffuseColor.rgb;
    if(tag==2.)tint*=texture2D(skin,vec2(pos.z*.384+step(.0,pos.x)*.31,pos.y*.64+step(.0,pos.x)*.167)).rgb*3.94;
    else if(tag==3.)tint*=texture2D(wear,coords*vec2(.66,1.)+.074+vec2(pos.z*.127,pos.y*.2)).rgb*1.65;
    else if(tag==4.){
       tint*=mix(vec3(1.),texture2D(wear,coords+vec2(pos.z*.7,pos.y*.08)).rgb,.43);
       tint*=.79+.21*cos(92.*coords.y);
    }
    else if(tag>9.5){
      float idx=tag-10.;
      tint=texture2D(paper,(vec2(mod(idx,6.),1.-floor(idx/6.))+.014+coords*.972)/vec2(6.,2.)).rgb;
    }
    float grit=fract(sin(dot(floor((pos.xy+vec2(pos.z,0.))*412.),vec2(7.14,.21)))*1106.4);
    tint*=.885+.23*grit;
    float floorAO=.23+.77*smoothstep(.01,.31,pos.y);
    float ceilingAO=1.-.64*smoothstep(1.02,1.25,pos.y);
    vec3 light=vec3(.078,.091,.098)+vec3(.19,.24,.238)*day;
    for(int j=0;j<6;j++){
      vec3 lamp=vec3(j%2==0?-.282:.241,1.04,5.91+float(j)*2.76);
      vec3 src=(modelMatrix*vec4(lamp,1.)).xyz;
      if(src.z>cutZ)continue;
      vec3 L=lamp-pos;
      float reach=dot(L,L);
      light+=vec3(.58,.856,.789)*(.17+max(0.,dot(N,normalize(L))))*.73/(.09+reach*1.56);
      if(j==1||j==4){
        vec3 d=vec3(j==4?.46:-.46,.77,lamp.z-.85)-pos;
        light+=vec3(.55,.066,.012)*.085/(.034+dot(d,d));
      }
    }
    outgoingLight=tint*light*floorAO*ceilingAO;
    if(tag==1.) outgoingLight=vec3(2.3,4.05,3.39);
    if(tag==12.||tag==13.)outgoingLight=tint*(2.1-day*1.71)+vec3(.46,.018,.003)*(1.-day*.86);
    if(tag==10.||tag==11.)outgoingLight+=tint*.51;
    #include <opaque_fragment>
  `,
      )
  }
  return mat
}

// Local +Z points out from the courtyard. Rotate the same construction rules
// into four independent arms, leaving the central square open to the sky.
function laneArm(index) {
  const a = new ModelKit(),
    r = random(155 + index),
    pick = (arr) => arr[Math.floor(r() * arr.length)]
  const zinc = '#58615d',
    metal = '#70736c'
  const bucket = (x, z, size, colour) => {
    const h = size * (0.93 + 0.46 * r())
    a.tube(x, 0.021 + h * 0.5, z, size, h, size, colour, 3)
    a.tube(x, h + 0.017, z, size * 1.06, 0.012, size * 1.06, metal)
    a.tube(x, h + 0.024, z, size * 0.94, 0.006, size * 0.94, dark)
    a.tube(x, h * 0.61, z, size * 1.008, 0.017, size * 1.008, colour, 4)
    a.tube(x, 0.052, z, size * 1.032, 0.011, size * 1.032, metal, 3)
    a.wire(
      [
        [x - size * 0.5, h * 0.78, z],
        [x, h * 1.35, z + 0.037],
        [x + size * 0.5, h * 0.78, z],
      ],
      0.005,
      iron,
    )
  }
  for (let j = 0; j < bays; j++) {
    const z = start + (j + 0.5) * pitch,
      t = lampZ(j)
    a.box(0, 1.252, z, 1.42, 0.059, pitch - 0.009, '#4c514b', 2)
    a.box(0, 1.154, z - 1.086, 1.231, 0.052, 0.046, zinc, 3)
    const x = j % 2 === 0 ? -0.282 : 0.241
    a.box(x, 1.084, t, 0.118, 0.055, 0.83, '#adaf9e', 3)
    for (const q of [-1, 1]) {
      a.rod([x + q * 0.034, 1.045, t - 0.37], [x + q * 0.034, 1.045, t + 0.37], 0.024, '#d6ffe6', 1)
      a.box(x, 1.153, t + q * 0.321, 0.022, 0.168, 0.022, iron)
    }
    for (const side of [-1, 1]) {
      const wall = side * 0.543
      a.box(
        side * 0.644,
        0.618,
        z,
        0.203,
        1.212,
        pitch - 0.002,
        pick(
          index % 2
            ? ['#857362', '#a18765', '#8a7666', '#69513b']
            : ['#777870', '#85816e', '#6a7670', '#746e5e'],
        ),
        2,
      )
      a.box(side * 0.535, 0.115, z, 0.022, 0.202, pitch - 0.004, iron, 2)
      a.box(side * 0.501, 0.598, z - 1.328, 0.118, 1.158, 0.098, zinc, 2)
      a.box(side * 0.496, 0.05, z, 0.126, 0.063, pitch - 0.006, '#484c46', 2)
      const dz = z + (side === 1 ? 0.39 : -0.38) + (r() - 0.5) * 0.42
      // Worn steel gates with solid panels, jambs, grille and hinges.
      a.box(side * 0.506, 0.47, dz, 0.07, 0.897, 0.613, dark)
      a.box(
        side * 0.459,
        0.471,
        dz,
        0.028,
        0.824,
        0.541,
        pick(['#473730', '#43514b', '#414948', '#494136']),
        3,
      )
      for (let h = 0; h < 5; h++)
        a.box(side * 0.437, 0.142 + h * 0.168, dz, 0.023, 0.017, 0.53, metal, 3)
      for (const s of [-1, 1]) a.box(side * 0.439, 0.469, dz + s * 0.272, 0.043, 0.853, 0.027, iron)
      for (let k = 0; k < 5; k++)
        a.box(side * 0.429, 0.742, dz - 0.194 + k * 0.094, 0.012, 0.154, 0.014, zinc)
      a.box(side * 0.421, 0.473, dz + 0.191, 0.049, 0.098, 0.025, tinColour)
      a.box(side * 0.462, 0.065, dz, 0.231, 0.073, 0.661, '#6b695f', 2)
      a.form(
        'panel',
        side * 0.433,
        0.596,
        dz,
        0.124,
        0.079,
        1,
        chalk,
        18 + (j % 2),
        0,
        (-side * PI) / 2,
      )
      const wz = z + (side === 1 ? -0.627 : 0.635)
      a.box(side * 0.499, 0.592, wz, 0.091, 0.527, 0.633, iron)
      a.box(side * 0.447, 0.589, wz, 0.019, 0.449, 0.591, j % 3 ? '#1a2422' : '#86674a')
      if (index % 2 === 1) {
        for (let i = 0; i < 17; i++)
          a.box(
            side * 0.423,
            0.373 + i * 0.026,
            wz,
            0.027,
            0.021,
            0.591,
            '#746f65',
            4,
            -0.02,
            0,
            0.26 * side,
          )
      } else
        for (let i = 0; i < 11; i++)
          a.box(side * 0.418, 0.589, wz + (i - 5) * 0.057, 0.017, 0.456, 0.009, metal)
      for (let i = 0; i < 4; i++)
        a.box(side * 0.419, 0.39 + i * 0.137, wz, 0.019, 0.017, 0.597, iron)
      a.box(side * 0.468, 0.35, wz, 0.176, 0.041, 0.71, zinc, 2)
      if ((j + side + index) % 3 !== 0) {
        const zc = (wz + dz) * 0.5 - 0.101
        a.box(side * 0.478, 0.687, zc, 0.097, 0.208, 0.171, '#7b8075', 3)
        a.box(side * 0.424, 0.694, zc, 0.018, 0.161, 0.134, dark)
        a.tube(side * 0.398, 0.714, zc, 0.108, 0.051, 0.108, '#9a9b83', 0, 0, 0, PI / 2)
        a.box(side * 0.366, 0.716, zc, 0.006, 0.028, 0.091, iron)
        for (const i of [-1, 0, 1]) {
          const p = zc + i * 0.037
          a.wire(
            [
              [side * 0.483, 0.774, p],
              [side * 0.425, 0.91, p],
              [side * 0.302, 1.037, p + 0.033],
              [side * 0.08, 1.149, p + 0.147],
            ],
            0.011,
            dark,
          )
          a.wire(
            [
              [side * 0.473, 0.59, p],
              [side * 0.449, 0.477, p - 0.037],
              [side * 0.458, 0.44, p - 0.088],
              [side * 0.393, 0.61, p - 0.184],
            ],
            0.008,
            iron,
          )
        }
      }
      const px = side * 0.448,
        pz = z - 1.183
      a.tube(px, 0.62, pz, 0.055, 1.237, 0.055, pipe, 3)
      for (const y of [0.197, 0.873, 1.013]) a.tube(px, y, pz, 0.074, 0.04, 0.074, rust, 3)
      for (let k = 0; k < 3; k++) {
        const w = wall - side * (0.038 + 0.031 * k)
        a.rod(
          [w, 0.917 + 0.032 * k, z - pitch / 2],
          [w, 0.917 + 0.032 * k, z + pitch / 2],
          k ? 0.028 : 0.041,
          k ? iron : pipe,
          3,
        )
      }
      if ((j === 4 && side === 1) || (j === 1 && side === -1)) {
        a.box(0.414 * side, 0.785, t - 0.85, 0.229, 0.439, 0.077, iron, 3)
        a.box(0.496 * side, 0.785, t - 0.85, 0.159, 0.034, 0.168, iron)
        a.form('panel', side * 0.414, 0.785, t - 0.806, 0.198, 0.395, 1, chalk, j === 4 ? 12 : 13)
      } else if ((j + side) % 2) {
        a.form(
          'panel',
          side * 0.513,
          0.687,
          wz - 0.493,
          0.217,
          0.287,
          1,
          chalk,
          14 + Math.floor(r() * 4),
          0,
          (-side * PI) / 2,
        )
      }
      if (r() < 0.76) {
        const bx = 0.302 * side,
          bz = wz - 0.18
        if (r() < 0.52)
          bucket(bx, bz, 0.169 + r() * 0.095, pick(['#35516a', '#446662', '#995a33', '#6d7564']))
        else {
          for (let k = 0; k < 2; k++) {
            a.box(
              bx,
              0.107 + 0.171 * k,
              bz,
              0.211,
              0.169,
              0.352,
              index % 2 ? '#ab9e80' : '#88704b',
              4,
            )
            a.box(bx, 0.118 + 0.169 * k, bz, 0.221, 0.018, 0.359, woodColour)
          }
          bucket(bx, bz + 0.342, 0.146, '#355a71')
        }
      }
      for (let k = 0; k < 4; k++) {
        a.box(
          side * (0.167 + r() * 0.244),
          0.022 + r() * 0.006,
          z + (r() - 0.5) * 2.66,
          0.032 + r() * 0.048,
          0.005,
          0.029 + r() * 0.067,
          pick([iron, '#968461', chalk]),
          0,
          r() * 0.04,
          r() * PI,
        )
      }
    }
    // Sag, unequal pipe diameters, junctions and slack loops break the grid.
    for (let i = 0; i < 10; i++) {
      const u = -0.19 + i * 0.044
      const h = 1.173 - r() * 0.061
      a.wire(
        [
          [u, 1.169, z - 1.38],
          [u + 0.063 * r(), h, z - 0.77],
          [u - 0.038, h - r() * 0.109, z + 0.35],
          [u, 1.169, z + 1.38],
        ],
        0.009 + r() * 0.016,
        pick([dark, iron, rust, '#121619']),
        0,
        10,
      )
    }
    for (let i = 0; i < 3; i++) {
      const off = z - 0.84 + r() * 1.48
      a.wire(
        [
          [-0.501, 1.107, off],
          [-0.157, 0.975 + r() * 0.11, off + 0.19],
          [0.186, 0.914 + r() * 0.19, off + 0.346],
          [0.498, 1.189, off + 0.671],
        ],
        0.012 + r() * 0.011,
        dark,
      )
    }
    a.rod([-0.46, 1.145, z + 0.68], [0.415, 1.145, z + 0.68], 0.036, pipe, 3)
    const u = j % 2 === 0 ? 0.39 : -0.382
    a.wire(
      [
        [u, 1.112, z - 1.06],
        [u * 0.9, 1.017, z - 0.656],
        [u, 0.998, z + 0.258],
        [u, 1.123, z + 0.87],
      ],
      0.062,
      pipe,
      3,
    )
    for (let i = 0; i < 18; i++)
      a.box(-0.259, 0.025, z + 0.827 + i * 0.018, 0.134, 0.011, 0.01, iron)
    a.box(-0.259, 0.019, z + 0.98, 0.154, 0.006, 0.342, '#0e1615')
  }
  for (const s of [-1, 1])
    for (let k = 0; k < 2; k++)
      a.rod(
        [s * (0.244 + k * 0.099), 1.174, 5.42],
        [s * (0.244 + k * 0.099), 1.174, 21.95],
        k ? 0.041 : 0.072,
        k ? pipe : rust,
        3,
      )
  a.form('panel', -0.285, 0.864, 18.407, 0.344, 0.142, 1, whiteInk, 10 + (index % 2))
  a.box(-0.285, 0.864, 18.392, 0.36, 0.158, 0.027, dark)
  a.rod([-0.384, 0.931, 18.39], [-0.384, 1.126, 18.39], 0.017, iron)
  // Loose utility loops, tie wires and bundled pipes run under the lintels.
  for (let j = 0; j < 11; j++) {
    const z = 6.1 + j * 1.386
    const side = j % 2 ? 1 : -1
    for (let i = 0; i < 4; i++) {
      const t = z + i * 0.029
      a.wire(
        [
          [side * 0.46, 1.109, t - 0.34],
          [side * 0.34, 0.919, t - 0.14],
          [side * 0.25, 0.958, t + 0.054],
          [0.071, 1.102, t + 0.269],
          [side * -0.379, 1.002, t + 0.531],
        ],
        0.009 + i * 0.002,
        i % 2 ? iron : dark,
      )
    }
    if (j % 3 === 1)
      for (let k = 0; k < 3; k++) {
        a.wire(
          [
            [side * 0.469, 1.062, z],
            [side * 0.405, 0.841, z + 0.114],
            [side * 0.385, 0.746, z + 0.227],
            [side * 0.436, 0.962, z + 0.308],
            [side * 0.453, 1.028, z + 0.5],
          ],
          0.01,
          k === 1 ? rust : dark,
        )
      }
  }
  if (index === 0) {
    bucket(-0.326, 19.287, 0.217, '#2b6581')
    for (let i = 0; i < 4; i++) {
      a.box(
        0.378 - 0.033 * i,
        0.261,
        18.297,
        0.043,
        0.526,
        0.493,
        i % 2 ? '#85765f' : '#797973',
        4,
        0.09 * i,
        0.033 * i,
        -0.27 - i * 0.02,
      )
    }
    bucket(0.256, 17.85, 0.209, '#993d26')
    a.form('panel', -0.511, 0.688, 19.679, 0.149, 0.218, 1, whiteInk, 14, 0, PI / 2)
  } else {
    for (let j = 0; j < 4; j++) {
      const w = 0.234 + r() * 0.039,
        y = 0.123 + j * 0.171
      a.box(0.342, y, 19.07, w, 0.167, 0.37, '#9d947d', 4)
      a.box(0.342, y + 0.068, 19.07, w + 0.009, 0.021, 0.39, '#77644b')
      a.box(0.342, y, 19.261, w * 0.4, 0.029, 0.014, dark)
    }
    bucket(-0.263, 18.87, 0.21, '#95603c')
  }
  return a.geometry()
}
const tinColour = '#988b70',
  woodColour = '#483b29',
  whiteInk = '#e0dcb2'

export class WetLanes {
  constructor(base, city, m, slicer, shops) {
    const u = (this.uniforms = { day: { value: 0 }, cutZ: slicer.uniforms.cutZ })
    const court = new T.Mesh(new T.PlaneGeometry(9.96, 9.96), wetFloor(true, u))
    court.rotation.x = -PI / 2
    court.position.y = 0.148
    court.name = '天井 · 雨打石砖'
    base.add(court)
    this.court = court
    const mat = laneMaterial(m, u, slicer.planes)
    const asphalt = wetFloor(false, u)
    asphalt.clippingPlanes = slicer.planes
    this.reflection = new RoadReflection(shops)
    const commercial = wetFloor(false, { ...u, ...this.reflection.uniforms }, true)
    commercial.clippingPlanes = slicer.planes
    this.arms = []
    for (let j = 0; j < 4; j++) {
      const group = new T.Group()
      group.rotation.y = PI * 0.5 * j
      group.name = streetNames[j % 2]
      const lane = j < 2 ? null : new T.Mesh(laneArm(j), mat)
      if (lane) group.add(lane)
      const road = new T.Mesh(
        new T.PlaneGeometry(j < 2 ? 3.15 : 1.536, 16.56),
        j < 2 ? commercial : asphalt,
      )
      road.rotation.x = -PI / 2
      road.position.set(0, 0.016, 13.69)
      group.add(road)
      this.arms.push({ group, road, lane })
      city.add(group)
    }
  }
  update(day, view) {
    this.uniforms.day.value = day
    for (const [i, { group }] of this.arms.entries()) group.visible = view < 0 || view === i
  }
}
