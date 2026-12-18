import passage from '../soundtrack/passage.m4a'
import montage from '../soundtrack/montage.m4a'

// The web versions are pre-rendered from the same stereo masters as the MP4s.
// Instantiating a decoder only on play leaves the interactive gallery silent.
export class TourSound {
  muted = false
  tracks = new Map()
  async open(tour) {
    const key = tour.continuous ? 'passage' : 'montage'
    if (!this.tracks.has(key)) this.tracks.set(key, new Audio(tour.continuous ? passage : montage))
    const track = (this.track = this.tracks.get(key))
    this.align(tour)
    if (tour.playing && !this.muted && !document.hidden) {
      try {
        await track.play()
      } catch (error) {
        if (error.name !== 'AbortError') throw error
      }
    }
  }
  align(tour) {
    if (this.track && Math.abs(this.track.currentTime - tour.elapsed) > 0.035)
      this.track.currentTime = tour.elapsed
  }
  sync(tour) {
    const track = this.track
    if (!track) return
    if (!tour.active || !tour.playing || this.muted || document.hidden) track.pause()
    else {
      this.align(tour)
      if (track.paused) track.play().catch(() => {})
    }
  }
  follow(tour) {
    if (this.track && !this.track.paused && Math.abs(this.track.currentTime - tour.elapsed) > 0.21)
      this.align(tour)
  }
}
