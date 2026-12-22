// Builds the track by beam search. For every musical hit the rider is simulated in free flight to that exact
// frame, then a stroke is laid so the sled is just above it one frame earlier and touching it on the beat.
// usage: node src/track.js <seed> <beam> <samples>
const fs = require('fs')
const P = require('./sim.js')
const { X, Y, VX, VY, N, PEG, TAIL, NOSE, STRING, SHOULDER, BUTT } = P
const score = JSON.parse(fs.readFileSync('build/score.json'))
const seed = +process.argv[2] || 1, BEAM = +process.argv[3] || 24, SAMP = +process.argv[4] || 60
let rs = seed * 7919 + 13
const rnd = () => { rs |= 0; rs = rs + 0x6D2B79F5 | 0; let t = Math.imul(rs ^ rs >>> 15, 1 | rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const U = (a, b) => a + (b - a) * rnd(), D = Math.PI / 180, cl = (v, a, b) => Math.max(a, Math.min(b, v))
const WIN = 45, hits = score.hits, START = hits[0].f - 28
const SPEED = { A1: 4.8, B1: 5.8, run: 8, A2: 8.6, B2: 8.8, dark: 8.4, build: 8.6, A3: 10.4, cadence: 9.4, coda: 6 }
const SLOPE = { A1: .7, B1: .6, run: 3.2, A2: .9, B2: .9, dark: 2.6, build: 0, A3: 1.1, cadence: 1, coda: .5 } // wanted fall per frame
const LOOPS = new Set(), TURNS = new Set(), gap = i => (hits[i + 1] || { f: 1e9 }).f - hits[i].f
{
  const at = (sec, bar) => { const S = score.sections.find(s => s.name === sec); return hits.findIndex(h => h.f === S.t0 + Math.round(bar * 3 * S.e)) }
  hits.forEach((h, i) => { if (/A2|B2|A3|cadence/.test(h.sec) && gap(i) >= 45) LOOPS.add(i) })
  for (const [s, b] of [['A1', 3], ['A1', 6], ['A1', 14], ['B1', 6]]) { const i = at(s, b); if (i < 0) throw Error('no hit at ' + s + b); TURNS.add(i) }
}
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
const sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)

function curve (x, y, S, ang, dir) { // integrate a heading function into a polyline; dir -1 mirrors it to run leftwards
  const n = Math.max(2, Math.ceil(S / 5.5)), ds = S / n, pts = [[x, y]]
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
// tries one stroke; returns the child node or null. Angles are measured in a frame mirrored so travel is always "rightwards".
function attempt (node, i, free, fi, near) {
  const h = hits[i], f = h.f, last = i === hits.length - 1, turn = TURNS.has(i), loop = LOOPS.has(i) && rnd() < .9
  const G = last ? 330 : hits[i + 1].f - f, sec = (hits[i + 1] || h).sec, vt = SPEED[sec]
  const pipe = turn && G >= 50 && rnd() < .6, outDir = turn ? -node.dir : node.dir, dir = turn && !pipe ? outDir : node.dir
  const phi = Math.atan2(fi.vy, dir * fi.vx)
  const alpha = turn && !pipe ? phi - U(4, 64) * D : U(6, fi.v < 6 ? 38 : 28) * D, th0 = phi - alpha
  if (alpha > 100 * D || alpha < 4 * D) return null
  if (th0 > 66 * D || th0 < -45 * D) return null
  const ux = dir * Math.cos(th0), uy = Math.sin(th0), nx = -dir * uy, ny = dir * ux
  let deep = -1e9, dj = 0, smin = 1e9
  for (let j = 0; j < N; j++) { const d = nx * free[X + j] + ny * free[Y + j]; if (d > deep) { deep = d; dj = j } smin = Math.min(smin, ux * free[X + j] + uy * free[Y + j]) }
  if (dj === SHOULDER || dj === BUTT) return null
  const vn = nx * free[VX + dj] + ny * free[VY + dj]; if (vn < .6) return null
  const c = deep - Math.min(.45 * vn, 1.1)
  for (let j = 0; j < N; j++) if (nx * node.s[X + j] + ny * node.s[Y + j] - c > -.04) return null
  const minAir = G <= 6 ? 2 : G <= 14 ? 4 : pipe ? 5 : Math.max(5, Math.round(G * .2))
  let S, ang, back = 7
  if (last) { const a1 = U(4, 7) * D, up = -U(30, 44) * D, L = U(620, 1150); S = L + U(120, 190); ang = s => s < L ? th0 + (a1 - th0) * sm((s - 26) / 160) : a1 + (up - a1) * sm((s - L) / (S - L) * 1.15) }
  else if (loop) {
    const r0 = U(20, 46), r1 = r0 + U(20, 48), lead = U(6, 40), end = U(-28, 24) * D, tt = 2 * Math.PI - end + th0
    const L = tt * (r0 + r1) / 2, k = (r1 - r0) / L, C = tt / (Math.log(r1 / r0) / k); S = lead + L
    if (S > (G - minAir) * fi.v * 1.02) return null
    ang = s => s <= lead ? th0 : th0 - Math.log(1 + k * (s - lead) / r0) / k * C
  } else if (pipe) { // ride up a quarter pipe, stall, and slide back out the way we came
    back = U(8, 46); const lead = back + 20 + U(0, 40), L = U(70, 190), top = -U(40, 88) * D
    S = lead + L; if ((th0 - top) > L / 26) return null
    ang = s => th0 + (top - th0) * sm((s - lead) / L)
  } else {
    const slide = U(.2, .72) * G; if (G - slide < minAir) return null
    S = 7 + Math.max(fi.v * (turn ? .7 : 1), 3) * slide + (G > 20 ? U(0, 14) : 0)
    const th1 = Math.max(-58 * D, Math.min(55 * D, th0 + U(-75, 45) * D)); if (Math.abs(th1 - th0) > S / 22) return null
    const lead = Math.min(27, S * .45)
    if (G >= 28) { const tm = Math.max(-20 * D, Math.min(56 * D, th0 + U(-25, 34) * D)), m = U(.35, .6); ang = s => s < S * m ? th0 + (tm - th0) * sm((s - lead) / (S * m - lead)) : tm + (th1 - tm) * sm((s - S * m) / (S * (1 - m))) } else ang = s => th0 + (th1 - th0) * sm((s - lead) / (S - lead))
  }
  const s0 = smin - back, pts = curve(ux * s0 + nx * c, uy * s0 + ny * c, S, ang, dir)
  const g = P.makeGroup(pts, node.nid, dir < 0), win = [g, ...near], s = Float64Array.from(node.s), tc = new Set()
  let lastTouch = f, air = 0, spin = 0, pa = fi.sled, ymin = 1e9, crowd = 0
  const endF = last ? f + 330 : hits[i + 1].f - 1
  for (let t = f; t <= endF; t++) {
    tc.clear(); const m = P.step(s, win, tc)
    if (m < 0) return null
    if (tc.size > 1 || (tc.size === 1 && !tc.has(g))) return null
    if (t === f && !m) return null
    if (m & (1 << SHOULDER)) return null
    if (m) { lastTouch = t; if (!last && t > endF - (minAir - 1)) return null } else air++
    ymin = Math.min(ymin, s[Y + PEG])
    const a = Math.atan2(s[Y + NOSE] - s[Y + TAIL], s[X + NOSE] - s[X + TAIL]); spin += wrap(a - pa); pa = a
  }
  if (last && Math.abs(lastTouch - 4806) > 12) return null
  const o = info(s), op = Math.atan2(o.vy, outDir * o.vx)
  if (!last && (op > (turn ? 84 : 76) * D || op < -10 * D || outDir * o.vx < (turn ? .6 : 1.2))) return null
  for (let k = 1; k < node.groups.length && k < 40; k++) { const b = node.groups[k].box; if (o.x > b[0] - 16 && o.x < b[2] + 16 && o.y > b[1] - 24 && o.y < b[3] + 24) crowd++ }
  let cost = crowd * 1.6
  const sp = (o.v - vt) / vt; cost += 8 * sp * sp + (Math.abs(sp) > .3 ? 6 * (Math.abs(sp) - .3) : 0)
  const dy = o.y - fi.y, dp = last ? 0 : hits[i + 1].p - h.p, want = (lastTurn(i) < 6 ? 2.4 : SLOPE[sec]) * G - 1.9 * dp
  cost += .55 * ((dy - want) / (10 + .5 * G)) ** 2
  const mis = Math.abs(wrap(o.sled - outDir * (op - 12 * D))) / D; cost += .7 * (mis / 22) ** 2 + (mis > 45 ? 3 : 0)
  cost += .5 * ((vn - (1.4 + .7 * h.s)) / 1.1) ** 2
  if (op > 48 * D) cost += 2 * (op / D - 48) / 20
  if (G >= 20 && !loop) { const af = air / G; cost += af < .45 ? 5 * (.45 - af) : 0; cost -= Math.min(1.6, Math.max(0, fi.y - ymin) / 26) }
  if (loop) { if (Math.abs(spin) < 5.2) return null; cost -= 9 }
  return { s, dir: outDir, cost: node.cost + cost + U(0, .12), groups: [g, ...node.groups], nid: node.nid + pts.length + 2, parent: node, ev: { f, vn, loop, turn, pipe, dir, lastTouch, spin, v: fi.v, S }, prev: node.s }
}
const lastTurn = i => { for (let k = i; k >= 0 && k > i - 40; k--) if (TURNS.has(k)) return i - k; return 99 }
function consistent (ch, i) { // the new stroke must not disturb any recent flight (it could, when the path doubles back)
  let back = Math.min(i, lastTurn(i) < 30 ? 40 : 3), p = ch.parent; if (!back) return true
  for (let k = 1; k < back; k++) p = p.parent
  const s = Float64Array.from(p.prev), win = ch.groups.slice(0, back + 8), e = ch.parent.s
  for (let t = hits[i - back].f; t < hits[i].f; t++) if (P.step(s, win) < 0) return false
  for (let k = 0; k < 2 * N; k++) if (s[k] !== e[k]) return false
  return true
}
const T0 = Date.now(), s0 = P.initial({ x: 0, y: 0 }, { x: .4, y: 0 }); for (let t = START + 1; t < hits[0].f; t++) P.step(s0, [])
let beam = [{ s: s0, dir: 1, cost: 0, groups: [], nid: 1, prev: null }]
const hist = []; let retries = 0
for (let i = 0; i < hits.length; i++) {
  let out = []; const want = beam.length < 6 ? SAMP * 5 : SAMP, big = LOOPS.has(i) ? 60 : TURNS.has(i) ? 12 : i === 0 || i === hits.length - 1 ? 20 : 1
  for (const n of beam) {
    const free = Float64Array.from(n.s); if (P.step(free, n.groups.slice(0, WIN)) !== 0) continue
    const fi = info(free), R = 60 + 1.4 * (fi.v + 3) * Math.min(100, gap(i)), near = n.groups.slice(0, WIN).filter(g => fi.x > g.box[0] - R && fi.x < g.box[2] + R && fi.y > g.box[1] - R && fi.y < g.box[3] + R); for (let k = 0; k < want * big; k++) { const c = attempt(n, i, free, fi, near); if (c) out.push(c) }
  }
  out.sort((a, b) => a.cost - b.cost)
  const keep = [], per = new Map()
  for (const c of out) { const q = per.get(c.parent) || 0; if (q >= 4) continue; if (!consistent(c, i)) continue; per.set(c.parent, q + 1); keep.push(c); if (keep.length >= BEAM) break }
  if (!keep.length) {
    if (process.env.V) console.error('retry at', i, hits[i], 'turn', TURNS.has(i), 'loop', LOOPS.has(i), 'dir', beam[0].dir, 'cands', out.length, 'v', beam.map(n => info(n.s).v.toFixed(1)).join())
    if (++retries > 60) { console.error('seed', seed, 'stuck at hit', i, hits[i]); process.exit(1) }
    const back = Math.min(i, 2 + retries % 5); i = i - back - 1; beam = i < 0 ? [{ s: s0, dir: 1, cost: 0, groups: [], nid: 1, prev: null }] : hist[i]; continue
  }
  hist[i] = beam = keep; if (process.env.V && i % 10 === 0) console.error(i, hits[i].sec, ((Date.now() - T0) / 1e3).toFixed(1), out.length, beam[0].cost.toFixed(1))
}
const best = beam[0], chain = []; for (let n = best; n.ev; n = n.parent) chain.unshift(n)
const strokes = chain.map((n, i) => ({ ...n.ev, ...hits[i], pts: [[n.groups[0].lines[0].ax, n.groups[0].lines[0].ay], ...n.groups[0].lines.map(l => [l.json.x2, l.json.y2])], ids: [n.groups[0].lines[0].id, n.groups[0].lines.at(-1).id] }))
const lines = chain.flatMap(n => n.groups[0].lines.map(l => l.json))
const frames = score.frames + 140 - START
const v = P.verify(lines, { position: { x: 0, y: 0 }, velocity: { x: .4, y: 0 } }, frames)
const idTo = new Map(); strokes.forEach((s, k) => { for (let q = s.ids[0]; q <= s.ids[1]; q++) idTo.set(q, k) })
let ok = 0, wrong = 0, crash = v.findIndex(r => !r.ok)
const firstTouch = strokes.map(() => -1); v.forEach((r, f) => r.touch.forEach(id => { const k = idTo.get(id); if (firstTouch[k] < 0) firstTouch[k] = f + START }))
strokes.forEach((s, k) => firstTouch[k] === s.f ? ok++ : wrong++)
console.log(JSON.stringify({ seed, cost: +best.cost.toFixed(2), hits: hits.length, exact: ok, wrong, crash, loops: strokes.filter(s => s.loop).length, turns: strokes.filter(s => s.turn).length, retries, lines: lines.length }))
fs.writeFileSync(`build/track-${seed}.json`, JSON.stringify({ seed, cost: best.cost, start: START, strokes, lines, exact: ok, crash, frames: v.map(r => r.pts) }))
