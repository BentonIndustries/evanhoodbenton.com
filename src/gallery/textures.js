import * as THREE from 'three'

export const FONT = "Avenir, 'Avenir Next', 'Nunito Sans', Helvetica, Arial, sans-serif"
export const INK = '#2c3e50'

export function canvas (w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

export function texture (c, repeat = false) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** Oak boards, 4 m square, running away from the entrance. */
export function oak () {
  const S = 1536
  const [c, g] = canvas(S, S)
  const boards = 26
  const bw = S / boards
  for (let b = 0; b < boards; b++) {
    // Two boards per row, wrapping round the edge so the pattern repeats unseen.
    const start = Math.random() * S
    const cut = S * (0.35 + Math.random() * 0.3)
    for (const [from, len] of [[start, cut], [start + cut, S - cut]]) {
      const l = 57 + Math.random() * 8
      const strip = (x, y, w, h) => { for (const o of [0, -S, -2 * S]) g.fillRect(x, y + o, w, h) }
      g.fillStyle = `hsl(${31 + Math.random() * 4} ${27 + Math.random() * 7}% ${l}%)`
      strip(b * bw, from, bw, len)
      for (let k = 0; k < 26; k++) {
        g.fillStyle = `hsla(28 35% ${Math.random() > 0.4 ? 40 : 74}% / ${0.04 + Math.random() * 0.09})`
        strip(b * bw + Math.random() * (bw - 2.6), from, 0.6 + Math.random() * 2, len)
      }
      g.fillStyle = 'rgba(50,30,15,.5)'
      strip(b * bw, from, bw, 1.2)
    }
    g.fillStyle = 'rgba(50,30,15,.42)'
    g.fillRect(b * bw, 0, 1.2, S)
  }
  return texture(c, true)
}

export function carpet () {
  const S = 512
  const [c, g] = canvas(S, S)
  const img = g.createImageData(S, S)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 62 + Math.random() * 34
    img.data[i] = v * 1.02; img.data[i + 1] = v * 0.97; img.data[i + 2] = v * 0.95; img.data[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  return texture(c, true)
}

/** Soft rectangular shadow, stretched behind frames and under furniture. */
export function shadow () {
  const [c, g] = canvas(256, 256)
  g.filter = 'blur(18px)'
  g.fillStyle = '#000'
  g.fillRect(48, 48, 160, 160)
  if (!('filter' in g)) return null
  return texture(c)
}

export function wrap (g, text, x, y, max, line) {
  let row = ''
  for (const word of text.split(' ')) {
    if (row && g.measureText(row + word).width > max) { g.fillText(row.trimEnd(), x, y); y += line; row = '' }
    row += word + ' '
  }
  if (row.trim()) { g.fillText(row.trimEnd(), x, y); y += line }
  return y
}

/** The card beside a work. */
export function label (w) {
  const [c, g] = canvas(750, 450)
  g.fillStyle = '#fbfaf7'
  g.fillRect(0, 0, 750, 450)
  g.fillStyle = INK
  g.font = `600 60px ${FONT}`
  let y = w.title ? wrap(g, w.title, 48, 96, 654, 66) : 76
  g.font = `42px ${FONT}`
  g.fillStyle = '#4b5a68'
  const facts = [w.medium, w.year].filter(Boolean).join(', ')
  if (facts) y = wrap(g, facts, 48, y, 654, 52)
  if (w.note) { g.font = `36px ${FONT}`; wrap(g, w.note, 48, y + 14, 654, 46) }
  return texture(c)
}

/** Lettering applied straight to a wall. */
export function lettering (rows, w, h, color) {
  const [c, g] = canvas(w, h)
  g.fillStyle = color
  for (const [text, size, y, weight = 400, align = 'left'] of rows) {
    g.font = `${weight} ${size}px ${FONT}`
    g.textAlign = align
    g.fillText(text, align === 'center' ? w / 2 : 4, y)
  }
  return texture(c)
}
