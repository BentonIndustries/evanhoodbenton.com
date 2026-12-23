import * as THREE from 'three'
import { ROOMS, EYE, CONSOLE, DOOR_Z, SEAT, MUSIC, roomAt, canStand } from './plan.js'
import { buildRoom } from './room.js'
import { Controls } from './controls.js'
import { Sound } from './sound.js'
import { paintPlaceholder, trackPlaceholder } from './placeholders.js'

async function loadImage (src) {
  const image = new Image()
  image.src = src
  try { await image.decode() } catch { console.warn(`Could not load ${src}`); return null }
  return image
}

/**
 * Open the gallery in a canvas.
 * on.near(index | null): the work the visitor is standing at
 * on.sign(index | null): the link sign they're standing at
 * on.room(id), on.sound({ track, index, playing, muted }), on.lock(bool), on.exit()
 */
export async function openGallery (el, { works, tracks, links, audio, on }) {
  works = works.map(w => ({ ...w, aspect: w.aspect || 1 }))
  const renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor('#ece9e3')
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 60)
  camera.rotation.order = 'YXZ'
  const { all, targets, spots, record, songs, signs, setPicture } = buildRoom(works, tracks.map(t => ({ ...t })), links)
  scene.add(all)

  const ray = new THREE.Raycaster()
  const mouse = new THREE.Vector2()
  let closed = false

  function visit (i) {
    const s = spots[i]
    let d = s.stand
    let x; let z
    do { // step closer if a bench is in the way
      x = s.x + Math.sin(s.yaw) * d
      z = s.z + Math.cos(s.yaw) * d
      d -= 0.1
    } while (!canStand(x, z) && d > 0.6)
    controls.goTo(x, z, [s.x, s.y, s.z])
  }

  const inMusic = () => roomAt(controls.x, controls.z) === 'music'

  function pick (px, py) {
    camera.updateMatrixWorld()
    ray.setFromCamera(mouse.set(px, py), camera)
    const hit = ray.intersectObjects(targets, false).find(h => h.object.visible)
    if (!hit) return
    const { work, action, track, link, floor } = hit.object.userData
    if (work !== undefined) return visit(work)
    if (link !== undefined) return window.open(links[link].url, '_blank', 'noopener')
    if (track !== undefined && inMusic()) return sound.select(track)
    if (action === 'exit') return hit.distance < 3.5 ? on.exit() : controls.goTo(0, ROOMS.art.z1 - 1.4, [0, 1.4, ROOMS.art.z1])
    if (action === 'player') return inMusic() ? sound.toggle() : controls.goTo(SEAT.x + 0.9, DOOR_Z, [CONSOLE.x, 1, DOOR_Z])
    if (floor) controls.goTo(hit.point.x, hit.point.z)
  }

  const controls = new Controls(el, { onPick: pick, onLock: on.lock })
  let sound
  const tell = () => {
    songs?.show(sound?.index ?? 0)
    on.sound({ track: sound?.track, index: sound?.index, playing: !!sound?.playing, muted: !!sound?.muted, available: !!sound?.el })
  }
  sound = new Sound(audio, tracks, () => tell())
  tell()

  const off = new AbortController()
  // Browsers hold sound back until the visitor does something: any click,
  // tap or key press will do.
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) {
    window.addEventListener(e, () => sound.nudge(), { signal: off.signal })
  }
  window.addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    // Song keys work only where the songs are, except mute.
    if (e.code === 'KeyM') mute()
    if (!inMusic()) return
    if (/^Digit[1-9]$/.test(e.code)) sound.select(e.code.slice(5) - 1)
    if (e.code === 'KeyP') sound.toggle()
    if (e.code === 'KeyN') sound.next()
  }, { signal: off.signal })
  function mute () { sound.muted = !sound.muted; tell(); controls.moved = true }

  function resize () {
    const w = el.clientWidth; const h = el.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // Keep a sensible width of view on tall phone screens.
    camera.fov = w > h ? 60 : 74
    camera.updateProjectionMatrix()
    controls.moved = true
  }
  const watch = new ResizeObserver(resize)
  watch.observe(el)
  resize()

  let near
  let sign
  let room
  function notice () {
    const { x, z, yaw } = controls
    const here = roomAt(x, z)
    const look = (px, pz) => (-Math.sin(yaw) * (px - x) - Math.cos(yaw) * (pz - z)) / Math.hypot(px - x, pz - z)
    let best = null
    let score = 0
    spots.forEach((s, i) => {
      // Only from the front, so not through the free-standing wall.
      if (s.room !== here || (x - s.x) * Math.sin(s.yaw) + (z - s.z) * Math.cos(s.yaw) < 0.2) return
      const d = Math.hypot(s.x - x, s.z - z)
      const facing = look(s.x, s.z)
      if (d < s.stand + 0.9 && facing > 0.82 && facing / d > score) { score = facing / d; best = i }
    })
    if (best !== near) on.near(near = best)
    const at = signs.findIndex(s => Math.hypot(s.x - x, s.z - z) < 2.2 && look(s.x, s.z) > 0.9)
    const next = at < 0 ? null : at
    if (next !== sign) on.sign(sign = next)
    if (here !== room) on.room(room = here)
  }

  function draw () {
    camera.position.set(controls.x, EYE, controls.z)
    camera.rotation.set(controls.pitch, controls.yaw, 0)
    renderer.render(scene, camera)
  }

  let last = performance.now()
  function frame (now) {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000)
    last = now
    controls.step(dt)
    // The record only turns on screen when you could see it.
    const spinning = sound.playing && controls.x > MUSIC.x0 - 4 && controls.z > -8
    if (spinning) record.rotation.y -= dt * 3.49 // 33 1/3 rpm
    const fading = songs?.step(dt)
    if (!controls.moved && !spinning && !fading) return // nothing changed: save the battery
    if (controls.moved) {
      controls.moved = false
      sound.hear(controls.x, controls.z, controls.yaw)
      notice()
    }
    draw()
  }

  // The rooms open straight away and the pictures arrive as they load, the
  // ones you can see from the entrance first.
  const jobs = [
    ...works.map((w, i) => ({
      src: w.src,
      far: w.feature ? 0 : 1 + ['art', 'music', 'childhood', 'photos'].indexOf(spots[i].room),
      done: image => setPicture(i, image || paintPlaceholder(i, w.aspect))
    })),
    ...tracks.map((t, i) => ({
      src: t.photo,
      far: 2,
      // A real song with no photo shows just its name; only stand-ins get stand-in photos.
      done: image => { image ||= t.src ? null : trackPlaceholder(i); if (image) songs.setPicture(i, image) }
    }))
  ].sort((a, b) => a.far - b.far)
  const worker = async () => {
    for (let j; !closed && (j = jobs.shift());) {
      const image = j.src ? await loadImage(j.src) : null
      if (closed) return
      j.done(image)
      controls.moved = true
    }
  }
  const pictures = Promise.all([...Array.from({ length: 6 }, worker), ...signs.map(s => s.loaded)])
    .then(() => { controls.moved = true })

  draw()
  renderer.setAnimationLoop(frame)

  return {
    renderer, scene, camera, controls, spots, songs, visit, draw, frame, notice, mute, sound, pictures,
    close () {
      closed = true
      renderer.setAnimationLoop(null)
      off.abort()
      watch.disconnect()
      controls.dispose()
      sound.dispose()
      const done = new Set()
      scene.traverse(o => {
        if (!o.isMesh) return
        o.geometry.dispose()
        if (!done.has(o.material)) { done.add(o.material); o.material.map?.dispose(); o.material.dispose() }
      })
      songs?.textures.forEach(t => t.dispose())
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
