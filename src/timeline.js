// Everything that depends only on time: the rider between physics frames, and the camera.
const fs = require('fs'), ride = JSON.parse(fs.readFileSync('build/ride.json')), F = ride.frames, LAST = F.length - 1, END = 5040, BODY = ['BUTT', 'SHOULDER', 'PEG', 'NOSE']
const hitSet = new Set(ride.hits.map(h => h.f)), ids = Object.keys(F[0]).filter(i => !i.startsWith('SCARF'))
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10) }, lerp = (a, b, t) => a + (b - a) * t
// The engine runs at 40 fps. Between frames use a cubic, except that velocity may break on an impact frame:
// glides stay silky and landings stay crisp.
function at (id, f) {
  const i = cl(Math.floor(f), 0, LAST - 1), t = cl(f - i), a = F[i][id], b = F[i + 1][id], z = F[Math.max(0, i - 1)][id], c = F[Math.min(LAST, i + 2)][id], o = [0, 0]
  for (let k = 0; k < 2; k++) {
    const d = b[k] - a[k], m0 = hitSet.has(i) || i === 0 ? d : (b[k] - z[k]) / 2, m1 = hitSet.has(i + 1) ? d : (c[k] - a[k]) / 2, t2 = t * t, t3 = t2 * t
    o[k] = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m1
  }
  return o
}
// The engine flutters the scarf at random every frame, which strobes on video, so its offsets are smoothed a little in time.
const SC = [0, 1, 2, 3, 4, 5, 6].map(k => 'SCARF_' + k), G = [-3, -2, -1, 0, 1, 2, 3].map(k => Math.exp(-k * k / 4)), GS = G.reduce((a, b) => a + b)
const scarf = F.map((_, i) => SC.map(id => { let x = 0, y = 0; for (let k = -3; k <= 3; k++) { const f = F[cl(i + k, 0, LAST)]; x += G[k + 3] * (f[id][0] - f.SHOULDER[0]); y += G[k + 3] * (f[id][1] - f.SHOULDER[1]) } return [x / GS, y / GS] }))
function rider (f) {
  const r = {}; for (const id of ids) if (F[0][id]) r[id] = at(id, f)
  const i = cl(Math.floor(f), 0, LAST - 1), t = cl(f - i); r.scarf = SC.map((_, k) => [r.SHOULDER[0] + lerp(scarf[i][k][0], scarf[i + 1][k][0], t), r.SHOULDER[1] + lerp(scarf[i][k][1], scarf[i + 1][k][1], t)])
  return r
}
// ---- camera: zero-lag Gaussian smoothing of the whole known path
const PRE = 200, TOT = PRE + END + 300, center = i => { const f = F[cl(i, 0, LAST)]; let x = 0, y = 0; for (const id of BODY) { x += f[id][0] / 4; y += f[id][1] / 4 } return [x, y] }
function gauss (src, s) { const R = Math.ceil(s * 3.2), k = []; let sum = 0; for (let j = -R; j <= R; j++) { const v = Math.exp(-j * j / (2 * s * s)); k.push(v); sum += v } const o = new Float64Array(src.length); for (let i = 0; i < src.length; i++) { let a = 0; for (let j = -R; j <= R; j++) a += k[j + R] * src[cl(i + j, 0, src.length - 1)]; o[i] = a / sum } return o }
const X = new Float64Array(TOT), Y = new Float64Array(TOT), V = new Float64Array(TOT); for (let i = 0; i < TOT; i++) { [X[i], Y[i]] = center(i - PRE); if (i) V[i] = Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]) }
const slow = 15, sx = gauss(X, slow), sy = gauss(Y, slow + 1)
// how far the rider swings from the smoothed path decides how far to zoom out (big spirals need more room)
const swing = new Float64Array(TOT); for (let i = 0; i < TOT; i++) { let m = 0; for (let k = -70; k <= 70; k += 2) { const j = cl(i + k, 0, TOT - 1); m = Math.max(m, Math.abs(Y[j] - sy[j]) + 26, (Math.abs(X[j] - sx[j]) + 20) * .56) } swing[i] = m }
const vs = gauss(V, 50), Z0 = gauss(swing.map((m, i) => Math.min(5 * Math.pow(5 / Math.max(4.5, vs[i]), .55), 450 / m)), 40)
const T0 = { x: ride.title.x, y: ride.title.y + 32, z: 4.1 }, T1 = { x: ride.end.x, y: ride.end.y - 56, z: 3.7 }
const cx = new Float64Array(TOT), cy = new Float64Array(TOT), cz = new Float64Array(TOT)
for (let i = 0; i < TOT; i++) { const g = i - PRE, a = ss(118, 215, g), b = ss(4640, 4790, g); cx[i] = lerp(lerp(T0.x, sx[i], a), T1.x, b); cy[i] = lerp(lerp(T0.y, sy[i], a), T1.y, b); cz[i] = lerp(lerp(T0.z, Z0[i], a), T1.z, b) }
const samp = (a, g) => { const u = cl(g + PRE, 1, TOT - 3), i = Math.floor(u), t = u - i, z = a[i - 1], b = a[i], c = a[i + 1], d = a[i + 2]; return .5 * (2 * b + (c - z) * t + (2 * z - 5 * b + 4 * c - d) * t * t + (3 * b - z - 3 * c + d) * t * t * t) }
const camera = g => ({ x: samp(cx, g), y: samp(cy, g), z: samp(cz, g) })
module.exports = { ride, END, rider, camera, W: 1920, H: 1080 }
