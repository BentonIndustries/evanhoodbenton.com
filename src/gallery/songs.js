import * as THREE from 'three'
import { MUSIC, DOOR_Z } from './plan.js'
import { canvas, texture, wrap, FONT } from './textures.js'

const CREAM = '#efe6d6'

function sleeveArt (track) {
  const [c, g] = canvas(512, 512)
  g.fillStyle = '#d8cbb4'
  g.fillRect(0, 0, 512, 512)
  const p = track.picture
  if (p) { // fill the square, trimming whichever sides stick out
    const w = p.naturalWidth || p.width
    const h = p.naturalHeight || p.height
    const s = Math.min(w, h)
    g.drawImage(p, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 512, 512)
  } else {
    g.fillStyle = '#2f3f45'
    g.font = `600 58px ${FONT}`
    wrap(g, track.title, 44, 96, 424, 66)
  }
  return texture(c)
}

function centred (rows, w, h) {
  const [c, g] = canvas(w, h)
  g.fillStyle = CREAM
  g.textAlign = 'center'
  for (const [text, size, y, weight, alpha] of rows) {
    if (!text) continue
    let s = size
    do g.font = `${weight} ${s}px ${FONT}`; while (g.measureText(text).width > w - 20 && (s -= 2) > 14)
    g.globalAlpha = alpha
    g.fillText(text, w / 2, y)
  }
  return texture(c)
}

/** A record's label: "Album - Song" goes on two lines. */
const two = title => {
  const [a, b] = title.split(' - ')
  return b ? [[a, 40, 44, 400, 0.8], [b, 50, 98, 500, 1]] : [[title, 50, 50, 500, 1]]
}

/**
 * The shelf of records on the south wall, and the photo and song name above
 * the record player. `kit` is the room builder's own helpers.
 */
export function buildSongs (tracks, { world, add, box, M, matte, clickable, keep }) {
  // --- Records to choose from ---
  const cols = Math.max(6, Math.ceil(tracks.length / 3))
  const step = Math.min(0.72, 5.7 / cols)
  const size = step * 0.76
  const rows = Math.ceil(tracks.length / cols)
  const drop = size + 0.24
  const wall = MUSIC.z1
  const centre = (MUSIC.x0 + MUSIC.x1) / 2
  const places = tracks.map((t, i) => {
    const row = Math.floor(i / cols)
    const inRow = Math.min(cols, tracks.length - row * cols)
    // You face this wall looking south, so left to right runs towards -x.
    const x = centre - ((i % cols) - (inRow - 1) / 2) * step
    return { x, y: 1.55 + ((rows - 1) / 2 - row) * drop }
  })
  for (let r = 0; r < rows; r++) {
    const n = Math.min(cols, tracks.length - r * cols)
    box(n * step + 0.1, 0.022, 0.1, M.walnut, centre, places[r * cols].y - size / 2 - 0.011, wall - 0.05)
  }
  const faces = tracks.map((t, i) => {
    const { x, y } = places[i]
    box(size, size, 0.012, M.white, x, y, wall - 0.05)
    const face = add(new THREE.PlaneGeometry(size, size, 4, 4), matte('#ffffff', { map: sleeveArt(t) }), x, y, wall - 0.0575)
    face.rotation.y = Math.PI
    const name = add(new THREE.PlaneGeometry(step * 0.96, step * 0.96 * 0.22),
      new THREE.MeshBasicMaterial({ map: centred(two(t.title), 560, 123), transparent: true, depthWrite: false }),
      x, y - size / 2 - 0.1, wall - 0.006, world, false)
    name.rotation.y = Math.PI
    name.renderOrder = 3
    for (const m of [face, name]) clickable(m, { track: i })
    return face
  })
  // A small light on the shelf edge under whichever record is playing
  const marker = keep(add(new THREE.BoxGeometry(size, 0.014, 0.006), M.lamp, 0, 0, wall - 0.103, world, false))

  // --- Photo and name of the current song ---
  const panel = (w, h, y) => {
    const m = add(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), MUSIC.x1 - 0.01, y, DOOR_Z, world, false)
    m.rotation.y = -Math.PI / 2
    m.visible = false
    m.renderOrder = 3
    return keep(m)
  }
  const MAXW = 2.3
  const MAXH = 1.4
  // Two of each: one fades out while the other fades in.
  const sides = [0, 1].map(() => ({ photo: panel(1, 1, 2.2), name: panel(2.3, 0.46, 1.2) }))
  for (const s of sides) clickable(s.photo, { action: 'player' })
  const art = tracks.map(t => {
    return {
      photo: null, // arrives through setPicture
      aspect: 1,
      name: centred([[t.title, 100, 100, 600, 1], [[t.year, t.photoCaption].filter(Boolean).join(', '), 50, 178, 400, 0.8]], 1150, 230)
    }
  })

  let front = 0
  let current = -1
  let fading = false
  return {
    get textures () { return art.flatMap(a => [a.photo, a.name]).filter(Boolean) },
    moving: [marker, ...sides.flatMap(s => [s.photo, s.name])],
    setPicture (i, p) {
      tracks[i].picture = p
      faces[i].material.map.dispose()
      faces[i].material.map = sleeveArt(tracks[i])
      art[i].photo = texture(p)
      art[i].aspect = (p.naturalWidth || p.width) / (p.naturalHeight || p.height)
      if (i === current) { current = -1; this.show(i) }
    },
    show (i) {
      if (i === current || !tracks[i]) return
      current = i
      front = 1 - front
      const { photo, name } = sides[front]
      const a = art[i]
      photo.visible = !!a.photo
      if (a.photo) {
        const w = Math.min(MAXW, MAXH * a.aspect)
        photo.scale.set(w, w / a.aspect, 1)
        photo.material.map = a.photo
        photo.material.needsUpdate = true
      }
      name.visible = true
      name.material.map = a.name
      name.material.needsUpdate = true
      photo.material.opacity = name.material.opacity = 0
      marker.position.set(places[i].x, places[i].y - size / 2 - 0.011, wall - 0.103)
      fading = true
    },
    /** Returns true while a change is still fading. */
    step (dt) {
      if (!fading) return false
      const on = sides[front]
      const off = sides[1 - front]
      const v = Math.min(1, on.name.material.opacity + dt / 1.1)
      on.photo.material.opacity = on.name.material.opacity = v
      off.photo.material.opacity = Math.min(off.photo.material.opacity, 1 - v)
      off.name.material.opacity = Math.max(0, Math.min(off.name.material.opacity, 1 - v * 2)) // names never overlap legibly
      if (v === 1) { off.photo.visible = off.name.visible = false; fading = false }
      return true
    }
  }
}
