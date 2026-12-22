// The rider: classic Line Rider proportions, dressed for school.
const { TAU } = require('./art.js')
function knee (a, b, l, s) { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy), l * 2 - .01) || .01, h = Math.sqrt(l * l - d * d / 4); return [(a[0] + b[0]) / 2 - s * dy / d * h, (a[1] + b[1]) / 2 + s * dx / d * h] }
function drawRider (x, r, night, t) {
  const { PEG, TAIL, NOSE, STRING, BUTT, SHOULDER, RHAND, RFOOT } = r, ink = '#17100d'
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round'
  const seg = (p, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(...p[0]); for (let i = 1; i < p.length; i++) x.lineTo(...p[i]); x.stroke() }
  const smooth = (p, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) x.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); x.lineTo(...p[p.length - 1]); x.stroke() }
  const ux = (NOSE[0] - TAIL[0]) / 15, uy = (NOSE[1] - TAIL[1]) / 15, vx = (TAIL[0] - PEG[0]) / 5, vy = (TAIL[1] - PEG[1]) / 5
  const S = (a, b) => [PEG[0] + ux * a + vx * b, PEG[1] + uy * a + vy * b]
  const bl = Math.hypot(SHOULDER[0] - BUTT[0], SHOULDER[1] - BUTT[1]) || 1, bx = (SHOULDER[0] - BUTT[0]) / bl, by = (SHOULDER[1] - BUTT[1]) / bl, fx = -by, fy = bx // body up / forward
  const B = (up, fw) => [SHOULDER[0] + bx * up + fx * fw, SHOULDER[1] + by * up + fy * fw]
  const kn = knee(BUTT, RFOOT, 4.35, -1), el = knee(SHOULDER, RHAND, 3.7, 1), head = B(4.1, .7), sc = [B(.4, -.4), ...r.scarf]
  const sled = () => { x.beginPath(); x.moveTo(...S(-1.6, 4.9)); x.lineTo(...S(14.2, 4.9)); x.bezierCurveTo(...S(18.6, 4.9), ...S(20.4, 1.4), ...S(17.6, -.4)); x.bezierCurveTo(...S(16, -1.2), ...S(15, .6), ...S(16.6, 1.2)) }
  const robe = () => { x.beginPath(); x.moveTo(...B(.7, 1.7)); x.quadraticCurveTo(...B(1.2, -.6), ...B(.2, -1.9)); const w = Math.sin(t * 9) * .5; x.quadraticCurveTo(...B(-3, -3), ...B(-6.4 + w * .4, -5 - w)); x.lineTo(...B(-6.9, -2.4 + w * .4)); x.lineTo(...B(-6.6, 1.4)); x.quadraticCurveTo(...B(-3, 2.9), ...B(.7, 1.7)); x.closePath() }
  // pale rim so he always separates from the background
  const rim = night ? 'rgba(255,236,190,.95)' : 'rgba(255,248,228,.95)'
  x.strokeStyle = rim; x.fillStyle = rim; x.lineWidth = 3.4; sled(); x.stroke(); robe(); x.lineWidth = 2; x.stroke(); seg([BUTT, kn, RFOOT], 4.4, rim); seg([SHOULDER, el, RHAND], 3.6, rim); smooth(sc, 3.9, rim); x.beginPath(); x.arc(...head, 4.75, 0, TAU); x.fill()
  // sled
  seg([S(2.2, .6), S(1.6, 4.8)], 1, '#54331a'); seg([S(11.4, .6), S(12, 4.8)], 1, '#54331a')
  x.strokeStyle = ink; x.lineWidth = 1.9; sled(); x.stroke(); x.strokeStyle = '#c9a24a'; x.lineWidth = .95; sled(); x.stroke()
  seg([S(-1.4, .5), S(15.6, .5)], 2.7, ink); seg([S(-1.4, .5), S(15.6, .5)], 1.7, '#a12a22'); seg([S(-1, .15), S(15.2, .15)], .45, '#e0694f')
  // scarf tail, striped along its length
  smooth(sc, 3.1, ink); for (let i = 0; i < sc.length - 1; i++) for (let k = 0; k < 2; k++) { const a = sc[i], b = sc[i + 1], p = q => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; x.lineCap = 'butt'; seg([p(k / 2 - .02), p(k / 2 + .52)], 2.2, k ? '#f2b632' : '#a5171d') } x.lineCap = 'round'
  // legs, robe, arm
  seg([BUTT, kn, RFOOT], 3.2, ink); seg([BUTT, kn, RFOOT], 2.2, '#4a4f5c'); seg([RFOOT, [RFOOT[0] + ux * 1.6 - vx * .3, RFOOT[1] + uy * 1.6 - vy * .3]], 2.6, ink)
  robe(); x.fillStyle = '#1f1c2b'; x.fill(); x.strokeStyle = ink; x.lineWidth = .7; x.stroke()
  x.beginPath(); x.moveTo(...B(.5, 1.6)); x.lineTo(...B(-6.4, 1.2)); x.strokeStyle = '#8e1b1f'; x.lineWidth = .8; x.stroke()
  seg([SHOULDER, el, RHAND], 2.8, ink); seg([SHOULDER, el, RHAND], 1.9, '#2c283c'); x.fillStyle = '#f0c4a0'; x.strokeStyle = ink; x.lineWidth = .5; x.beginPath(); x.arc(...RHAND, 1.15, 0, TAU); x.fill(); x.stroke()
  x.strokeStyle = night ? '#e8d6a8' : ink; x.lineWidth = .45; x.beginPath(); x.moveTo(...RHAND); x.lineTo(...S(17.3, -.2)); x.stroke()
  // head
  x.save(); x.translate(...head); x.rotate(Math.atan2(fy, fx)); x.fillStyle = '#f3c9a6'; x.strokeStyle = ink; x.lineWidth = .6; x.beginPath(); x.arc(0, 0, 3.7, 0, TAU); x.fill(); x.stroke()
  x.fillStyle = '#17120f'; x.beginPath(); x.moveTo(2.9, -2.2); x.lineTo(3.9, -3.3); x.lineTo(2.3, -3.6); x.lineTo(2.3, -5); x.lineTo(.5, -4.2); x.lineTo(-.6, -5.3); x.lineTo(-1.7, -4); x.lineTo(-3.4, -4.3); x.lineTo(-3.5, -2.6); x.lineTo(-4.9, -1.9); x.lineTo(-4, -.5); x.lineTo(-4.6, 1); x.lineTo(-3.1, 1.5); x.quadraticCurveTo(-2.1, .2, -1.6, -1.2); x.quadraticCurveTo(.6, -1.2, 2.9, -2.2); x.closePath(); x.fill()
  x.strokeStyle = ink; x.lineWidth = .5; x.fillStyle = 'rgba(225,244,255,.75)'; x.beginPath(); x.arc(1.9, .1, 1.25, 0, TAU); x.fill(); x.stroke(); x.beginPath(); x.moveTo(.6, 0); x.lineTo(-2, -.2); x.stroke(); x.fillStyle = '#1d6b3a'; x.beginPath(); x.arc(2.15, .15, .45, 0, TAU); x.fill()
  x.strokeStyle = '#c0432f'; x.lineWidth = .35; x.beginPath(); x.moveTo(2.4, -2.1); x.lineTo(2, -1.7); x.lineTo(2.5, -1.6); x.lineTo(2.2, -1.2); x.stroke(); x.strokeStyle = ink; x.lineWidth = .45; x.beginPath(); x.arc(1.8, 1.5, 1.1, .3, 1.7); x.stroke(); x.restore()
  // scarf collar
  seg([B(.5, -1.9), B(.7, 1.9)], 2.9, ink); seg([B(.5, -1.8), B(.7, 1.8)], 2.1, '#a5171d'); seg([B(.62, .1), B(.66, .8)], 2.1, '#f2b632'); x.restore()
}
module.exports = { drawRider }
