import * as T from 'three'
import { Batch, canvasMap, Sheets } from '../core/Batch.js'
import { random } from './plan.js'

export function plinth(scene, plan) {
  const a = new Batch(scene),
    r = random(1889)
  const brass = '#987953',
    metal = new T.MeshStandardMaterial({ metalness: 0.46, roughness: 0.53 })
  const top = canvasMap(2048, 2048, (c, w, h) => {
    c.fillStyle = '#374143'
    c.fillRect(0, 0, w, h)
    for (let k = 0; k < 10000; k++) {
      c.fillStyle = r() > 0.51 ? '#a9a6920c' : '#0c10151a'
      c.fillRect(r() * w, r() * h, 4 + r() * 810, 0.25 + r() * 0.77)
    }
    c.save()
    c.translate(1024, 1024)
    c.scale(2048 / 52, 2048 / 52)
    c.strokeStyle = '#ac936e'
    c.lineWidth = 0.023
    c.strokeRect(-25.37, -25.37, 50.74, 50.74)
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      for (let j = -48; j <= 48; j++) {
        const l = j % 10 === 0 ? 0.31 : j % 2 === 0 ? 0.156 : 0.071
        c.fillStyle = '#998368'
        c.fillRect(j / 2, 24.99, 0.021, l)
      }
      for (let j = -20; j <= 20; j += 10) {
        c.font = '.216px monospace'
        c.textAlign = 'center'
        c.fillStyle = '#ceb48a'
        c.fillText(String(Math.abs(j)).padStart(2, '0'), j, 24.79)
      }
    }
    c.lineWidth = 0.023
    c.strokeStyle = '#787767'
    c.fillStyle = '#212a2b'
    c.fillRect(-22.25, -22.25, 44.5, 44.5)
    for (const b of plan.buildings) {
      c.fillStyle = '#303839'
      c.fillRect(b.x0, b.z0, b.w, b.d)
      c.strokeRect(b.x0, b.z0, b.w, b.d)
      c.strokeStyle = '#696858'
      for (let k = 1; k < 4; k++) {
        const u = b.x0 + (b.w * k) / 4,
          v = b.z0 + (b.d * k) / 4
        c.fillRect(u, b.z0, 0.032, b.d)
        c.beginPath()
        c.moveTo(u, b.z0)
        c.lineTo(u, b.z - 0.34)
        c.moveTo(u, b.z + 0.34)
        c.lineTo(u, b.z1)
        if (k === 2) {
          c.moveTo(b.x0, v)
          c.lineTo(b.x1, v)
        }
        c.stroke()
      }
      c.fillStyle = '#a08b68'
      for (let i = 0; i < 6; i++) c.fillRect(b.x0 + b.w * 0.18 + i * 0.112, b.z1 - 0.92, 0.046, 0.605)
    }
    c.fillStyle = '#cdb184'
    c.font = '500 .463px monospace'
    c.textAlign = 'center'
    c.fillText('K O W L O O N   W A L L E D   C I T Y    ·    1 9 8 8', 0, 23.67)
    c.restore()
  })
  const topMat = new T.MeshStandardMaterial({ map: top, roughness: 0.64, metalness: 0.25 })
  const lid = new T.Mesh(new T.PlaneGeometry(52, 52), topMat)
  lid.rotation.x = -Math.PI / 2
  lid.position.y = -0.001
  lid.receiveShadow = true
  scene.add(lid)
  a.box(0, -0.515, 0, 51.998, 1.02, 51.998, '#364044', metal)
  a.box(0, -1.088, 0, 51.19, 0.13, 51.19, '#121b1e')
  a.box(0, -1.257, 0, 51.66, 0.225, 51.66, '#343d41', metal)
  a.box(0, -1.452, 0, 49.65, 0.205, 49.65, '#10171a')
  for (const sign of [-1, 1]) {
    a.box(0, -0.133, sign * 26.003, 51.94, 0.019, 0.014, brass)
    a.box(sign * 26.003, -0.133, 0, 0.014, 0.019, 51.94, brass)
    for (const u of [-1, 1]) {
      a.cylinder(24.92 * u, 0.009, 24.92 * sign, 0.094, 0.02, brass)
      a.box(24.92 * u, 0.021, 24.92 * sign, 0.105, 0.003, 0.019, '#262824')
      a.box(24.26 * u, 0.007, 24.26 * sign, 0.426, 0.009, 0.02, brass)
      a.box(24.26 * u, 0.007, 24.26 * sign, 0.02, 0.009, 0.426, brass)
    }
  }
  const letters = new Sheets()
  const map = canvasMap(1536, 80, (c, w, h) => {
    c.font = '500 50px monospace'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#070d0f'
    c.fillText('K O W L O O N   W A L L E D   C I T Y  ·  1 9 8 8', w / 2, h / 2 + 2)
    c.fillStyle = '#b09873'
    c.fillText('K O W L O O N   W A L L E D   C I T Y  ·  1 9 8 8', w / 2, h / 2)
  })
  letters.add(0, -0.551, 26.012, 13.84, 0.686, 0)
  letters.finish(scene, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
  a.finish()
}
