import * as T from 'three'
import { canvasMap } from '../core/Batch.js'
import { random, clamp } from '../city/plan.js'

export const SHOP_NAMES = [
  '無牌牙醫',
  '龍城冰室',
  '魚蛋工場',
  '潮州打冷',
  '五金水電',
  '跌打醫館',
  '塑膠廠',
  '廉價髮廊',
  '中醫針灸',
]
const paper = ['#d2c6a5', '#c4a461', '#254b41']
const ink = ['#9b2922', '#27231e', '#e3dcc2']
const choose = (r, set) => set[Math.floor(r() * set.length)]
function rect(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function stain(c, x, y, w, h, color, alpha) {
  const g = c.createLinearGradient(x, y, x, y + h)
  g.addColorStop(0, color)
  g.addColorStop(1, color + '00')
  c.save()
  c.globalAlpha = alpha
  c.fillStyle = g
  c.fillRect(x, y, w, h)
  c.restore()
}
function pool(c, x, y, size, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, size)
  g.addColorStop(0, color + 'cc')
  g.addColorStop(0.55, color + '44')
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(x - size, y - size, 2 * size, 2 * size)
}
function grain(c, r, strength) {
  const { width: w, height: h } = c.canvas
  const a = c.getImageData(0, 0, w, h),
    p = a.data
  for (let i = 0; i < p.length; i += 4) {
    const v = (r() - 0.5) * strength
    p[i] += v
    p[i + 1] += v
    p[i + 2] += v
  }
  c.putImageData(a, 0, 0)
}
function repeat(tex, linear = false) {
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  if (linear) tex.colorSpace = T.NoColorSpace
  return tex
}
function worksheet(w, h) {
  const s = document.createElement('canvas')
  s.width = w
  s.height = h
  return s.getContext('2d', { willReadFrequently: true })
}
function silhouette(c, r, x, y, rx, ry) {
  c.beginPath()
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2
    const d = 0.58 + r() * 0.46 + 0.15 * Math.sin(3 * a) + 0.12 * Math.cos(5 * a)
    c.lineTo(x + rx * d * Math.cos(a), y + ry * d * Math.sin(a))
  }
  c.closePath()
}
// Wicking, damp and missing plaster are the same masks for all three channels.
// The red channel is height. Three reads perceptual roughness from green.
function oldWall(index) {
  const r = random(12380 + index * 371),
    W = 512,
    H = 768
  const damage = worksheet(W, H),
    wet = worksheet(W, H),
    mould = worksheet(W, H)
  const tones = [
    [128, 125, 111],
    [108, 116, 111],
    [149, 139, 119],
    [108, 105, 95],
  ]
  const tone = tones[index]
  for (let j = 0; j < 27; j++) {
    silhouette(damage, r, r() * W, r() * H, 5 + r() ** 2 * 73, 9 + r() ** 2 * 79)
    damage.fillStyle = '#fff'
    damage.fill()
  }
  for (let k = 0; k < 110; k++) {
    const x = r() * W,
      y = r() * H
    for (let j = 0; j < 9; j++) {
      stain(wet, x + r() * 17, y, 1 + r() * 8, 15 + r() ** 1.4 * 172, '#ffffff', 0.05 + r() * 0.16)
    }
  }
  for (let k = 0; k < 10; k++) {
    const x = r() * W,
      y = r() * H
    stain(wet, x, y, 11, 169, '#ffffff', 0.58)
    stain(wet, x + 3, y - 2, 3, 241, '#ffffff', 0.72)
    for (let i = 0; i < 34; i++)
      rect(wet, x + r() * 12, y + r() * 79, 1 + r() * 2, r() * 23, '#ffffff53')
  }
  for (let k = 0; k < 164; k++) {
    const x = r() * W,
      y = r() * H
    pool(mould, x, y, 13 + r() ** 2 * 38, '#ffffff')
  }
  const pixels = (c) => c.getImageData(0, 0, W, H).data
  const drips = pixels(wet),
    peel = pixels(damage),
    moss = pixels(mould)
  const image = worksheet(W, H).createImageData(W, H)
  const relief = worksheet(W, H).createImageData(W, H),
    rough = worksheet(W, H).createImageData(W, H)
  const mortar = index % 2 === 1
  const tileW = mortar ? 11 : 40,
    tileH = mortar ? 11 : 16
  const variations = Array.from({ length: 5000 }, () => r() * 28 - 14)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      const grit = (r() - 0.5) * 24,
        wetness = drips[i + 3] / 255,
        oxid = moss[i + 3] / 255
      const gone = peel[i + 3] > 112
      const xx = x + (!mortar && Math.floor(y / tileH) % 2 ? 20 : 0)
      const seam = xx % tileW < 1.4 || y % tileH < 1.4
      const regional = variations[Math.floor(y / tileH) * 48 + Math.floor(xx / tileW)]
      const base = gone ? (seam ? [89, 87, 77] : mortar ? [101, 129, 115] : [121, 73, 53]) : tone
      for (let k = 0; k < 3; k++) {
        image.data[i + k] =
          base[k] + grit + (gone ? regional : 0) - wetness * 69 - oxid * (k === 1 ? 26 : 32)
      }
      const height = gone ? (seam ? 42 : 97 + regional * 0.7) : 159
      const dull = clamp((gone && mortar ? 164 : 241) - wetness * 191 + grit * 0.65, 27, 254)
      for (let k = 0; k < 3; k++) {
        relief.data[i + k] = height + grit * 0.8 - wetness * 9
        rough.data[i + k] = dull
      }
      image.data[i + 3] = relief.data[i + 3] = rough.data[i + 3] = 255
    }
  const channel = (data, linear) =>
    repeat(
      canvasMap(W, H, (c) => c.putImageData(data, 0, 0)),
      linear,
    )
  const m = new T.MeshStandardMaterial({
    map: channel(image, false),
    roughnessMap: channel(rough, true),
    bumpMap: channel(relief, true),
    bumpScale: 0.026,
    roughness: 1,
    metalness: 0.045,
  })
  m.name = ['雨蚀砂浆 · 红砖', '灰绿马赛克', '盐碱墙 · 暗砖', '积霉旧瓷'][index]
  return m
}

function newspaper(c, r) {
  c.save()
  c.translate(29 + r() * 93, 32 + r() * 30)
  c.rotate((r() - 0.5) * 0.18)
  rect(c, 0, 0, 74, 94, '#907e6177')
  rect(c, 1, 1, 70, 91, '#b9ac8c')
  c.font = 'bold 12px "Songti TC","Songti SC",serif'
  c.fillStyle = '#504731'
  c.fillText('九 龍 日 報', 5, 15, 60)
  rect(c, 4, 18, 61, 1, '#584939')
  for (let j = 0; j < 12; j++)
    for (let k = 0; k < 14; k++)
      if (r() > 0.12) rect(c, 5 + j * 5, 22 + k * 4.7, 3 + r(), 1 + r() * 2, '#695d4c')
  rect(c, 38, 29, 23, 23, '#6a6055')
  rect(c, 41, 31, 16, 18, '#958873')
  c.restore()
}
function windows() {
  const r = random(411),
    w = 256,
    h = 160
  const map = canvasMap(2048, 1280, (c) => {
    for (let i = 0; i < 64; i++) {
      const type = Math.floor(i / 16),
        lit = type > 1,
        tube = type === 2
      c.save()
      c.translate((i % 8) * w, Math.floor(i / 8) * h)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      rect(c, 0, 0, w, h, '#141d1e')
      if (type === 0 && i % 3 !== 1) {
        for (let y = 4; y < 153; y += 8) {
          rect(c, 3, y, 250, 7, choose(r, ['#343933', '#47473e', '#373d3c']))
          rect(c, 3, y, 250, 1, '#767468')
        }
        for (let j = 0; j < 15; j++)
          stain(c, r() * 249, 3 + r() * 110, r() * 7, r() * 81, '#301e13', 0.54)
        rect(c, 109, 126, 32, 7, '#100e0c')
        rect(c, 110, 125, 32, 2, '#a08f79')
      } else {
        const g = c.createLinearGradient(0, 0, 0, 157)
        g.addColorStop(0, lit ? (tube ? '#528075' : '#9e6b39') : '#16252a')
        g.addColorStop(1, lit ? (tube ? '#273731' : '#3f2d21') : '#354143')
        c.fillStyle = g
        c.fillRect(3, 2, 250, 156)
        if (lit) {
          const x = 70 + r() * 116
          pool(c, x, 42, 129, tube ? '#91c9ae' : '#efad61')
          if (tube) {
            rect(c, x - 63, 23, 126, 5, '#dcfff2')
            rect(c, x - 60, 32, 120, 3, '#c8f2e2')
          } else {
            rect(c, x, 0, 2, 35, '#27231b')
            c.beginPath()
            c.arc(x, 37, 8, 0, Math.PI * 2)
            c.fillStyle = '#fff0bb'
            c.fill()
            pool(c, x, 41, 32, '#ffda90')
          }
          const xx = r() < 0.5 ? 5 : 171
          rect(c, xx, 48, 74, 106, '#231f1caa')
          for (let j = 0; j < 3; j++) {
            for (let k = 0; k < 7; k++)
              rect(
                c,
                xx + 2 + k * 10,
                57 + j * 30 + r() * 4,
                r() * 7 + 3,
                10 + r() * 9,
                choose(r, ['#805f44', '#59483a', '#403c2a', '#a18865']),
              )
            rect(c, xx, 76 + 30 * j, 74, 4, '#211d18')
          }
        } else if (type === 1 && i % 4 !== 0) newspaper(c, r)
        const drape = 14 + r() * 76
        for (let j = 0; j < drape; j += 8) {
          const x = i % 2 ? j : w - j - 8
          rect(c, x, 4, 8, 146 - r() * 8, lit ? '#4d40377a' : '#11181882')
          rect(c, x + 2, 4, 3, 141, '#0f151a36')
        }
        const n = 2 + Math.floor(r() * 3)
        for (let j = 1; j < n; j++) {
          rect(c, (w / n) * j, 3, 6, 154, '#232724')
          rect(c, (w / n) * j, 3, 1.5, 154, '#786f5d')
        }
        rect(c, 4, 42, 248, 5, '#232825')
        if (r() < 0.45) for (let j = 0; j < 6; j++) rect(c, 6 + j * 40, 0, 2, 160, '#191f20ab')
      }
      c.strokeStyle = '#665f4e'
      c.lineWidth = 7
      c.strokeRect(4, 4, w - 8, h - 8)
      for (let j = 0; j < 8; j++) stain(c, r() * 254, 0, 2 + r() * 4, 78, '#141918', 0.34)
      c.restore()
    }
    grain(c, r, 14)
  })
  const mat = new T.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    roughness: 0.32,
    metalness: 0.06,
  })
  mat.name = '铁闸、旧报、日光灯与钨丝灯'
  return mat
}
function distress(c, w, h, r, amount) {
  for (let j = 0; j < amount; j++) {
    const x = r() * w,
      y = r() * h
    const rim = Math.min(x, y, w - x, h - y)
    if (rim < 14 || r() < 0.12) {
      c.fillStyle = choose(r, ['#291f1b94', '#8b472eb0', '#c9b79199', '#735638ae'])
      c.beginPath()
      c.ellipse(x, y, 0.3 + r() * 4, 0.4 + r() * 4, 0, 0, 7)
      c.fill()
    }
  }
}
function signs() {
  const r = random(881),
    uv = [],
    side = 2048
  const map = canvasMap(side, side, (c) => {
    rect(c, 0, 0, side, side, '#352b24')
    for (let id = 0; id < 18; id++) {
      const vertical = id < 9,
        name = SHOP_NAMES[id % 9]
      const w = vertical ? 220 : 990,
        h = vertical ? 850 : 226
      const sx = vertical ? 5 + id * 226 : (id % 2) * 1024 + 14,
        sy = vertical ? 6 : 873 + Math.floor((id - 9) / 2) * 234
      uv.push([(sx + 3) / side, 1 - (sy + h - 3) / side, (w - 6) / side, (h - 6) / side])
      c.save()
      c.translate(sx, sy)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      const style = (id + (vertical ? 0 : 1)) % 3
      rect(c, 0, 0, w, h, paper[style])
      c.strokeStyle = '#372418'
      c.lineWidth = 14
      c.strokeRect(0, 0, w, h)
      c.strokeStyle = ink[style]
      c.lineWidth = 3
      c.strokeRect(18, 18, w - 36, h - 36)
      c.font = '900 158px "Songti TC","Songti SC","Noto Serif CJK TC","PingFang TC",serif'
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.fillStyle = ink[style]
      for (let j = 0; j < name.length; j++) {
        const a = (j + 0.5) / name.length
        c.save()
        c.translate(vertical ? w * 0.5 : 26 + (w - 52) * a, vertical ? 25 + (h - 50) * a : h * 0.52)
        c.scale(vertical ? 1.04 : 1.22, vertical ? 1.13 : 1.03)
        c.fillText(name[j], 0, 0, 159)
        c.restore()
      }
      for (let j = 0; j < 64; j++) stain(c, r() * w, 0, 2 + r() * 5, r() * h * 0.85, '#3b2516', 0.24)
      distress(c, w, h, r, 2700)
      c.restore()
    }
    grain(c, r, 15)
  })
  const mat = new T.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    roughness: 0.61,
    metalness: 0.14,
  })
  mat.name = '港式印刷字牌'
  return { mat, uv }
}
function corrodedSteel() {
  const r = random(912)
  const map = repeat(
    canvasMap(256, 256, (c, w, h) => {
      rect(c, 0, 0, w, h, '#d3cfc4')
      for (let i = 0; i < 84; i++) {
        const x = r() * w,
          y = i % 4 === 0 ? r() * h : r() > 0.5 ? r() * 16 : h - r() * 17
        silhouette(c, r, x, y, 2 + r() * 15, 2 + r() * 8)
        c.fillStyle = choose(r, ['#68341fbf', '#793514c9', '#95542cb4', '#5b362b91'])
        c.fill()
        stain(c, x, y, 2 + r() * 4, 5 + r() * 73, '#592910', 0.65)
      }
      grain(c, r, 35)
    }),
  )
  return new T.MeshStandardMaterial({
    map,
    metalness: 0.31,
    roughness: 0.64,
    bumpMap: map,
    bumpScale: 0.006,
  })
}
function canvasRoof() {
  const tex = canvasMap(512, 192, (c) => {
    const r = random(68)
    for (let i = 0; i < 13; i++) rect(c, 40 * i, 0, 40, 192, i % 2 ? '#cfc5ac' : '#5b686a')
    for (let i = 0; i < 86; i++) stain(c, r() * 512, 0, r() * 11, 30 + r() * 184, '#54462e', 0.37)
    rect(c, 0, 167, 512, 3, '#43392a89')
    grain(c, r, 27)
  })
  return new T.MeshLambertMaterial({ map: tex, side: T.DoubleSide })
}
// A second, local wet layer under each actual air-conditioning outlet.
// A transparent falloff lets the rough, chipped plaster show through.
function condensation() {
  const r = random(413)
  const map = canvasMap(256, 256, (c) => {
    for (let i = 0; i < 4; i++) {
      const start = 64 * i
      for (let j = 0; j < 31; j++) {
        const x = start + 30 + (r() + r() - 1) * 25
        stain(c, x, 0, 1 + r() * 4, 35 + r() * 217, '#1d211c', 0.1 + r() * 0.23)
      }
      stain(c, start + 30, 0, 3, 239, '#151712', 0.75)
    }
  })
  const mat = new T.MeshStandardMaterial({
    map,
    transparent: true,
    roughness: 0.17,
    metalness: 0.055,
    depthWrite: false,
  })
  mat.name = '冷凝水痕'
  return mat
}
function louvres() {
  const map = canvasMap(256, 128, (c) => {
    const r = random(12)
    rect(c, 0, 0, 256, 128, '#373b37')
    for (let i = 0; i < 17; i++) {
      rect(c, 0, i * 8, 256, 3, '#77796d')
      rect(c, 0, i * 8 + 3, 256, 2, '#151d1f')
    }
    for (let i = 0; i < 13; i++) rect(c, i * 20, 0, 2, 128, '#9b9b86')
    for (let i = 0; i < 11; i++) stain(c, r() * 256, r() * 96, 4 + r() * 5, 44, '#763016', 0.69)
    rect(c, 194, 9, 56, 16, '#d5cdb3')
    rect(c, 202, 14, 35, 5, '#913e2b')
  })
  return new T.MeshLambertMaterial({ map })
}
export class HKTextureFactory {
  shopTextures() {
    return (this.streetMaps ??= createShopTextures())
  }
  constructor() {
    this.walls = Array.from({ length: 4 }, (_, i) => oldWall(i))
    this.windows = windows()
    const printed = signs()
    this.enamel = printed.mat
    this.signUV = printed.uv
    this.rust = corrodedSteel()
    this.stripes = canvasRoof()
    this.ac = louvres()
    this.iron = new T.MeshStandardMaterial({ metalness: 0.48, roughness: 0.49 })
    this.objects = new T.MeshLambertMaterial()
    this.sheet = new T.MeshLambertMaterial({ side: T.DoubleSide })
    this.drips = condensation()
    this.tin = new T.MeshStandardMaterial({
      map: this.rust.map,
      side: T.DoubleSide,
      metalness: 0.3,
      roughness: 0.61,
      flatShading: true,
    })
    this.tin.name = '起伏锌铁皮'
    const glow = canvasMap(96, 96, (c) => {
      const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
      g.addColorStop(0, '#ffffffd1')
      g.addColorStop(0.42, '#ffffff72')
      g.addColorStop(1, '#ffffff00')
      c.fillStyle = g
      c.fillRect(0, 0, 96, 96)
    })
    this.bloom = new T.MeshBasicMaterial({
      map: glow,
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    })
    this.bloom.name = '窗灯漫反射'
  }
  atmosphere(day) {
    this.windows.emissiveIntensity = 1.38 - day * 1.35
    this.enamel.emissiveIntensity = 0.88 - day * 0.78
    this.bloom.opacity = 0.157 * (1 - day)
    this.iron.roughness = 0.39 + 0.24 * day
  }
}

// One padded enamel / paper atlas. Slots 0–7 are fascia signs and 8–15
// are the matching projecting blades. The remaining sheets are shop ephemera.
const names = [
  '永興士多',
  '生記魚蛋',
  '林氏牙醫',
  '祥發五金',
  '上海理髮',
  '跌打正骨',
  '榮記電器',
  '合興雜貨',
]
const subtitles = [
  '煙酒辦館',
  '粉麵粥品',
  '鑲牙補牙',
  '水電修理',
  '男女剪髮',
  '中醫傷科',
  '無線電行',
  '日用百貨',
]
function streetPrints(r) {
  const unit = 320
  return canvasMap(unit * 6, unit * 6, (c) => {
    const block = '"Songti TC","STSong","Noto Serif CJK TC",serif'
    const brush = '"Kaiti TC","STKaiti","KaiTi","Noto Serif CJK TC",serif'
    const letter = (word, x, y, w, h, color, font = block) => {
      c.save()
      c.fillStyle = color
      c.font = 'bold 100px ' + font
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.translate(x, y)
      c.scale(w / c.measureText(word).width, h / 100)
      c.fillText(word, 0, 4)
      c.restore()
    }
    const edge = (w, h, color, n = 5) => {
      c.lineWidth = n
      c.strokeStyle = color
      c.strokeRect(9, 9, w - 18, h - 18)
    }
    for (let j = 0; j < 36; j++) {
      const id = j % 8,
        tall = j >= 8 && j < 16
      const [w, h] =
        j < 16
          ? tall
            ? [206, 780]
            : [920, 165]
          : j === 16
            ? [430, 560]
            : j === 17
              ? [440, 625]
              : j === 23 || j === 24
                ? [510, 195]
                : [360, 458]
      const tone = [2, 0, 0, 1, 2, 0, 1, 2][id]
      const red = '#902d22',
        dark = '#212c28',
        cream = '#ded3af'
      c.save()
      c.translate((j % 6) * unit + 3, Math.floor(j / 6) * unit + 3)
      c.scale((unit - 6) / w, (unit - 6) / h)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      if (j === 18 || j === 19) {
        c.beginPath()
        c.moveTo(2, 0)
        c.lineTo(w, 0)
        c.lineTo(w, h * 0.81)
        c.lineTo(w * 0.8, h - 0.3)
        for (let k = 8; k >= 0; k--) c.lineTo(k * w * 0.1, h - r() * 18)
        c.closePath()
        c.clip()
      }
      if (j !== 17) rect(c, 0, 0, w, h, j < 16 ? paper[tone] : cream)
      if (j < 16) {
        const color = ink[tone]
        edge(w, h, color)
        if (tall)
          Array.from(names[id]).forEach((v, k) =>
            letter(
              v,
              w / 2,
              115 + k * 184,
              id === 2 ? 143 : 158,
              id === 2 ? 146 : 151,
              color,
              [1, 3, 4].includes(id) ? brush : id === 2 ? '"LiHei Pro","PingFang TC",sans-serif' : block,
            ),
          )
        else {
          for (let k = 0; k < 4; k++) letter(names[id][k], 224 + k * 158, 84, 138, 127, color, brush)
          for (let k = 0; k < 2; k++) {
            rect(c, 137 + k * 644, 28, 2, 109, color)
            letter(subtitles[id].slice(0, 2), 78 + k * 760, 59, 85, 43, color)
            letter(subtitles[id].slice(2), 78 + k * 760, 107, 85, 43, color)
          }
        }
        for (const x of [22, w - 22])
          for (const y of [22, h - 22]) {
            stain(c, x - 6, y, 11, 90, '#492211', 0.57)
            c.fillStyle = '#594434'
            c.beginPath()
            c.arc(x, y, 5, 0, 7)
            c.fill()
          }
      } else if (j === 16) {
        rect(c, 0, 0, w, h, '#e1dac4')
        edge(w, h, red)
        rect(c, 20, 20, w - 40, 94, red)
        letter('生 記 粉 麵', 215, 65, 323, 63, cream, brush)
        ;['魚蛋粉 $6', '雲吞麵 $7', '牛腩河 $8'].forEach((s, i) => {
          rect(c, 30, 247 + 140 * i, w - 60, 2, red)
          letter(s, 212, 183 + 140 * i, 341, 86, red, brush)
        })
      } else if (j === 17) {
        c.strokeStyle = red
        c.lineWidth = 14
        c.lineJoin = 'round'
        c.stroke(
          new Path2D(
            'M220 58 C124 14 85 98 112 153 C139 202 118 244 162 271 C191 274 185 194 220 185 C255 194 249 274 278 271 C322 244 301 202 328 153 C355 98 316 14 220 58 L250 74',
          ),
        )
        letter('牙 科', 220, 370, 375, 141, red)
        rect(c, 35, 465, 370, 6, red)
        letter('鑲牙補牙', 220, 535, 370, 81, red)
      } else if (j === 18 || j === 19) {
        rect(c, 0, 0, w, h, j === 18 ? '#c8ae72' : '#c1b895')
        edge(w, h, dark, 2)
        letter(j === 18 ? '專業通渠' : '平租床位', 180, 83, 308, 91, j === 18 ? red : dark)
        for (const [i, v] of (j === 18
          ? ['清理化糞池', '隨傳隨到', '價錢公道']
          : ['單身 男女', '水電全包', '內洽業主']
        ).entries())
          letter(v, 180, 172 + 60 * i, 285, 46, dark)
        rect(c, 30, 330, 300, 3, dark)
        letter('九龍城 龍津路', 180, 378, 279, 41, red)
      } else if (j === 23 || j === 24) {
        rect(c, 0, 0, w, h, '#27433b')
        edge(w, h, cream)
        letter(j === 23 ? '光 明 街' : '龍 津 路', 255, 74, 390, 91, cream)
        letter(j === 23 ? 'KWONG MING STREET' : 'LUNG TSUN ROAD', 255, 148, 438, 32, cream, 'sans-serif')
      } else if (j === 32 || j === 34) {
        const base = j === 32 ? '#863731' : '#37564b'
        rect(c, 0, 0, w, h, base)
        for (let i = 0; i < 26; i++) {
          c.strokeStyle = '#cda97e60'
          c.lineWidth = 3
          c.beginPath()
          c.moveTo(w * 0.5, h * 0.48)
          c.lineTo(w * 0.5 + 369 * Math.cos(i * 0.242), h * 0.48 + 369 * Math.sin(i * 0.242))
          c.stroke()
        }
        c.beginPath()
        c.ellipse(w / 2, h * 0.496, 145, 159, -0.21, 0, 6.29)
        c.fillStyle = cream
        c.fill()
        c.strokeStyle = '#c19962'
        c.lineWidth = 7
        c.stroke()
        letter(j === 32 ? '維他' : '港式', 179, 172, 225, 101, base, brush)
        letter(j === 32 ? '汽 水' : '紅 茶', 180, 273, 208, 78, base, block)
        edge(w, h, cream)
        letter('香 港 製 造', 180, 410, 246, 35, cream)
      } else if (j === 25) {
        rect(c, 0, 0, w, h, red)
        letter('一 九 八 八', 180, 59, 288, 57, cream)
        rect(c, 12, 116, 336, 330, cream)
        letter('拾貳月', 180, 173, 224, 61, red)
        letter('16', 180, 321, 249, 198, dark)
      } else {
        const words = {
          20: '冰凍汽水',
          21: '生記魚蛋',
          22: '常滿',
          26: '洗剪吹',
          27: '歡迎光臨',
          28: '修理收音機',
          29: '電器維修',
          30: '五金水電',
          31: '小心地滑',
          32: '汽水',
          33: '雙喜',
          34: '紅茶',
          35: '罐頭',
        }
        const base = j % 3 === 0 ? red : j % 3 === 1 ? '#2e514c' : '#bb9150'
        rect(c, 0, 0, w, h, base)
        edge(w, h, cream)
        letter(words[j], 180, 224, 300, j >= 32 ? 180 : 137, cream, brush)
        letter('香 港 製 造', 180, 367, 241, 39, cream)
        rect(c, 37, 94, w - 74, 5, cream)
      }
      c.globalCompositeOperation = 'source-atop'
      for (let i = 0; i < 62; i++)
        stain(c, r() * w, r() * h * 0.7, 1 + 6 * r(), 9 + h * r() * 0.42, '#442811', r() * 0.21)
      for (let i = 0; i < 900; i++)
        rect(c, r() * w, r() * h, 1 + r() * 4, r() * 4, r() > 0.42 ? '#3b241338' : '#f7e7bd4a')
      c.restore()
    }
    grain(c, r, 17)
  })
}

export function createShopTextures() {
  const r = random(11689)
  const shutter = canvasMap(768, 768, (c, w, h) => {
    for (let y = 0; y < h; y += 24) {
      const g = c.createLinearGradient(0, y, 0, y + 24)
      for (const [t, col] of [
        [0, '#282824'],
        [0.12, '#a9a596'],
        [0.23, '#797d71'],
        [0.77, '#63665c'],
        [1, '#303331'],
      ])
        g.addColorStop(t, col)
      rect(c, 0, y, w, 24, g)
    }
    for (let j = 0; j < 810; j++) {
      const x = r() * w,
        y = h * (1 - r() ** 3)
      stain(c, x, y, 3 + 15 * r(), 30 + 160 * r(), '#522715', 0.6 * r())
      for (let k = 0; k < 23; k++)
        rect(
          c,
          x + 24 * r(),
          y + 23 * r(),
          r() * 7,
          1 + r() * 3,
          choose(r, ['#67281491', '#692e1e87', '#8c552645', '#2a221a87']),
        )
    }
    for (let j = 0; j < 180; j++) stain(c, r() * w, 0, 1 + r() * 16, h * r(), '#262a24', 0.49 * r())
    grain(c, r, 39)
  })
  const relief = canvasMap(256, 768, (c, w, h) => {
    for (let i = 0; i < h; i++) {
      const a = Math.round(119 - 97 * Math.cos(((i % 24) * Math.PI) / 12))
      rect(c, 0, i, w, 1, 'rgb(' + a + ',' + a + ',' + a + ')')
    }
    grain(c, r, 9)
  })
  relief.colorSpace = T.NoColorSpace
  const barber = repeat(
    canvasMap(256, 512, (c, w, h) => {
      const colors = ['#913c36', '#e1d7b9', '#415575', '#e1d7b9']
      for (let i = 0; i < h; i++)
        for (let k = -1; k <= 8; k++) rect(c, k * 64 - i / 2, i, 65, 1, colors[(k + 4) % 4])
    }),
  )
  const light = canvasMap(128, 256, (c, w, h) => {
    c.scale(w, h)
    const g = c.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, 0.5)
    for (const [t, a] of [
      [0, 1],
      [0.33, 0.62],
      [0.64, 0.19],
      [1, 0],
    ])
      g.addColorStop(t, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 1, 1)
  })
  // Shared grime has broad damp streaks as well as close-range aggregate.
  const grime = repeat(
    canvasMap(512, 512, (c, w, h) => {
      rect(c, 0, 0, w, h, '#b3b3b3')
      for (let i = 0; i < 2700; i++) {
        const x = r() * w,
          y = r() * h,
          b = 4 + 130 * r()
        for (const offset of [0, -h]) stain(c, x, y + offset, 1 + 11 * r(), b, '#171717', r() * 0.41)
      }
      for (let i = 0; i < 6200; i++)
        rect(c, r() * w, r() * h, 2 * r(), 2 * r(), r() > 0.6 ? '#ecedd377' : '#16110e66')
    }),
    true,
  )
  // G is broad moisture and mineral staining, B is crumbling paint.
  // Periodic noise eliminates repeated tile seams, even on a long ceiling.
  const canvas = grime.image,
    ctx = canvas.getContext('2d')
  const aged = ctx.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < aged.data.length; i += 4) aged.data[i] += (r() - 0.5) * 42
  const layers = [5, 11, 23, 46, 83, 179].map((n) => {
    const values = Float32Array.from({ length: n * n }, () => r())
    return (x, y) => {
      const a = x * n,
        b = y * n,
        i = Math.floor(a),
        j = Math.floor(b)
      const dx = a - i,
        dy = b - j,
        u = dx * dx * (3 - 2 * dx),
        v = dy * dy * (3 - 2 * dy)
      const c = j * n,
        d = ((j + 1) % n) * n,
        k = (i + 1) % n
      return (
        (1 - v) * (values[c + i] * (1 - u) + values[c + k] * u) +
        v * (values[d + i] * (1 - u) + values[d + k] * u)
      )
    }
  })
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 512; x++) {
      const i = 4 * (y * 512 + x),
        u = x / 512,
        v = y / 512
      const wide =
        layers[0](u, v) * 0.45 + layers[1](u, v) * 0.26 + layers[2](u, v) * 0.19 + layers[3](u, v) * 0.1
      const fine = layers[3](u, v) * 0.33 + layers[4](u, v) * 0.33 + layers[5](u, v) * 0.2 + r() * 0.14
      aged.data[i + 1] = 128 + (wide - 0.5) * 367
      aged.data[i + 2] = 128 + (fine - 0.5) * 346
    }
  ctx.putImageData(aged, 0, 0)
  return { atlas: streetPrints(r), shutter, relief, barber, light, grime }
}
