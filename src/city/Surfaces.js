import * as T from 'three'
import { canvasMap } from '../core/Batch.js'
import { random, PALETTE as P } from './plan.js'

export function surface(seed = 321) {
  const r = random(seed)
  const tex = canvasMap(512, 512, (c, w, h) => {
    const data = c.createImageData(w, h)
    for (let i = 0; i < w * h; i++) {
      let a = 186 + r() * 63
      data.data.set([a, a, a, 255], 4 * i)
    }
    c.putImageData(data, 0, 0)
    for (let i = 0; i < 740; i++) {
      c.fillStyle = 'rgba(28,33,30,' + r() * 0.155 + ')'
      c.fillRect(r() * 512, r() * 512, 1 + r() ** 3 * 41, r() ** 3 * 165)
    }
    c.strokeStyle = '#25292165'
    c.lineWidth = 2
    c.strokeRect(0, 0, w, h)
  })
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  return new T.MeshLambertMaterial({ map: tex })
}
export const rectFor = (id, cols = 8, rows = 16) => {
  const i = id % cols,
    j = Math.floor(id / cols)
  return [(i + 0.007) / cols, 1 - (j + 0.994) / rows, (i + 0.993) / cols, 1 - (j + 0.006) / rows]
}

function ellipseLight(c, x, y, size, hex, power) {
  const g = c.createRadialGradient(x, y, 0, x, y, size)
  g.addColorStop(0, hex + power)
  g.addColorStop(1, hex + '00')
  c.fillStyle = g
  c.fillRect(x - size, y - size, size * 2, size * 2)
}
function room(c, r, id) {
  const lit = id % 8,
    on = lit > 2,
    green = lit === 3 || lit === 4
  const lamp = green ? P.jade : P.tungsten
  const edge = green ? '#93afa1' : '#dbb886'
  const wall = on ? (green ? '#38574e' : '#754d33') : '#263237'
  const fill = (x, y, w, h, col) => {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  const choose = (a) => a[Math.floor(r() * a.length)]
  fill(0, 0, 256, 128, wall)
  if (on) ellipseLight(c, 114, 29, 140, lamp, '94')
  fill(0, 0, 256, 12, '#151d1db3')
  fill(0, 90, 256, 38, '#12191b72')
  const offset = r() * 13
  if (id % 3 === 1) {
    // Family workshop: pigeonholes and long workbench.
    fill(7, 20, 110, 80, '#191e1ef0')
    for (let j = 0; j < 5; j++) {
      for (let k = 0; k < 8; k++)
        fill(
          10 + k * 13,
          22 + j * 15 + r() * 4,
          6 + r() * 7,
          7 + r() * 5,
          choose([edge, '#685646', '#444e4b', '#856a4f', '#293231']),
        )
      fill(7, 34 + j * 15, 110, 2, '#967860')
    }
    fill(62, 78, 164, 9, '#b39870')
    fill(66, 87, 144, 27, '#302d27')
    for (let j = 0; j < 6; j++) fill(73 + 23 * j, 92, 16, 17, '#584a37')
  } else if (id % 3 === 2) {
    fill(17, 19, 58, 89, '#332e27')
    fill(22, 23, 48, 38, '#5c6256')
    for (let j = 0; j < 5; j++) fill(23 + j * 9, 23, 2, 38, '#302d28')
    fill(80, 86, 117, 20, '#201d18')
    fill(80, 74, 117, 12, edge)
    fill(88, 70, 40, 8, '#c6b698')
    fill(118, 73, 68, 24, '#3e544f')
    fill(196, 27, 38, 85, '#433429')
    fill(199, 30, 31, 39, '#261f1a')
    fill(204, 40, 17, 17, '#a29478')
  } else {
    fill(15, 24, 77, 50, '#202826')
    fill(19, 28, 69, 41, green ? '#495c58' : '#635444')
    for (let j = 0; j < 5; j++) fill(22 + j * 14, 28, 2, 41, '#1c2221')
    fill(13, 75, 78, 36, '#43372a')
    fill(117, 68, 78, 6, '#b79874')
    for (let j = 0; j < 2; j++) fill(120 + j * 65, 74, 5, 36, '#241e19')
    fill(130, 55, 19, 12, '#635349')
    fill(151, 61, 11, 7, '#aaa48b')
    fill(203, 27, 30, 80, '#5c5142')
  }
  if (on) {
    fill(104 + offset, 8, 2, 9, '#29231c')
    fill(79 + offset, 17, 56, 4, green ? '#dcfff0' : '#ffebc0')
    ellipseLight(c, 104 + offset, 21, 65, lamp, '43')
  }
  if (!on) fill(0, 0, 256, 128, '#09101389')
  const v = c.createLinearGradient(0, 0, 256, 0)
  v.addColorStop(0, '#050d10aa')
  v.addColorStop(0.45, '#050d1000')
  v.addColorStop(1, '#050d10ad')
  c.fillStyle = v
  c.fillRect(0, 0, 256, 128)
  fill(0, 115, 256, 13, '#10161973')
}
export function atlas() {
  const r = random(45229)
  const tex = canvasMap(2048, 2048, (c) => {
    for (let j = 0; j < 128; j++) {
      c.save()
      c.translate((j % 8) * 256, Math.floor(j / 8) * 128)
      c.beginPath()
      c.rect(0, 0, 256, 128)
      c.clip()
      room(c, r, j)
      c.restore()
    }
    const image = c.getImageData(0, 0, 2048, 2048),
      d = image.data
    for (let i = 0; i < d.length; i += 4) {
      const n = (r() - 0.5) * 15
      d[i] += n
      d[i + 1] += n
      d[i + 2] += n
    }
    c.putImageData(image, 0, 0)
  })
  const mat = new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, toneMapped: false })
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 stained=outgoingLight;
      float lights=smoothstep(.078,.38,max(stained.r,stained.g));
      outgoingLight=stained*mix(vec3(.88,.99,1.04),vec3(1.73,1.65,1.59),lights);
      #include <opaque_fragment>
    `,
    )
  }
  return mat
}
