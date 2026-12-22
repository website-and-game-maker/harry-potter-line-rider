// node src/render.js still <out.png> <seconds...>           contact sheet of single frames
// node src/render.js video <out.mp4> <from> <to> <scale> <subframes> [crf] [preset]
const { createCanvas } = require('@napi-rs/canvas'), fs = require('fs'), { spawn } = require('child_process')
const { draw, W, H } = require('./scene.js'), [mode, out, ...r] = process.argv.slice(2)
if (mode === 'still') {
  const ts = r.map(Number), cols = ts.length > 1 ? 2 : 1, s = ts.length > 1 ? .5 : 1, w = W * s, h = H * s, sheet = createCanvas(w * cols, h * Math.ceil(ts.length / cols)), sx = sheet.getContext('2d'), c = createCanvas(w, h), x = c.getContext('2d')
  ts.forEach((t, i) => { draw(x, t * 40, s); sx.drawImage(c, (i % cols) * w, Math.floor(i / cols) * h) }); fs.writeFileSync(out, sheet.toBuffer('image/png'))
} else (async () => {
  const [from, to, S, sub] = r.map(Number), crf = r[4] || '16', preset = r[5] || 'medium', w = W * S, h = H * S, c = createCanvas(w, h), x = c.getContext('2d'), n = w * h * 4, acc = new Uint16Array(n), buf = Buffer.alloc(n)
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', '60', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-threads', '2', '-preset', preset, '-crf', crf, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-bf', '2', '-g', '120', out], { stdio: ['pipe', 'inherit', 'inherit'] })
  const t0 = Date.now()
  for (let k = from; k < to; k++) {
    if (sub <= 1) { draw(x, k / 60 * 40, S); buf.set(c.data()) } else { // 180-degree shutter, centred on the frame time
      acc.fill(0); for (let j = 0; j < sub; j++) { draw(x, (k + ((j + .5) / sub - .5) * .5) / 60 * 40, S); const d = c.data(); for (let i = 0; i < n; i++) acc[i] += d[i] } const half = sub >> 1; for (let i = 0; i < n; i++) buf[i] = (acc[i] + half) / sub
    }
    if (!ff.stdin.write(Buffer.from(buf))) await new Promise(q => ff.stdin.once('drain', q))
  }
  ff.stdin.end(); await new Promise(q => ff.on('close', q)); console.log(out, to - from, 'frames', ((Date.now() - t0) / (to - from)).toFixed(0), 'ms/frame')
})()
