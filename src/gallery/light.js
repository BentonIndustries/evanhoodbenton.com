import * as THREE from 'three'
import { MAIN, MUSIC, DOOR, BENCH, SEAT, CONSOLE, DOOR_Z, inMusic } from './plan.js'

// The rooms never change while you walk, so light is worked out once per
// vertex at load and stored as colour. That gives soft gallery lighting with
// no lights at all to compute per frame, which is what keeps phones smooth.

const WARM = [1, 0.9, 0.76]
const LAMP = [1, 0.74, 0.47]
const DAY = [0.95, 0.98, 1]

export function makeLights (spots) {
  const lights = []
  const spot = (from, to, power, angle, color = WARM) => {
    const d = new THREE.Vector3().subVectors(to, from)
    lights.push({ p: from, d: d.normalize(), power, cos: Math.cos(angle), color })
  }
  const V = (x, y, z) => new THREE.Vector3(x, y, z)

  for (const s of spots) {
    const music = inMusic(s.x)
    const out = music ? 1.5 : 1.9
    const from = V(s.x + Math.sin(s.yaw) * out, (music ? MUSIC.h : MAIN.h) - 0.3, s.z + Math.cos(s.yaw) * out)
    const reach = from.distanceTo(V(s.x, s.y, s.z))
    spot(from, V(s.x, s.y - 0.05, s.z), music ? 5 : 5.2, Math.atan(Math.max(s.w, s.h) * 0.85 / reach) + 0.12)
  }
  spot(V(-2.9, 3.9, -6.1), V(-3.1, 1.8, -8), 3.6, 0.55) // name on the far wall
  spot(V(CONSOLE.x - 0.7, 3.1, DOOR_Z), V(CONSOLE.x, 0.6, DOOR_Z), 9, 0.6, LAMP)
  spot(V(CONSOLE.x - 0.9, 3.1, DOOR_Z - 1.7), V(CONSOLE.x + 0.4, 0.9, DOOR_Z - 1.7), 4, 0.6, LAMP)
  spot(V(CONSOLE.x - 0.9, 3.1, DOOR_Z + 1.7), V(CONSOLE.x + 0.4, 0.9, DOOR_Z + 1.7), 4, 0.6, LAMP)
  spot(V(SEAT.x, 3.1, SEAT.z), V(SEAT.x, 0, SEAT.z), 3, 0.62, LAMP)

  // Across the shelf of records
  for (const x of [6.7, 8.55, 10.4]) spot(V(x, 3.1, MUSIC.z1 - 1.6), V(x, 1.5, MUSIC.z1), 5.5, 0.6)

  // The glowing ceiling panel, as a row of downward sources.
  for (let i = 0; i < 9; i++) {
    lights.push({ p: V(0, MAIN.h - 0.02, -5.6 + i * 1.4), d: V(0, -1, 0), power: 1.15, area: true, color: DAY })
  }
  return lights
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// Light only passes between the rooms through the open doorway.
function blocked (p, l) {
  for (const x of [DOOR.x0, DOOR.x1]) {
    if ((p.x - x) * (l.x - x) >= -1e-6) continue
    const t = (x - p.x) / (l.x - p.x)
    const y = p.y + (l.y - p.y) * t
    const z = p.z + (l.z - p.z) * t
    if (y > DOOR.h || z < DOOR.z0 || z > DOOR.z1) return true
  }
  return false
}

const L = new THREE.Vector3()
export function lightAt (p, n, lights, out) {
  const music = inMusic(p.x)
  const room = music ? MUSIC : MAIN
  // Light bounced around the room: a little brighter from below (the floor).
  const base = music ? 0.3 : 0.52
  const lift = music ? 0 : (n.y < -0.5 ? 0.22 : n.y > 0.5 ? -0.06 : 0)
  out[0] = base + lift
  out[1] = (base + lift) * (music ? 0.9 : 0.98)
  out[2] = (base + lift) * (music ? 0.8 : 0.95)

  // Corners receive less of it.
  let ao = 1
  // (A surface doesn't shade itself, hence the check on which way it faces.)
  const edge = (d, k, along) => { if (Math.abs(along) < 0.7) ao *= 1 - k * Math.exp(-Math.max(0, d) / 0.45) }
  edge(p.x - room.x0, 0.3, n.x); edge(room.x1 - p.x, 0.3, n.x)
  edge(p.z - room.z0, 0.3, n.z); edge(room.z1 - p.z, 0.3, n.z)
  edge(p.y, 0.25, n.y); edge(room.h - p.y, 0.25, n.y)
  for (const o of [BENCH, SEAT, CONSOLE]) {
    if (p.y < 0.01) {
      const dx = Math.max(0, Math.abs(p.x - o.x) - o.w / 2)
      const dz = Math.max(0, Math.abs(p.z - o.z) - o.d / 2)
      ao *= 1 - 0.6 * Math.exp(-Math.hypot(dx, dz) / 0.16)
    }
  }
  out[0] *= ao; out[1] *= ao; out[2] *= ao

  for (const l of lights) {
    L.subVectors(l.p, p)
    const d2 = L.lengthSq()
    L.multiplyScalar(1 / Math.sqrt(d2))
    const facing = n.dot(L)
    if (facing <= 0) continue
    const c = -L.dot(l.d)
    if (c <= 0) continue
    const cone = l.area ? c : smooth(l.cos - 0.13, l.cos + 0.09, c)
    if (cone <= 0 || blocked(p, l.p)) continue
    const e = l.power * cone * facing / (d2 + 0.6) * (0.4 + 0.6 * ao)
    out[0] += e * l.color[0]; out[1] += e * l.color[1]; out[2] += e * l.color[2]
  }
  // Roll bright spots off gently instead of clipping to white.
  for (let i = 0; i < 3; i++) if (out[i] > 0.75) out[i] = 0.75 + 0.35 * (1 - Math.exp((0.75 - out[i]) / 0.35))
  return out
}

/** Bake light into every mesh under root that asks for it (userData.bake). */
export function bake (root, lights) {
  root.updateMatrixWorld(true)
  const p = new THREE.Vector3()
  const n = new THREE.Vector3()
  const nm = new THREE.Matrix3()
  const rgb = [0, 0, 0]
  root.traverse(m => {
    if (!m.userData.bake) return
    const pos = m.geometry.attributes.position
    const nor = m.geometry.attributes.normal
    const col = new Float32Array(pos.count * 3)
    nm.getNormalMatrix(m.matrixWorld)
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld)
      n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize()
      p.addScaledVector(n, 0.002)
      lightAt(p, n, lights, rgb)
      col.set(rgb, i * 3)
    }
    m.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3))
  })
}
