import { START, canStand, route } from './plan.js'

const KEYS = {
  KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b',
  KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr'
}
const calm = matchMedia('(prefers-reduced-motion: reduce)')

/**
 * Walking. Mouse: click to look around freely, WASD to move, Esc to let go.
 * Touch: drag to look, tap a spot or a picture to walk there.
 */
export class Controls {
  constructor (el, { onPick, onLock }) {
    Object.assign(this, { el, onPick, onLock, x: START.x, z: START.z, yaw: START.yaw, pitch: 0, vx: 0, vz: 0 })
    this.down = new Set()
    this.path = null
    this.locked = false
    this.moved = true
    this.off = new AbortController()
    const on = (t, e, f, o) => t.addEventListener(e, f, { signal: this.off.signal, ...o })

    on(window, 'keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const k = KEYS[e.code]
      if (k) { this.down.add(k); this.path = null; e.preventDefault() }
      if (e.code.startsWith('Shift')) this.down.add('fast')
    })
    on(window, 'keyup', e => {
      this.down.delete(KEYS[e.code])
      if (e.code.startsWith('Shift')) this.down.delete('fast')
    })
    on(window, 'blur', () => this.down.clear())
    on(document, 'pointerlockchange', () => {
      this.locked = document.pointerLockElement === el
      onLock(this.locked)
    })

    let drag = null
    on(el, 'pointerdown', e => {
      if (this.locked || !e.isPrimary) return
      drag = { x: e.clientX, y: e.clientY, far: 0 }
      el.setPointerCapture(e.pointerId)
    })
    on(el, 'pointermove', e => {
      if (this.locked) return this.look(e.movementX * 0.0021, e.movementY * 0.0021)
      if (!drag || !e.isPrimary) return
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      drag.x = e.clientX; drag.y = e.clientY
      drag.far += Math.abs(dx) + Math.abs(dy)
      // Dragging pulls the view with the finger.
      if (drag.far > 6) { this.look(-dx * 0.0042, -dy * 0.0042); if (this.path) this.path.face = null }
    })
    on(el, 'pointerup', e => {
      const tap = drag && drag.far <= 6
      drag = null
      if (!tap || !e.isPrimary) return
      const r = el.getBoundingClientRect()
      const at = [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]
      if (e.pointerType === 'mouse' && !this.noLock) this.lock()
      else onPick(...at)
    })
    on(el, 'pointercancel', () => { drag = null })
    on(el, 'click', () => { if (this.locked && this.lockedAt < performance.now() - 200) onPick(0, 0) })
  }

  lock () {
    this.lockedAt = performance.now()
    try {
      const p = this.el.requestPointerLock?.()
      if (!this.el.requestPointerLock) this.noLock = true
      // Refused (some embedded browsers): drag and click still work.
      p?.catch(e => { if (e.name !== 'SecurityError') this.noLock = true })
    } catch { this.noLock = true }
  }

  look (dx, dy) {
    this.yaw -= dx
    this.pitch = Math.max(-1.1, Math.min(1.1, this.pitch - dy))
    this.moved = true
  }

  /** Walk to a spot, round corners and through doorways, then turn to face something. */
  goTo (x, z, face) {
    if (!canStand(x, z)) { // a tap right by a wall or bench: as near as you can get
      let best = null
      for (let r = 0.1; r < 1.2 && !best; r += 0.1) {
        for (let a = 0; a < 6.28 && !best; a += 0.4) {
          const p = [x + Math.cos(a) * r, z + Math.sin(a) * r]
          if (canStand(...p)) best = p
        }
      }
      if (!best) return
      [x, z] = best
    }
    if (calm.matches) {
      this.x = x; this.z = z
      if (face) [this.yaw, this.pitch] = this.aim(face)
      this.moved = true
      return
    }
    this.path = { steps: route(this.x, this.z, x, z), face, stuck: 0 }
  }

  aim ([x, y, z]) {
    const dx = x - this.x; const dz = z - this.z
    return [Math.atan2(-dx, -dz), Math.atan2(y - 1.6, Math.hypot(dx, dz))]
  }

  step (dt) {
    const k = this.down
    const turn = (k.has('tl') ? 1 : 0) - (k.has('tr') ? 1 : 0)
    if (turn) this.look(-turn * 1.7 * dt, 0)

    let tx = 0; let tz = 0
    const speed = k.has('fast') ? 4.2 : 2.3
    const f = (k.has('f') ? 1 : 0) - (k.has('b') ? 1 : 0)
    const s = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0)
    if (f || s) {
      const n = speed / Math.hypot(f, s)
      tx = (-Math.sin(this.yaw) * f + Math.cos(this.yaw) * s) * n
      tz = (-Math.cos(this.yaw) * f - Math.sin(this.yaw) * s) * n
    } else if (this.path) {
      const p = this.path
      const [gx, gz] = p.steps[0]
      const dx = gx - this.x; const dz = gz - this.z
      const d = Math.hypot(dx, dz)
      const last = p.steps.length === 1
      if (d < (last ? 0.04 : 0.12) || p.stuck > 0.5) {
        p.steps.shift()
        p.stuck = 0
        if (!p.steps.length) { this.path = null; if (p.face) this.turning = p.face }
      } else {
        const v = last ? Math.min(3, d * 2.6 + 0.12) : 3
        tx = dx / d * v; tz = dz / d * v
        if (p.face && last && d < 2.5) this.ease(p.face, dt * 2.4)
        else if (p.face && d > 0.5) this.ease([gx, 1.6, gz], dt * 2.6)
      }
    }
    if (this.turning) {
      if (k.size || this.path || this.ease(this.turning, dt * 4)) this.turning = null
    }

    const a = 1 - Math.exp(-dt * 9)
    this.vx += (tx - this.vx) * a
    this.vz += (tz - this.vz) * a
    if (Math.hypot(this.vx, this.vz) < 0.004) { this.vx = this.vz = 0; return }
    // Each axis on its own, so you slide along walls instead of sticking.
    const nx = this.x + this.vx * dt
    const nz = this.z + this.vz * dt
    let blocked = 0
    if (canStand(nx, this.z)) this.x = nx; else { this.vx = 0; blocked++ }
    if (canStand(this.x, nz)) this.z = nz; else { this.vz = 0; blocked++ }
    if (this.path) this.path.stuck = blocked ? this.path.stuck + dt : 0
    this.moved = true
  }

  ease (face, k) {
    const [yaw, pitch] = this.aim(face)
    const d = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw))
    const e = pitch - this.pitch
    this.yaw += d * Math.min(1, k)
    this.pitch += e * Math.min(1, k)
    this.moved = true
    return Math.abs(d) + Math.abs(e) < 0.004
  }

  dispose () {
    this.off.abort()
    if (document.pointerLockElement === this.el) document.exitPointerLock()
  }
}
