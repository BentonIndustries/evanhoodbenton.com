import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ROOMS, MUSIC, DOORS, DOOR_Z, PARTITION, BENCHES, SEAT, CONSOLE, SPEAKERS, SIGNS, hang } from './plan.js'
import { makeLights, bake } from './light.js'
import * as tex from './textures.js'
import { buildSongs } from './songs.js'
import { buildSigns } from './signs.js'

const { PI } = Math
const mid = (a, b) => (a + b) / 2

/** Builds everything you can see. Pictures arrive later, through setPicture. */
export function buildRoom (works, tracks, links) {
  const world = new THREE.Group()
  const targets = [] // what a click or tap can hit
  const spots = hang(works)
  let room = 'art' // where things being added belong

  const matte = (color, extra) => new THREE.MeshBasicMaterial({ color, vertexColors: true, dithering: true, ...extra })
  const M = {
    ceiling: matte('#f1f0ec'),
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
  const WALL = { art: matte('#ebe8e2'), photos: matte('#dfe0df'), childhood: matte('#eee0c6'), music: matte('#3d4f56') }

  const add = (geo, mat, x, y, z, parent = world, lit = true) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.userData.bake = lit
    m.userData.room = room
    parent.add(m)
    return m
  }
  const box = (w, h, d, mat, x, y, z, parent) =>
    add(new THREE.BoxGeometry(w, h, d, Math.ceil(w / 0.3), Math.ceil(h / 0.3), Math.ceil(d / 0.3)), mat, x, y, z, parent)
  // A flat surface, cut fine enough that the baked light looks smooth.
  const plane = (w, h, mat, x, y, z, rx, ry, grain = 0.12) => {
    const m = add(new THREE.PlaneGeometry(w, h, Math.ceil(w / grain), Math.ceil(h / grain)), mat, x, y, z)
    m.rotation.set(rx, ry, 0)
    return m
  }
  // For things that move, or that a click does something to: never merged.
  const keep = (m, data) => { Object.assign(m.userData, { keep: true }, data); return m }
  const clickable = (m, data) => { targets.push(keep(m, data)); return m }

  // --- Walls, ceilings and doorways, straight from the floor plan ---
  const gapH = 0.045
  for (const id in ROOMS) {
    const r = ROOMS[id]
    const mat = WALL[id]
    const dark = id === 'music'
    room = id
    const doors = DOORS.filter(d => d.a === id || d.b === id)
    // One wall: where it stands, which way it faces, and how far it runs.
    const wall = (axis, fixed, from, to, ry) => {
      const cut = doors.filter(d => d.axis !== axis && (axis === 'x'
        ? Math.abs(d.z0 - fixed) < 0.01 || Math.abs(d.z1 - fixed) < 0.01
        : Math.abs(d.x0 - fixed) < 0.01 || Math.abs(d.x1 - fixed) < 0.01))
      const piece = (a, b, y0, y1) => {
        const at = axis === 'x' ? [mid(a, b), fixed] : [fixed, mid(a, b)]
        plane(b - a, y1 - y0, mat, at[0], mid(y0, y1), at[1], 0, ry)
        if (y0 || dark) return
        const s = 0.004
        if (axis === 'x') box(b - a, gapH, 0.012, M.gap, at[0], gapH / 2, fixed + Math.cos(ry) * s)
        else box(0.012, gapH, b - a, M.gap, fixed + Math.sin(ry) * s, gapH / 2, at[1])
      }
      let p = from
      for (const d of cut) {
        const [a, b] = axis === 'x' ? [d.x0, d.x1] : [d.z0, d.z1]
        piece(p, a, 0, r.h)
        piece(a, b, d.h, r.h)
        p = b
      }
      piece(p, to, 0, r.h)
    }
    wall('x', r.z0, r.x0, r.x1, 0)
    wall('x', r.z1, r.x0, r.x1, PI)
    wall('z', r.x0, r.z0, r.z1, PI / 2)
    wall('z', r.x1, r.z0, r.z1, -PI / 2)

    const w = r.x1 - r.x0; const d = r.z1 - r.z0
    const cx = mid(r.x0, r.x1); const cz = mid(r.z0, r.z1)
    plane(w, d, dark ? M.darkCeiling : M.ceiling, cx, r.h, cz, PI / 2, 0, 0.25)
    if (r.panel) { // glowing ceiling with thin black ribs
      const [pw, pd] = r.panel
      add(new THREE.PlaneGeometry(pw, pd), M.glow, cx, r.h - 0.012, cz, world, false).rotation.x = PI / 2
      for (let i = 0; i <= 8; i++) box(pw + 0.06, 0.035, 0.04, M.gap, cx, r.h - 0.03, cz + (i / 8 - 0.5) * pd)
      for (const s of [-1, 1]) box(0.04, 0.035, pd + 0.04, M.gap, cx + s * (pw / 2 + 0.02), r.h - 0.03, cz)
      // Rails that the lamps hang from
      const inset = 1.9
      for (const s of [-1, 1]) box(0.035, 0.03, d - 2 * inset, M.black, cx + s * (w / 2 - inset), r.h - 0.02, cz)
      box(w - 2 * inset, 0.03, 0.035, M.black, cx, r.h - 0.02, r.z0 + inset)
      if (id === 'photos') box(w - 2 * inset, 0.03, 0.035, M.black, cx, r.h - 0.02, r.z1 - inset)
    }
  }
  for (const d of DOORS) {
    room = d.id
    const x = mid(d.x0, d.x1); const z = mid(d.z0, d.z1)
    const w = d.x1 - d.x0; const l = d.z1 - d.z0
    if (d.axis === 'x') {
      plane(w, d.h, WALL.art, x, d.h / 2, d.z0, 0, 0, 0.06)
      plane(w, d.h, WALL.art, x, d.h / 2, d.z1, 0, PI, 0.06)
    } else {
      plane(l, d.h, WALL.art, d.x0, d.h / 2, z, 0, PI / 2, 0.06)
      plane(l, d.h, WALL.art, d.x1, d.h / 2, z, 0, -PI / 2, 0.06)
    }
    plane(w, l, WALL.art, x, d.h, z, PI / 2, 0, 0.06)
  }

  // The free-standing wall in the photo room
  room = 'photos'
  {
    const o = PARTITION
    const front = o.z + o.d / 2; const back = o.z - o.d / 2
    plane(o.w, o.h, WALL.photos, o.x, o.h / 2, front, 0, 0)
    plane(o.w, o.h, WALL.photos, o.x, o.h / 2, back, 0, PI)
    for (const s of [-1, 1]) plane(o.d, o.h, WALL.photos, o.x + s * o.w / 2, o.h / 2, o.z, 0, s * PI / 2)
    plane(o.w, o.d, WALL.photos, o.x, o.h, o.z, -PI / 2, 0)
    box(o.w - 0.01, gapH, o.d + 0.012, M.gap, o.x, gapH / 2, o.z)
  }

  // The way out, behind you as you arrive
  room = 'art'
  const south = ROOMS.art.z1
  for (const s of [-1, 1]) {
    clickable(box(0.93, 2.4, 0.05, M.oakTrim, s * 0.475, 1.2, south - 0.03), { action: 'exit' })
    box(0.03, 0.5, 0.05, M.black, s * 0.1, 1.08, south - 0.09)
    box(0.06, 2.47, 0.09, M.white, s * 0.98, 1.235, south - 0.045)
  }
  box(2.02, 0.06, 0.09, M.white, 0, 2.44, south - 0.045)

  // --- Soft shadows ---
  const shadowMap = tex.shadow()
  const shadowMats = {}
  const shade = (w, h, x, y, z, rx, ry, opacity) => {
    if (!shadowMap) return
    const mat = shadowMats[opacity] ||= new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity, depthWrite: false })
    const m = add(new THREE.PlaneGeometry(w * 1.6, h * 1.6), mat, x, y, z, world, false)
    m.rotation.set(rx, ry, 0)
    m.renderOrder = 3
  }

  // --- Furniture ---
  const bench = (o, mat) => {
    box(o.w, 0.09, o.d, mat, o.x, o.h - 0.045, o.z)
    for (const s of [-1, 1]) box(o.w - 0.08, o.h - 0.09, 0.05, M.black, o.x, (o.h - 0.09) / 2, o.z + s * (o.d / 2 - 0.22))
  }
  for (const b of BENCHES) { room = b.room; bench(b, M.oakTrim) }

  room = 'music'
  bench(SEAT, M.fabric)
  const player = m => clickable(m, { action: 'player' })
  box(CONSOLE.w, 0.42, CONSOLE.d, M.walnut, CONSOLE.x, 0.41, CONSOLE.z)
  for (const s of [-1, 1]) box(0.36, 0.2, 0.05, M.black, CONSOLE.x, 0.1, CONSOLE.z + s * 0.65)
  for (const s of [-1, 0, 1]) box(0.008, 0.36, 0.006, M.black, CONSOLE.x - CONSOLE.w / 2 - 0.002, 0.41, CONSOLE.z + s * 0.42)
  player(box(0.38, 0.07, 0.46, M.black, CONSOLE.x, 0.655, CONSOLE.z))
  const record = new THREE.Group()
  record.position.set(CONSOLE.x, 0.7, CONSOLE.z + 0.03)
  world.add(record)
  player(add(new THREE.CylinderGeometry(0.152, 0.152, 0.012, 48), M.cone, 0, 0, 0, record))
  keep(add(new THREE.CylinderGeometry(0.05, 0.05, 0.014, 32), matte('#c9633a'), 0, 0.001, 0, record))
  keep(add(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 12), M.metal, 0.03, 0.002, 0, record))
  box(0.2, 0.012, 0.012, M.metal, CONSOLE.x - 0.02, 0.735, CONSOLE.z - 0.15).rotation.y = -0.5
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 16), M.metal, CONSOLE.x + 0.08, 0.715, CONSOLE.z - 0.19)
  M.cone.side = THREE.DoubleSide
  for (const s of SPEAKERS) {
    player(box(s.w, s.h, s.d, M.walnut, s.x, s.h / 2, s.z))
    const face = s.x - s.w / 2 - 0.004
    box(0.006, s.h - 0.06, s.d - 0.04, M.black, face, s.h / 2, s.z)
    for (const [y, r] of [[0.36, 0.125], [0.7, 0.085], [0.93, 0.035]]) {
      add(new THREE.TorusGeometry(r, 0.008, 8, 40), M.metal, face - 0.004, y, s.z).rotation.y = PI / 2
      add(new THREE.ConeGeometry(r, r * 0.45, 40, 1, true), M.cone, face - 0.004, y, s.z).rotation.z = -PI / 2
    }
  }

  // --- Lamps ---
  const lights = makeLights(spots)
  const up = new THREE.Vector3(0, 1, 0)
  const out = new THREE.Vector3(0, 0, 1)
  for (const l of lights) {
    if (l.area) continue
    room = l.room
    const can = add(new THREE.CylinderGeometry(0.045, 0.045, 0.17, 16), M.black, l.p.x, l.p.y + 0.08, l.p.z)
    can.quaternion.setFromUnitVectors(up, l.d.clone().negate())
    const lens = add(new THREE.CircleGeometry(0.036, 16), M.lamp, 0, 0, 0, world, false)
    lens.position.copy(can.position).addScaledVector(l.d, 0.0865)
    lens.quaternion.setFromUnitVectors(out, l.d)
    const top = ROOMS[room].h
    const stem = top - can.position.y
    box(0.012, stem, 0.012, M.black, l.p.x, top - stem / 2, l.p.z)
  }

  // --- The work ---
  const FRAMES = { art: [M.black, M.white], photos: [M.black], childhood: [M.oakTrim], music: [M.black] }
  const pictures = works.map((w, i) => {
    const s = spots[i]
    room = s.room
    const g = new THREE.Group()
    g.position.set(s.x, s.y, s.z)
    g.rotation.y = s.yaw
    world.add(g)
    const mat = w.frame === 'none' ? 0 : Math.min(s.w, s.h) * 0.07
    const bar = 0.028
    const W = s.w
    const iw = W - 2 * (mat + bar); const ih = iw / w.aspect
    const oh = ih + 2 * (mat + bar)
    const frame = FRAMES[room][i % FRAMES[room].length]
    for (const y of [-1, 1]) box(W, bar, 0.045, frame, 0, y * (oh - bar) / 2, 0.0235, g)
    for (const x of [-1, 1]) box(bar, oh - 2 * bar, 0.045, frame, x * (W - bar) / 2, 0, 0.0235, g)
    if (mat) add(new THREE.PlaneGeometry(W - 2 * bar, oh - 2 * bar, 8, 8), M.white, 0, 0, 0.02, g)
    // The picture ignores the room's light so its colours stay true.
    // Until it has loaded there's blank paper in the frame.
    const picture = clickable(add(new THREE.PlaneGeometry(iw, ih),
      new THREE.MeshBasicMaterial({ color: '#d5d1c8' }), 0, 0, 0.022, g, false), { work: i })
    const dx = Math.sin(s.yaw); const dz = Math.cos(s.yaw)
    shade(W, oh, s.x + dx * 0.004, s.y - 0.05, s.z + dz * 0.004, 0, s.yaw, 0.34)

    if (w.title || w.note) {
      const lw = 0.22
      const lh = lw * 0.6
      const x = W / 2 + 0.07 + lw / 2
      const y = Math.max(-0.35, -oh / 2 + lh / 2)
      box(lw, lh, 0.006, M.white, x, y, 0.004, g)
      clickable(add(new THREE.PlaneGeometry(lw, lh, 3, 2), matte('#ffffff', { map: tex.label(w) }), x, y, 0.0082, g), { work: i })
    }
    s.stand = Math.max(1.35, Math.max(W * 0.72, oh * 0.95))
    return picture
  })
  const setPicture = (i, image) => {
    const m = pictures[i].material
    m.map = tex.texture(image)
    m.color.set('#ffffff')
    m.needsUpdate = true
  }

  // --- Lettering on the walls ---
  const write = (rows, pw, ph, width, x, y, z, ry) => {
    const m = add(new THREE.PlaneGeometry(width, width * ph / pw),
      new THREE.MeshBasicMaterial({ map: tex.lettering(rows, pw, ph, tex.INK), transparent: true, depthWrite: false }), x, y, z, world, false)
    m.rotation.y = ry
    m.renderOrder = 3
  }
  room = 'art'
  const { x0, x1, z0 } = ROOMS.art
  write([['Evan Hood', 210, 190, 500], ['Benton', 210, 430, 500]], 1100, 500, 2.5, -3.2, 1.95, z0 + 0.006, 0)
  // The names of the rooms, over their doorways
  const sign = (text, x, y, z, ry) => write([[text, 130, 125, 500, 'center']], 1100, 170, 1.75, x, y, z, ry)
  sign('Photographs', 0, 3.27, z0 + 0.006, 0)
  sign('Childhood', x0 + 0.006, 2.97, DOOR_Z, PI / 2)
  sign('Music', x1 - 0.006, 2.97, DOOR_Z, -PI / 2)

  const signs = buildSigns(links, SIGNS, { add, box, M, matte, clickable, world })
  room = 'music'
  const songs = tracks.length ? buildSongs(tracks, { world, add, box, M, matte, clickable, keep }) : null

  // --- Floors ---
  // The oak lets a little of a mirrored copy of the rooms show through, more
  // at low angles, which reads as polish.
  const oakFloor = matte('#ffffff', { map: tex.oak(), transparent: true })
  oakFloor.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vAt;\nvoid main() {')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vAt;\nvoid main() {')
      .replace('#include <opaque_fragment>', `
        float up = normalize(cameraPosition - vAt).y;
        diffuseColor.a = 1. - mix(.05, .42, pow(1. - up, 4.));
        #include <opaque_fragment>`)
  }
  const carpet = matte('#ffffff', { map: tex.carpet() })
  const floors = [...Object.values(ROOMS), ...DOORS].map(r => {
    room = r.id
    const w = r.x1 - r.x0; const d = r.z1 - r.z0
    const soft = r.id === 'music' || r.id === 'to-music'
    const m = plane(w, d, soft ? carpet : oakFloor, mid(r.x0, r.x1), 0, mid(r.z0, r.z1), -PI / 2, 0)
    // Lay the pattern by position, so boards run on unbroken through doorways.
    const tile = soft ? 1.2 : 4
    const { uv, position } = m.geometry.attributes
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (position.getX(i) + m.position.x) / tile, (position.getY(i) - m.position.z) / tile)
    m.renderOrder = 2
    return clickable(m, { floor: true })
  })
  for (const o of [...BENCHES, SEAT, CONSOLE, ...SPEAKERS]) {
    room = o.room || 'music'
    shade(o.w * 1.1, o.d * 1.02, o.x, 0.004, o.z, -PI / 2, 0, 0.5)
  }
  room = 'art'
  for (const o of SIGNS) shade(0.34, 0.34, o.x, 0.004, o.z, -PI / 2, 0, 0.5)

  bake(world, lights)
  targets.push(...merge(world))

  // The mirrored copy shares geometry (and so the baked light) with the rooms.
  // Nothing in the music room needs one: its floor is carpet.
  const mirror = new THREE.Group()
  mirror.scale.y = -1
  const reflections = []
  world.traverse(m => {
    if (!m.isMesh || m.userData.floor || m.userData.room === 'music') return
    const c = new THREE.Mesh(m.geometry, m.material)
    m.matrixWorld.decompose(c.position, c.quaternion, c.scale)
    if (m.material.transparent) c.renderOrder = 1
    reflections.push(c)
  })
  mirror.add(...reflections)

  const all = new THREE.Group()
  all.add(world, mirror)
  for (const g of [world, mirror]) {
    g.updateMatrixWorld(true)
    g.traverse(o => { o.matrixAutoUpdate = false })
  }
  record.matrixAutoUpdate = true
  songs?.moving.forEach(m => { m.matrixAutoUpdate = true })
  return { all, targets, spots, record, songs, signs, setPicture }
}

/** Join everything that never moves into one mesh per material per room. */
function merge (world) {
  world.updateMatrixWorld(true)
  const piles = new Map()
  world.traverse(m => {
    if (!m.isMesh || m.userData.keep || m.material.map && m.renderOrder !== 3) return
    const key = m.userData.room + m.material.uuid
    if (!piles.has(key)) piles.set(key, [])
    piles.get(key).push(m)
  })
  const solid = []
  for (const list of piles.values()) {
    const [first] = list
    const joined = new THREE.Mesh(
      mergeGeometries(list.map(m => m.geometry.clone().applyMatrix4(m.matrixWorld))), first.material)
    joined.userData.room = first.userData.room
    joined.renderOrder = first.renderOrder
    list.forEach(m => { m.removeFromParent(); m.geometry.dispose() })
    world.add(joined)
    if (!first.material.transparent) solid.push(joined)
  }
  return solid
}
