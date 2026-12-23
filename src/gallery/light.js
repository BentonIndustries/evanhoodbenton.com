import * as THREE from 'three'
import { ROOMS, MUSIC, DOORS, BENCHES, SEAT, CONSOLE, DOOR_Z, SIGNS, PARTITION } from './plan.js'

// The rooms never change while you walk, so light is worked out once per
// vertex at load and stored as colour. That gives soft gallery lighting with
// no lights at all to compute per frame, which is what keeps phones smooth.

const WARM = [1, 0.9, 0.76]
const LAMP = [1, 0.74, 0.47]
const DAY = [0.95, 0.98, 1]
const V = (x, y, z) => new THREE.Vector3(x, y, z)

export function makeLights (spots) {
  const lights = []
  const spot = (room, from, to, power, angle, color = WARM) => {
    const d = new THREE.Vector3().subVectors(to, from)
    lights.push({ room, p: from, d: d.normalize(), power, cos: Math.cos(angle), color })
  }
  for (const s of spots) {
    const low = ROOMS[s.room].h < 4
    const out = low ? 1.5 : 1.9
    const from = V(s.x + Math.sin(s.yaw) * out, ROOMS[s.room].h - 0.3, s.z + Math.cos(s.yaw) * out)
    const reach = from.distanceTo(V(s.x, s.y, s.z))
    spot(s.room, from, V(s.x, s.y - 0.05, s.z), low ? 3.6 : 5, Math.atan(Math.max(s.w, s.h) * 0.85 / reach) + 0.12)
  }
  spot('art', V(-3, 3.9, -6.1), V(-3.2, 1.8, -8), 3.6, 0.55) // name on the far wall
  for (const s of SIGNS) spot('art', V(s.x, 3.9, s.z + 1.3), V(s.x, 1.1, s.z), 3.2, 0.2)
  spot('music', V(CONSOLE.x - 0.7, 3.1, DOOR_Z), V(CONSOLE.x, 0.6, DOOR_Z), 9, 0.6, LAMP)
  for (const s of [-1.7, 1.7]) spot('music', V(CONSOLE.x - 0.9, 3.1, DOOR_Z + s), V(CONSOLE.x + 0.4, 0.9, DOOR_Z + s), 4, 0.6, LAMP)
  spot('music', V(SEAT.x, 3.1, SEAT.z), V(SEAT.x, 0, SEAT.z), 3, 0.62, LAMP)
  // Across the shelf of records
  for (const x of [6.7, 8.55, 10.4]) spot('music', V(x, 3.1, MUSIC.z1 - 1.6), V(x, 1.5, MUSIC.z1), 5.5, 0.6)

  // Glowing ceiling panels, as rows of downward sources.
  for (const id in ROOMS) {
    const r = ROOMS[id]
    if (!r.panel) continue
    for (let i = 0; i < 9; i++) {
      const z = (r.z0 + r.z1) / 2 + (i - 4) * r.panel[1] / 9
      lights.push({ room: id, p: V(0, r.h - 0.02, z), d: V(0, -1, 0), power: 1.15, area: true, color: DAY })
    }
  }
  return lights
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// Does the line from p to l miss the opening of this door?
function misses (door, p, l) {
  const k = door.axis
  for (const plane of [door[k + 0], door[k + 1]]) {
    if ((p[k] - plane) * (l[k] - plane) >= -1e-6) continue
    const t = (plane - p[k]) / (l[k] - p[k])
    const y = p.y + (l.y - p.y) * t
    const o = k === 'x' ? 'z' : 'x'
    const s = p[o] + (l[o] - p[o]) * t
    if (y > door.h || s < door[o + 0] || s > door[o + 1]) return true
  }
  return false
}
function behindPartition (p, l) {
  const { x, z, w, h } = PARTITION
  if ((p.z - z) * (l.z - z) >= 0) return false
  const t = (z - p.z) / (l.z - p.z)
  return p.y + (l.y - p.y) * t < h && Math.abs(p.x + (l.x - p.x) * t - x) < w / 2
}

const L = new THREE.Vector3()
const FURNITURE = [...BENCHES, SEAT, CONSOLE, PARTITION]

// `place` is a room, or a door for the lining of a doorway. `lights` is a list
// of [light, door it must shine through or null].
function lightAt (p, n, place, lights, out) {
  const room = ROOMS[place.id] || ROOMS[place.a]
  const lining = room !== place
  // Light bounced around the room: a little brighter from below (the floor).
  const base = lining ? 0.42 : room.base + (room.base < 0.4 ? 0 : n.y < -0.5 ? 0.22 : n.y > 0.5 ? -0.06 : 0)

  // Corners receive less of it. (A surface doesn't shade itself.)
  let ao = 1
  if (!lining) {
    const edge = (d, k, facing) => { if (Math.abs(facing) < 0.7) ao *= 1 - k * Math.exp(-Math.max(0, d) / 0.45) }
    edge(p.x - room.x0, 0.3, n.x); edge(room.x1 - p.x, 0.3, n.x)
    edge(p.z - room.z0, 0.3, n.z); edge(room.z1 - p.z, 0.3, n.z)
    edge(p.y, 0.25, n.y); edge(room.h - p.y, 0.25, n.y)
    if (p.y < 0.01) {
      for (const o of FURNITURE) {
        const dx = Math.max(0, Math.abs(p.x - o.x) - o.w / 2)
        const dz = Math.max(0, Math.abs(p.z - o.z) - o.d / 2)
        ao *= 1 - 0.6 * Math.exp(-Math.hypot(dx, dz) / 0.16)
      }
    }
  }
  for (let i = 0; i < 3; i++) out[i] = base * room.tint[i] * ao

  for (const [l, door] of lights) {
    L.subVectors(l.p, p)
    const facing0 = n.dot(L)
    if (facing0 <= 0) continue
    const d2 = L.lengthSq()
    const inv = 1 / Math.sqrt(d2)
    const c = -L.dot(l.d) * inv
    if (c <= 0) continue
    const cone = l.area ? c : smooth(l.cos - 0.13, l.cos + 0.09, c)
    if (cone <= 0 || (door && misses(door, p, l.p))) continue
    if (l.room === 'photos' && behindPartition(p, l.p)) continue
    const e = l.power * cone * facing0 * inv / (d2 + 0.6) * (0.4 + 0.6 * ao)
    out[0] += e * l.color[0]; out[1] += e * l.color[1]; out[2] += e * l.color[2]
  }
  // Roll bright spots off gently instead of clipping to white.
  for (let i = 0; i < 3; i++) if (out[i] > 0.75) out[i] = 0.75 + 0.35 * (1 - Math.exp((0.75 - out[i]) / 0.35))
}

/** Bake light into every mesh under root that asks for it (userData.bake). */
export function bake (root, lights) {
  root.updateMatrixWorld(true)
  const reach = {}
  for (const id in ROOMS) {
    reach[id] = lights.flatMap(l => {
      if (l.room === id) return [[l, null]]
      const door = DOORS.find(d => (d.a === id && d.b === l.room) || (d.b === id && d.a === l.room))
      return door ? [[l, door]] : []
    })
  }
  for (const d of DOORS) reach[d.id] = lights.filter(l => l.room === d.a || l.room === d.b).map(l => [l, d])

  const p = new THREE.Vector3()
  const n = new THREE.Vector3()
  const nm = new THREE.Matrix3()
  const rgb = [0, 0, 0]
  root.traverse(m => {
    if (!m.userData.bake) return
    const id = m.userData.room
    const place = ROOMS[id] || DOORS.find(d => d.id === id)
    const pos = m.geometry.attributes.position
    const nor = m.geometry.attributes.normal
    const col = new Float32Array(pos.count * 3)
    nm.getNormalMatrix(m.matrixWorld)
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld)
      n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize()
      p.addScaledVector(n, 0.002)
      lightAt(p, n, place, reach[id], rgb)
      col.set(rgb, i * 3)
    }
    m.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3))
  })
}
