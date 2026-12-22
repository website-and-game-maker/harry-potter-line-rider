// Allocation-light port of lr-core's classic Line Rider physics, used only to search for tracks quickly.
// verify() replays a finished track in the real lr-core engine and demands bit-identical motion.
const { LineTypes, createLineFromJson, default: LineRiderEngine } = require('lr-core/line-rider-engine')
const { classicCells } = require('lr-core/line-rider-engine/grids/getCellsFromLine.js')
const { hashIntPair } = require('lr-core/utils/hashNumberPair.js')
const body = require('lr-core/src/line-rider-engine/rider-data/index.json')

const PT = body.states.filter(s => s.type === 'CollisionPoint')
const IDS = PT.map(s => s.id), N = IDS.length, ix = id => IDS.indexOf(id)
const FR = PT.map(s => s.friction)
const X = 0, Y = N, QX = 2 * N, QY = 3 * N, VX = 4 * N, VY = 5 * N
const STICK = body.constraints.filter(c => /Stick$/.test(c.type)).map(c => {
  const a = ix(c.p1), b = ix(c.p2), dx = PT[b].x - PT[a].x, dy = PT[b].y - PT[a].y
  const len = Math.sqrt(dx * dx + dy * dy) * (c.lengthFactor || 1)
  return { a, b, len, kind: c.type === 'Stick' ? 0 : c.type === 'RepelStick' ? 1 : 2, end: (c.endurance || 0) * len * 0.5 }
})
const [PEG, TAIL, NOSE, STRING, BUTT, SHOULDER] = ['PEG', 'TAIL', 'NOSE', 'STRING', 'BUTT', 'SHOULDER'].map(ix)

function initial (pos = { x: 0, y: 0 }, vel = { x: 0.4, y: 0 }) {
  const s = new Float64Array(6 * N)
  PT.forEach((p, i) => {
    s[X + i] = p.x + pos.x; s[Y + i] = p.y + pos.y
    s[QX + i] = p.x + pos.x - vel.x; s[QY + i] = p.y + pos.y - vel.y
    s[VX + i] = vel.x; s[VY + i] = vel.y
  })
  return s
}
// A group is one drawn stroke: consecutive solid lines plus their grid cells.
// power is the average number of red acceleration lines per segment (0 = plain; above 1 they are stacked, as builders do),
// or a function giving the number for each segment.
function makeGroup (pts, firstId, flipped = false, power = 0) {
  const lines = [], cells = new Map(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
  for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]) }
  for (let i = 0; i + 1 < pts.length; i++) {
    const acc = typeof power === 'function' ? power(i) : Math.floor((i + 1) * power) - Math.floor(i * power)
    for (let q = 0; q < Math.max(1, acc); q++) {
      const L = createLineFromJson({ id: firstId + lines.length, type: acc ? LineTypes.ACC : LineTypes.SOLID, x1: pts[i][0], y1: pts[i][1], x2: pts[i + 1][0], y2: pts[i + 1][1], flipped, leftExtended: i > 0, rightExtended: i + 2 < pts.length })
      const c = L.c, o = { id: L.id, ax: L.p1.x, ay: L.p1.y, nx: c.norm.x, ny: c.norm.y, vx: c.vec.x, vy: c.vec.y, il: c.invLengthSq, lb: c.leftBound, rb: c.rightBound, acx: c.acc ? c.acc.x : 0, acy: c.acc ? c.acc.y : 0, json: L.toJSON() }
      lines.push(o)
      for (const h of new Set(classicCells(L, 14))) { const a = cells.get(h); a ? a.unshift(o) : cells.set(h, [o]) }
    }
  }
  return { lines, cells, box: [x0 - 24, y0 - 24, x1 + 24, y1 + 24] }
}
// Advances s in place one frame. groups must be ordered newest first. Returns -1 on a crash,
// otherwise a bitmask of points that touched something; touched.g is the set of groups hit.
function step (s, groups, touched) {
  for (let i = 0; i < N; i++) {
    const vx = (s[X + i] - s[QX + i]) * 1 + 0, vy = (s[Y + i] - s[QY + i]) * 1 + 0.175
    s[QX + i] = s[X + i]; s[QY + i] = s[Y + i]; s[VX + i] = vx; s[VY + i] = vy
    s[X + i] += vx; s[Y + i] += vy
  }
  let mask = 0; const near = []
  for (const g of groups) { const b = g.box; if (s[X] > b[0] && s[X] < b[2] && s[Y] > b[1] && s[Y] < b[3]) near.push(g) }
  for (let it = 0; it < 6; it++) {
    for (let k = 0; k < STICK.length; k++) {
      const c = STICK[k], a = c.a, b = c.b
      const dx = s[X + b] - s[X + a], dy = s[Y + b] - s[Y + a], l = Math.sqrt(dx * dx + dy * dy)
      if (c.kind === 1 && l >= c.len) continue
      const diff = l === 0 ? 0 : (l - c.len) / l * 0.5
      if (c.kind === 2 && diff > c.end) return -1
      const ex = (s[X + a] - s[X + b]) * diff, ey = (s[Y + a] - s[Y + b]) * diff
      s[X + a] -= ex; s[Y + a] -= ey; s[X + b] = ex + s[X + b]; s[Y + b] = ey + s[Y + b]
    }
    if (!near.length) continue
    for (let i = 0; i < N; i++) {
      const gx = Math.floor(s[X + i] / 14), gy = Math.floor(s[Y + i] / 14)
      for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) {
        const h = hashIntPair(u + gx, w + gy)
        for (const g of near) {
          const arr = g.cells.get(h); if (!arr) continue
          for (const L of arr) {
            const ox = s[X + i] - L.ax, oy = s[Y + i] - L.ay
            const perp = L.nx * ox + L.ny * oy
            if (!(perp > 0 && perp < 10)) continue
            if (!(L.nx * s[VX + i] + L.ny * s[VY + i] > 0)) continue
            const t = (L.vx * ox + L.vy * oy) * L.il
            if (t < L.lb || t > L.rb) continue
            const nx = (L.nx * perp - s[X + i]) * -1, ny = (L.ny * perp - s[Y + i]) * -1
            let fx = L.ny * FR[i] * perp, fy = -L.nx * FR[i] * perp
            if (s[QX + i] >= nx) fx *= -1
            if (s[QY + i] < ny) fy *= -1
            s[QX + i] = fx + s[QX + i] + L.acx; s[QY + i] = fy + s[QY + i] + L.acy; s[X + i] = nx; s[Y + i] = ny
            mask |= 1 << i; if (touched) touched.add(g)
          }
        }
      }
    }
  }
  const cr = (ax, ay, bx, by) => ax * by - ay * bx
  const qx = s[X + PEG] - s[X + STRING], qy = s[Y + PEG] - s[Y + STRING]
  if (cr(s[X + BUTT] - s[X + SHOULDER], s[Y + BUTT] - s[Y + SHOULDER], qx, qy) < 0) return -1
  if (cr(s[X + TAIL] - s[X + PEG], s[Y + TAIL] - s[Y + PEG], qx, qy) < 0) return -1
  return mask
}
function verify (lineJson, start, frames) {
  let e = new LineRiderEngine().setStart(start.position, start.velocity)
  e = e.addLine(lineJson.map(l => createLineFromJson(l)))
  const out = []
  for (let f = 0; f <= frames; f++) {
    const m = e.getStateMapAtFrame(f), pts = {}
    for (const [id, st] of m) if (st.pos) pts[id] = [st.pos.x, st.pos.y]
    const touch = f ? e.getUpdatesAtFrame(f).filter(u => u.type === 'CollisionUpdate').map(u => u.id) : []
    out.push({ pts, ok: m.get('RIDER_MOUNTED').isBinded() && m.get('SLED_INTACT').isBinded(), touch: [...new Set(touch)] })
  }
  return out
}
module.exports = { N, IDS, X, Y, QX, QY, VX, VY, PEG, TAIL, NOSE, STRING, BUTT, SHOULDER, initial, makeGroup, step, verify }
