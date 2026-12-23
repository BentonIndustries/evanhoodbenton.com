// Floor plan, in metres. x runs west to east, z north to south, y up.
//
//                  +--------------+
//                  |    photos    |
//                  |    ------    |   (a free-standing wall)
//                  +----+    +----+
//      +-----------+            +--------+
//      | childhood      art        music |
//      +-----------+            +--------+
//                  |   visitor  |
//                  +------------+

export const ROOMS = {
  art: { x0: -5, x1: 5, z0: -8, z1: 10, h: 4.2, base: 0.52, tint: [1, 0.98, 0.95], panel: [2.6, 14.4] },
  photos: { x0: -6, x1: 6, z0: -31.6, z1: -8.3, h: 4.2, base: 0.52, tint: [0.99, 0.98, 0.97], panel: [2.6, 19.4] },
  childhood: { x0: -11.2, x1: -5.3, z0: -7.7, z1: -0.7, h: 3.1, base: 0.5, tint: [1, 0.94, 0.85] },
  music: { x0: 5.3, x1: 11.8, z0: -7.4, z1: -0.9, h: 3.3, base: 0.3, tint: [1, 0.9, 0.8] }
}
for (const id in ROOMS) ROOMS[id].id = id

// Doorways, each a short passage through a wall. "axis" is the way you walk.
export const DOORS = [
  { id: 'to-photos', a: 'art', b: 'photos', axis: 'z', x0: -1.5, x1: 1.5, z0: -8.3, z1: -8, h: 3 },
  { id: 'to-childhood', a: 'art', b: 'childhood', axis: 'x', x0: -5.3, x1: -5, z0: -5.1, z1: -3.3, h: 2.7 },
  { id: 'to-music', a: 'art', b: 'music', axis: 'x', x0: 5, x1: 5.3, z0: -5.1, z1: -3.3, h: 2.7 }
]
export const MUSIC = ROOMS.music
export const DOOR_Z = -4.2 // middle of the two side doors

export const EYE = 1.6
export const START = { x: 0, z: 8.9, yaw: 0 }

// Things to walk around: x, z, width, depth, height
export const PARTITION = { x: 0, z: -15, w: 5.2, d: 0.3, h: 3.2 }
export const BENCHES = [
  { x: 0, z: 1.6, w: 0.5, d: 2, h: 0.44, room: 'art' },
  { x: 0, z: -20, w: 0.5, d: 2.4, h: 0.44, room: 'photos' },
  { x: 0, z: -26, w: 0.5, d: 2.4, h: 0.44, room: 'photos' },
  { x: -8.2, z: DOOR_Z, w: 0.46, d: 1.3, h: 0.4, room: 'childhood' }
]
export const SEAT = { x: 8.2, z: DOOR_Z, w: 0.5, d: 1.9, h: 0.42 }
export const CONSOLE = { x: 11.35, z: DOOR_Z, w: 0.5, d: 1.7, h: 0.62 }
export const SPEAKERS = [
  { x: 11.35, z: DOOR_Z - 1.45, w: 0.36, d: 0.34, h: 1.1 },
  { x: 11.35, z: DOOR_Z + 1.45, w: 0.36, d: 0.34, h: 1.1 }
]
// The link signs, either side of the way ahead as you arrive
export const SIGNS = [-1, 1].map(s => ({ x: s * 0.86, z: 6.1, w: 0.3, d: 0.3, h: 1.2 }))
export const OBSTACLES = [PARTITION, ...BENCHES, SEAT, CONSOLE, ...SPEAKERS, ...SIGNS]

const BODY = 0.38
const inside = (x, z, r, mx, mz = mx) => x > r.x0 + mx && x < r.x1 - mx && z > r.z0 + mz && z < r.z1 - mz

/** Which room a spot is in; the middle of a doorway is where one becomes the other. */
export function roomAt (x, z) {
  for (const id in ROOMS) if (inside(x, z, ROOMS[id], 0)) return id
  const d = DOORS.find(d => inside(x, z, d, -0.01))
  if (!d) return 'art'
  const far = d.axis === 'z' ? z < (d.z0 + d.z1) / 2 : Math.abs(x) > (Math.abs(d.x0) + Math.abs(d.x1)) / 2
  return far ? d.b : d.a
}

export function canStand (x, z, extra = 0) {
  const m = BODY + extra
  const ok = Object.values(ROOMS).some(r => inside(x, z, r, m)) ||
    DOORS.some(d => d.axis === 'x' ? inside(x, z, d, -m - 0.05, m) : inside(x, z, d, m, -m - 0.05))
  return ok && !OBSTACLES.some(o =>
    Math.abs(x - o.x) < o.w / 2 + BODY * 0.8 + extra && Math.abs(z - o.z) < o.d / 2 + BODY * 0.8 + extra)
}

// --- Finding a way from one spot to another, on a quarter-metre grid ---
const CELL = 0.25
const edge = (side, pick) => pick(...Object.values(ROOMS).map(r => r[side]))
const GX = edge('x0', Math.min); const GZ = edge('z0', Math.min)
const NX = Math.ceil((edge('x1', Math.max) - GX) / CELL) + 1
const NZ = Math.ceil((edge('z1', Math.max) - GZ) / CELL) + 1
let open
const at = i => [GX + (i % NX) * CELL, GZ + Math.floor(i / NX) * CELL]

const clear = (x0, z0, x1, z1) => {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.1)
  for (let i = 1; i <= n; i++) if (!canStand(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, 0.02)) return false
  return true
}

/** Corner points of a walk between two spots, ending at the second. */
export function route (x0, z0, x1, z1) {
  if (clear(x0, z0, x1, z1)) return [[x1, z1]]
  open ||= Uint8Array.from({ length: NX * NZ }, (_, i) => canStand(...at(i), 0.05) ? 1 : 0)
  const nearest = (x, z) => {
    let best = -1; let d = 1.2
    for (let i = 0; i < open.length; i++) {
      if (!open[i]) continue
      const [cx, cz] = at(i)
      const e = Math.hypot(cx - x, cz - z)
      if (e < d) { d = e; best = i }
    }
    return best
  }
  const from = nearest(x0, z0)
  const to = nearest(x1, z1)
  if (from < 0 || to < 0) return [[x1, z1]]
  // Work outwards from the goal, so each cell learns its next step towards it.
  const cost = new Float32Array(open.length).fill(Infinity)
  const next = new Int32Array(open.length).fill(-1)
  const buckets = [[to]]
  cost[to] = 0
  for (let b = 0; b < buckets.length && cost[from] === Infinity; b++) {
    for (const i of buckets[b] || []) {
      if (Math.floor(cost[i]) !== b) continue
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const j = i + dz * NX + dx
        if (!open[j] || (dx && dz && !(open[i + dx] && open[i + dz * NX]))) continue
        const c = cost[i] + (dx && dz ? 1.4142 : 1)
        if (c < cost[j] - 1e-4) { cost[j] = c; next[j] = i; (buckets[Math.floor(c)] ||= []).push(j) }
      }
    }
  }
  if (cost[from] === Infinity) return [[x1, z1]]
  const cells = []
  for (let i = from; i !== -1; i = next[i]) cells.push(at(i))
  cells.push([x1, z1])
  // Keep only the corners.
  const steps = []
  let here = [x0, z0]
  for (let i = 0; i < cells.length;) {
    let k = cells.length - 1
    while (k > i && !clear(...here, ...cells[k])) k--
    steps.push(here = cells[k])
    i = k + 1
  }
  return steps
}

// --- Hanging ---
const { PI } = Math
const along = (x, yaw) => t => ({ x, z: t, yaw })
const across = (z, yaw) => t => ({ x: t, z, yaw })
const [A, P, C, M] = [ROOMS.art, ROOMS.photos, ROOMS.childhood, ROOMS.music]
const front = PARTITION.z + PARTITION.d / 2
const back = PARTITION.z - PARTITION.d / 2

// Stretches of wall in walking order, clockwise, each read left to right.
// base and max are the height and greatest width of a framed work.
const WALLS = {
  art: {
    base: 1.35, max: 1.8,
    feature: { from: 1.7, to: 4.8, on: across(A.z0, 0), base: 2, max: 2.2 },
    runs: [
      { from: A.z1 - 0.4, to: -2.9, on: along(A.x0, PI / 2) },
      { from: -5.3, to: -7.8, on: along(A.x0, PI / 2) },
      { from: -7.8, to: -5.3, on: along(A.x1, -PI / 2) },
      { from: -2.9, to: A.z1 - 0.4, on: along(A.x1, -PI / 2) }
    ]
  },
  photos: {
    base: 1.1, max: 1.5,
    feature: { from: -2.4, to: 2.4, on: across(front, 0), base: 1.9, max: 2.6 },
    runs: [
      { from: -1.7, to: -5.9, on: across(P.z1, PI) },
      { from: P.z1 - 0.2, to: P.z0 + 0.2, on: along(P.x0, PI / 2) },
      { from: P.x0 + 0.2, to: P.x1 - 0.2, on: across(P.z0, 0) },
      { from: P.z0 + 0.2, to: P.z1 - 0.2, on: along(P.x1, -PI / 2) },
      { from: 5.9, to: 1.7, on: across(P.z1, PI) },
      { from: 2.5, to: -2.5, on: across(back, PI) }
    ]
  },
  childhood: {
    base: 1.15, max: 1.5,
    runs: [
      { from: C.x1 - 0.3, to: C.x0 + 0.3, on: across(C.z1, PI) },
      { from: C.z1 - 0.2, to: C.z0 + 0.2, on: along(C.x0, PI / 2) },
      { from: C.x0 + 0.3, to: C.x1 - 0.3, on: across(C.z0, 0) }
    ]
  },
  music: { base: 1.1, max: 1.5, runs: [{ from: 6.6, to: 10.9, on: across(M.z0, 0) }] }
}

/**
 * Decide where each work hangs: in its "place" (a room), in the order listed,
 * shared out along that room's walls by length. One "feature" per room gets
 * the wall you see first. Returns { x, y, z, yaw, w, h, room } per work.
 */
export function hang (works) {
  const spots = new Array(works.length)
  const row = (ids, run, base, max, room) => {
    if (!ids.length) return
    const sizes = ids.map(i => {
      const w = works[i]
      const s = w.size || 1
      const h = Math.min(base * s, max * s / w.aspect)
      return [h * w.aspect, h]
    })
    const total = sizes.reduce((a, s) => a + s[0], 0)
    const length = Math.abs(run.to - run.from)
    // Crowded wall: shrink everything rather than let frames collide.
    const k = Math.max(0.2, Math.min(1, (length - ids.length * 0.62) / total))
    const gap = (length - total * k) / ids.length
    let p = gap / 2
    ids.forEach((id, n) => {
      const w = sizes[n][0] * k
      const t = run.from + Math.sign(run.to - run.from) * (p + w / 2)
      spots[id] = { ...run.on(t), y: 1.55, w, h: sizes[n][1] * k, room }
      p += w + gap
    })
  }
  for (const room in WALLS) {
    const { base, max, feature, runs } = WALLS[room]
    let ids = works.map((w, i) => i).filter(i => (works[i].place || 'art') === room)
    const star = feature ? ids.find(i => works[i].feature) : undefined
    if (star !== undefined) {
      row([star], feature, feature.base, feature.max, room)
      ids = ids.filter(i => i !== star)
    }
    // Share out by length; leftovers go to the walls with the most room to spare.
    const lengths = runs.map(r => Math.abs(r.to - r.from))
    const all = lengths.reduce((a, b) => a + b)
    const share = lengths.map(l => ids.length * l / all)
    const count = share.map(Math.floor)
    const order = share.map((s, i) => [s - count[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])
    for (let left = ids.length - count.reduce((a, b) => a + b, 0), i = 0; left > 0; left--, i++) count[order[i][1]]++
    let n = 0
    runs.forEach((r, i) => { row(ids.slice(n, n + count[i]), r, base, max, room); n += count[i] })
  }
  works.forEach((w, i) => { if (!spots[i]) throw new Error(`"${w.title || w.src}": there is no room called "${w.place}"`) })
  return spots
}
