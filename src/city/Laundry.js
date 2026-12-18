import * as T from 'three'
import { ModelKit } from '../core/ModelKit.js'

const pi = Math.PI,
  { sin, cos } = Math
// Origin at the wire. Tailored front/back surfaces keep the neck, cuffs,
// hems and the gap between the two legs open when seen from below.
export function sewing(kind, detail = 1) {
  const k = new ModelKit(),
    high = detail === 2,
    fine = detail > 0
  function grid(nx, ny, point, tag = 0, shade = 1) {
    const positions = [],
      uv = [],
      index = []
    for (let i = 0; i <= ny; i++)
      for (let j = 0; j <= nx; j++) {
        const u = j / nx,
          v = i / ny
        positions.push(...point(u, v))
        uv.push(u, v)
        const b = i * (nx + 1) + j
        if (i && j) index.push(b - nx - 2, b - 1, b, b - nx - 2, b, b - nx - 1)
      }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(index)
    g.computeVertexNormals()
    k.transform.position.setScalar(0)
    k.transform.scale.setScalar(1)
    k.transform.rotation.set(0, 0, 0)
    k.put(g, new T.Color().setScalar(shade), tag)
    g.dispose()
  }
  const outer = high ? 26 : fine ? 10 : 4,
    rows = high ? 19 : fine ? 7 : 2
  const roll = (x, t) => {
    const f = x * (1.15 - 0.21 * t) + 0.026 * sin(7 * t + x * 5)
    return (
      0.028 * sin(f * 29 + 1.5 * t) + 0.012 * cos(49 * f - 1.7 * t) + 0.036 * sin(11 * x + 2 * t)
    )
  }
  function peg(x) {
    for (const z of [-1, 1]) {
      k.box(x, -0.009, z * 0.027, 0.033, 0.102, 0.023, 0xd3a773, 7, -z * 0.12, 0, 0.065)
      k.box(x, -0.026, z * 0.035, 0.035, 0.01, 0.024, 0x615442, 7)
    }
    k.tube(x, -0.015, 0, 0.028, 0.045, 0.028, 0x716759, 7, 0, 0, pi / 2)
  }
  if (kind === 'shirt') {
    // A flat pattern with matching sample points on the side and sleeve.
    // Front and back meet exactly at the shoulders, armpits and side seams.
    const nx = high ? 32 : fine ? 12 : 6,
      ny = high ? 28 : fine ? 8 : 4
    const { abs, sqrt, exp } = Math,
      mix = T.MathUtils.lerp
    const scoop = (x) => sqrt(Math.max(0, 1 - (x / 0.124) ** 2))
    const taper = (x) => Math.max(0, 1 - x * x)
    function body(u, t, s) {
      const a = u * 2 - 1,
        q = abs(a)
      const edge = 0.314 + 0.009 * cos(4 * t) - 0.022 * Math.sin(pi * t) + 0.007 * sin(12 * t)
      const x = a * edge + 0.007 * sin(t * 5.3) + 0.003 * t * cos(a * 5)
      const neckline = scoop(a * (0.124 / 0.375))
      const seam = 0.112 + 0.077 * Math.max(0, (q - 0.375) / 0.625)
      const y = mix(
        seam + (s > 0 ? 0.096 : 0.021) * neckline,
        0.98 + 0.007 * sin(7 * a + 0.8) + 0.009 * cos(13 * a - 0.41) + 0.004 * a,
        t,
      )
      const side = t < 0.25 ? sin(pi * t * 4) : 0
      const fullness =
        mix(0.054 * neckline, 0.059 * Math.pow(taper(a), 0.42), Math.min(1, t * 5)) +
        0.044 * side * q ** 5
      // Narrow tension folds near the armholes open out towards the hem.
      const r = a + 0.053 * sin(t * 4 + a * 2) + 0.036 * t
      const fold =
        0.008 * sin(7 * r + 0.24) +
        0.0055 * sin(16 * r + 1.6 * t) +
        0.0035 * cos(23 * r - 2 * t) +
        0.014 * exp(-(((r + 0.61 - 0.18 * t) / 0.115) ** 2)) -
        0.013 * exp(-(((r - 0.31 + 0.09 * t) / 0.11) ** 2))
      const fall = Math.min(1, t * 4)
      const crease = 0.009 * exp(-((t - 0.25) ** 2) * 38) * sin(t * 71 - q * 9) * q
      const z =
        s * (fullness + 0.006 * fall * taper(a)) +
        fall * (fold + crease + 0.01 * sin(4 * t + 2 * a))
      return [x, -y, z]
    }
    for (const s of [-1, 1]) {
      grid(nx, ny, (u, t) => body(u, t, s), 1, s > 0 ? 1 : 0.84)
      if (high) {
        // A bound, ribbed neckline, a second row of topstitching and a
        // shallow facing. All use the actual curved pattern coordinates.
        grid(
          12,
          5,
          (u, v) => {
            const a = 2 * u - 1
            const d = sqrt(Math.max(0, 1 - a * a))
            const p = body(0.5 + a * 0.1875, 0, s)
            p[0] += 0.016 * a * v
            p[1] -= d * 0.02 * v + 0.009 * v
            p[2] += s * (0.002 + 0.003 * sin(pi * v) + 0.006 * v * (1 - d))
            return p
          },
          6,
          0.75,
        )
        grid(
          nx,
          2,
          (u, v) => {
            const p = body(u, 0.968 + 0.032 * v, s)
            p[2] += 0.002 * s * sin(pi * v)
            return p
          },
          5,
          0.88,
        )
      }
      for (const dir of [-1, 1]) {
        // The sleeve starts on the exact armhole curve. Its two edges
        // converge to a seam, with a separate, open cuff.
        const sleeve = (u, v) => {
          const root = body((dir + 1) / 2, v * 0.25, s)
          const x = dir * (0.536 - 0.145 * v + 0.004 * sin(7 * v)) + 0.003
          const y = -0.365 - 0.132 * v - 0.004 * sin(5 * v)
          const z = 0.006 * dir + 0.009 * sin(5 * v) + s * 0.036 * sin(pi * v)
          const t = sin(pi * u)
          return [
            mix(root[0], x, u) + dir * 0.008 * t,
            mix(root[1], y, u) - 0.011 * t,
            mix(root[2], z, u) + (0.009 * sin(9 * v + 1.6 * u) + 0.009 * dir) * t,
          ]
        }
        grid(high ? 10 : fine ? 4 : 2, ny / 4, sleeve, 2, 0.93)
        if (high)
          grid(
            2,
            ny / 4,
            (u, v) => {
              const p = sleeve(0.891 + u * 0.109, v)
              p[2] += 0.002 * s * sin(pi * u)
              return p
            },
            5,
            0.82,
          )
      }
    }
    if (fine) {
      k.wire(
        [
          [0.035, -0.007, 0],
          [0.026, 0.018, 0],
          [0.006, 0.026, 0],
          [-0.021, 0.017, 0],
          [-0.022, -0.005, 0],
          [0, -0.044, 0],
          [0, -0.081, 0],
        ],
        0.006,
        0x6f6861,
        7,
        18,
      )
      k.wire(
        [
          [-0.301, -0.201, 0],
          [-0.28, -0.19, 0],
          [-0.105, -0.125, 0],
          [0, -0.077, 0],
          [0.105, -0.125, 0],
          [0.28, -0.19, 0],
          [0.301, -0.201, 0],
        ],
        0.012,
        0x846344,
        7,
        20,
      )
      if (high) {
        k.box(0, -0.161, -0.039, 0.064, 0.038, 0.004, 0xa7987f, 7)
        for (let i = 0; i < 3; i++)
          k.box(0, -0.153 - i * 0.007, -0.036, 0.043 - i * 0.006, 0.002, 0.001, 0x4b4a3f, 7)
      }
    } else k.box(0, -0.049, 0, 0.009, 0.096, 0.01, 0x655e54, 7)
  } else if (kind === 'trousers') {
    for (const s of [-1, 1]) {
      grid(
        high ? 18 : fine ? 9 : 4,
        high ? 19 : fine ? 6 : 2,
        (u, t) => {
          const a = 2 * pi * u,
            x = cos(a),
            d = sin(a)
          const width = 0.18 - 0.041 * t + 0.013 * cos(11 * t)
          return [
            s * (0.153 + 0.039 * t) + x * width + 0.022 * sin(6 * t),
            -0.018 - t * (0.927 + 0.023 * cos(a * 4) + 0.022 * s),
            (0.061 + 0.021 * sin(3 * a + t) - 0.022 * t) * d +
              roll(0.29 * x + s * 0.41, t) * t +
              0.073 * t * t -
              0.039 * t * s,
          ]
        },
        3,
        0.81,
      )
      if (fine) peg(s * 0.24)
    }
    grid(
      fine ? 13 : 6,
      2,
      (u, v) => [0.343 * cos(u * pi * 2), -0.012 - 0.071 * v, 0.074 * sin(u * pi * 2)],
      5,
      0.68,
    )
  } else {
    grid(
      outer,
      rows,
      (u, v) => {
        const t = v * 2 - 1,
          b = Math.abs(t)
        const x = (u - 0.5) * (0.93 - 0.041 * b) + 0.02 * b * b
        return [
          x,
          -0.013 - b * (t > 0 ? 0.967 : 0.774) + 0.018 * sin(18 * u) * b,
          (0.036 + 0.012 * cos(u * 13)) * Math.tanh(27 * t) + roll(x, b) * b + 0.045 * b * b,
        ]
      },
      4,
      0.89,
    )
    if (fine) for (const s of [-1, 1]) peg(0.332 * s)
  }
  return k.geometry()
}

// The printed pattern and the bending phase are fixed in garment space.
// Tension falls off with distance from the hook, leaving the wet hem free.
export function cotton(clock) {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  m.name = '晾衣 · 棉布与麻布'
  m.onBeforeCompile = (s) => {
    s.uniforms.fabricClock = clock
    s.vertexShader =
      `
      uniform float fabricClock;
      attribute float surface;
      varying vec3 cloth; varying float dye, part;
    ` +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      vec3 transformed=position;
      cloth=position;
      vec3 anchor=instanceMatrix[3].xyz;
      dye=fract(dot(anchor,vec3(47.147,18.273,7.695)));
      part=surface;
      float t=max(.0,-position.y-.18);
      float phase=dye*6.283+dot(anchor,vec3(.56,.72,.33));
      float wind=(.024*sin(fabricClock*1.36+phase-t*2.1)+.007*sin(fabricClock*2.3+position.x*4.+phase))*(anchor.y>9.?1.:.35);
      transformed.z+=t*t*(wind+.026*sin(phase+position.x*4.)+.004*cos(phase+position.x*22.+t*2.));
      transformed.x+=t*t*.014*sin(phase+1.+t*2.);
      if(surface>6.5)vColor.xyz=color;
    `,
      )
    s.fragmentShader =
      `varying vec3 cloth; varying float dye, part;
    float band(float v,float r){
      return 1.-smoothstep(r-.025,r+.025,abs(fract(v)-.5));
    }
` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      if(part<6.5) {
        vec2 p=vec2(cloth.x,-cloth.y);
        float width=length(fwidth(p));
        float lod=1.-smoothstep(.009,.04,width);
        vec3 c=diffuseColor.rgb;
        vec2 weave=p+vec2(.006*sin(p.y*11.+p.x*7.),.005*sin(p.x*21.-p.y*3.))+.05*cloth.z;
        if(part>3.5 && part<4.5){
          float stripe=band(39.*p.y,.204)*step(.83,p.y)+band(19.*p.y,.33)*step(p.y,.132);
          c=mix(c,vec3(.07,.12,.125),.62*stripe*lod);
        }else if(part<2.5 || part>5.5){
          vec3 indigo=vec3(.022,.05,.068);
          float dyeLine=band(weave.y*11.7,.082)+.54*band(weave.y*11.7-.18,.026);
          if(dye<.30)c=mix(c,indigo,.82*lod*dyeLine);
          else if(dye>.3 && dye<.47)c*=vec3(.23,.39,.45);
          else if(dye>.65){
            float rugby=band(weave.y*4.2+.1,.105)+band(weave.y*4.2-.07,.018);
            c=mix(c,indigo,.91*lod*rugby*smoothstep(.27,.28,p.y));
          }
          if(part>5.5) c=mix(c,indigo,.85*step(.32,dye))*(.94+.06*sin(atan(p.y-.114,p.x)*93.));
          c*=.6+.4*smoothstep(.1,.29,p.y);
          if(part<1.5) c*=1.-.29*smoothstep(.265,.33,abs(p.x));
        }else if(part>4.5){
          c*=.94-.18*lod*band(p.x*83.,.19);
        }
        float thread=.5*sin(weave.x*680.)+.5*cos(weave.y*790.);
        float fibre=fract(sin(dot(floor(weave*vec2(437.,566.)),vec2(12.9898,78.233)))*43758.545);
        c*=.98+(.058*thread+.123*(fibre-.5))*(1.-smoothstep(.002,.008,width));
        c*=.985+.022*sin(85.*weave.x+weave.y*6.)+.018*cos(51.*weave.y-weave.x*14.);
        diffuseColor.rgb=c*(1.-.11*smoothstep(.78,.98,p.y));
      }
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      if(part<6.5){
        vec3 N=normalize(normal);
        float rim=pow(1.-abs(N.z),2.);
        outgoingLight=outgoingLight*.72+diffuseColor.rgb*(.19*rim+.055);
      }
      #include <opaque_fragment>
    `,
        )
  }
  return m
}
