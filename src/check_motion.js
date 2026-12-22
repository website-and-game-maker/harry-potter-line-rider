// Judges motion before rendering: camera smoothness and how the rider is framed.
// Also writes build/judge.json (where each hit lands on screen, camera per frame) for judge_video.py.
const T = require('./timeline.js'), { strokes, pose, APEX, RAMP, W, H } = require('./scene.js')
const N = Math.floor(T.END / 40 * 60), cam = [], scr = []
for (let k = 0; k < N; k++) { const g = k / 60 * 40, c = T.camera(g), r = pose(g).BUTT; cam.push([c.x * c.z, c.y * c.z, c.z, c.x, c.y]); scr.push([(r[0] - c.x) * c.z, (r[1] - c.y) * c.z]) }
const pct = (a, p) => { a = [...a].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(p * a.length))] }
const vel = [], acc = [], jerk = []
for (let k = 3; k < N; k++) { const z = cam[k][2], d = (i, n) => cam[i][n]; const v = i => [(d(i, 3) - d(i - 1, 3)) * z, (d(i, 4) - d(i - 1, 4)) * z]; const a = v(k), b = v(k - 1), c = v(k - 2); vel.push(Math.hypot(...a)); acc.push(Math.hypot(a[0] - b[0], a[1] - b[1])); jerk.push(Math.hypot(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1])) }
console.log('camera px/frame @60fps  speed p50 %s max %s | accel p99 %s max %s | jerk p99 %s max %s', ...[pct(vel, .5), pct(vel, 1), pct(acc, .99), pct(acc, 1), pct(jerk, .99), pct(jerk, 1)].map(v => v.toFixed(2)))
console.log('rider offset from centre, px: |x| p95 %s max %s of %s | |y| p95 %s max %s of %s', ...[pct(scr.map(s => Math.abs(s[0])), .95), pct(scr.map(s => Math.abs(s[0])), 1), W / 2, pct(scr.map(s => Math.abs(s[1])), .95), pct(scr.map(s => Math.abs(s[1])), 1), H / 2].map(v => (+v).toFixed(0)))
console.log('zoom range', pct(cam.map(c => c[2]), 0).toFixed(2), pct(cam.map(c => c[2]), 1).toFixed(2), '| ramp', RAMP, 'apex', APEX, 'end', T.END)
console.log('strokes', strokes.length, 'exact', T.track.exact, 'loops', strokes.filter(s => s.loop).map(s => (s.f / 40).toFixed(1) + 's').join(' '))
const hitsOnScreen = strokes.map(s => { const c = T.camera(s.f); return { f: s.f, x: ((s.hx - c.x) * c.z + W / 2) / W, y: ((s.hy - c.y) * c.z + H / 2) / H } })
require('fs').writeFileSync('build/judge.json', JSON.stringify({ hits: hitsOnScreen, cam: cam.map(c => [c[3], c[4], c[2]]) }))
