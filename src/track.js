// Builds the track by beam search. For every musical hit the rider is simulated in free flight to that exact
// frame, then a stroke is laid so the sled is just above it one frame earlier and touching it on the beat.
// The "choreography" below decides which notes become loops, spirals, flips and turns.
// usage: node src/track.js <seed> <beam> <samples>
const fs = require('fs')
const P = require('./sim.js')
const { X, Y, VX, VY, N, PEG, TAIL, NOSE, STRING, SHOULDER, BUTT } = P
const score = JSON.parse(fs.readFileSync('build/score.json'))
const seed = +process.argv[2] || 1, BEAM = +process.argv[3] || 10, SAMP = +process.argv[4] || 30, STOP = +process.argv[5] || 1e9
let rs = seed * 7919 + 13
const rnd = () => { rs |= 0; rs = rs + 0x6D2B79F5 | 0; let t = Math.imul(rs ^ rs >>> 15, 1 | rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const U = (a, b) => a + (b - a) * rnd(), D = Math.PI / 180, cl = (v, a, b) => Math.max(a, Math.min(b, v)), G0 = .175
const hits = score.hits.slice(0, STOP), H = hits.length, WIN = 45, END = 5040, gap = i => (hits[i + 1] || { f: 1e9 }).f - hits[i].f
const S = Object.fromEntries(score.sections.map(s => [s.name, s])), idx = f => hits.findIndex(h => h.f >= f - .5)
const at = (sec, bar, beat = 0) => idx(S[sec].t0 + Math.round((bar * 3 + beat) * S[sec].e))
// ---- choreography
const SPEED = [[0, 4.4], [S.A1.t0, 4.6], [S.B1.t0, 5.4], [S.B1.t0 + 420, 6], [S.run.t0 - 20, 8.2], [S.run.t1, 9], [S.A2.t0 + 100, 8.2], [S.B2.t0, 8.2], [S.dark.t0, 8.4], [S.build.t0, 8], [S.A3.t0, 9], [S.cadence.t0, 8.8], [S.coda.t0, 7.6], [S.coda.t0 + 200, 5.6], [4632, 4.6], [9999, 4]]
const speedAt = f => { for (let k = 1; k < SPEED.length; k++) if (f < SPEED[k][0]) { const [a, u] = SPEED[k - 1], [b, v] = SPEED[k]; return u + (v - u) * (f - a) / (b - a) } return 4 }
const COIL = new Map(), TURNS = new Set(), FLIPS = new Set() // COIL: first hit -> { n hits, rev loops }
{
  for (const [s, b] of [['A1', 3], ['A1', 6], ['A1', 14], ['B1', 6]]) TURNS.add(at(s, b))
  const coil = (i, n, rev) => { if (i >= 0 && i + n < H) COIL.set(i, { n, rev }) }
  hits.forEach((h, i) => { if (h.sec === 'dark' && gap(i) >= 42) FLIPS.add(i) })
  coil(at('run', 0) + 1, 19, 2)
  coil(at('A2', 3), 2, 1); coil(at('A2', 6), 1, 1); coil(at('A2', 10), 6, 2)
  coil(at('B2', 1), 6, 2); coil(at('B2', 6), 1, 1); coil(at('B2', 9), 4, 1); coil(at('B2', 12), 5, 1)
  coil(at('build', 0), 9, 2); coil(at('build', 4), 9, 2)
  coil(at('A3', 0), 5, 1); coil(at('A3', 3), 2, 1); coil(at('A3', 6), 1, 1); coil(at('A3', 8), 6, 2); coil(at('A3', 12), 5, 1)
  coil(at('cadence', 0), 3, 2); coil(at('coda', 6), 1, 1)
}
const kill = i => { // a figure that will not fit is first simplified, then dropped, so the search can go on
  for (let k = i; k >= Math.max(0, i - 3); k--) {
    const c = COIL.get(k); if (c) { if (c.rev > 1) { COIL.set(k, { n: c.n, rev: c.rev - 1 }); return `less@${k}` } COIL.delete(k); return `coil@${k}` }
    if (FLIPS.delete(k)) return `flip@${k}`; if (TURNS.delete(k)) return `turn@${k}`
  } return null
}
const lastTurn = i => { for (let k = i; k >= 0 && k > i - 40; k--) if (TURNS.has(k)) return i - k; return 99 }
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
const sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)

function curve (x, y, L, ang, dir) { // integrate a heading function into a polyline; dir -1 mirrors it to run leftwards
  const n = Math.max(2, Math.ceil(L / 5)), ds = L / n, pts = [[x, y]]
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 4; k++) { const a = ang((i + (k + .5) / 4) * ds); x += dir * Math.cos(a) * ds / 4; y += Math.sin(a) * ds / 4 }
    pts.push([x, y])
  }
  return pts
}
function info (s) {
  let vx = 0, vy = 0, x = 0, y = 0
  for (const i of [PEG, TAIL, NOSE, STRING]) { vx += s[VX + i] / 4; vy += s[VY + i] / 4; x += s[X + i] / 4; y += s[Y + i] / 4 }
  return { vx, vy, x, y, v: Math.hypot(vx, vy), sled: Math.atan2(s[Y + NOSE] - s[Y + TAIL], s[X + NOSE] - s[X + TAIL]) }
}
const cross = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0 }
// how often a path cuts through older strokes: legal in Line Rider (lines are one-sided) but ugly
function cuts (path, groups) {
  let n = 0
  for (const g of groups) { let hit = false; for (let k = 0; k + 1 < path.length && !hit; k++) { const a = path[k], b = path[k + 1], q = g.box; if (Math.max(a[0], b[0]) < q[0] || Math.min(a[0], b[0]) > q[2] || Math.max(a[1], b[1]) < q[1] || Math.min(a[1], b[1]) > q[3]) continue; for (let j = 0; j + 1 < g.pts.length; j++) if (cross(a, b, g.pts[j], g.pts[j + 1])) { hit = true; break } } if (hit) n++ }
  return n
}
// tries one stroke; returns the child node or null. Angles are measured in a frame mirrored so travel is always "rightwards".
function attempt (node, i, free, fi, near) {
  const h = hits[i], f = h.f, last = i === H - 1, turn = TURNS.has(i), flip = FLIPS.has(i)
  const G = last ? END - f : gap(i), vt = speedAt(f + G)
  const pipe = turn && G >= 40 && rnd() < .7, outDir = turn ? -node.dir : node.dir, dir = turn && !pipe ? outDir : node.dir
  const phi = Math.atan2(fi.vy, dir * fi.vx)
  const alpha = turn && !pipe ? phi - U(4, 64) * D : U(4.5, fi.v < 6 ? 36 : 26) * D, th0 = phi - alpha
  if (alpha > 100 * D || alpha < 4 * D) return null
  if (th0 > 66 * D || th0 < -45 * D) return null
  const ux = dir * Math.cos(th0), uy = Math.sin(th0), nx = -dir * uy, ny = dir * ux
  let deep = -1e9, dj = 0, smin = 1e9
  for (let j = 0; j < N; j++) { const d = nx * free[X + j] + ny * free[Y + j]; if (d > deep) { deep = d; dj = j } smin = Math.min(smin, ux * free[X + j] + uy * free[Y + j]) }
  if (dj === SHOULDER || dj === BUTT) return null
  const vn = nx * free[VX + dj] + ny * free[VY + dj]; if (vn < .5) return null
  const c = deep - Math.min(.45 * vn, 1.1)
  for (let j = 0; j < N; j++) if (nx * node.s[X + j] + ny * node.s[Y + j] - c > -.04) return null
  const minAir = G <= 6 ? 2 : G <= 14 ? 3 : pipe ? 4 : Math.max(5, Math.round(G * .2))
  let L, ang, back = 7
  if (last) { // coast uphill onto a ledge and drift to a stop under the credits
    const up = -U(7, 15) * D, rise = fi.v * fi.v / (2 * G0) * U(.72, 1.02), run = rise / Math.sin(-up), flat = U(230, 280), a = 60, tilt = U(-.25, .1) * D
    L = 40 + run + flat; ang = s => s < 40 + run - a / 2 ? th0 + (up - th0) * sm((s - 12) / 60) : up + (tilt - up) * sm((s - (40 + run - a / 2)) / a)
  } else if (pipe) { // ride up a quarter pipe, stall, and slide back out the way we came
    back = U(8, 46); const lead = back + 20 + U(0, 40), Lc = U(60, 190), top = -U(40, 88) * D
    L = lead + Lc; if ((th0 - top) > Lc / 26) return null
    ang = s => th0 + (top - th0) * sm((s - lead) / Lc)
  } else if (flip) { // a lip that tightens as it ends throws the sled into a backflip
    const slide = U(.25, .55) * G, th1 = -U(20, 75) * D; L = 7 + fi.v * slide; if (th0 - th1 > L / 22 || G - slide < 12) return null
    const e = U(.35, .7), mid = Math.max(th0, U(-5, 30) * D); ang = s => { const t = s / L; return t < e ? th0 + (mid - th0) * sm(t / e) : mid + (th1 - mid) * ((t - e) / (1 - e)) ** 1.3 }
  } else {
    const slide = U(.2, .75) * G; if (G - slide < minAir) return null
    L = 7 + Math.max(fi.v * (turn ? .7 : 1), 3) * slide + (G > 20 ? U(0, 14) : 0)
    const th1 = cl(th0 + U(-75, 45) * D, -58 * D, 55 * D); if (Math.abs(th1 - th0) > L / 22) return null
    const lead = Math.min(27, L * .45)
    if (G >= 24) { const tm = cl(th0 + U(-25, 34) * D, -20 * D, 56 * D), m = U(.35, .6); ang = s => s < L * m ? th0 + (tm - th0) * sm((s - lead) / (L * m - lead)) : tm + (th1 - tm) * sm((s - L * m) / (L * (1 - m))) } else ang = s => th0 + (th1 - th0) * sm((s - lead) / (L - lead))
  }
  const s0 = smin - back, pts = curve(ux * s0 + nx * c, uy * s0 + ny * c, L, ang, dir)
  const pw = last || turn || fi.v < 5 || rnd() < .5 ? 0 : U(.1, 1), g = P.makeGroup(pts, node.nid, dir < 0, pw); g.pts = pts
  const win = [g, ...near], s = Float64Array.from(node.s), tc = new Set(), path = []
  let lastTouch = f, air = 0, spin = 0, airspin = 0, pa = fi.sled, ymin = 1e9
  const endF = f + G - 1
  for (let t = f; t <= endF; t++) {
    tc.clear(); const m = P.step(s, win, tc)
    if (m < 0) return null
    for (const q of tc) if (q !== g) return null
    if (t === f && !tc.has(g)) return null
    if (m & (1 << SHOULDER)) return null
    const a = Math.atan2(s[Y + NOSE] - s[Y + TAIL], s[X + NOSE] - s[X + TAIL]), da = wrap(a - pa); spin += da; pa = a
    if (m) { lastTouch = t; airspin = 0; if (!last && t > endF - (minAir - 1)) return null } else { air++; airspin += da }
    ymin = Math.min(ymin, s[Y + PEG]); path.push([(s[X + PEG] + s[X + STRING]) / 2, (s[Y + PEG] + s[Y + STRING]) / 2])
  }
  const o = info(s)
  if (last) {
    if (lastTouch < endF || Math.abs(wrap(o.sled)) > 6 * D || o.v > .75 || path[path.length - 1][0] * dir < path[path.length - 60][0] * dir - 2) return null
    const mid = path[180]; const c1 = path.slice(170).reduce((a, p) => Math.max(a, Math.hypot(p[0] - mid[0], p[1] - mid[1])), 0)
    return { s, dir, cost: node.cost + Math.abs(o.v - .2) * 4 + c1 / 60, groups: [g, ...node.groups], nid: node.nid + g.lines.length + 2, parent: node, ev: { f, vn, last: true, dir, v: fi.v, L }, prev: node.s }
  }
  const op = Math.atan2(o.vy, outDir * o.vx)
  if (op > (turn ? 84 : 76) * D || op < -12 * D || outDir * o.vx < (turn ? .6 : 1.2)) return null
  let cost = 0
  const seen = node.groups.slice(1, 60).filter(q => near.includes(q)), before = cuts(path, seen), over = cuts(pts, near)
  if (!turn && before + over > 0) cost += 5 * (before + over); else cost += 1.5 * (before + over)
  const sp = (o.v - vt) / vt; cost += 9 * sp * sp + (Math.abs(sp) > .25 ? 8 * (Math.abs(sp) - .25) : 0)
  { // fall enough to reach the wanted speed, and let the melody's contour show
    const dy = o.y - fi.y, dp = hits[i + 1].p - h.p, want = (lastTurn(i) < 6 ? 2.2 : .45) * G - 1.9 * dp + cl((vt * vt - fi.v * fi.v) / (2 * G0), -1.6 * G, 2.6 * G)
    cost += .5 * ((dy - want) / (12 + .6 * G)) ** 2
    if (op > 50 * D) cost += 2 * (op / D - 50) / 20
    if (G >= 20) { const af = air / G; cost += af < .4 ? 4 * (.4 - af) : 0; cost -= Math.min(1.8, Math.max(0, fi.y - ymin) / 24) }
  }
  const mis = Math.abs(wrap(o.sled - outDir * (op - 12 * D))) / D; cost += .7 * (mis / 22) ** 2 + (mis > 45 ? 3 : 0)
  cost += .5 * ((vn - (1.4 + .7 * h.s)) / 1.2) ** 2
  if (COIL.has(i + 1)) cost += 2.5 * ((op / D - 14) / 14) ** 2 + 1.5 * (mis / 15) ** 2 + 30 * Math.max(0, Math.abs(sp) - .08) // arrive at a spiral level and at the right speed
  const flipped = Math.abs(airspin) > 4.4 && mis < 50
  if (flipped) cost -= flip ? 9 : 2.5; else if (flip) cost += 3
  if (mis > 95) return null
  return { s, dir: outDir, cost: node.cost + cost + U(0, .12), groups: [g, ...node.groups], nid: node.nid + g.lines.length + 2, parent: node, ev: { f, vn, turn, pipe, flip: flipped, dir, lastTouch, spin, v: fi.v, L }, prev: node.s }
}
// ---- a coil: one continuous corkscrew is laid and ridden, then cut wherever the sled's nose is on each beat
const slice = (pts, len, a, b) => {
  const o = [], p = q => { let k = 1; while (k < len.length - 1 && len[k] < q) k++; const t = (q - len[k - 1]) / (len[k] - len[k - 1]); return [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * t, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * t] }
  o.push(p(a)); for (let k = 0; k < len.length; k++) if (len[k] > a + 1.5 && len[k] < b - 1.5) o.push(pts[k]); o.push(p(b)); return o
}
const along = (pts, len, x, y, from) => { let best = 1e9, at = from; for (let k = 0; k + 1 < pts.length; k++) { if (len[k + 1] < from - 6 || len[k] > from + 60) continue; const dx = pts[k + 1][0] - pts[k][0], dy = pts[k + 1][1] - pts[k][1], l = dx * dx + dy * dy, t = cl(((x - pts[k][0]) * dx + (y - pts[k][1]) * dy) / l, 0, 1), d = Math.hypot(pts[k][0] + dx * t - x, pts[k][1] + dy * t - y); if (d < best) { best = d; at = len[k] + t * Math.sqrt(l) } } return [at, best] }
const MEM = new Map() // shapes that rode well before, per figure: most new tries are variations on one of them
function coil (node, i, free, fi, near, C) {
  const { n, rev } = C, mk = i + ':' + rev, M = MEM.get(mk) || [], m0 = M.length && rnd() < .75 ? M[Math.floor(rnd() * M.length)] : null, near1 = (k, a, b, w) => m0 ? cl(m0[k] + U(-w, w), a, b) : U(a, b)
  const f = hits[i].f, end = hits[i + n].f, T = end - f, dir = node.dir, phi = Math.atan2(fi.vy, dir * fi.vx), alpha = near1('alpha', 4.5, 20, 3), th0 = phi - alpha * D
  if (th0 > 60 * D || th0 < -30 * D) return null
  const ux = dir * Math.cos(th0), uy = Math.sin(th0), nx = -dir * uy, ny = dir * ux
  let deep = -1e9, dj = 0, smin = 1e9
  for (let j = 0; j < N; j++) { const d = nx * free[X + j] + ny * free[Y + j]; if (d > deep) { deep = d; dj = j } smin = Math.min(smin, ux * free[X + j] + uy * free[Y + j]) }
  if (dj === SHOULDER || dj === BUTT) return null
  const vn = nx * free[VX + dj] + ny * free[VY + dj]; if (vn < .5) return null
  const c = deep - Math.min(.45 * vn, 1.1); for (let j = 0; j < N; j++) if (nx * node.s[X + j] + ny * node.s[Y + j] - c > -.04) return null
  const pw = near1('pw', .3, 2.6, .25), pf = near1('pf', .35, 1, .1), grow = near1('grow', 17, 32, 3), thE = -2 * Math.PI * rev + U(-30, 30) * D, lead = near1('lead', 6, 16, 2), air = Math.round(U(4, Math.min(14, .3 * T))), s0 = smin - 7, ox = ux * s0 + nx * c, oy = uy * s0 + ny * c
  const push = (a, L) => i => { const z = a + i * 5; return z > pf * L ? 0 : Math.floor((z + 5) / 5 * pw) - Math.floor(z / 5 * pw) } // red lines, only on the first part
  const build = r0 => { // a snail shell: the radius grows by `grow` each turn so the way out passes under the way in
    let x = ox, y = oy, th = th0, s = 0; const pts = [[x, y]], ds = .8; let q = 0
    while (th > thE && s < 6000) { const k = Math.min(1, Math.max(0, s - 6) / lead) / (r0 + grow * (th0 - th) / (2 * Math.PI)) * Math.min(1, .25 + (th - thE) / .5); th -= k * ds; x += dir * Math.cos(th) * ds; y += Math.sin(th) * ds; s += ds; if (++q % 5 === 0) pts.push([x, y]) }
    pts.push([x, y]); const len = [0]; for (let k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); return { pts, len, L: len[len.length - 1] }
  }
  // ride the uncut line; how long does it take to run off the end?
  const ride = B => { const g = P.makeGroup(B.pts, node.nid, dir < 0, push(0, B.L)), s = Float64Array.from(node.s); let last = f, off = 0; for (let t = f; t < end + 60; t++) { const m = P.step(s, [g]); if (m < 0) return -1; if (m) { last = t; off = 0 } else if (++off > 7) break } const [a] = [Math.hypot(s[X + PEG] - B.pts[B.pts.length - 1][0], s[Y + PEG] - B.pts[B.pts.length - 1][1])]; return a > 150 ? -2 : last - f }
  let B = null, r0 = m0 ? m0.r0 * U(.93, 1.07) : U(.5, 1.15) * fi.v * fi.v + U(0, 12)
  for (let q = 0; q < 5; q++) { const b = build(r0), t = ride(b); if (t < 0) return null; const spare = T - t; if (spare >= 4 && spare <= Math.max(9, Math.min(20, .28 * T))) { B = b; break } r0 *= cl((T - air) / t, .6, 1.6) ** 1.25; if (r0 < .45 * fi.v * fi.v || r0 > 140) return null }
  if (!B) return null
  M.push({ alpha, pw, pf, grow, lead, r0 }); if (M.length > 40) M.shift(); MEM.set(mk, M)
  let groups = node.groups, nid = node.nid, parent = node, s = Float64Array.from(node.s), a0 = 0, pos = 0; const path = [], tc = new Set(), pieces = []
  for (let k = 0; k < n; k++) {
    const fk = hits[i + k].f, fn = hits[i + k + 1].f, start = s; let piece, b0 = B.L, st = null
    if (k < n - 1) { // where will the nose be on the next beat?
      const g = P.makeGroup(slice(B.pts, B.len, a0, B.L), nid, dir < 0, push(a0, B.L)), q = Float64Array.from(s); let A = pos, Z = pos
      for (let t = fk; t <= fn; t++) { if (P.step(q, [g, ...pieces]) < 0) return null; const [p] = along(B.pts, B.len, q[X + NOSE], q[Y + NOSE], Z); A = Z; Z = p }
      if (Z - A < 1.5) return null
      b0 = A + U(.3, .75) * (Z - A); pos = A
    }
    const gapL = k < n - 1 ? (fn - fk <= 6 ? U(5, 8) : U(7, 16)) : 0; if (b0 - gapL - a0 < 9) return null
    piece = P.makeGroup(slice(B.pts, B.len, a0, b0 - gapL), nid, dir < 0, push(a0, B.L)); piece.pts = slice(B.pts, B.len, a0, b0 - gapL); nid += piece.lines.length + 2
    const rest = k < n - 1 ? P.makeGroup(slice(B.pts, B.len, b0, B.L), 5e6, dir < 0, push(b0, B.L)) : null, own = pieces.slice(0, 40), win = [...(rest ? [rest] : []), piece, ...own, ...near], q = Float64Array.from(s); let lastTouch = fk
    for (let t = fk; t < fn; t++) { tc.clear(); const m = P.step(q, win, tc); if (m < 0 || (m & (1 << SHOULDER))) return null; if (t === fk && !tc.has(piece)) return null; if (rest && tc.has(rest)) return null; for (const z of tc) if (z !== piece && z !== pieces[0]) return null; if (m) lastTouch = t; path.push([(q[X + PEG] + q[X + STRING]) / 2, (q[Y + PEG] + q[Y + STRING]) / 2]) }
    if (!rest && lastTouch > fn - 3) return null
    groups = [piece, ...groups]; pieces.unshift(piece); s = q; if (rest) a0 = b0
    parent = { s: q, dir, cost: node.cost, groups, nid, parent, ev: { f: fk, vn, coil: i, rev, dir, lastTouch, v: fi.v, L: 0 }, prev: start }
  }
  const o = info(s), op = Math.atan2(o.vy, dir * o.vx), G = T, vt = speedAt(end); if (op > 74 * D || op < -14 * D || dir * o.vx < 1.5) return null
  const mis = Math.abs(wrap(o.sled - dir * (op - 12 * D))) / D; if (mis > 80) return null
  const sp = (o.v - vt) / vt; parent.cost += 7 * sp * sp + 1.6 * cuts(path, near) + 1.6 * cuts(B.pts, near) + .7 * (mis / 22) ** 2 + (op > 50 * D ? (op / D - 50) / 10 : 0) + .4 * Math.max(0, cuts(path, pieces) - rev) + U(0, .3)
  if (COIL.has(i + n)) parent.cost += 2.5 * ((op / D - 14) / 14) ** 2 + 1.5 * (mis / 15) ** 2
  return parent
}
function consistent (ch, i) { // the new stroke must not disturb any earlier flight it might reach back to
  let back = Math.min(i, lastTurn(i) < 30 ? 40 : 26), p = ch.parent; if (!back) return true
  const g = ch.groups[0]
  for (let k = 1; k < back; k++) p = p.parent
  // cheap test first: only replay if the stroke comes near where the rider was
  const s = Float64Array.from(p.prev), win = ch.groups.slice(0, back + 8), e = ch.parent.s
  for (let t = hits[i - back].f; t < hits[i].f; t++) if (P.step(s, win) < 0) return false
  for (let k = 0; k < 2 * N; k++) if (s[k] !== e[k]) return false
  return true
}
// ---- the opening: one long hand-drawn slope under the title, no notes on it. Bisect its tilt for the wanted speed.
function opening () {
  for (let tries = 0; tries < 20000; tries++) {
    const a = U(5, 17) * D, L = U(170, 420), b = U(-10, 6) * D, r = 60
    const pts = curve(-46, 5.15, 46 + L, s => s < 50 ? 0 : s < 46 + L - r ? a * sm((s - 50) / 70) : a + (b - a) * sm((s - 46 - L + r) / r), 1), g = P.makeGroup(pts, 1), s = P.initial({ x: 0, y: 0 }, { x: .4, y: 0 }); g.pts = pts
    let last = 0, ok = true; for (let t = 1; t < hits[0].f && ok; t++) { const m = P.step(s, [g]); if (m < 0) ok = false; if (m) last = t }
    const o = info(s); if (!ok || last > hits[0].f - 9 || last < hits[0].f - 26 || o.v < 4 || o.v > 5.2 || Math.abs(wrap(o.sled)) > 30 * D) continue
    return { s, g, n: pts.length }
  } throw Error('no opening')
}
const T0 = Date.now(), O = opening(); if (process.env.V) console.error('opening', Date.now() - T0, 'ms', O.g.pts.at(-1).map(Math.round), info(O.s).v.toFixed(2)); const root = { s: O.s, dir: 1, head: 0, cost: 0, groups: [O.g], nid: O.n + 5, prev: null }
let beam = [root]; const hist = [], fails = {}; let retries = 0; const dropped = []
for (let i = 0; i < H; i++) {
  let out = [], end = i; const last = i === H - 1 && STOP > 1e8, C = COIL.get(i), big = last ? 60 : C ? 24 : TURNS.has(i) ? 14 : FLIPS.has(i) ? 10 : i === 0 ? 20 : 1
  if (i === H - 1 && STOP < 1e8) break
  const want = beam.length < 5 ? SAMP * 4 : SAMP
  for (const n of beam) {
    const free = Float64Array.from(n.s); if (P.step(free, n.groups.slice(0, WIN)) !== 0) continue
    const fi = info(free), R = 60 + 1.4 * (fi.v + 3) * Math.min(100, gap(i)), near = n.groups.slice(0, WIN).filter(g => fi.x > g.box[0] - R && fi.x < g.box[2] + R && fi.y > g.box[1] - R && fi.y < g.box[3] + R)
    for (let k = 0, good = 0; k < want * big && good < 5; k++) { const c = C ? coil(n, i, free, fi, near, C) : attempt(n, i, free, fi, near); if (c) { out.push(c); if (C) good++ } }
  }
  if (C) end = i + C.n - 1
  out.sort((a, b) => a.cost - b.cost)
  const keep = [], per = new Map()
  for (const c of out) { let u = c; for (let k = i; k <= end; k++) u = u.parent; const q = per.get(u) || 0; if (q >= 4) continue; if (!consistent(c, end)) continue; per.set(u, q + 1); keep.push(c); if (keep.length >= BEAM) break }
  if (!keep.length) {
    fails[i] = (fails[i] || 0) + 1; if (process.env.V) console.error('retry at', i, hits[i].sec, hits[i].f, 'cands', out.length, 'v', beam.map(n => info(n.s).v.toFixed(1)).slice(0, 5).join())
    if (fails[i] % (C && C.n > 5 ? 5 : 3) === 0) { const k = kill(i); if (k) dropped.push(k) }
    if (++retries > 120) { console.error('seed', seed, 'stuck at hit', i, hits[i]); process.exit(1) }
    const back = Math.min(i, 1 + fails[i] % 4 * 2); i = i - back - 1; while (i >= 0 && !hist[i]) i--; for (let k = i + 1; k < H; k++) hist[k] = null; beam = i < 0 ? [root] : hist[i]; continue
  }
  i = end; hist[i] = beam = keep; if (process.env.V && i % 10 === 0) console.error(i, hits[i].sec, ((Date.now() - T0) / 1e3).toFixed(1) + 's', out.length, beam[0].cost.toFixed(1), info(beam[0].s).v.toFixed(1))
}
const best = beam[0], chain = []; for (let n = best; n.ev; n = n.parent) chain.unshift(n)
const strokes = chain.map((n, i) => ({ ...n.ev, ...hits[i], pts: n.groups[0].pts, ids: [n.groups[0].lines[0].id, n.groups[0].lines.at(-1).id] }))
const lines = [...O.g.lines.map(l => l.json), ...chain.flatMap(n => n.groups[0].lines.map(l => l.json))]
const v = P.verify(lines, { position: { x: 0, y: 0 }, velocity: { x: .4, y: 0 } }, STOP < 1e8 ? hits[H - 1].f : END + 20)
const idTo = new Map(); strokes.forEach((s, k) => { for (let q = s.ids[0]; q <= s.ids[1]; q++) idTo.set(q, k) })
const first = strokes.map(() => -1), crash = v.findIndex(r => !r.ok); v.forEach((r, f) => r.touch.forEach(id => { const k = idTo.get(id); if (k !== undefined && first[k] < 0) first[k] = f }))
const ok = strokes.filter((s, k) => first[k] === s.f).length, loops = strokes.reduce((a, s, k) => a + (s.coil === k ? s.rev : 0), 0)
console.log(JSON.stringify({ seed, cost: +best.cost.toFixed(1), hits: H, exact: ok, crash, loops, flips: strokes.filter(s => s.flip).length, turns: strokes.filter(s => s.turn).length, retries, dropped, lines: lines.length, secs: Math.round((Date.now() - T0) / 1e3) }))
fs.writeFileSync(`build/track-${seed}.json`, JSON.stringify({ seed, cost: best.cost, start: 0, intro: O.g.pts, strokes, lines, exact: ok, crash, frames: v.map(r => r.pts) }))
