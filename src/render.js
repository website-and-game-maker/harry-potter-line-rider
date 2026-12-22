// Plays hedwigs-theme.track.json the way Line Rider does: white page, black lines, the rider. Nothing else is drawn.
// node src/render.js still <out.png> <seconds...>            contact sheet of single frames
// node src/render.js video <out.mp4> <from> <to> <scale> [crf] [preset]
const { createCanvas } = require('@napi-rs/canvas'), fs = require('fs'), { spawn } = require('child_process'), T = require('./timeline.js'), { drawRider } = require('./rider.js'), { W, H } = T
const seen = new Set(), LINES = JSON.parse(fs.readFileSync('hedwigs-theme.track.json')).lines.filter(l => { const k = [l.x1, l.y1, l.x2, l.y2].join(); return !seen.has(k) && seen.add(k) }) // stacked lines are drawn once
function draw (x, g, s) {
  const c = T.camera(g), hw = W / 2 / c.z + 2, hh = H / 2 / c.z + 2
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, W * s, H * s); x.setTransform(c.z * s, 0, 0, c.z * s, (W / 2 - c.x * c.z) * s, (H / 2 - c.y * c.z) * s)
  x.strokeStyle = '#000'; x.lineWidth = 2; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath()
  for (const l of LINES) { if (Math.max(l.x1, l.x2) < c.x - hw || Math.min(l.x1, l.x2) > c.x + hw || Math.max(l.y1, l.y2) < c.y - hh || Math.min(l.y1, l.y2) > c.y + hh) continue; x.moveTo(l.x1, l.y1); x.lineTo(l.x2, l.y2) }
  x.stroke(); drawRider(x, T.rider(g))
}
const [mode, out, ...r] = process.argv.slice(2)
if (mode === 'still') {
  const ts = r.map(Number), cols = ts.length > 1 ? 3 : 1, s = ts.length > 1 ? 1 / 3 : 1, w = W * s, h = H * s, sheet = createCanvas(w * cols, h * Math.ceil(ts.length / cols)), sx = sheet.getContext('2d'), c = createCanvas(w, h), x = c.getContext('2d')
  ts.forEach((t, i) => { draw(x, t * 40, s); sx.drawImage(c, (i % cols) * w, Math.floor(i / cols) * h); sx.strokeStyle = '#bbb'; sx.strokeRect((i % cols) * w, Math.floor(i / cols) * h, w, h) }); fs.writeFileSync(out, sheet.toBuffer('image/png'))
} else (async () => {
  const [from, to, S] = r.map(Number), crf = r[3] || '14', preset = r[4] || 'medium', w = W * S, h = H * S, c = createCanvas(w, h), x = c.getContext('2d')
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', '60', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-threads', '2', '-preset', preset, '-crf', crf, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-bf', '2', '-g', '120', out], { stdio: ['pipe', 'inherit', 'inherit'] })
  const t0 = Date.now()
  for (let k = from; k < to; k++) { draw(x, k / 60 * 40, S); if (!ff.stdin.write(Buffer.from(c.data()))) await new Promise(q => ff.stdin.once('drain', q)) }
  ff.stdin.end(); await new Promise(q => ff.on('close', q)); console.log(out, to - from, 'frames', ((Date.now() - t0) / (to - from)).toFixed(0), 'ms/frame')
})()
