import * as T from 'three'
import { random } from '../city/plan.js'
import { ModelKit } from '../core/ModelKit.js'

export const finish = {
  rock: 0,
  brick: 1,
  ceramic: 2,
  timber: 3,
  post: 4,
  brass: 5,
  paper: 6,
  silk: 7,
  leaf: 8,
  gilt: 9,
  seat: 10,
}
const nx = 192,
  ny = 88,
  nz = 192,
  rate = 19.2
// Voxelise the masonry, timber and joinery once in courtyard coordinates.
// Sample the field along the normal for contact darkening and towards the
// two lanterns for soft occlusion. Thin tassels never occlude the emitters.
export class Joinery extends ModelKit {
  constructor() {
    super()
    this.density = new Uint8Array(nx * ny * nz)
    this.tmp = new T.Matrix4()
    this.bound = new T.Box3()
  }
  put(g, c, tag = 0) {
    super.put(g, c, tag)
    if (tag > 4 || !['BoxGeometry', 'CylinderGeometry'].includes(g.type)) return
    const t = this.transform
    if (Math.min(...t.scale.toArray()) < 0.027) return
    if (!g.boundingBox) g.computeBoundingBox()
    this.tmp.multiplyMatrices(this.origin, t.matrix)
    const { min, max } = this.bound.copy(g.boundingBox).applyMatrix4(this.tmp)
    const e = this.tmp.invert().elements
    const round = g.type === 'CylinderGeometry'
    for (
      let k = Math.max(0, Math.floor((min.z + 5) * rate));
      k < Math.min(nz, (max.z + 5) * rate);
      k++
    )
      for (let j = Math.max(0, Math.floor(min.y * rate)); j < Math.min(ny, max.y * rate); j++)
        for (
          let i = Math.max(0, Math.floor((min.x + 5) * rate));
          i < Math.min(nx, (max.x + 5) * rate);
          i++
        ) {
          const x = (i + 0.5) / rate - 5,
            y = (j + 0.5) / rate,
            z = (k + 0.5) / rate - 5
          const ax = e[0] * x + e[4] * y + e[8] * z + e[12],
            ay = e[1] * x + e[5] * y + e[9] * z + e[13],
            az = e[2] * x + e[6] * y + e[10] * z + e[14]
          if (
            Math.abs(ay) > 0.51 ||
            (round ? ax * ax + az * az > 0.256 : Math.max(Math.abs(ax), Math.abs(az)) > 0.51)
          )
            continue
          this.density[(k * ny + j) * nx + i] = 255
        }
  }
  sculpt(g, x, y, z, c, tag, rx = 0, ry = 0, rz = 0) {
    this.transform.position.set(x, y, z)
    this.transform.scale.setScalar(1)
    this.transform.rotation.set(rx, ry, rz, 'YXZ')
    this.put(g, c, tag)
  }
  assemble(day) {
    const field = new T.Data3DTexture(this.density, nx, ny, nz)
    field.format = T.RedFormat
    field.minFilter = T.LinearMipmapLinearFilter
    field.magFilter = T.LinearFilter
    field.generateMipmaps = true
    field.needsUpdate = true
    const rng = random(176),
      data = new Uint8Array(256 * 256)
    for (let i = 0; i < data.length; i++) data[i] = Math.floor(rng() * 256)
    const grain = new T.DataTexture(data, 256, 256, T.RedFormat)
    grain.wrapS = grain.wrapT = T.RepeatWrapping
    grain.minFilter = T.LinearMipmapLinearFilter
    grain.magFilter = T.LinearFilter
    grain.generateMipmaps = grain.needsUpdate = true
    const m = new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.74,
      metalness: 0,
    })
    m.name = '衙门 · 青砖木构与湿釉'
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { courtShade: { value: field }, dust: { value: grain }, noon: day })
      s.vertexShader =
        'attribute float surface; varying vec3 pt,norm;varying float code; varying vec2 st;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       pt=position;norm=normal;code=surface;st=uv;
      `,
        )
      s.fragmentShader =
        helpers +
        s.fragmentShader
          .replace('#include <color_fragment>', surface)
          .replace(
            '#include <roughnessmap_fragment>',
            `
        #include <roughnessmap_fragment>
        roughnessFactor=gloss;
      `,
          )
          .replace(
            '#include <metalnessmap_fragment>',
            `
        #include <metalnessmap_fragment>
        if(id==5.)metalnessFactor=.49;
      `,
          )
          .replace(
            '#include <normal_fragment_maps>',
            `
        #include <normal_fragment_maps>
        vec3 vx=dFdx(-vViewPosition),vy=dFdy(-vViewPosition);
        vec3 xx=cross(vy,normal),yy=cross(normal,vx);
        float determinant=dot(vx,xx);
        vec3 gradient=xx*dFdx(relief)+yy*dFdy(relief);
        normal=normalize(normal-clamp(gradient/(sign(determinant)*max(.00000003,abs(determinant))+.0000000001),vec3(-.39),vec3(.39)));
      `,
          )
          .replace('#include <opaque_fragment>', shading)
    }
    const mesh = new T.Mesh(this.geometry(), m)
    mesh.receiveShadow = true
    mesh.castShadow = true
    mesh.name = '衙門 · 三开间硬山顶'
    return mesh
  }
}

const helpers = `
  varying vec3 pt,norm;
  varying float code;
  varying vec2 st;
  uniform sampler2D dust;
  uniform highp sampler3D courtShade;
  uniform float noon;
  float grain(vec2 p){return texture2D(dust,p/256.).r;}
  float cloud(vec2 p){return .46*grain(p)+.29*grain(p*2.23)+.17*grain(p*6.7)+.08*grain(p*18.);}
  float block(vec3 p,float level){
    return textureLod(courtShade,(p+vec3(5.,0.,5.))*vec3(.1,.21818182,.1),level).r;
  }
  float occluded(vec3 pt,vec3 n,vec3 light){
    vec3 v=light-pt;
    float len=length(v);
    vec3 v0=pt+n*.042;
    float result=0.;
    for(int j=1;j<11;j++) {
      float t=float(j)/11.;
      result+=block(v0+t*v,.19+1.42*t)*smoothstep(.0,.14,t*len);
    }
    return mix(1.,.14,smoothstep(.08,2.15,result));
  }
`
const surface = `
  #include <color_fragment>
  float id=floor(code+.5);
  vec3 N=normalize(norm)*(gl_FrontFacing?1.:-1.);
  vec3 an=abs(N);
  vec2 uv=an.y>.65 ? pt.xz:an.x>.74?pt.zy:pt.xy;
  vec2 q=uv+vec2(pt.z*.22,pt.x*.12);
  float lime=cloud(q*3.09);
  float chalk=cloud(q*18.);
  float grit=grain(q*247.);
  float drips=cloud(q*vec2(39.,2.9));
  float wet=smoothstep(.34,.7,lime*.52+drips*.48);
  float gloss=.78-.42*wet;
  float relief=(grit-.5)*.00245+(chalk-.5)*.0036;
  vec3 c=diffuseColor.rgb;
  float edge=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
  float wear=1.-smoothstep(.0,.062,edge);
  float mortar=smoothstep(.018,.16,edge);
  if(id<=2.){
    float chip=clamp((chalk+grit*.17-.64)*10.,0.,1.);
    float damp=max(0.,1.-pt.y*.84);
    c*=.49+.59*lime+.5*chalk+.26*(grit-.5)-.22*wet;
    c*=1.-.37*damp;
    if(id!=2.){c*=.78+.22*mortar;c+=vec3(.059,.053,.044)*chip*(.32+wear);relief+=mortar*.002;}
    if(id==2.){
      gloss=.48-.245*wet;
      c*=.8+.34*smoothstep(.22,.86,drips);
      c+=vec3(.035,.035,.029)*wear*grit;
    }
    float moss=smoothstep(.555,.75,.43*drips+.33*lime+.24*chalk+.065*wear+.085*damp);
    c=mix(c,vec3(.069,.094,.043)*(.65+grit),moss*.7);
  }else if(id<=4.){
    vec2 plank=id==3.?uv:uv.yx;
    plank.y+=.023*grain(plank*vec2(1.74,13.))+.013*lime;
    float fiber=grain(plank*vec2(2.42,260.));
    float longMark=cloud(plank*vec2(2.7,66.));
    float peel=smoothstep(.619,.708,.29*chalk+.25*fiber+.23*lime+.23*longMark+.109*wear);
    c*=.23+.36*fiber+.69*longMark+.55*lime+.22*grit;
    c=mix(c,vec3(.149,.106,.067)*(.34+fiber),peel*.88);
    c+=vec3(.038,.026,.017)*wear*(.22+peel);
    gloss=.62-.29*wet+.2*peel;
    relief=.0015*fiber+.0023*longMark-.0017*peel;
  }else if(id==5.){
    gloss=.27+.37*chalk;c*=.39+lime+grit*.37;
    c=mix(c,vec3(.039,.096,.085),smoothstep(.57,.81,chalk)*.86);
  }else if(id==8.){
    c*=.62+.55*chalk;
    gloss=.39;
  }
  diffuseColor.rgb=c;
`
const shading = `
    float ao=1.;
    if(id<6.||id==8.||id==10.){
      float a=block(pt+N*.044,.3), b=block(pt+N*.086,1.45);
      float d=block(pt+N*.221,2.82);
      ao=clamp(1.-a*.36-b*.84-d*.76,.164,1.);
      float sky=1.-smoothstep(.06,.6,block(pt+vec3(0.,.35,0.),2.67));
      float cover=(1.-smoothstep(2.18,2.7,pt.y))*(1.-smoothstep(.71,1.04,pt.z));
      float shade=occluded(pt,N,vec3(sign(pt.x)*1.76,1.825,1.01));
      if(id==0.&&pt.y<.45){
        float base=length(vec2(min(abs(abs(pt.x)-1.254),abs(abs(pt.x)-3.854)),pt.z-.464));
        ao*=mix(.12,1.,smoothstep(.15,.48,base));
        ao*=.39+.61*smoothstep(-.36,.16,pt.z);
      }
      outgoingLight*=ao*mix(.74+sky*.17,(.31+.56*shade),cover);
      outgoingLight+=c*vec3(.029,.086,.101)*ao;
      vec3 eye=normalize(cameraPosition-pt);
      float grazing=pow(1.-min(1.,abs(dot(eye,N))),3.);
      outgoingLight+=vec3(.085,.155,.169)*wet*ao*(.18+.82*grazing)*max(0.,N.y);
      if(id==5.)outgoingLight+=vec3(.118,.065,.019)*(.43+.57*ao);
      if(id==2.)outgoingLight+=vec3(.11,.166,.179)*pow(max(0.,dot(reflect(-eye,N),normalize(vec3(-.32,.69,-.69)))),18.)*wet;
    }else if(id==6.){
      // Backlit, mottled translucent window paper. Darkened rails cast through it.
      float fall=length(vec2((abs(pt.x)-2.42)*.9,pt.y-1.36));
      outgoingLight=c*(.12+.72*exp(-fall*2.4))*(.42+.58*lime+.21*grit)*(1.-noon*.83);
    }else if(id==7.){
      float ring=abs(fract(st.y*29.)-.5);
      float silk=.74+.22*chalk+.11*grit-.42*(1.-smoothstep(.037,.143,ring));
      float radius=abs(st.y-.52);
      outgoingLight=mix(vec3(2.48,.975,.244),vec3(.62,.127,.029),smoothstep(.03,.51,radius))*silk*(1.-.74*noon);
    }else if(id==9.)outgoingLight=c*vec3(1.54,1.23,.84)*(.72+.49*chalk);
    #include <opaque_fragment>
`
