import * as THREE from 'three'
import { MAIN, MUSIC, DOOR, DOOR_Z, BENCH, SEAT, CONSOLE, SPEAKERS, hang } from './plan.js'
import { makeLights, bake } from './light.js'
import * as tex from './textures.js'
import { buildSongs } from './songs.js'

const { PI } = Math

/** Builds everything you can see. `works` and `tracks` already carry their images. */
export function buildRoom (works, tracks) {
  const world = new THREE.Group()
  const targets = [] // what a click or tap can hit
  const spots = hang(works)

  const matte = (color, extra) => new THREE.MeshBasicMaterial({ color, vertexColors: true, dithering: true, ...extra })
  const M = {
    wall: matte('#ebe8e2'),
    ceiling: matte('#f1f0ec'),
    dark: matte('#3d4f56'),
    darkCeiling: matte('#2a3539'),
    gap: matte('#3a3835'),
    black: matte('#26241f'),
    oakTrim: matte('#b08a5e'),
    walnut: matte('#7a5236'),
    white: matte('#f7f5f0'),
    fabric: matte('#8a7f70'),
    cone: matte('#17181a'),
    metal: matte('#b9b6ae'),
    glow: new THREE.MeshBasicMaterial({ color: '#fffdf8' }),
    lamp: new THREE.MeshBasicMaterial({ color: '#ffe6bd' })
  }

  const add = (geo, mat, x, y, z, parent = world, lit = true) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.userData.bake = lit
    parent.add(m)
    return m
  }
  const box = (w, h, d, mat, x, y, z, parent) =>
    add(new THREE.BoxGeometry(w, h, d, Math.ceil(w / 0.3), Math.ceil(h / 0.3), Math.ceil(d / 0.3)), mat, x, y, z, parent)

  // A flat surface, cut fine enough that the baked light looks smooth.
  const plane = (w, h, mat, x, y, z, rx, ry, grain = 0.12) => {
    const m = add(new THREE.PlaneGeometry(w, h, Math.ceil(w / grain), Math.ceil(h / grain)), mat, x, y, z)
    m.rotation.set(rx, ry, 0)
    targets.push(m)
    return m
  }
  const mid = (a, b) => (a + b) / 2

  // Walls along x (facing +z or -z) and along z (facing +x or -x)
  const wallX = (r, z, ry, mat) => plane(r.x1 - r.x0, r.h, mat, mid(r.x0, r.x1), r.h / 2, z, 0, ry)
  const wallZ = (x, z0, z1, y0, y1, ry, mat) => plane(z1 - z0, y1 - y0, mat, x, mid(y0, y1), mid(z0, z1), 0, ry)

  wallX(MAIN, MAIN.z0, 0, M.wall)
  wallX(MAIN, MAIN.z1, PI, M.wall)
  wallZ(MAIN.x0, MAIN.z0, MAIN.z1, 0, MAIN.h, PI / 2, M.wall)
  wallZ(MAIN.x1, MAIN.z0, DOOR.z0, 0, MAIN.h, -PI / 2, M.wall)
  wallZ(MAIN.x1, DOOR.z1, MAIN.z1, 0, MAIN.h, -PI / 2, M.wall)
  wallZ(MAIN.x1, DOOR.z0, DOOR.z1, DOOR.h, MAIN.h, -PI / 2, M.wall)

  wallX(MUSIC, MUSIC.z0, 0, M.dark)
  wallX(MUSIC, MUSIC.z1, PI, M.dark)
  wallZ(MUSIC.x1, MUSIC.z0, MUSIC.z1, 0, MUSIC.h, -PI / 2, M.dark)
  wallZ(MUSIC.x0, MUSIC.z0, DOOR.z0, 0, MUSIC.h, PI / 2, M.dark)
  wallZ(MUSIC.x0, DOOR.z1, MUSIC.z1, 0, MUSIC.h, PI / 2, M.dark)
  wallZ(MUSIC.x0, DOOR.z0, DOOR.z1, DOOR.h, MUSIC.h, PI / 2, M.dark)

  // Doorway lining
  const thick = DOOR.x1 - DOOR.x0
  plane(thick, DOOR.h, M.wall, mid(DOOR.x0, DOOR.x1), DOOR.h / 2, DOOR.z0, 0, 0, 0.06)
  plane(thick, DOOR.h, M.wall, mid(DOOR.x0, DOOR.x1), DOOR.h / 2, DOOR.z1, 0, PI, 0.06)
  plane(thick, DOOR.z1 - DOOR.z0, M.wall, mid(DOOR.x0, DOOR.x1), DOOR.h, DOOR_Z, PI / 2, 0, 0.06)

  // Ceilings, and the glowing panel with its thin black ribs
  plane(10, 16, M.ceiling, 0, MAIN.h, 0, PI / 2, 0, 0.2)
  plane(6.5, 6.5, M.darkCeiling, mid(MUSIC.x0, MUSIC.x1), MUSIC.h, mid(MUSIC.z0, MUSIC.z1), PI / 2, 0, 0.2)
  add(new THREE.PlaneGeometry(2.6, 12.4), M.glow, 0, MAIN.h - 0.012, 0, world, false).rotation.x = PI / 2
  for (let i = 0; i <= 8; i++) box(2.66, 0.035, 0.04, M.gap, 0, MAIN.h - 0.03, -6.2 + i * 1.55)
  for (const x of [-1.32, 1.32]) box(0.04, 0.035, 12.44, M.gap, x, MAIN.h - 0.03, 0)

  // Shadow gap where wall meets floor
  const gapH = 0.045
  box(10, gapH, 0.012, M.gap, 0, gapH / 2, MAIN.z0 + 0.004)
  box(10, gapH, 0.012, M.gap, 0, gapH / 2, MAIN.z1 - 0.004)
  box(0.012, gapH, 16, M.gap, MAIN.x0 + 0.004, gapH / 2, 0)
  box(0.012, gapH, DOOR.z0 - MAIN.z0, M.gap, MAIN.x1 - 0.004, gapH / 2, mid(DOOR.z0, MAIN.z0))
  box(0.012, gapH, MAIN.z1 - DOOR.z1, M.gap, MAIN.x1 - 0.004, gapH / 2, mid(DOOR.z1, MAIN.z1))

  // Way out, behind you as you arrive
  const exit = new THREE.Group()
  world.add(exit)
  for (const s of [-1, 1]) {
    box(0.93, 2.4, 0.05, M.oakTrim, s * 0.475, 1.2, MAIN.z1 - 0.03, exit)
    box(0.03, 0.5, 0.05, M.black, s * 0.1, 1.08, MAIN.z1 - 0.09, exit)
  }
  box(2.02, 0.06, 0.09, M.white, 0, 2.44, MAIN.z1 - 0.045, exit)
  for (const s of [-1, 1]) box(0.06, 2.47, 0.09, M.white, s * 0.98, 1.235, MAIN.z1 - 0.045, exit)
  exit.traverse(m => { if (m.isMesh) { m.userData.action = 'exit'; targets.push(m) } })

  // Soft shadows
  const shadowMap = tex.shadow()
  const shade = (w, h, x, y, z, rx, ry, opacity) => {
    if (!shadowMap) return
    const m = add(new THREE.PlaneGeometry(w * 1.6, h * 1.6),
      new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity, depthWrite: false }), x, y, z, world, false)
    m.rotation.set(rx, ry, 0)
    m.renderOrder = 3
  }

  // Benches
  const bench = (o, mat) => {
    box(o.w, 0.09, o.d, mat, o.x, o.h - 0.045, o.z)
    for (const s of [-1, 1]) box(o.w - 0.08, o.h - 0.09, 0.05, M.black, o.x, (o.h - 0.09) / 2, o.z + s * (o.d / 2 - 0.22))
  }
  bench(BENCH, M.oakTrim)
  bench(SEAT, M.fabric)

  // Record console and speakers
  box(CONSOLE.w, 0.42, CONSOLE.d, M.walnut, CONSOLE.x, 0.41, CONSOLE.z)
  for (const s of [-1, 1]) box(0.36, 0.2, 0.05, M.black, CONSOLE.x, 0.1, CONSOLE.z + s * 0.65)
  for (const s of [-1, 0, 1]) box(0.008, 0.36, 0.006, M.black, CONSOLE.x - CONSOLE.w / 2 - 0.002, 0.41, CONSOLE.z + s * 0.42)
  const deck = box(0.38, 0.07, 0.46, M.black, CONSOLE.x, 0.655, CONSOLE.z)
  const record = new THREE.Group()
  record.position.set(CONSOLE.x, 0.7, CONSOLE.z + 0.03)
  world.add(record)
  add(new THREE.CylinderGeometry(0.152, 0.152, 0.012, 48), M.cone, 0, 0, 0, record)
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.014, 32), matte('#c9633a'), 0, 0.001, 0, record)
  add(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 12), M.metal, 0.03, 0.002, 0, record)
  const arm = box(0.2, 0.012, 0.012, M.metal, CONSOLE.x - 0.02, 0.735, CONSOLE.z - 0.15)
  arm.rotation.y = -0.5
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 16), M.metal, CONSOLE.x + 0.08, 0.715, CONSOLE.z - 0.19)
  const player = [deck, record.children[0]]
  for (const s of SPEAKERS) {
    player.push(box(s.w, s.h, s.d, M.walnut, s.x, s.h / 2, s.z))
    const face = s.x - s.w / 2 - 0.004
    box(0.006, s.h - 0.06, s.d - 0.04, M.black, face, s.h / 2, s.z)
    for (const [y, r] of [[0.36, 0.125], [0.7, 0.085], [0.93, 0.035]]) {
      const ring = add(new THREE.TorusGeometry(r, 0.008, 8, 40), M.metal, face - 0.004, y, s.z)
      const cone = add(new THREE.ConeGeometry(r, r * 0.45, 40, 1, true), M.cone, face - 0.004, y, s.z)
      ring.rotation.y = PI / 2
      cone.rotation.z = -PI / 2
      cone.material.side = THREE.DoubleSide
    }
  }
  for (const m of player) { m.userData.action = 'player'; targets.push(m) }

  // Track lighting
  for (const x of [-3.1, 3.1]) box(0.035, 0.03, 15, M.black, x, MAIN.h - 0.02, 0)
  const lights = makeLights(spots)
  const up = new THREE.Vector3(0, 1, 0)
  for (const l of lights) {
    if (l.area) continue
    const can = add(new THREE.CylinderGeometry(0.045, 0.045, 0.17, 20), M.black, l.p.x, l.p.y + 0.08, l.p.z)
    can.quaternion.setFromUnitVectors(up, l.d.clone().negate())
    const lens = add(new THREE.CircleGeometry(0.036, 20), M.lamp, l.p.x, l.p.y, l.p.z, world, false)
    lens.position.copy(can.position).addScaledVector(l.d, 0.0865)
    lens.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), l.d)
    const top = l.p.x > MUSIC.x0 ? MUSIC.h : MAIN.h
    const stem = top - can.position.y
    box(0.012, stem, 0.012, M.black, l.p.x, top - stem / 2, l.p.z)
  }

  // The work
  const card = new THREE.BoxGeometry(0.3, 0.18, 0.006)
  works.forEach((w, i) => {
    const s = spots[i]
    const g = new THREE.Group()
    g.position.set(s.x, s.y, s.z)
    g.rotation.y = s.yaw
    world.add(g)
    const mat = w.frame === 'none' ? 0 : Math.min(s.w, s.h) * 0.07
    const bar = 0.028
    const W = s.w; const H = s.h // outer size, frame included
    const iw = W - 2 * (mat + bar); const ih = iw / w.aspect
    const oh = ih + 2 * (mat + bar)
    const frame = [M.black, M.oakTrim, M.white][i % 3]
    for (const y of [-1, 1]) box(W, bar, 0.045, frame, 0, y * (oh - bar) / 2, 0.0235, g)
    for (const x of [-1, 1]) box(bar, oh - 2 * bar, 0.045, frame, x * (W - bar) / 2, 0, 0.0235, g)
    if (mat) add(new THREE.PlaneGeometry(W - 2 * bar, oh - 2 * bar, 8, 8), M.white, 0, 0, 0.02, g)

    // The picture ignores the room's light so its colours stay true.
    const picture = add(new THREE.PlaneGeometry(iw, ih),
      new THREE.MeshBasicMaterial({ map: w.texture }), 0, 0, 0.022, g, false)
    picture.userData.work = i
    targets.push(picture)

    const dx = Math.sin(s.yaw); const dz = Math.cos(s.yaw)
    shade(W, oh, s.x + dx * 0.004, s.y - 0.05, s.z + dz * 0.004, 0, s.yaw, 0.34)

    const plate = add(card, M.white, W / 2 + 0.3, Math.max(-0.3, -oh / 2 + 0.12), 0.004, g)
    plate.geometry = card.clone()
    const face = add(new THREE.PlaneGeometry(0.3, 0.18, 4, 3), matte('#ffffff', { map: tex.label(w) }), plate.position.x, plate.position.y, 0.0082, g)
    face.userData.work = i
    targets.push(face)
    s.stand = Math.max(1.5, Math.max(W * 0.72, oh * 0.95))
  })

  // Lettering on the walls
  const write = (rows, pw, ph, width, color, x, y, z, ry) => {
    const m = add(new THREE.PlaneGeometry(width, width * ph / pw),
      new THREE.MeshBasicMaterial({ map: tex.lettering(rows, pw, ph, color), transparent: true, depthWrite: false }), x, y, z, world, false)
    m.rotation.y = ry
    m.renderOrder = 3
  }
  write([['Evan Hood', 210, 190, 500], ['Benton', 210, 430, 500]], 1100, 500, 2.5, tex.INK, -3.2, 1.95, MAIN.z0 + 0.006, 0)
  write([['Music', 150, 140, 500]], 520, 190, 0.8, tex.INK, MAIN.x1 - 0.006, 1.62, -5.95, -PI / 2)

  const songs = tracks.length ? buildSongs(tracks, { world, add, box, M, matte, targets }) : null

  // Floors. The oak lets a little of a mirrored copy of the room show through,
  // more at low angles, which reads as polish.
  const oakMap = tex.oak()
  const oakFloor = matte('#ffffff', { map: oakMap, transparent: true })
  oakFloor.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vAt;\nvoid main() {')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vAt;\nvoid main() {')
      .replace('#include <opaque_fragment>', `
        float up = normalize(cameraPosition - vAt).y;
        diffuseColor.a = 1. - mix(.05, .42, pow(1. - up, 4.));
        #include <opaque_fragment>`)
  }
  const floor = (w, d, mat, x, z, tile) => {
    const m = plane(w, d, mat, x, 0, z, -PI / 2, 0)
    const uv = m.geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * d / tile)
    m.userData.floor = true
    m.renderOrder = 2
    return m
  }

  const mirror = world.clone(true)
  const mirrored = [...world.children]

  const floors = [
    floor(10, 16, oakFloor, 0, 0, 4),
    floor(6.5 + thick, 6.5, matte('#ffffff', { map: tex.carpet() }), mid(DOOR.x0, MUSIC.x1), mid(MUSIC.z0, MUSIC.z1), 1.2)
  ]
  for (const o of [BENCH, SEAT, CONSOLE, ...SPEAKERS]) shade(o.w * 1.1, o.d * 1.02, o.x, 0.004, o.z, -PI / 2, 0, 0.5)

  bake(world, lights)

  // The mirrored copy shares geometry (and so the baked light) with the room.
  mirror.scale.y = -1
  mirror.traverse(m => { if (m.isMesh && m.material.transparent) m.renderOrder = 1 })
  // Nothing from the music room can be seen through its carpet.
  mirror.children.filter((m, i) => mirrored[i].position.x > MUSIC.x0 + 0.05).forEach(m => mirror.remove(m))

  const all = new THREE.Group()
  all.add(world, mirror)
  return { all, targets, spots, record, floors, songs }
}
