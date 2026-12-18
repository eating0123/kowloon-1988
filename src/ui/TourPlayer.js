import { TourSound } from '../fx/TourSound.js'
import './tour.css'

function clock(t) {
  return [Math.floor(t / 60), Math.floor(t % 60)].map((v) => String(v).padStart(2, '0')).join(':')
}

export function tourPlayer(root, engine, icon, clean) {
  const tour = engine.tour
  let button
  const audio = new TourSound()
  const panel = document.createElement('section')
  panel.className = 'tourPanel glass'
  panel.setAttribute('aria-label', '雨夜穿行放映控制')
  panel.innerHTML = `
 <div class="filmInfo"><span></span><time></time></div>
 <div class="filmBar">
 <button class="transport"></button>
 <div class="scrub">
  <i></i><div class="marks"></div>
  <input type="range" min="0" max="${tour.duration}" value="0" step=".01" aria-label="穿行放映进度">
 </div>
 <button class="nextShot" aria-label="下一镜">${icon('next')}</button>
 <button class="music" aria-label="放映声音">${icon('sound', 18)}</button>
 <button class="exitFilm" aria-label="退出放映">${icon('close', 18)}<span>退出</span></button>
 </div>`
  root.append(panel)
  const find = (s) => panel.querySelector(s)
  const input = find('input'),
    transport = find('.transport'),
    music = find('.music')
  const label = find('.filmInfo span'),
    time = find('time')
  let timeout,
    resume = false
  function reveal() {
    if (!tour.active) return
    panel.classList.remove('quiet')
    clearTimeout(timeout)
    if (tour.playing) timeout = setTimeout(() => panel.classList.add('quiet'), 2600)
  }
  function updateSound() {
    music.setAttribute('aria-pressed', String(!audio.muted))
  }
  function unlock() {
    audio.open(tour).catch(() => {
      audio.muted = true
      updateSound()
    })
  }
  function jump(t) {
    tour.seek(t)
    audio.sync(tour)
    reveal()
  }
  function toggle() {
    if (tour.elapsed >= tour.duration) jump(0)
    tour.pause()
  }
  tour.onChange = (event) => {
    document.body.classList.toggle('touring', tour.active)
    if (!tour.active) {
      clean(false)
      clearTimeout(timeout)
      audio.sync(tour)
      if (panel.contains(document.activeElement)) button.focus({ preventScroll: true })
      return
    }
    transport.setAttribute('aria-label', tour.playing ? '暂停放映' : '继续放映')
    transport.innerHTML = icon(tour.playing ? 'pause' : 'film', 18)
    if (event === 'start') {
      button = root.querySelector(tour.continuous ? '[data-key=flight]' : '[data-key=film]')
      input.max = tour.duration
      input.value = 0
      find('.marks').innerHTML = tour.shots
        .slice(1)
        .map((s) => '<b style="left:' + (s.start * 100) / tour.duration + '%"></b>')
        .join('')
      find('.nextShot').setAttribute('aria-label', tour.continuous ? '下一段航程' : '下一镜')
      if (!audio.muted) unlock()
      updateSound()
      if (button.matches(':focus-visible')) transport.focus({ preventScroll: true })
    } else audio.sync(tour)
    reveal()
  }
  tour.onTime = (seconds, shot) => {
    const title = String(shot.index + 1).padStart(2, '0') + '　' + shot.name
    if (label.textContent !== title) label.textContent = title
    const timing = clock(seconds) + ' / ' + clock(tour.duration)
    if (time.textContent !== timing) time.textContent = timing
    input.value = seconds
    input.setAttribute('aria-valuetext', shot.name + ' ' + timing)
    panel.style.setProperty('--progress', (seconds / tour.duration) * 100 + '%')
    audio.follow(tour)
  }
  transport.onclick = toggle
  find('.exitFilm').onclick = () => tour.stop()
  find('.nextShot').onclick = () => jump(tour.shots[tour.current.index + 1]?.start ?? 0)
  music.onclick = () => {
    audio.muted = !audio.muted
    if (!audio.muted) unlock()
    else audio.sync(tour)
    updateSound()
  }
  input.onpointerdown = () => {
    resume = tour.playing
    tour.pause(true)
  }
  function finishScrub() {
    if (resume && tour.active && tour.elapsed < tour.duration) tour.pause(false)
    resume = false
  }
  input.oninput = () => jump(+input.value)
  input.onchange = finishScrub
  input.onlostpointercapture = finishScrub
  document.addEventListener('pointermove', reveal)
  document.addEventListener('pointerdown', reveal)
  document.addEventListener('visibilitychange', () => audio.sync(tour))
  document.addEventListener('keydown', (e) => {
    if (!tour.active || e.metaKey || e.ctrlKey || e.altKey) return
    reveal()
    if (e.code === 'Escape') {
      tour.stop()
      e.preventDefault()
    }
    if (e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat) toggle()
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      jump(tour.elapsed + (e.key === 'ArrowRight' ? 3 : -3))
    }
  })
}
