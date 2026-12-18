import * as T from 'three'
import { ModelKit } from '../core/ModelKit.js'

const silver = '#b4b9b6',
  edge = '#e2e1d9',
  steel = '#636e71',
  tyre = '#182029'
const jade = '#244b4e',
  brass = '#c9a465'
const pi = Math.PI
// +X forward, +Z starboard. Cross-sections are measured along the spine,
// with separate upper and lower radii so the hump blends into the pressure hull.
function loft(kit, rings, color, tag, axis = 'body', side = 1) {
  const pos = [],
    idx = [],
    n = axis === 'body' ? 48 : 24
  for (const [s, a, b, r, over, under = over] of rings) {
    const base = pos.length / 3
    for (let i = 0; i < n; i++) {
      const u = Math.sin((i * 2 * pi) / n),
        v = Math.cos((i * 2 * pi) / n)
      const h = u * (u > 0 ? over : under)
      if (axis === 'body') pos.push(s, a + h, b + r * v)
      // A little camber, a thick leading edge and a thin trailing edge.
      else if (axis === 'wing') pos.push(a + r * v, b + h * (0.81 + 0.39 * v), s * side)
      else pos.push(a + r * v, s, b + h)
      if (base) {
        const j = base + i,
          k = base + ((i + 1) % n)
        if (axis === 'fin' || (axis === 'wing' && side === 1))
          idx.push(j - n, k, j, j - n, k - n, k)
        else idx.push(j - n, j, k, j - n, k, k - n)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  kit.transform.position.set(0, 0, 0)
  kit.transform.rotation.set(0, 0, 0)
  kit.transform.scale.setScalar(1)
  kit.put(g, color, tag)
  g.dispose()
}

function nacelle(k, x, y, z) {
  const rings = (profile, c) =>
    loft(
      k,
      profile.map(([a, r]) => [x + a, y, z, r, r]),
      c,
      2,
    )
  rings(
    [
      [-1, 0.04],
      [-0.78, 0.18],
      [-0.62, 0.22],
      [-0.12, 0.27],
    ],
    steel,
  )
  rings(
    [
      [-0.66, 0.24],
      [-0.57, 0.32],
      [-0.37, 0.37],
      [0.35, 0.451],
      [0.66, 0.445],
    ],
    silver,
  )
  rings(
    [
      [0.66, 0.445],
      [0.715, 0.434],
      [0.751, 0.399],
      [0.73, 0.367],
    ],
    edge,
  )
  rings(
    [
      [0.73, 0.367],
      [0.43, 0.343],
      [0.415, 0.01],
    ],
    tyre,
  )
  rings(
    [
      [-0.69, 0.2],
      [-0.67, 0.247],
      [-0.6, 0.25],
    ],
    '#373a3a',
  )
  for (let j = 0; j < 22; j++) {
    const a = (pi * j) / 11
    k.rod(
      [x + 0.458, y + 0.07 * Math.sin(a), z + 0.07 * Math.cos(a)],
      [x + 0.444, y + 0.336 * Math.sin(a + 0.37), z + 0.336 * Math.cos(a + 0.37)],
      0.021,
      steel,
    )
  }
  k.ball(x + 0.49, y, z, 0.264, 0.152, 0.152, '#a9aeab')
  k.box(x - 0.43, y + 0.469, z, 1.51, 0.34, 0.116, steel, 0, 0, 0, -0.16)
  k.box(x - 0.42, y + 0.42, z, 1.2, 0.104, 0.167, silver)
}
function gear(k, x, y, z, nose) {
  const r = nose ? 0.13 : 0.178
  k.rod([x, -0.54, z], [x, y, z], 0.095, steel)
  k.rod([x + 0.36, -0.62, z], [x, y + 0.16, z], 0.054, edge)
  k.tube(x, y + 0.23, z, 0.135, 0.116, 0.135, tyre)
  if (!nose) k.box(x, y, z, 0.55, 0.083, 0.077, steel)
  for (const side of [-1, 1]) {
    k.box(x, -0.82, z + side * 0.164, nose ? 0.32 : 0.6, 0.28, 0.027, silver, 2, side * 0.18)
    for (const dx of nose ? [0] : [-0.202, 0.202]) {
      k.tube(x + dx, y, z + side * 0.13, 2 * r, 0.132, 2 * r, tyre, 0, pi / 2)
      k.tube(x + dx, y, z + side * 0.2, r * 1.14, 0.022, r * 1.14, steel, 0, pi / 2)
      k.tube(x + dx, y, z + side * 0.214, r * 0.57, 0.018, r * 0.57, '#303638', 0, pi / 2)
    }
  }
}

export function airframe(uniforms) {
  const k = new ModelKit()
  loft(
    k,
    [
      [-9.95, 0.52, 0, 0.007, 0.007],
      [-9.74, 0.51, 0, 0.111, 0.099],
      [-8.68, 0.436, 0, 0.282, 0.24],
      [-7.46, 0.29, 0, 0.509, 0.452],
      [-6.57, 0.189, 0, 0.661, 0.62],
      [-5.25, 0.04, 0, 0.843, 0.801],
      [-4.2, 0, 0, 0.918, 0.926],
      [2.43, 0, 0, 0.918, 0.926],
      [3, 0, 0, 0.918, 0.966],
      [3.79, 0, 0, 0.918, 1.192, 0.926],
      [4.59, 0, 0, 0.918, 1.342, 0.926],
      [5.22, 0, 0, 0.918, 1.374, 0.926],
      [6.87, 0, 0, 0.916, 1.372, 0.926],
      [7.52, 0, 0, 0.893, 1.348, 0.897],
      [7.91, 0, 0, 0.866, 1.247, 0.859],
      [8.33, 0, 0, 0.812, 0.968, 0.819],
      [8.66, 0, 0, 0.751, 0.592, 0.732],
      [9.17, -0.028, 0, 0.642, 0.499, 0.581],
      [9.55, -0.047, 0, 0.451, 0.384, 0.443],
      [9.8, -0.045, 0, 0.271, 0.244, 0.264],
      [9.91, -0.047, 0, 0.01, 0.012],
    ],
    silver,
    1,
  )
  k.ball(-0.68, -0.52, 0, 5, 1.02, 2.47, '#929b9a', 2)
  loft(
    k,
    [
      [0.55, -7.73, 0, 1.76, 0.153],
      [0.96, -7.91, 0, 1.48, 0.148],
      [1.37, -8.19, 0, 1.22, 0.12],
      [3.99, -9.67, 0, 0.529, 0.045],
      [4.11, -9.68, 0, 0.506, 0.037],
      [4.15, -9.69, 0, 0.499, 0.003],
    ],
    jade,
    3,
    'fin',
  )
  for (const s of [-1, 1]) {
    loft(
      k,
      [
        [0.49, -0.51, -0.318, 2.945, 0.427],
        [1.36, -0.684, -0.326, 2.644, 0.331],
        [3.13, -1.202, -0.266, 1.918, 0.196],
        [5.57, -2.254, -0.055, 1.24, 0.124],
        [8.28, -3.765, 0.252, 0.577, 0.065],
        [8.59, -3.999, 0.305, 0.467, 0.052],
        [8.69, -4.048, 0.329, 0.395, 0.005],
      ],
      '#939e9f',
      2,
      'wing',
      s,
    )
    loft(
      k,
      [
        [0.07, -7.56, 0.351, 1.34, 0.146],
        [1.54, -8.122, 0.483, 1.033, 0.115],
        [3.63, -9.438, 0.81, 0.425, 0.051],
        [3.83, -9.546, 0.86, 0.321, 0.006],
      ],
      silver,
      2,
      'wing',
      s,
    )
    // Exposed flap tracks, trailing flaps, slat seams and landing gear.
    for (const a of [2.21, 3.46, 4.6, 5.84, 7.18]) {
      const x = -3.11 - Math.max(0, a - 3) * 0.206,
        y = -0.5 + 0.091 * (a - 2.2)
      k.ball(x + 0.36, y, s * a, 1.68, 0.193, 0.159, '#a7aead', 2)
      k.box(x + 0.12, y + 0.04, s * a, 0.826, 0.11, 0.09, steel)
    }
    for (const [a, b, x, dx, y, dy] of [
      [1.2, 3.2, -3.27, 0.17, -0.39, 0.06],
      [3.2, 5.6, -3.1, -0.46, -0.33, 0.21],
      [5.6, 7.66, -3.56, -0.63, -0.12, 0.26],
    ]) {
      k.box(
        x + dx / 2,
        y + dy / 2,
        (s * (a + b)) / 2,
        0.56,
        0.087,
        b - a,
        '#798285',
        2,
        (-s * dy) / (b - a),
        (s * dx) / (b - a),
        0.195,
      )
      k.rod([x - 0.24, y - 0.08, s * a], [x + dx - 0.24, y + dy - 0.08, s * b], 0.052, edge)
    }
    nacelle(k, 0.932, -0.854, s * 3.22)
    nacelle(k, -0.976, -0.627, s * 5.993)
    gear(k, -1.42, -1.486, s * 0.474, false)
    gear(k, -0.72, -1.422, s * 1.39, false)
    k.ball(-4.032, 0.32, 8.67 * s, 0.235, 0.135, 0.137, s < 0 ? '#ff301e' : '#43ffc2', 4)
    k.ball(1.84, -0.427, 1.61 * s, 0.227, 0.133, 0.189, '#fff2d4', 5)
    k.rod([-7.33, 1.28, s * 0.129], [-9.729, 3.45, s * 0.065], 0.119, brass)
    k.rod([-7.49, 1.59, s * 0.129], [-9.03, 3.32, s * 0.066], 0.054, edge)
  }
  gear(k, 6.8, -1.48, 0, true)
  k.ball(0.86, -1.027, 0, 0.18, 0.118, 0.18, '#ff2515', 6)
  k.ball(2.38, 0.936, 0, 0.122, 0.107, 0.132, '#ff2515', 6)
  k.ball(-9.925, 0.51, 0, 0.106, 0.12, 0.12, edge, 5)
  const mesh = new T.Mesh(
    k.geometry(),
    new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      vertexColors: true,
      vertexShader: `
    attribute float surface;
    varying vec3 albedo,p,n,eye;
    varying float finish;
    void main(){
      albedo=color;p=position;finish=surface;
      n=mat3(modelMatrix)*normal;
      vec4 w=modelMatrix*vec4(position,1.);
      eye=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):cameraPosition-w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
      fragmentShader: `
    uniform float day,pulse,visibility;
    varying vec3 albedo,p,n,eye;
    varying float finish;
    float notch(float d,float b){float w=clamp(fwidth(d),.0002,.063);return 1.-smoothstep(b-w,b+w,abs(d));}
    void main(){
      vec3 c=albedo; float emit=0.;
      if(abs(finish-1.)<.1){
        float x=p.x,y=p.y,z=abs(p.z);
        // Printed cheatline, rounded portholes, doors and cockpit glazing.
        float band=notch(y-.161,.154);
        c=mix(c,vec3(.016,.066,.072),band);
        c=mix(c,vec3(.44,.315,.129),notch(y+.046,.016));
        float q=x+.122;
        float u=mod(q,.223)-.1115;
        float doors=abs(mod(q+.112,3.345)-1.6725);
        if(x>-6.28 && x<8.32){
          float lower=notch(length(vec2(u,(y-.175)*.728)),.050);
          lower*=smoothstep(.125,.175,doors);
          float upper=notch(length(vec2(u,(y-.876)*.737)),.048)*step(4.47,x)*step(x,7.46);
          float glass=max(lower,upper);
          c=mix(c,vec3(.006,.012,.017),glass);
          emit=glass*step(.48,fract(sin(floor(q/.223)*36.38)*936.24));
          float jamb=max(doors-.124,abs(y-.132)-.242);
          c=mix(c,vec3(.06,.068,.067),notch(jamb,.012));
        }
        if(x>7.64 && x<8.63){
          float mask=notch(y-(.91-.17*z),.122)*smoothstep(7.64,7.73,x);
          mask*=smoothstep(.011,.027,abs(z))*smoothstep(.008,.021,abs(z-.305))*smoothstep(.009,.032,abs(x-8.048));
          c=mix(c,vec3(.006,.018,.024),mask);
        }
        c*=1.-.138*notch(mod(x,1.115)-.5575,.007);
        if(x>9.18)c*=.825;
      }
      if(abs(finish-2.)<.1) {
        c*=1.-.18*notch(mod(p.z+.06,1.45)-.725,.012);
        c*=1.-.15*notch(mod(p.x+p.z*sign(p.z)*.47,.92)-.46,.008);
      }
      vec3 N=normalize(n),V=normalize(eye);
      if(dot(N,V)<0.) N=-N;
      vec3 r=reflect(-V,N),L=normalize(vec3(-.36,.74,.58));
      float gloss=pow(max(dot(r,L),0.),26.);
      float fres=pow(1.-max(dot(N,V),0.),3.);
      float diffuse=.36+.30*N.y+.66*max(dot(N,L),0.);
      vec3 light=vec3(.69,.839,.923)*diffuse+vec3(.46,.37,.278)*max(dot(N,normalize(vec3(.63,-.7,-.47))),0.);
      light+=vec3(.145,.21,.21)*smoothstep(-.98,-.36,r.y);
      vec3 col=c*light*(.54+day*.77)+vec3(.64,.82,.92)*(gloss*.63+fres*.148);
      col+=vec3(.91,.68,.409)*emit;
      col+=pulse*vec3(.52,.019,.006)*max(-N.y,.0)*exp(-1.37*length(p-vec3(.86,-1.,0.)));
      if(finish>3.5)col=c*(finish>5.5?(.26+9.*pulse):finish>4.5?7.8:4.8);
      float dith=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      if(dith>visibility)discard;
      gl_FragColor=vec4(col,1.);
    }`,
    }),
  )
  mesh.name = '747 · 四发客机'
  return mesh
}
