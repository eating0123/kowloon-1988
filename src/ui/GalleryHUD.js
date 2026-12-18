import { tourPlayer } from './TourPlayer.js'
const paths = {
  film: '<path d="M6 3.5 20 12 6 20.5Z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M7.5 4v16m9-16v16" stroke-width="3.4"/>',
  next: '<path d="M5 5 16 12 5 19Z" fill="currentColor" stroke="none"/><path d="M18.5 5v14" stroke-width="2"/>',
  fly: '<path d="M21 3c-1-.9-2.8-.2-3.8.8l-4.4 4.4-9.2-2.1-1.8 1.8 7.5 4.1-4.1 4.9-2.6-.3-1 1 3.4 1.6 1.7 3.2 1-1-.3-2.7 4.8-4 4.1 7.5 1.9-1.9-2.2-9.2 4.6-4.4c1-1 1.5-2.8.4-3.7Z"/>',
  slow: '<path d="M19 9c2 .9 3 2 3 3.4 0 2.8-4.5 5-10 5s-10-2.2-10-5S6.5 7.5 12 7.5h3m-3-3 3 3-3 3"/><circle cx="12" cy="12.5" r="1"/>',
  clean:
    '<path d="M2 9V3h6m8 0h6v6m0 6v6h-6m-8 0H2v-6M5 12c4-6 10-6 14 0-4 6-10 6-14 0Z"/><circle cx="12" cy="12" r="2"/>',
  quality: '<path d="m3 9 4-5h10l4 5-9 11-9-11ZM3 9h18M9 9l3-5 3 5-3 11Z"/>',
  sound:
    '<path d="M3 9h4l5-5v16l-5-5H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/><path class="muteLine" d="m3 21 18-18"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  rooms:
    '<path d="M3 3h18v18H3zM3 13h18M12 3v10M7 3v3m-2 2 2-2 2 2M5 18h6m-5 0v3m4-3v3m5-5h4v5M15 8h3v5"/>',
  alley:
    '<path d="M3 21V3l6 5v8l-6 5Zm18 0V3l-6 5v8l6 5ZM9 16h6M9 8h6M12 3v2m-3 0h6M5 18v-8l2 1v5m10-1v-4l2-1"/>',
  rain: '<path d="M5 15a4 4 0 0 1 .8-7.9A6 6 0 0 1 17.4 8 3.6 3.6 0 0 1 19 15H5ZM8 18l-1.5 3m6-3-1.5 3m6-3-1.5 3"/>',
  dawn: '<path d="M2 13h20M5 17h14M3 20h18M7 13a5 5 0 0 1 10 0M12 3v2M4 6l1.6 1.6M20 6l-1.6 1.6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.2v.55"/>',
  full: '<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  facade: '<path d="M3 3h18v17H3zM2 21h20M3 7h18M3 16h18M7 7v9m10-9v9m-5-9v9M7 16v4m5-4v4m5-4v4"/>',
  roof: '<path d="M12 21V8m-6 13h12M3 11l18-6M4 7l4 7m0-9 4 7m0-8 4 7m0-9 4 7"/>',
  axon: '<path d="M12 2 2.8 7v10l9.2 5 9.2-5V7L12 2ZM3 7l9 5 9-5M12 12v10"/>',
  front: '<path d="M2 20h20M4 20V7h5v13M9 20V4h6v16m0-11h5v11M4 11h11M4 15h16M9 7h6"/>',
  plan: '<path d="M3 3h18v18H3zM3 10h7V3m4 0v11h7m-11 7v-7H3m11 7v-3"/>',
  reset: '<path d="M4 5v5h5M4 10a8.2 8.2 0 1 1 1.2 7"/>',
  court:
    '<path d="M2 9q6-.6 10-5 4 4.4 10 5l-2 2H4L2 9ZM5 11v8m14-8v8M9 19v-6h6v6M3 19h18M1 21h22M12 2v2"/>',
  section: '<path d="m3 10 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5M12 2v20" />',
  orbit:
    '<rect x="5" y="2.5" width="14" height="19" rx="7"/><path d="M5 10h14M12 3v7"/><path d="M9 5v3" stroke-width="2.5"/>',
  wheel:
    '<rect x="5" y="2.5" width="14" height="19" rx="7"/><path d="M12 6v5" stroke-width="2.5"/>',
  pan: '<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>',
}
const icon = (name, dim = 20) =>
  `<svg width="${dim}" height="${dim}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`
const tool = (key, text) =>
  `<button data-key="${key}" aria-label="${text}" data-tip="${text}">${icon(key)}</button>`
paths.aerials = paths.roof
paths.roof = paths.fly
paths.hall = paths.court
const captions = {
  axon: ['建筑方碑全景', '三十六栋楼宇，最高十四层。'],
  section: ['大剖面微缩生态', '沿一条窄梯，住家与工场逐层相接。'],
  court: ['孤岛古衙门', '十四层楼围出一方天井，檐下只亮两盏灯。'],
  roof: ['天台仰望启德', '越过天线，客机转向十三跑道。'],
  alley: ['光明街雨夜暗巷', '湿石板尽头，是天井透下的一线光。'],
  rooms: ['生活剖面', '一墙之隔，鱼蛋档的热气飘过裁缝铺。'],
  front: ['正立面', '低矮的连廊，接通几道窄巷。'],
  plan: ['俯视平面', '两条主巷，在衙门前相遇。'],
  facade: ['铁笼露台', '铁笼向外借出半步，晾晒一家人的衣裳。'],
  aerials: ['天台近景', '水箱、棚屋与鱼骨天线挤满屋顶。'],
  hall: ['衙门正面', '推开一排楼板，青瓦显露在巷口。'],
  corner: ['楼角近景', '围合的立面，一直延伸到展台边缘。'],
}
const viewButton = (key, short = captions[key][0]) =>
  `<button data-key="${key}" aria-label="${captions[key][0]}" data-tip="${captions[key][0]}">${icon(key, 19)}<span>${short}</span></button>`
const seal = `<svg class="seal" viewBox="0 0 44 44" aria-hidden="true"><rect x=".5" y=".5" width="43" height="43" rx="1" fill="#b82b28"/><g fill="none" stroke="#fae3c1" stroke-width="1.55" stroke-linejoin="miter"><path d="M5 5h34v34H5zM5 21h14V5M24 5v16h15M5 25h14v14m5 0V25h15M9 5v11h6V9h-3m-7 20h10v6H9v-3M28 5v12h7V9h-4v5M28 39V29h7v6h-4"/><path d="M21.5 9v8m0 12v6M9 23h7m12 0h7" stroke-width="1"/></g></svg>`
export class GalleryHUD {
  constructor(el, engine) {
    this.engine = engine
    el.innerHTML = `
    <header class="heading">
      ${seal}
      <div><h1 lang="zh-Hant">九龍城寨 <i>1988</i></h1><div class="subtitle">Kowloon Walled City</div></div>
    </header>
    <div class="utilities">
      <div class="weather glass" aria-label="大气时刻" role="group">
        <button data-mode="0" aria-label="1988 梅雨之夜" aria-pressed="true">${icon('rain', 18)}<span>梅雨之夜</span></button>
        <button data-mode="1" aria-pressed="false">${icon('dawn', 18)}<span>启德薄雾晨曦</span></button>
      </div>
      <div class="tools">
        ${tool('slow', '自动电影漫游')}${tool('clean', '纯净画廊模式 · H')}
        <button data-key="quality" aria-label="画质切换" data-tip="切换画质">${icon('quality', 17)}<span>精装</span></button>
        ${tool('info', '展品说明')}${tool('full', '全屏')}</div>
    </div>

    <div class="filmLaunch glass" role="group" aria-label="穿行放映">
      <button data-key="flight" aria-label="一镜到底穿越城寨">${icon('film', 16)}一镜到底<small>01:48</small></button>
      <button data-key="film" aria-label="雨夜穿行放映 · 分镜版">${icon('facade', 15)}分镜版<small>01:10</small></button>
    </div>
    <div class="departure glass">
      <button data-key="fly" aria-label="呼叫进近航班">${icon('fly', 18)}<span>呼叫进近航班</span><small>747</small></button>
      ${tool('sound', '引擎声')}
    </div>
    <nav class="views glass" aria-label="电影机位">
      ${viewButton('axon', '全景')}${viewButton('section', '剖面')}${viewButton('court', '衙门')}${viewButton('roof', '天台')}${viewButton('alley', '暗巷')}
      <div class="hair"></div>
      <button data-key="more" aria-expanded="false" aria-controls="extraViews" aria-label="更多视角">${icon('more', 18)}<span>更多</span></button>
      <div id="extraViews" class="glass" hidden>
        ${['front', 'plan', 'facade', 'aerials', 'hall'].map((k) => viewButton(k)).join('')}
        <button data-key="reset">${icon('reset', 19)}重置展品</button>
      </div>
    </nav>
    <section class="dock glass" aria-label="建筑剖切控制">
      <div class="rangeBox">
        <div class="cap"><label for="slice">${icon('section', 19)}建筑剖切</label><span>Section cut</span><output id="readout" for="slice">28<small>%</small></output></div>
        <div class="ruler">
          <div class="track"></div>
          <div class="hash" aria-hidden="true"></div>
          <div class="calibration" aria-hidden="true"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
          <div class="indexPin" aria-hidden="true"></div>
          <input id="slice" type="range" min="0" max="100" value="28" step="0.1" aria-label="建筑剖切百分比" />
        </div>
      </div>
      <div class="divider"></div>
      <button class="court" data-key="rooms" aria-pressed="false">${icon('rooms', 25)}<span>生活剖面</span></button>
    </section>
    <section class="walk glass" aria-label="巷道漫步">
      <div class="streets"><button data-arm="0" aria-pressed="true">光明街</button><button data-arm="1" aria-pressed="false">龙津路</button></div>
      <div class="route"><label for="walk">巷口</label><input id="walk" min="0" max="100" step=".1" type="range" aria-label="沿巷道前行"/><span>天井</span></div>
      <button class="leave-street" aria-label="退出暗巷">${icon('close', 18)}</button>
    </section>
    <div class="walkHelp">拖动环视　滚轮或 W S 前后　A D 横移</div>
    <div class="caption"><span></span><p></p></div>
    <div class="north" aria-hidden="true"><div class="dial"><span>N</span><svg viewBox="0 0 40 40"><path d="M20 3l-5 22 5-3 5 3z" fill="#c7ae86"/><path d="M20 35l-5-11 5-2 5 2z" fill="#778081"/></svg></div></div>
    <dialog aria-labelledby="exhibitTitle">
      <button data-key="close" aria-label="关闭">${icon('close')}</button>
      <p class="eyebrow">Architectural Monolith</p>
      <h2 id="exhibitTitle">九龙城寨 <i>1988</i></h2>
      <p>沿着剖面看进去，住家、工场和店铺共用一道道窄梯。跨街连廊穿过楼间缝隙，将分散的楼宇连在一起。</p>
      <p>选择「剖面」看整幅建筑，选择刻度旁的「生活剖面」近看住家。拖动旋转，滚轮缩放，右键平移。「更多」保留了立面、天台近景等机位。</p>
      <p>「一镜到底」贴着楼体降入光明街，在衙门前拉升，再跟随客机看城寨全貌。「分镜版」另有九段近景与建筑剖面。用空格暂停、左右键快退或快进三秒、Esc 回到原机位。</p>
      <p>「天台」会呼叫一架客机，每 18 秒飞过一次。点喇叭开启引擎声。按 H 或点取景框隐藏界面，按 H、Esc 或双击画面恢复。</p>
      <p>「暗巷」中拖动环视，滚轮或 W / S 前行后退，A / D 横移。也可沿进度条漫步。按 Esc 退出近景。</p>
      <dl><div><dt>楼宇</dt><dd>36 栋</dd></div><div><dt>层数</dt><dd>8 – 14 层</dd></div><div><dt>连廊</dt><dd>3 / 6 / 9 层</dd></div></dl>
      <p class="note">第六版 · 一镜到底　楼宇与航迹均为艺术重构。</p>
    </dialog>`
    const $ = (s) => el.querySelector(s),
      all = (s) => [...el.querySelectorAll(s)]

    const input = $('#slice'),
      dialog = $('dialog')
    const extra = $('#extraViews'),
      more = $('[data-key=more]')
    const expand = (show) => {
      extra.hidden = !show
      more.setAttribute('aria-expanded', String(show))
    }
    document.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('.views')) expand(false)
    })
    const active = (k) => {
      for (const b of all('.views button:not([data-key=more]),.court'))
        b.setAttribute('aria-pressed', String(b.dataset.key === k))
      const [name, note] = captions[k] || captions.axon
      $('.caption span').textContent = '1988  ·  ' + name
      $('.caption p').textContent = note
    }
    const paintCut = (v) => {
      const value = Number(v)
      $('.ruler').style.setProperty('--cut', value + '%')
      $('#readout').innerHTML = value.toFixed(1) + '<small>%</small>'
      input.setAttribute('aria-valuetext', value + '%')
    }
    let followCut = false
    engine.onSlice = (v) => {
      if (!followCut) return
      paintCut(v)
      if (v === engine.slicer.goal) followCut = false
    }
    const setCut = (v, animate = false) => {
      input.value = v
      engine.slicer.set(v)
      followCut = animate && engine.slicer.value !== engine.slicer.goal
      paintCut(followCut ? engine.slicer.value : v)
    }
    let savedCut = 28,
      inside = false
    const defaults = {
      section: 45,
      rooms: 28,
      alley: 0,
      roof: 0,
      court: 0,
      facade: 0,
      corner: 0,
      aerials: 0,
      hall: 41,
    }
    const view = (k) => {
      const detail = Object.hasOwn(defaults, k)
      if (!inside) savedCut = input.value
      setCut(detail ? defaults[k] : savedCut, k === 'section')
      inside = detail
      active(k)
      engine.goto(k)
      if (k === 'alley') markStreet(0)
    }
    const walk = $('#walk')
    function markStreet(arm) {
      all('[data-arm]').forEach((b) =>
        b.setAttribute('aria-pressed', String(Number(b.dataset.arm) === arm)),
      )
      $('.caption span').textContent = arm ? '1988  ·  龙津路雨夜暗巷' : '1988  ·  光明街雨夜暗巷'
    }
    engine.street.onMove = (d) => {
      walk.value = ((21.42 - d) * 100) / 15.51
      walk.style.setProperty('--position', walk.value + '%')
    }
    walk.oninput = () => {
      engine.interrupt()
      engine.street.target = 21.42 - Number(walk.value) * 0.1551
    }
    all('[data-arm]').forEach(
      (b) =>
        (b.onclick = () => {
          engine.interrupt()
          const arm = Number(b.dataset.arm)
          markStreet(arm)
          engine.street.reset(arm)
        }),
    )
    $('.leave-street').onclick = () => view('axon')
    engine.onSlow = (value) => $('[data-key=slow]').setAttribute('aria-pressed', String(value))
    engine.onSlow(false)
    input.oninput = () => {
      engine.interrupt()
      savedCut = input.value
      setCut(input.value)
    }
    input.onkeydown = (e) => {
      if (
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(e.key)
      ) {
        e.preventDefault()
        const step = e.key.startsWith('Page') || e.shiftKey ? 10 : 1
        input.value = Number(input.value) + (/Right|Up/.test(e.key) ? step : -step)
        input.oninput()
      }
    }
    for (const b of all('[data-mode]'))
      b.onclick = () => {
        const v = Number(b.dataset.mode)
        for (const a of all('[data-mode]')) a.setAttribute('aria-pressed', String(a === b))
        document.body.classList.toggle('dawn', !!v)
        engine.fx.switchTo(v)
      }

    const clean = (on) => {
      expand(false)
      if (dialog.open) dialog.close()
      el.inert = on
      document.body.classList.toggle('clean', on)
    }
    const isClean = () => document.body.classList.contains('clean')
    let lastTouch = -Infinity
    const canvas = engine.renderer.domElement
    canvas.addEventListener('dblclick', () => clean(false))
    canvas.addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'touch' || !isClean()) return
      if (e.timeStamp - lastTouch < 370) clean(false)
      lastTouch = e.timeStamp
    })
    $('[data-key=sound]').setAttribute('aria-pressed', 'false')
    for (const b of all('[data-key]'))
      b.onclick = async () => {
        const k = b.dataset.key
        if (k === 'more') return expand(extra.hidden)
        expand(false)
        if (captions[k]) view(k === 'rooms' && engine.mode === k ? 'axon' : k)
        if (k === 'flight' || k === 'film') return engine.tour.start(k === 'flight')
        if (k === 'fly') {
          if (
            !['roof', 'axon', 'aerials', 'corner', 'plan'].includes(engine.mode) ||
            (engine.mode !== 'roof' && engine.camera.zoom > 2)
          )
            view('roof')
          engine.flyover.call()
          b.classList.remove('called')
          void b.offsetWidth
          b.classList.add('called')
        }
        if (k === 'sound') b.setAttribute('aria-pressed', String(engine.flyover.sound.toggle()))
        if (k === 'clean') clean(true)
        if (k === 'slow') {
          const on = !engine.slowOrbit
          if (on && !['axon', 'corner'].includes(engine.mode)) view('axon')
          engine.slow(on)
        }
        if (k === 'quality') {
          engine.setQuality(engine.quality === 'fine' ? 'smooth' : 'fine')
          b.querySelector('span').textContent = engine.quality === 'fine' ? '精装' : '流畅'
          b.setAttribute('aria-label', '画质切换 · ' + b.textContent)
        }
        if (k === 'reset') {
          view('axon')
          setCut(28)
          $('[data-mode="0"]').click()
        }
        if (k === 'info') dialog.showModal()
        if (k === 'close') dialog.close()
        if (k === 'full') {
          try {
            if (document.fullscreenElement) await document.exitFullscreen()
            else await document.documentElement.requestFullscreen()
          } catch {
            clean(true)
          }
        }
      }
    document.addEventListener('fullscreenchange', () => {
      const b = $('[data-key=full]')
      b.dataset.tip = document.fullscreenElement ? '退出全屏' : '全屏'
      b.setAttribute('aria-label', b.dataset.tip)
    })
    dialog.onclick = (e) => {
      const b = dialog.getBoundingClientRect()
      if (
        e.target === dialog &&
        (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      )
        dialog.close()
    }
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || dialog.open) return
      if (e.code === 'KeyH' || e.key.toLowerCase() === 'h') clean(!isClean())
      if (engine.tour.active) return
      if (e.key === 'Escape') {
        if (isClean()) clean(false)
        else if (!extra.hidden) expand(false)
        else if (inside || engine.slowOrbit) view('axon')
      }
    })
    tourPlayer(el, engine, icon, clean)
    const compass = $('.dial')
    function rotate() {
      compass.style.transform = 'rotate(' + -engine.controls.getAzimuthalAngle() + 'rad)'
    }
    engine.controls.addEventListener('change', rotate)
    rotate()
    active('axon')
    setCut(28)
    const openHash = () => {
      const key = location.hash.slice(1)
      if (engine.tour.active) engine.tour.stop()
      if (key === 'tour' || key === 'flight') return engine.tour.start(key === 'flight')
      if (key === 'alley-dawn') {
        view('alley')
        $('[data-mode="1"]').click()
      } else if (Object.hasOwn(captions, key) || !key) view(key || 'axon')
    }
    if (location.hash) openHash()
    window.addEventListener('hashchange', openHash)
  }
}
