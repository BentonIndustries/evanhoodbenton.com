// Floor plan, in metres. x runs west to east, z north to south, y up.
// Visitors come in at the south end of the main room, facing north.
export const MAIN = { x0: -5, x1: 5, z0: -8, z1: 8, h: 4.2 }
export const MUSIC = { x0: 5.3, x1: 11.8, z0: -7.4, z1: -0.9, h: 3.3 }
export const DOOR = { x0: 5, x1: 5.3, z0: -5.1, z1: -3.3, h: 2.7 }
export const DOOR_Z = (DOOR.z0 + DOOR.z1) / 2
export const EYE = 1.6
export const START = { x: 0, z: 6.9, yaw: 0 }

// Things to walk around: x, z, width, depth, height
export const BENCH = { x: 0, z: 0.4, w: 0.5, d: 2, h: 0.44 }
export const SEAT = { x: 8.2, z: DOOR_Z, w: 0.5, d: 1.9, h: 0.42 }
export const CONSOLE = { x: 11.35, z: DOOR_Z, w: 0.5, d: 1.7, h: 0.62 }
export const SPEAKERS = [
  { x: 11.35, z: DOOR_Z - 1.45, w: 0.36, d: 0.34, h: 1.1 },
  { x: 11.35, z: DOOR_Z + 1.45, w: 0.36, d: 0.34, h: 1.1 }
]
export const OBSTACLES = [BENCH, SEAT, CONSOLE, ...SPEAKERS]

export const inMusic = x => x > (DOOR.x0 + DOOR.x1) / 2

const BODY = 0.38
const inside = (x, z, r, m) => x > r.x0 + m && x < r.x1 - m && z > r.z0 + m && z < r.z1 - m

export function canStand (x, z) {
  const inDoor = x > DOOR.x0 - BODY - 0.05 && x < DOOR.x1 + BODY + 0.05 && z > DOOR.z0 + BODY && z < DOOR.z1 - BODY
  if (!inDoor && !inside(x, z, MAIN, BODY) && !inside(x, z, MUSIC, BODY)) return false
  return !OBSTACLES.some(o =>
    Math.abs(x - o.x) < o.w / 2 + BODY * 0.8 && Math.abs(z - o.z) < o.d / 2 + BODY * 0.8)
}

/**
 * Decide where each work hangs. "feature" goes on the far wall, "music" in the
 * music room; the rest share the two long walls, in order, evenly spaced.
 * Returns { x, y, z, yaw, w, h } per work; yaw is the way the picture faces.
 */
export function hang (works) {
  const spots = new Array(works.length)
  const size = (w, base, max) => {
    const s = w.size || 1
    let h = base * s
    let wd = h * w.aspect
    if (wd > max * s) { wd = max * s; h = wd / w.aspect }
    return [wd, h]
  }
  const row = (ids, from, to, at, base, max) => {
    const sizes = ids.map(i => size(works[i], base, max))
    const total = sizes.reduce((a, s) => a + s[0], 0)
    const length = Math.abs(to - from)
    // Crowded wall: shrink everything rather than let frames collide.
    const k = Math.min(1, (length - ids.length * 0.75) / total)
    const gap = (length - total * k) / ids.length
    let p = gap / 2
    ids.forEach((id, n) => {
      const w = sizes[n][0] * k
      const along = from + Math.sign(to - from) * (p + w / 2)
      spots[id] = { ...at(along), y: 1.55, w, h: sizes[n][1] * k }
      p += w + gap
    })
  }
  const pick = place => works.map((w, i) => i).filter(i => (works[i].place || 'main') === place)

  row(pick('feature'), -1.4, 4.6, x => ({ x, z: MAIN.z0, yaw: 0 }), 2, 3)
  row(pick('music'), 6.6, 10.9, x => ({ x, z: MUSIC.z0, yaw: 0 }), 1.1, 1.5)

  const main = pick('main')
  const west = Math.round(main.length * 16 / 26.5)
  row(main.slice(0, west), 7.4, -7.6, z => ({ x: MAIN.x0, z, yaw: Math.PI / 2 }), 1.35, 1.8)
  row(main.slice(west), -2.6, 7.6, z => ({ x: MAIN.x1, z, yaw: -Math.PI / 2 }), 1.35, 1.8)
  return spots
}
