import { CONSOLE, MUSIC, DOOR_Z, roomAt } from './plan.js'
import { placeholderTone } from './placeholders.js'

/**
 * Plays the tracks from the record console. From the art room you hear it
 * through the doorway, quiet and muffled; it opens up as you walk in.
 */
export class Sound {
  constructor (ctx, tracks, onChange) {
    Object.assign(this, { ctx, tracks, onChange, index: 0, playing: false, muted: false, failed: 0 })
    if (!ctx || !tracks.length) return
    this.el = new Audio()
    this.el.preload = 'auto'
    this.el.addEventListener('ended', () => this.next())
    this.el.addEventListener('playing', () => { this.failed = 0; this.report(true) })
    this.el.addEventListener('error', () => { // missing file: move on, but not for ever
      if (!this.el.getAttribute('src')) return
      console.warn(`Could not play ${this.track.src}`)
      if (this.wanted && ++this.failed < this.tracks.length) this.next()
    })
    this.el.addEventListener('pause', () => this.report(false))
    this.filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 600, Q: 0.4 })
    this.pan = ctx.createStereoPanner?.()
    this.gain = new GainNode(ctx, { gain: 0 })
    let n = ctx.createMediaElementSource(this.el).connect(this.filter)
    if (this.pan) n = n.connect(this.pan)
    n.connect(this.gain).connect(ctx.destination)
    this.load(0)
    this.play()
  }

  get track () { return this.tracks[this.index] }
  report (playing) { this.playing = playing; this.onChange() }

  load (i) {
    this.index = i
    this.el.src = this.track.src || placeholderTone(i)
    this.el.loop = this.tracks.length === 1
    if (this.spot) this.hear(...this.spot)
    this.onChange()
  }

  play () {
    if (!this.el) return
    this.wanted = true
    this.ctx.resume()
    this.el.play().catch(() => {}) // retried on the visitor's next click or key
  }

  /** Called on every click or key, in case the browser held the sound back. */
  nudge () { if (this.wanted && (!this.playing || this.ctx.state !== 'running')) this.play() }

  toggle () {
    if (!this.el) return
    if (this.playing) { this.wanted = false; this.el.pause() } else this.play()
  }

  next () {
    if (!this.el) return
    this.load((this.index + 1) % this.tracks.length)
    this.play()
  }

  /** Choose a song. Choosing the one that's on pauses or resumes it. */
  select (i) {
    if (!this.el || !this.tracks[i]) return
    if (i === this.index) return this.toggle()
    this.load(i)
    this.play()
  }

  hear (x, z, yaw) {
    if (!this.el) return
    this.spot = [x, z, yaw]
    const room = roomAt(x, z)
    const here = room === 'music'
    // Outside, the sound seems to come from the doorway.
    const sx = here ? CONSOLE.x : MUSIC.x0
    const d = Math.hypot(sx - x, DOOR_Z - z)
    const level = here ? 0.95 / (1 + d * 0.13) : (room === 'art' ? 0.5 : 0.16) / (1 + d * d * 0.09)
    const cutoff = here ? 18000 : 500 + 3500 * Math.exp(-d * 0.7)
    const angle = Math.atan2(sx - x, -(DOOR_Z - z)) + yaw
    const t = this.ctx.currentTime
    // Each song's own volume evens out recordings made at different levels.
    this.gain.gain.setTargetAtTime(this.muted ? 0 : Math.min(1, level * (this.track.volume ?? 1)), t, 0.15)
    this.filter.frequency.setTargetAtTime(cutoff, t, 0.2)
    this.pan?.pan.setTargetAtTime(Math.sin(angle) * (here ? 0.35 : 0.6) * Math.min(1, d), t, 0.1)
  }

  dispose () {
    if (!this.el) return
    this.wanted = false
    this.el.pause()
    this.gain.disconnect()
    this.el.removeAttribute('src')
  }
}
