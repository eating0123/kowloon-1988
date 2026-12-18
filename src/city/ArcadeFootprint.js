import * as T from 'three'
import { random } from './plan.js'

export const market = {
  start: 5.41,
  end: 21.97,
  face: 1.55,
  depth: 1.8,
  height: 2.9,
  eye: 1.55,
}

// Order runs from the street entrance to the courtyard. Retain a readable
// entrance on both routes and shuffle the other bays within their side.
export function planShops(seed = 1988) {
  const r = random(seed),
    shops = []
  const rows = ['ABFDC', 'BCEAF', 'EDAFC', 'FBDAB']
  for (let i = 0; i < 4; i++) {
    const arm = i >> 1,
      side = i % 2 ? 1 : -1,
      row = rows[i].split('')
    if (arm) {
      for (let j = 4; j > 1; j--) {
        const k = 1 + Math.floor(r() * j)
        ;[row[j], row[k]] = [row[k], row[j]]
      }
    }
    let last = market.end
    for (let j = 0; j < 5; j++) {
      const next =
        market.end - ((market.end - market.start) * (j + 1)) / 5 + (j === 4 ? 0 : (r() - 0.5) * 0.42)
      const mid = (last + next) / 2,
        cross = market.face * side
      const kind = row[j]
      const open = kind !== 'F' && !(i === 2 && kind === 'C') && !(i === 3 && kind === 'D')
      shops.push({
        arm,
        side,
        kind,
        open,
        width: last - next,
        mid,
        x: arm ? mid : cross,
        z: arm ? -cross : mid,
        yaw: ((arm - side) * Math.PI) / 2,
        seed: Math.floor(1e8 * r()),
      })
      last = next
    }
  }
  return shops
}

// The old floors and the section caps must make exactly the same opening.
// The stepped upper recess leaves space for a separate overhead services run.
export const arcadeGLSL = `
  bool insideArcade(vec3 pt) {
    float w=pt.y<3.197 ? 3.45 : 1.55;
    return pt.y<4.26 && ((abs(pt.x)<w && pt.z>4.88 && pt.z<22.57)
      || (abs(pt.z)<w && pt.x>4.88 && pt.x<22.57));
  }
`

export function reserveArcade(city, slicer) {
  const done = new Set()
  function recess(m) {
    if (!m || done.has(m) || m.isShaderMaterial) return
    done.add(m)
    const before = m.onBeforeCompile,
      key = m.customProgramCacheKey()
    m.customProgramCacheKey = () => key + '-arcade'
    m.onBeforeCompile = function (shader, ...args) {
      before.call(this, shader, ...args)
      shader.vertexShader =
        'varying vec3 arcadeWorld;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        #include <project_vertex>
        vec4 arcPos=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          arcPos=instanceMatrix*arcPos;
        #endif
        arcadeWorld=(modelMatrix*arcPos).xyz;`,
        )
      shader.fragmentShader =
        arcadeGLSL +
        'varying vec3 arcadeWorld;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `
        #include <clipping_planes_fragment>
        if(insideArcade(arcadeWorld)) discard;`,
        )
    }
  }
  const depth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    clippingPlanes: slicer.planes,
    clipShadows: true,
  })
  recess(depth)
  city.traverse((o) => {
    if (!o.material) return
    if (Array.isArray(o.material)) o.material.forEach(recess)
    else recess(o.material)
    if (o.castShadow) {
      o.customDepthMaterial ??= depth
      recess(o.customDepthMaterial)
    }
  })
}
