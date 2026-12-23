import * as THREE from 'three'
import { EYE, CONSOLE, DOOR_Z, SEAT, MUSIC, inMusic, canStand } from './plan.js'
import { buildRoom } from './room.js'
import { Controls } from './controls.js'
import { Sound } from './sound.js'
import { paintPlaceholder } from './placeholders.js'
import { texture } from './textures.js'

async function loadWork (w, i) {
  let image
  if (w.src) {
    image = new Image()
    image.src = w.src
    try { await image.decode() } catch { console.warn(`Could not load ${w.src}`); image = null }
  }
  if (!image) image = paintPlaceholder(i, w.aspect || 1)
  return { ...w, texture: texture(image), aspect: (image.naturalWidth || image.width) / (image.naturalHeight || image.height) }
}

/**
 * Open the gallery in a canvas.
 * on.near(index | null): the work the visitor is standing at
 * on.room('main' | 'music'), on.sound({ track, playing, muted }), on.lock(bool), on.exit()
 */
export async function openGallery (el, { works, tracks, audio, on }) {
  const loaded = await Promise.all(works.map(loadWork))
  const renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor('#ece9e3')
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 40)
  camera.rotation.order = 'YXZ'
  const { all, targets, spots, record, floors } = buildRoom(loaded)
  scene.add(all)

  const ray = new THREE.Raycaster()
  const mouse = new THREE.Vector2()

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

  function pick (px, py) {
    sound.nudge()
    camera.updateMatrixWorld()
    ray.setFromCamera(mouse.set(px, py), camera)
    const hit = ray.intersectObjects(targets, false)[0]
    if (!hit) return
    const { work, action } = hit.object.userData
    if (work !== undefined) return visit(work)
    if (action === 'exit') return hit.distance < 3.5 ? on.exit() : controls.goTo(0, 6.6, [0, 1.4, 8])
    if (action === 'player') return inMusic(controls.x) ? sound.toggle() : controls.goTo(SEAT.x + 0.9, DOOR_Z, [CONSOLE.x, 1, DOOR_Z])
    if (hit.object.userData.floor) controls.goTo(hit.point.x, hit.point.z)
  }

  const controls = new Controls(el, { onPick: pick, onLock: on.lock })
  const tell = () => on.sound({ track: sound?.track, playing: !!sound?.playing, muted: !!sound?.muted, available: !!sound?.el })
  let sound
  sound = new Sound(audio, tracks, () => tell())
  tell()

  const off = new AbortController()
  window.addEventListener('keydown', e => {
    sound.nudge()
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'KeyM') mute()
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
  let room
  function notice () {
    const { x, z, yaw } = controls
    let best = null
    let score = 0
    spots.forEach((s, i) => {
      if (inMusic(s.x) !== inMusic(x)) return
      const dx = s.x - x; const dz = s.z - z
      const d = Math.hypot(dx, dz)
      const facing = (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d
      const v = facing / d
      if (d < s.stand + 0.9 && facing > 0.82 && v > score) { score = v; best = i }
    })
    if (best !== near) on.near(near = best)
    const r = inMusic(x) ? 'music' : 'main'
    if (r !== room) on.room(room = r)
  }

  function draw () {
    camera.position.set(controls.x, EYE, controls.z)
    camera.rotation.set(controls.pitch, controls.yaw, 0)
    renderer.render(scene, camera)
  }

  let last = performance.now()
  function frame (now) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    controls.step(dt)
    // The record only turns on screen when you could see it.
    const spinning = sound.playing && controls.x > MUSIC.x0 - 4
    if (spinning) record.rotation.y -= dt * 3.49 // 33 1/3 rpm
    if (!controls.moved && !spinning) return // nothing changed: save the battery
    if (controls.moved) {
      controls.moved = false
      sound.hear(controls.x, controls.z, controls.yaw)
      notice()
    }
    draw()
  }
  draw()
  renderer.setAnimationLoop(frame)

  return {
    renderer, scene, camera, controls, spots, floors, visit, draw, frame, notice, mute, sound,
    lock: () => controls.lock(),
    close () {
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
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
