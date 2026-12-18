import './ui/style.css'
import './ui/cinema.css'
import { Engine } from './core/Engine.js'
import { GalleryHUD } from './ui/GalleryHUD.js'

requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    try {
      const engine = new Engine(document.getElementById('viewport'))
      new GalleryHUD(document.getElementById('hud'), engine)
      document.getElementById('gallery').classList.add('ready')
      if (import.meta.env.DEV) window.__exhibit = engine
    } catch (err) {
      console.error(err)
      document.querySelector('.loading').textContent =
        '无法启动三维展品，请启用 WebGL 2 和硬件加速后重试。'
    }
  }),
)
