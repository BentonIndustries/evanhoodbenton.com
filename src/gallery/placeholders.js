// Stand-ins, used for any entry in collection.json whose "src" is empty.
// Delete this file (and its imports) once every entry has a real file.

function random (seed) {
  let s = (seed + 1) * 0x9e3779b9 >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const palettes = [
  ['#22333b', '#5e7c88', '#c9b79c', '#e8dfd0', '#b5562f'],
  ['#3a2e39', '#8c5e58', '#d9a679', '#efe3d0', '#4f6d7a'],
  ['#1f3a3d', '#4d7c74', '#a9bfa5', '#ece7d8', '#d98f4e'],
  ['#2b2d42', '#6c7a9c', '#bcc4d6', '#eeebe4', '#c8553d']
]

export function paintPlaceholder (index, aspect, long = 1024) {
  const w = Math.round(aspect >= 1 ? long : long * aspect)
  const h = Math.round(aspect >= 1 ? long / aspect : long)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  const r = random(index * 7 + 3)
  const p = palettes[index % palettes.length]
  const kind = index % 3

  g.fillStyle = p[3]
  g.fillRect(0, 0, w, h)
  if (kind === 0) { // land and sky
    const horizon = h * (0.55 + r() * 0.15)
    const sky = g.createLinearGradient(0, 0, 0, horizon)
    sky.addColorStop(0, p[1]); sky.addColorStop(0.75, p[2]); sky.addColorStop(1, p[3])
    g.fillStyle = sky
    g.fillRect(0, 0, w, horizon)
    g.fillStyle = p[4]
    g.beginPath(); g.arc(w * (0.3 + r() * 0.4), horizon * 0.72, Math.min(w, h) * 0.07, 0, 7); g.fill()
    for (let k = 0; k < 4; k++) {
      const y = horizon + (h - horizon) * k / 4 - h * 0.03
      const a = r() * 6; const b = r() * 6
      g.fillStyle = p[0]
      g.globalAlpha = 0.35 + k * 0.2
      g.beginPath(); g.moveTo(0, h)
      for (let x = 0; x <= w; x += 6) g.lineTo(x, y + Math.sin(x / w * 5 + a) * h * 0.025 + Math.sin(x / w * 13 + b) * h * 0.01)
      g.lineTo(w, h); g.fill()
    }
  } else if (kind === 1) { // stacked colour
    let y = h * 0.06
    const order = [0, 4, 1, 2]
    for (let k = 0; k < 4; k++) {
      const bh = h * (0.14 + r() * 0.11)
      g.globalAlpha = 0.92
      g.fillStyle = p[order[k]]
      g.fillRect(w * 0.07, y, w * 0.86, Math.min(bh, h * 0.94 - y))
      y += bh + h * 0.02
    }
  } else { // arcs
    const cx = w * (0.35 + r() * 0.3)
    for (let k = 7; k > 0; k--) {
      g.fillStyle = [p[0], p[2], p[1], p[3], p[4], p[2], p[0], p[1]][k]
      g.beginPath(); g.arc(cx, h * 0.96, Math.hypot(w, h) * 0.105 * k, 0, 7); g.fill()
    }
  }
  // brush texture
  g.globalAlpha = 0.05
  for (let k = 0; k < 2600; k++) {
    g.fillStyle = r() > 0.5 ? '#fff' : '#000'
    g.fillRect(r() * w, r() * h, w * (0.02 + r() * 0.08), 1 + r() * 2)
  }
  g.globalAlpha = 1
  return c
}

/** Stand-in photo for a song, in a few shapes, since real ones will vary. */
export const trackPlaceholder = i => paintPlaceholder([3, 7, 5, 4][i % 4], [1.5, 0.8, 1, 1.33][i % 4])

const toneUrls = []
/** A slow, soft 32-second loop, pitched differently for each song. Returns a URL for a WAV made in memory. */
export function placeholderTone (index = 0) {
  if (toneUrls[index]) return toneUrls[index]
  const pitch = [1, 1.335, 0.841, 1.189][index % 4]
  const rate = 22050
  const step = 8 * rate
  const n = step * 4
  const mix = new Float32Array(n)
  const chords = [[110, 220, 261.63, 329.63], [87.31, 174.61, 261.63, 349.23], [130.81, 196, 261.63, 392], [98, 196, 246.94, 293.66]]
  chords.forEach((notes, c) => notes.forEach((note, k) => {
    const f = note * pitch
    const len = 11 * rate
    const start = c * step + k * (0.2 + (index % 4) * 0.35) * rate
    for (let i = 0; i < len; i++) {
      const t = i / rate
      const env = Math.min(1, t / 1.8) * Math.pow(1 - i / len, 1.6)
      const v = Math.sin(6.28318 * f * t) + 0.35 * Math.sin(6.28318 * f * 2.003 * t) * Math.exp(-t / 3)
      mix[Math.floor(start + i) % n] += v * env * 0.09 // wraps, so the loop has no seam
    }
  }))
  const buf = new DataView(new ArrayBuffer(44 + n * 2))
  const text = (o, s) => [...s].forEach((ch, i) => buf.setUint8(o + i, ch.charCodeAt(0)))
  text(0, 'RIFF'); buf.setUint32(4, 36 + n * 2, true); text(8, 'WAVEfmt ')
  buf.setUint32(16, 16, true); buf.setUint16(20, 1, true); buf.setUint16(22, 1, true)
  buf.setUint32(24, rate, true); buf.setUint32(28, rate * 2, true)
  buf.setUint16(32, 2, true); buf.setUint16(34, 16, true)
  text(36, 'data'); buf.setUint32(40, n * 2, true)
  for (let i = 0; i < n; i++) buf.setInt16(44 + i * 2, Math.max(-1, Math.min(1, mix[i])) * 32000, true)
  toneUrls[index] = URL.createObjectURL(new Blob([buf.buffer], { type: 'audio/wav' }))
  return toneUrls[index]
}
