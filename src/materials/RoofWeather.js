import * as T from 'three'
import { canvasMap } from '../core/Batch.js'

// Bake the overhangs on the roof plane, in world metres. The contact field
// darkens recesses under tanks and corrugated sheds even at low sun angles.
export function rainOnRoofs(generator, exterior) {
  const shadow = canvasMap(1536, 1536, (ctx, w) => {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, w)
    ctx.scale(w / 46, w / 46)
    ctx.translate(23, 23)
    const matrix = new T.Matrix4()
    for (const { mesh, type } of exterior.parts.batches) {
      if (!['box', 'tank', 'pipe', 'shirt', 'towel', 'trousers'].includes(type)) continue
      for (let i = 0; i < mesh.userData.instanceTotal; i++) {
        mesh.getMatrixAt(i, matrix)
        const a = matrix.elements,
          x = a[12],
          z = a[14],
          y = a[13]
        if (y < 8.8) continue
        const block = generator.plan.buildings.find(
          (b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1,
        )
        if (!block || y < block.h + 0.04) continue
        const size = Math.abs(a[0]),
          depth = Math.abs(a[10]),
          high = Math.abs(a[5])
        const tank = type === 'tank' && high > 0.4,
          hut = type === 'box' && high > 0.58 && size > 0.85
        const pole = type === 'pipe' && high > 1.15,
          laundry = ['shirt', 'towel', 'trousers'].includes(type)
        if (!tank && !hut && !pole && !laundry) continue
        const d = y - block.h + high * 0.36
        ctx.save()
        ctx.beginPath()
        ctx.rect(block.x0, block.z0, block.w, block.d)
        ctx.clip()
        ctx.translate(x, z)
        if (!laundry) {
          ctx.save()
          ctx.scale(pole ? 0.114 : size * 0.83, pole ? 0.114 : depth * 0.86)
          const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
          grad.addColorStop(0, '#000e')
          grad.addColorStop(0.44, '#000a')
          grad.addColorStop(1, '#0000')
          ctx.fillStyle = grad
          ctx.fillRect(-1, -1, 2, 2)
          ctx.restore()
        }
        ctx.fillStyle = laundry ? '#0001' : '#0002'
        for (let k = 0; k < 6; k++) {
          ctx.translate(d * 0.085, -d * 0.091)
          if (tank) {
            ctx.beginPath()
            ctx.arc(0, 0, size * 0.5, 0, 2 * Math.PI)
            ctx.fill()
          } else ctx.fillRect(-size * 0.52, -depth * 0.52, size * 1.04, depth * 1.04)
        }
        ctx.restore()
      }
    }
  })
  shadow.colorSpace = T.NoColorSpace
  const material = generator.roof
  material.customProgramCacheKey = () => 'wet-tar'
  material.onBeforeCompile = (s) => {
    s.uniforms.fixedShadow = { value: shadow }
    s.vertexShader =
      'varying vec3 terrace;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      terrace=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
    `,
      )
    s.fragmentShader =
      'varying vec3 terrace;uniform sampler2D fixedShadow;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 p=terrace.xz;
      float ao=texture2D(fixedShadow,vec2(.5)+p*vec2(1.,-1.)/46.).r;
      float puddleField=sin(p.x*4.7+p.y*1.1+sin(p.y*7.))*.11+sin(p.y*3.1+cos(p.x*2.))*.18;
      float gravel=texture2D(map,p*.38).r;
      float wet=smoothstep(.26,.57,puddleField+gravel*.54);
      float edge=1.-smoothstep(.0,.067,min(min(fract(p*.74).x,fract(p*.74).y),min(1.-fract(p*.74).x,1.-fract(p*.74).y)));
      float rim=pow(1.-abs(normal.z),2.);
      outgoingLight=(outgoingLight*(.78-.19*wet-.21*edge+.11*gravel)+vec3(.102,.156,.169)*wet*rim)*ao;
      #include <opaque_fragment>
    `,
      )
  }
}
