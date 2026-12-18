// Metres are exhibition-model units. North is -Z. All dimensions include the skin.
export const FLOOR = 1.1
export const PALETTE = {
  wet: '#242B2E',
  render: '#5A5851',
  rust: '#4A3127',
  jade: '#94E8C6',
  tungsten: '#F09E46',
  sign: '#B82B28',
  night: '#091013',
}
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
export function createPlan(seed = 1988) {
  const rnd = random(seed)
  const xs = [
    [-22, -14.6],
    [-13.8, -5.7],
    [-5, -0.77],
    [0.77, 5],
    [5.68, 13.1],
    [13.9, 22],
  ]
  const zs = [
    [-22, -14.7],
    [-13.94, -5.7],
    [-5, -0.81],
    [0.81, 5],
    [5.7, 13.66],
    [14.4, 22],
  ]
  const buildings = [],
    corridors = []
  const heights = [
    [11, 13, 12, 13, 12, 9],
    [12, 13, 14, 14, 13, 12],
    [9, 14, 0, 0, 14, 13],
    [13, 14, 0, 0, 14, 12],
    [11, 12, 14, 14, 12, 10],
    [8, 12, 11, 13, 10, 9],
  ]
  const split = new Set(['0:1', '1:5', '4:0', '5:4'])
  const small = () => (rnd() - 0.5) * 0.23
  function add(x0, x1, z0, z1, levels, row, col) {
    const w = x1 - x0,
      d = z1 - z0,
      x = (x0 + x1) / 2,
      z = (z0 + z1) / 2
    buildings.push({
      id: buildings.length,
      x0,
      x1,
      z0,
      z1,
      w,
      d,
      x,
      z,
      levels,
      h: levels * FLOOR,
      row,
      col,
      stairs: Math.max(1.05, w * (0.28 + 0.44 * rnd())),
      seed: Math.floor(rnd() * 1e8),
    })
  }
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 6; col++) {
      const count = heights[row][col]
      if (!count) continue
      let [x0, x1] = xs[col],
        [z0, z1] = zs[row]
      // Keep the primary lanes straight, stagger secondary party walls independently.
      if (col === 1 || col === 5) x0 += small()
      if (col === 0 || col === 4) x1 += small()
      if (row === 1 || row === 5) z0 += small()
      if (row === 0 || row === 4) z1 += small()
      if (col === 0 && row > 0 && row < 5) x0 += rnd() * 0.61
      if (col === 5 && row > 0 && row < 5) x1 -= rnd() * 0.58
      if (row === 5 && col !== 0) z1 -= rnd() * 0.59
      if (row === 0 && col !== 5) z0 += rnd() * 0.68
      if (split.has(row + ':' + col)) {
        const m = (x0 + x1) / 2 + small()
        add(x0, m - 0.27, z0, z1, count, row, col)
        add(m + 0.27, x1, z0, z1, Math.min(14, count + 1), row, col)
      } else add(x0, x1, z0, z1, count, row, col)
    }
  for (const a of buildings)
    for (const b of buildings)
      for (const alongX of [true, false]) {
        const [u, v] = alongX ? ['x', 'z'] : ['z', 'x']
        const gap = b[u + '0'] - a[u + '1']
        if (gap < 0.4 || gap > 1.801) continue
        const lo = Math.max(a[v + '0'], b[v + '0']),
          hi = Math.min(a[v + '1'], b[v + '1'])
        if (hi - lo < 1.7) continue
        for (const level of [3, 6, 9]) {
          if (level > Math.min(a.levels, b.levels) || rnd() < 0.48) continue
          const mid = (a[u + '1'] + b[u + '0']) / 2,
            off = lo + 0.77 + rnd() * (hi - lo - 1.54)
          corridors.push({
            a: a.id,
            b: b.id,
            level,
            alongX,
            x: alongX ? mid : off,
            z: alongX ? off : mid,
            gap,
          })
        }
      }
  return { buildings, corridors, seed }
}
export function zFor(percent) {
  return 22.58 - clamp(percent, 0, 100) * 0.4516
}
