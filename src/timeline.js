// Everything that depends only on time: rider interpolation, camera, zoom, palette.
const fs = require('fs'); const { mix } = require('./art.js')
const score = JSON.parse(fs.readFileSync('build/score.json')), track = JSON.parse(fs.readFileSync('build/track.json'))
const START = track.start, F = track.frames, LAST = F.length - 1, END = 4960, ids = Object.keys(F[0]), BODY = ['BUTT', 'SHOULDER', 'PEG', 'NOSE']
const sec = Object.fromEntries(score.sections.map(s => [s.name, s])), hitSet = new Set(track.strokes.map(s => s.f - START))
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const lerp = (a, b, t) => a + (b - a) * t

// The engine runs at 40 fps. Between frames use a cubic, except that velocity is allowed to break on an impact
// frame: that keeps glides silky while landings stay crisp.
function at (id, f) {
  const i = cl(Math.floor(f), 0, LAST - 1), t = cl(f - i), a = F[i][id], b = F[i + 1][id], z = F[Math.max(0, i - 1)][id], c = F[Math.min(LAST, i + 2)][id], o = [0, 0]
  for (let k = 0; k < 2; k++) {
    const d = b[k] - a[k], m0 = hitSet.has(i) || i === 0 ? d : (b[k] - z[k]) / 2, m1 = hitSet.has(i + 1) ? d : (c[k] - a[k]) / 2, t2 = t * t, t3 = t2 * t
    o[k] = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m1
  }
  return o
}
// Scarf: the engine adds per-frame random flutter that strobes on video, so smooth its offsets from the neck in time.
const SC = [0, 1, 2, 3, 4, 5, 6].map(k => 'SCARF_' + k), G = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(k => Math.exp(-k * k / 6)), GS = G.reduce((a, b) => a + b)
const scarf = F.map((_, i) => SC.map(id => { let x = 0, y = 0; for (let k = -4; k <= 4; k++) { const f = F[cl(i + k, 0, LAST)]; x += G[k + 4] * (f[id][0] - f.SHOULDER[0]); y += G[k + 4] * (f[id][1] - f.SHOULDER[1]) } return [x / GS, y / GS] }))
function rider (g) { // g: global frame
  const f = g - START, r = {}
  if (f < 0) { for (const id of ids) r[id] = [F[0][id][0] + f * .4, F[0][id][1]]; r.scarf = SC.map((_, k) => [r.SHOULDER[0] - 1.5 - k * 1.1, r.SHOULDER[1] + k * 1.7]); return r }
  for (const id of ids) if (!id.startsWith('SCARF')) r[id] = at(id, f)
  const i = cl(Math.floor(f), 0, LAST - 1), t = cl(f - i), w = ss(0, 12, f)
  r.scarf = SC.map((_, k) => { const sx = lerp(scarf[i][k][0], scarf[i + 1][k][0], t), sy = lerp(scarf[i][k][1], scarf[i + 1][k][1], t); return [r.SHOULDER[0] + lerp(-1.5 - k * 1.1, sx, w), r.SHOULDER[1] + lerp(k * 1.7, sy, w)] })
  return r
}
// ---- camera: zero-lag Gaussian smoothing of the whole known path, done once, offline
const PRE = 200, TOT = PRE + END + 400, center = i => { const f = cl(i, 0, LAST); let x = 0, y = 0; for (const id of BODY) { x += F[f][id][0] / 4; y += F[f][id][1] / 4 } return [x, y] }
const TITLE = [30, -190], rampOut = 4800
const px = new Float64Array(TOT), py = new Float64Array(TOT), pz = new Float64Array(TOT)
const raw = i => { const f = i - START; if (f < 0) { const k = ss(96, 160, i); const c = center(0); return [lerp(TITLE[0], c[0] + 8, k), lerp(TITLE[1], c[1] + 18, k)] } return center(Math.min(f, rampOut + 26 - START)) }
for (let i = 0; i < TOT; i++) { const [x, y] = raw(i - PRE); px[i] = x; py[i] = y }
function gauss (src, s) { const R = Math.ceil(s * 3.2), k = []; let sum = 0; for (let j = -R; j <= R; j++) { const v = Math.exp(-j * j / (2 * s * s)); k.push(v); sum += v } const o = new Float64Array(src.length); for (let i = 0; i < src.length; i++) { let a = 0; for (let j = -R; j <= R; j++) a += k[j + R] * src[cl(i + j, 0, src.length - 1)]; o[i] = a / sum } return o }
const slowX = gauss(px, 34)
for (let i = 0; i < TOT; i++) { const v = i ? Math.hypot(px[i] - px[i - 1], py[i] - py[i - 1]) : 0; pz[i] = v }
const sp = gauss(pz, 46), zRaw = sp.map((v, i) => { const g = i - PRE; let z = 4.6 * Math.pow(5 / Math.max(4.6, v), .6); if (g < 140) z = 3.5; if (g > sec.coda.t0) z = Math.min(z, 3.6); return z })
const camX = gauss(px, 15), camY = gauss(py, 17), Z = gauss(zRaw, 44), trendY = gauss(py, 200)
// look a little ahead along the smoothed direction of travel
const LX = gauss(Float64Array.from(slowX, (v, i) => (slowX[Math.min(TOT - 1, i + 1)] - slowX[Math.max(0, i - 1)]) / 2), 26)
const samp = (a, g) => { const u = cl(g + PRE, 1, TOT - 3), i = Math.floor(u), t = u - i, z = a[i - 1], b = a[i], c = a[i + 1], d = a[i + 2]; return .5 * (2 * b + (c - z) * t + (2 * z - 5 * b + 4 * c - d) * t * t + (3 * b - z - 3 * c + d) * t * t * t) }
function camera (g) { const z = samp(Z, g); return { x: samp(camX, g) + samp(LX, g) * 13, y: samp(camY, g) + 4, z, ty: samp(trendY, g) } }
// ---- palettes, keyed to musical sections
const PAL = {
  map: { s0: '#f6e7c6', s1: '#efdab0', s2: '#dfc18a', line: '#2e1c10', hot: '#b3261e', far: '#d2b078', near: '#b9945c', glow: '#ffdf9a' },
  train: { s0: '#f7e3b8', s1: '#f4c793', s2: '#e79b72', line: '#2b1512', hot: '#c22f1b', far: '#d99a70', near: '#a86a50', glow: '#ffd58a' },
  storm: { s0: '#4a5170', s1: '#3d4060', s2: '#292844', line: '#f6ecd2', hot: '#ffe89a', far: '#3a3a58', near: '#232238', glow: '#ffe89a' },
  night: { s0: '#050a1d', s1: '#0f2049', s2: '#31507f', line: '#fff0cc', hot: '#ffd257', far: '#13244c', near: '#081127', glow: '#ffd67a' },
  hall: { s0: '#140a12', s1: '#34170f', s2: '#6e3414', line: '#ffe4b0', hot: '#ffab33', far: '#2a120d', near: '#180a08', glow: '#ffb648' },
  quid: { s0: '#132c50', s1: '#3d7d8d', s2: '#f2b063', line: '#fff7de', hot: '#ffd23e', far: '#2c5f66', near: '#12343a', glow: '#ffe08a' },
  dark: { s0: '#04080a', s1: '#0c181c', s2: '#263c41', line: '#b4ccd0', hot: '#e9ffff', far: '#101d21', near: '#04090a', glow: '#a8d6e0' },
  patronus: { s0: '#050c20', s1: '#103158', s2: '#4a86b8', line: '#e8f7ff', hot: '#ffffff', far: '#0f2a4c', near: '#06142a', glow: '#bfe8ff' },
  finale: { s0: '#0b0624', s1: '#2a1456', s2: '#7a2f6e', line: '#ffebbd', hot: '#ffc83a', far: '#23124a', near: '#0d0622', glow: '#ffcf5c' },
  coda: { s0: '#040919', s1: '#0e1c42', s2: '#2c4a80', line: '#fff0cc', hot: '#ffe08a', far: '#12224a', near: '#070e22', glow: '#ffe3a0' }
}
const quidT = sec.B2.t0 + 8 * 36
const KEYS = [['map', -999, 1], ['train', sec.B1.t0, 90], ['storm', sec.run.t0 + 20, 100], ['night', sec.A2.t0, 1], ['hall', sec.B2.t0, 30], ['quid', quidT, 40], ['dark', sec.dark.t0 + 8, 46], ['patronus', sec.build.t0 + 30, 200], ['finale', sec.A3.t0, 2], ['coda', sec.coda.t0 - 60, 130]]
function palette (g) { let p = { ...PAL.map }; for (const [n, t, d] of KEYS) { const w = ss(t - d / 2, t + d / 2, g); if (w <= 0) continue; const q = PAL[n], o = {}; for (const k in q) o[k] = w >= 1 ? q[k] : mix(p[k], q[k], w); p = o } return p }
module.exports = { score, track, START, END, sec, quidT, cl, ss, lerp, rider, camera, palette, center, hitSet }
