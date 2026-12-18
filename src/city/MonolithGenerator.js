import * as T from 'three'
import { layout, planDioramas } from './InteriorDiorama.js'
import { Batch, Sheets, canvasMap } from '../core/Batch.js'
import { atlas, rectFor, surface } from './Surfaces.js'
import { FLOOR as F, PALETTE as P, random, createPlan } from './plan.js'
const stone = '#787568',
  iron = '#353d3c',
  pipe = '#6b5c4c'
const pick = (r, a) => a[Math.floor(r() * a.length)]
const lightId = (r) =>
  Math.floor(r() * 16) * 8 +
  (r() < 0.68 ? (r() < 0.36 ? 3 : 5) + Math.floor(r() * 2) : Math.floor(r() * 3))

export class MonolithGenerator {
  constructor(scene, seed = 1988) {
    this.plan = createPlan(seed)
    this.plan.dioramas = planDioramas(this.plan)
    this.lamps = []
    this.structure = new Batch(scene)
    this.interiors = []
    this.bridgeRailings = new Batch(scene)
    this.concrete = surface()
    this.roof = surface(448)
    this.roof.map.repeat.set(3, 3)
    this.roomMat = atlas()
    const pool = canvasMap(96, 96, (ctx) => {
      const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
      g.addColorStop(0, '#ffffffed')
      g.addColorStop(0.26, '#ffffff77')
      g.addColorStop(0.6, '#ffffff20')
      g.addColorStop(1, '#ffffff00')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 96, 96)
    })
    this.haloMat = new T.MeshBasicMaterial({
      map: pool,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    })
    // A closed floor plate and opaque skins conceal every intact building.
    // Only the intersected row can reveal stairs, furniture and interior lights.
    for (const row of new Set(this.plan.buildings.map((b) => b.row))) {
      const blocks = this.plan.buildings.filter((b) => b.row === row)
      const group = new T.Group()
      group.name = '室内 · ' + (row + 1)
      scene.add(group)
      const details = new Batch(group),
        rooms = new Sheets(),
        halos = new Sheets()
      for (const block of blocks) this.tower(block, details, rooms, halos)
      details.finish({ receive: false })
      this.lamps.push(details.unlit)
      rooms.finish(group, this.roomMat)
      halos.finish(group, this.haloMat)
      this.interiors.push({
        group,
        back: Math.min(...blocks.map((b) => b.z0)),
        front: Math.max(...blocks.map((b) => b.z1)),
      })
    }
    for (const bridge of this.plan.corridors) this.bridge(bridge)
    this.structure.finish({ shadow: true })
    this.bridgeRailings.finish({ receive: false })
    this.caps = this.structure.caps
  }
  exposeInteriors(cutZ) {
    for (const { group, back, front } of this.interiors)
      group.visible = cutZ >= back && cutZ <= front + 0.006
  }
  tower(b, a, rooms, halos) {
    const { x, z, x0, x1, z0, z1, w, d, h, levels, seed } = b,
      r = random(seed)
    const s = this.structure
    const tint = pick(r, ['#999384', '#817d6c', '#777972', '#7c7a74', '#615d56', '#797269'])
    const { sx, sw, sd, partitions } = layout(b)
    const specials = this.plan.dioramas.rooms
      .concat(this.plan.dioramas.passages)
      .filter((room) => room.id === b.id)
    const steel = this.plan.dioramas.shafts.some((s) => s.id === b.id)
    const sz = z + Math.min(d * 0.19, 0.69) * (r() - 0.5)
    // Floor openings survive the cut. Four plate strips surround a real stairwell.
    const slab = (x0, x1, z0, z1, y) => {
      if (x1 - x0 > 0.001 && z1 - z0 > 0.001)
        s.solid((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, 0.098, z1 - z0, tint, this.concrete)
    }
    s.solid(x, 0.056, z, w, 0.112, d, stone, this.concrete)
    for (let k = 1; k <= levels; k++) {
      const y = k * F - 0.049
      if (k === levels) s.solid(x, y, z, w + 0.032, 0.098, d + 0.032, tint, this.roof)
      else {
        slab(x0, sx - sw / 2, z0, z1, y)
        slab(sx + sw / 2, x1, z0, z1, y)
        slab(sx - sw / 2, sx + sw / 2, z0, sz - sd / 2, y)
        slab(sx - sw / 2, sx + sw / 2, sz + sd / 2, z1, y)
      }
    }
    for (const xp of partitions) {
      s.solid(xp, h / 2 - 0.04, z, 0.089, h - 0.08, d - 0.04, P.render, this.concrete, 0.68)
      for (let j = 0; j <= 2; j++)
        s.solid(
          xp,
          h / 2 - 0.04,
          z0 + 0.086 + ((d - 0.172) * j) / 2,
          0.135,
          h - 0.08,
          0.17,
          stone,
          this.concrete,
          0.82,
        )
    }
    const runs = Math.max(2, Math.round(d / 1.98))
    const extras = random(seed + 50)
    for (let k = 0; k < levels; k++) {
      const y = k * F
      for (let bay = 1; bay < partitions.length; bay++) {
        const l = partitions[bay - 1],
          rt = partitions[bay],
          cx = (l + rt) / 2
        const stair = Math.abs(cx - sx) < 0.05
        if (rt - l < 0.14) continue
        for (let j = 0; j < runs; j++) {
          const planeZ = z0 + 0.095 + (j * (d - 0.24)) / runs - (j === 0 ? 0 : 0.36 + extras() * 0.28)
          if (
            stair &&
            (Math.abs(planeZ - sz) < 0.61 || (steel && planeZ > sz - 0.9 && planeZ < sz + 1.43))
          )
            continue
          if (
            specials.some(
              (s) => s.k === k && s.bay === bay && planeZ >= s.back - 0.45 && planeZ < s.front + 1.23,
            )
          )
            continue
          const id = lightId(r)
          rooms.add(cx, y + 0.5, planeZ, rt - l - 0.042, 1.01, 0, rectFor(id))
          if (id % 8 > 2) {
            const glow = id % 8 < 5 ? P.jade : P.tungsten
            const lx = cx + (extras() - 0.5) * (rt - l) * 0.34
            a.box(
              lx,
              y + 0.85,
              planeZ + 0.12,
              Math.min(0.66, (rt - l) * 0.44),
              0.036,
              0.065,
              id % 8 < 5 ? '#b0eed1' : '#ffdc9b',
              a.unlit,
            )
            halos.add(lx, y + 0.74, planeZ + 0.145, (rt - l) * 1.14, 1.41, 0, undefined, glow)
            if (extras() > 0.41)
              a.box(cx, y + 0.95, planeZ + 0.188, (rt - l) * 0.77, 0.044, 0.118, '#37403c')
          }
          if (!stair && r() < 0.48) {
            const fx = cx + (rt - l) * (0.15 - r() * 0.32),
              fz = planeZ + 0.19
            a.box(
              fx,
              y + 0.16,
              fz,
              (rt - l) * 0.44,
              0.29,
              0.29,
              pick(r, ['#594535', '#716652', '#424545', '#50483b']),
            )
            a.box(fx, y + 0.3, fz, (rt - l) * 0.46, 0.033, 0.32, stone)
          }
        }
      }
      if (k < levels - 1 && b.id !== 24) {
        const dir = k % 2 ? 1 : -1
        for (let step = 0; step < 10; step++)
          a.box(
            sx + dir * (step - 4.5) * 0.173,
            y + 0.054 + step * 0.11,
            sz,
            0.183,
            steel ? 0.056 : 0.118,
            0.726,
            steel ? '#66695f' : '#867f6d',
          )
        if (steel) {
          // Two steel stringers and vertical spindles behind the section.
          for (const dz of [-0.275, 0.275]) {
            a.rod(
              [sx - 0.86 * dir, y - 0.014, sz + dz],
              [sx + 0.86 * dir, y + 1.081, sz + dz],
              0.049,
              '#696f67',
            )
            for (let step = 0; step < 10; step += 2) {
              const xx = sx + dir * (step - 4.5) * 0.173
              a.box(xx, y + 0.235 + step * 0.11, sz + dz, 0.017, 0.356, 0.017, '#777e73')
            }
            a.rod(
              [sx - 0.855 * dir, y + 0.359, sz + dz],
              [sx + 0.855 * dir, y + 1.455, sz + dz],
              0.027,
              '#898671',
            )
          }
        }
        for (const dz of [-0.342, 0.342]) {
          a.rod(
            [sx - 0.86 * dir, y + 0.33, sz + dz],
            [sx + 0.86 * dir, y + 1.43, sz + dz],
            0.028,
            '#9a8768',
          )
          for (const i of [-1, 0, 1])
            a.box(sx + i * 0.77 * dir, y + 0.69 + i * 0.49, sz + dz, 0.024, 0.34, 0.024, iron)
        }
        a.rod([sx - 0.9 * dir, y - 0.09, sz], [sx + 0.86 * dir, y + 1.025, sz], 0.123, stone)
      }
    }
    // The main structure owns solid parapets. All attached architecture lives
    // in FacadeDetails, built after the slicer has the structural cap records.
    for (const side of [-1, 1]) {
      s.solid(x, h + 0.123, z + side * (d / 2 - 0.045), w, 0.246, 0.09, stone, this.concrete, 0.47)
      s.solid(
        x + side * (w / 2 - 0.045),
        h + 0.123,
        z,
        0.09,
        0.246,
        d - 0.18,
        stone,
        this.concrete,
        0.47,
      )
    }
  }
  bridge({ x, z, level, alongX, gap }) {
    const y = (level - 1) * F,
      s = this.structure,
      a = this.bridgeRailings
    const dims = (long, short) => (alongX ? [long, short] : [short, long])
    const [w, d] = dims(gap + 0.06, 0.81)
    s.solid(x, y - 0.058, z, w, 0.116, d, stone, this.concrete)
    for (const side of [-1, 1]) {
      const u = x + (alongX ? 0 : side * 0.356),
        v = z + (alongX ? side * 0.356 : 0)
      const [l, t] = dims(gap, 0.055)
      a.box(u, y + 0.326, v, l, 0.039, t, iron)
      a.box(u, y + 0.079, v, l, 0.148, t, stone)
      for (let j = -1; j <= 1; j++)
        a.box(
          u + (alongX ? j * gap * 0.36 : 0),
          y + 0.19,
          v + (alongX ? 0 : j * gap * 0.36),
          0.034,
          0.298,
          0.034,
          pipe,
        )
    }
    a.box(x, y - 0.14, z, w, 0.035, d, P.rust)
  }
  atmosphere(day) {
    this.haloMat.opacity = 0.29 * (1 - day)
    for (const lamp of this.lamps) lamp.color.setScalar(1.21 - 1.17 * day)
    this.roomMat.color.setScalar(1.04 - day * 0.81)
  }
}
