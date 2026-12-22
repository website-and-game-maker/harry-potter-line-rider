// Judges motion before rendering: camera smoothness and how the rider is framed.
// Also writes build/judge.json (where each hit lands on screen, camera per frame) for judge_video.py.
const T = require('./timeline.js'), { W, H, ride } = T, N = Math.floor(T.END / 40 * 60), cam = [], scr = [], sled = []
for (let k = 0; k < N; k++) { const g = k / 1.5, c = T.camera(g), q = T.rider(g), r = q.BUTT; sled.push([(q.PEG[0] + q.STRING[0]) / 2, (q.PEG[1] + q.STRING[1]) / 2]); cam.push([c.x, c.y, c.z]); scr.push([(r[0] - c.x) * c.z, (r[1] - c.y) * c.z]) }
const pct = (a, p) => { a = [...a].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(p * a.length))] }, vel = [], acc = [], jerk = []
for (let k = 3; k < N; k++) { const z = cam[k][2], v = i => [(cam[i][0] - cam[i - 1][0]) * z, (cam[i][1] - cam[i - 1][1]) * z], a = v(k), b = v(k - 1), c = v(k - 2); vel.push(Math.hypot(...a)); acc.push(Math.hypot(a[0] - b[0], a[1] - b[1])); jerk.push(Math.hypot(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1])) }
const f2 = v => v.toFixed(2), ax = scr.map(s => Math.abs(s[0])), ay = scr.map(s => Math.abs(s[1])), out = scr.map((s, k) => [k / 60, ...s]).filter(s => Math.abs(s[1]) > W / 2 - 90 || Math.abs(s[2]) > H / 2 - 70)
console.log('camera px/frame @60fps  speed p50 %s max %s | accel p99 %s max %s | jerk p99 %s max %s', ...[pct(vel, .5), pct(vel, 1), pct(acc, .99), pct(acc, 1), pct(jerk, .99), pct(jerk, 1)].map(f2))
console.log('rider offset from centre, px: |x| p95 %s max %s of %s | |y| p95 %s max %s of %s', ...[pct(ax, .95), pct(ax, 1), W / 2, pct(ay, .95), pct(ay, 1), H / 2].map(v => v.toFixed(0)))
console.log('zoom %s..%s | frames with the rider near or past the edge: %s %s', f2(pct(cam.map(c => c[2]), 0)), f2(pct(cam.map(c => c[2]), 1)), out.length, out.length ? 'from ' + out[0].map(f2) + ' to ' + out.at(-1).map(f2) : '')
require('fs').writeFileSync('build/judge.json', JSON.stringify({ hits: ride.hits.map(s => { const c = T.camera(s.f); return { f: s.f, air: s.air, x: ((s.x - c.x) * c.z + W / 2) / W, y: ((s.y - c.y) * c.z + H / 2) / H } }), cam, sled }))
