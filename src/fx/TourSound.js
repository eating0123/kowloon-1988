import passage from '../soundtrack/passage.m4a'
import montage from '../soundtrack/montage.m4a'

// A Pages edge can return the whole M4A with HTTP 200 for a byte-range
// request. Decode it once so scrubbing never depends on network seekability.
export class TourSound {
  muted = false
  async open(tour) {
    const url = tour.continuous ? passage : montage
    const context = (this.context ??= new AudioContext())
    if (context.state === 'suspended' && navigator.userActivation?.isActive === false) {
      this.muted = true
      throw new Error('Click the speaker to enable audio')
    }
    // Unlock before waiting for the track to arrive on mobile browsers.
    const unlocked = context.resume()
    if (this.url !== url) {
      this.stop()
      this.buffer = null
      this.url = url
      this.loading = fetch(url)
        .then((response) => {
          if (!response.ok) throw new Error('Soundtrack unavailable')
          return response.arrayBuffer()
        })
        .then((data) => context.decodeAudioData(data))
    }
    try {
      const [buffer] = await Promise.all([this.loading, unlocked])
      if (this.url !== url) return
      this.buffer = buffer
      this.sync(tour)
    } catch (error) {
      if (this.url !== url) return
      this.url = null
      throw error
    }
  }
  stop() {
    if (!this.node) return
    this.node.stop()
    this.node.disconnect()
    this.node = null
  }
  sync(tour) {
    this.stop()
    if (!tour.playing || !this.buffer || this.muted || document.hidden) return
    const node = this.context.createBufferSource()
    node.buffer = this.buffer
    node.connect(this.context.destination)
    this.offset = this.context.currentTime - tour.elapsed
    node.start(0, tour.elapsed)
    this.node = node
  }
  follow(tour) {
    if (this.node && Math.abs(this.context.currentTime - this.offset - tour.elapsed) > 0.21) {
      this.sync(tour)
    }
  }
}
