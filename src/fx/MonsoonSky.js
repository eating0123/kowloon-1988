import * as T from 'three'
import { random } from '../city/plan.js'

// Directional stratus at infinity. The cloud field stays put during a pan.
// Stored tileable lattice noise lets the GPU filter the very fine octaves.
export function monsoonSky(uniforms) {
  const r = random(131988)
  const data = new Uint8Array(256 * 256)
  for (let i = 0; i < data.length; i++) data[i] = r() * 256
  const tex = new T.DataTexture(data, 256, 256, T.RedFormat)
  tex.minFilter = tex.magFilter = T.LinearFilter
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.needsUpdate = true
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      uniforms: { ...uniforms, coverage: { value: 1 }, cloud: { value: tex } },
      vertexShader: `
      varying vec3 dir;
      void main(){
        dir=vec3(position.x/projectionMatrix[0].x,position.y/projectionMatrix[1].y,-1.)*mat3(viewMatrix);
        gl_Position=vec4(position.xy,.999999,1.);
      }`,
      fragmentShader: `
      uniform float day,seconds,coverage;
      uniform sampler2D cloud;
      varying vec3 dir;
      float sky(vec2 p) {
        float f=.0;
        mat2 turn=mat2(.78,.63,-.63,.78);
        float a=.54;
        for(int i=0;i<6;i++){
          f+=a*texture2D(cloud,p/256.).r;
          p=turn*p*2.07+8.52;
          a*=.49;
        }
        return f;
      }
      void main(){
        vec3 d=normalize(dir);
        vec2 p=vec2(d.x,d.z)*vec2(2.5,4.3)/(max(.0,d.y)+.18)+vec2(.009*seconds,31.);
        float n=sky(p+sky(.49*p)*1.35);
        float f=smoothstep(-.06,.75,d.y);
        float light=pow(max(dot(d,normalize(vec3(-.4,.32,-.86))),0.),5.);
        vec3 low=mix(vec3(.157,.167,.143),vec3(.798,.855,.836),day);
        vec3 high=mix(vec3(.012,.034,.049),vec3(.242,.366,.426),day);
        vec3 rgb=mix(low,high,f);
        rgb+=mix(vec3(.061,.1,.105),vec3(.331,.357,.35),day)*light;
        rgb*=.49+1.29*n*n+.27*n;
        // Suppress the underside of the planar cloud projection. Distant
        // sea haze merges continuously into the blue-black horizon.
        vec3 fog=mix(vec3(.019,.043,.048), vec3(.51,.59,.61),day);
        vec3 horizon=fog*mix(.26,1.27,smoothstep(-.41,.08,d.y));
        rgb=mix(horizon,rgb,smoothstep(-.025,.28,d.y));
        gl_FragColor=vec4(rgb,1.)*coverage;
      }`,
    }),
  )
  sky.frustumCulled = false
  sky.name = '啟德 · 層雲'
  sky.renderOrder = -100
  return sky
}
