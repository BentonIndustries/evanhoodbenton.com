import * as THREE from 'three'
import { canvas, texture, FONT, INK } from './textures.js'
import youtube from '../assets/youtube.png'
import instagram from '../assets/instagram.png'

const ICONS = { YouTube: youtube, Instagram: instagram }
const TILT = -0.32

/** Links, as museum signs on slim posts. Clicking one opens it. */
export function buildSigns (links, places, { add, box, M, matte, clickable, world }) {
  return links.slice(0, places.length).map((link, i) => {
    const { x, z } = places[i]
    add(new THREE.CylinderGeometry(0.15, 0.16, 0.022, 40), M.black, x, 0.011, z)
    add(new THREE.CylinderGeometry(0.013, 0.013, 1.1, 14), M.metal, x, 0.56, z)
    const g = new THREE.Group()
    g.position.set(x, 1.17, z + 0.01)
    g.rotation.set(TILT, -Math.sign(x) * 0.16, 0, 'YXZ')
    world.add(g)
    const w = 0.62; const h = 0.42
    clickable(box(w + 0.03, h + 0.03, 0.022, M.black, 0, 0, 0, g), { link: i })

    const [c, p] = canvas(930, 630)
    const paint = icon => {
      p.fillStyle = '#fbfaf7'
      p.fillRect(0, 0, 930, 630)
      p.textAlign = 'center'
      p.fillStyle = INK
      p.font = `600 104px ${FONT}`
      p.fillText(link.name, 465, 480)
      if (!icon) return
      const ih = 190
      const iw = ih * icon.naturalWidth / icon.naturalHeight
      p.drawImage(icon, 465 - iw / 2, 130, iw, ih)
    }
    paint()
    const map = texture(c)
    clickable(add(new THREE.PlaneGeometry(w, h, 6, 4), matte('#ffffff', { map }), 0, 0, 0.0125, g), { link: i })
    const loaded = (async () => {
      if (!ICONS[link.name]) return
      const icon = new Image()
      icon.src = ICONS[link.name]
      await icon.decode()
      paint(icon)
      map.needsUpdate = true
    })().catch(() => {})
    return { x, z, loaded }
  })
}
