import * as T from 'three'

// Two static shop runs share a small, filtered volume. R encodes nearby
// occluders and G the larger shadows under shelves, awnings and furniture.
// A lane runs from z=5 to z=22 in this space, regardless of its world axis.
const density = 16,
  width = 112,
  height = 72,
  length = 272,
  stride = width * height
const cells = stride * length * 2

// Sliding box filter. Each line has replicated edges to keep the ends of
// the two streets independent.
function blur(src, tmp, radius) {
  const n = 2 * radius + 1
  const line = (offset, step, count, a, b) => {
    let sum = 0
    for (let k = -radius; k <= radius; k++) sum += a[offset + Math.max(0, k) * step]
    for (let i = 0; i < count; i++) {
      b[offset + i * step] = Math.round(sum / n)
      sum +=
        a[offset + Math.min(i + radius + 1, count - 1) * step] -
        a[offset + Math.max(0, i - radius) * step]
    }
  }
  for (let i = 0; i < cells; i += width) line(i, 1, width, src, tmp)
  for (let i = 0; i < cells; i += stride)
    for (let x = 0; x < width; x++) line(i + x, width, height, tmp, src)
  for (let arm = 0; arm < 2; arm++)
    for (let i = 0; i < stride; i++) line(arm * length * stride + i, stride, length, src, tmp)
}

export function bakeStreetField(batches) {
  const solid = new Uint8Array(cells),
    scratch = new Uint8Array(cells)
  const m = new T.Matrix4(),
    inv = new T.Matrix4(),
    rotate = new T.Matrix4().makeRotationY(-Math.PI / 2)
  const bounds = new T.Box3(),
    scale = new T.Vector3()
  for (const { geo, finish, rows } of batches.values()) {
    if (!['opaque', 'sheet', 'shutter'].includes(finish) || geo.type === 'TorusGeometry') continue
    for (const row of rows) {
      m.copy(row.mat)
      const east = m.elements[12] > 4.5
      if (east) m.premultiply(rotate)
      scale.setFromMatrixScale(m)
      if (Math.min(scale.x, scale.y) < 0.027) continue
      bounds.copy(geo.boundingBox).applyMatrix4(m)
      const { min, max } = bounds
      const ix = Math.max(0, Math.floor((min.x + 3.5) * density)),
        mx = Math.min(width, Math.ceil((max.x + 3.5) * density))
      const iy = Math.max(0, Math.floor(min.y * density)),
        my = Math.min(height, Math.ceil(max.y * density))
      const iz = Math.max(0, Math.floor((min.z - 5) * density)),
        mz = Math.min(length, Math.ceil((max.z - 5) * density))
      const e = inv.copy(m).invert().elements
      const limitZ = geo.type === 'PlaneGeometry' ? 0.038 : 0.51
      const round = geo.type === 'CylinderGeometry' || geo.type === 'SphereGeometry'
      for (let z = iz; z < mz; z++)
        for (let y = iy; y < my; y++)
          for (let x = ix; x < mx; x++) {
            const a = (x + 0.5) / density - 3.5,
              b = (y + 0.5) / density,
              c = (z + 0.5) / density + 5
            const u = e[0] * a + e[4] * b + e[8] * c + e[12],
              v = e[1] * a + e[5] * b + e[9] * c + e[13],
              w = e[2] * a + e[6] * b + e[10] * c + e[14]
            if (
              Math.abs(u) > 0.51 ||
              Math.abs(v) > 0.51 ||
              Math.abs(w) > limitZ ||
              (round && u * u + w * w > 0.25)
            )
              continue
            solid[x + width * y + stride * (z + (east ? length : 0))] = 255
          }
    }
  }
  const rg = new Uint8Array(cells * 2)
  blur(solid, scratch, 1)
  for (let i = 0; i < cells; i++) rg[2 * i] = scratch[i]
  blur(scratch, solid, 3)
  for (let i = 0; i < cells; i++) rg[2 * i + 1] = solid[i]
  const t = new T.Data3DTexture(rg, width, height, 2 * length)
  t.format = T.RGFormat
  t.minFilter = t.magFilter = T.LinearFilter
  t.needsUpdate = true
  return t
}

// Local coordinates for the two gaps in each canopy. The shafts and their
// footprints use the same oblique projection as the perforated roof.
export const roofGaps = [9.14, 16.14]
export const lightFieldGLSL = `
  uniform highp sampler3D streetField;
  vec3 toStreet(vec3 p, float east){return mix(p,vec3(-p.z,p.y,p.x),east);}
  vec3 fieldUVW(vec3 p,float east){
    return vec3(p.x/7.+.5,p.y/4.5,clamp((p.z-5.)/34.,.001,.499)+east*.5);
  }
  float contact(vec3 p,vec3 n,float east){
    float nearOcclusion=texture(streetField,fieldUVW(p+n*.067,east)).r;
    float farOcclusion=texture(streetField,fieldUVW(p+n*.17,east)).g;
    return clamp(1.13-nearOcclusion*1.19-farOcclusion*.95,.15,1.);
  }
  float castLight(vec3 p,vec3 n,vec3 l,float east){
    vec3 a=fieldUVW(p+n*.058,east);
    vec3 d=l/vec3(7.,4.5,34.);
    float t=texture(streetField,a+d*.11).r;
    t+=texture(streetField,a+d*.25).r;
    t+=texture(streetField,a+d*.42).g;
    t+=texture(streetField,a+d*.68).g;
    return exp(-t*1.91);
  }
  vec2 skylightUV(vec3 p){
    return vec2(p.x+(p.y-4.16)*.61+.72,p.z+(p.y-4.16)*.28);
  }
  float skyFootprint(vec3 p) {
    vec2 u=skylightUV(p);
    float z=min(abs(u.y-${roofGaps[0]}),abs(u.y-${roofGaps[1]}));
    float penumbra=.027+.033*max(0.,4.16-p.y);
    float between=1.-smoothstep(.46-penumbra,.46+penumbra,abs(u.x));
    float grate=smoothstep(.018,.04+penumbra*.43,abs(fract(u.y*3.8)-.5)*.263);
    return between*(1.-smoothstep(.71-penumbra,.71+penumbra,z))*(.15+.85*grate);
  }
  // Integrate the lit interval of a view ray through the dusty aperture.
  // Slats are perpendicular to the street, the floor and vapour agree
  // even when looking sideways or walking underneath a skylight.
  float shaft(vec3 eye, vec3 end, float opening){
    vec2 a=skylightUV(eye)-vec2(.0,opening);
    vec2 ray=skylightUV(end)-vec2(.0,opening)-a;
    vec2 h=vec2(.54,.74);
    vec2 inv=1./(mix(vec2(-1.),vec2(1.),step(vec2(0.),ray))*max(abs(ray),.0001));
    vec2 t0=(-h-a)*inv,t1=(h-a)*inv;
    vec2 lo=min(t0,t1),hi=max(t0,t1);
    float start=max(0.,max(lo.x,lo.y)),stop=min(1.,min(hi.x,hi.y));
    float depth=max(0.,stop-start)*distance(eye,end);
    if(depth<=0.)return 0.;
    vec3 pos=mix(eye,end,(start+stop)*.5);
    float edge=abs(skylightUV(pos).x);
    float slats=.76+.17*cos(edge*29.+pos.z*.6)+.067*cos(edge*57.);
    return min(depth,2.55)*slats*(1.-smoothstep(.27,.54,edge))*smoothstep(-.6,3.9,pos.y);
  }
  vec3 scatteredLight(vec3 eye, vec3 p, float day){
    return mix(vec3(.047,.091,.089),vec3(.49,.385,.222),day)*
      (shaft(eye,p,${roofGaps[0]})*.73+shaft(eye,p,${roofGaps[1]}));
  }
`
