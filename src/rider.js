// The classic sled rider: white figure, black outline, striped scarf, wooden sled. Posed from the engine's own points.
const TAU = Math.PI * 2, INK = '#000', WHITE = '#fff', RED = '#d81e1e', WOOD = '#c8a06a'
function knee (a, b, l, s) { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy), l * 2 - .01) || .01, h = Math.sqrt(l * l - d * d / 4); return [(a[0] + b[0]) / 2 - s * dy / d * h, (a[1] + b[1]) / 2 + s * dx / d * h] }
function drawRider (x, r) {
  const { PEG, TAIL, NOSE, BUTT, SHOULDER, RHAND, RFOOT } = r
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round'
  const seg = (p, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(...p[0]); for (let i = 1; i < p.length; i++) x.lineTo(...p[i]); x.stroke() }
  const ux = (NOSE[0] - TAIL[0]) / 15, uy = (NOSE[1] - TAIL[1]) / 15, vx = (TAIL[0] - PEG[0]) / 5, vy = (TAIL[1] - PEG[1]) / 5, S = (a, b) => [PEG[0] + ux * a + vx * b, PEG[1] + uy * a + vy * b]
  const bl = Math.hypot(SHOULDER[0] - BUTT[0], SHOULDER[1] - BUTT[1]) || 1, bx = (SHOULDER[0] - BUTT[0]) / bl, by = (SHOULDER[1] - BUTT[1]) / bl, fx = -by, fy = bx, B = (up, fw) => [SHOULDER[0] + bx * up + fx * fw, SHOULDER[1] + by * up + fy * fw]
  const kn = knee(BUTT, RFOOT, 4.35, -1), el = knee(SHOULDER, RHAND, 3.7, 1), head = B(3.9, .5)
  // sled: deck, struts, curled runner
  seg([S(2.2, .6), S(1.8, 4.6)], .9, INK); seg([S(11.4, .6), S(11.8, 4.6)], .9, INK)
  x.strokeStyle = INK; x.lineWidth = 1; x.beginPath(); x.moveTo(...S(-1.2, 4.6)); x.lineTo(...S(14, 4.6)); x.bezierCurveTo(...S(18.6, 4.6), ...S(20.2, 1.2), ...S(17.5, -.4)); x.bezierCurveTo(...S(16, -1.1), ...S(15.1, .5), ...S(16.5, 1.1)); x.stroke()
  seg([S(-1.2, .4), S(15.2, .4)], 2.3, INK); seg([S(-1.2, .4), S(15.2, .4)], 1.3, WOOD)
  // scarf: alternating red and white
  const sc = [B(.3, -.4), ...r.scarf]; seg(sc, 2.5, INK); x.lineCap = 'butt'; for (let i = 0; i + 1 < sc.length; i++) seg([sc[i], sc[i + 1]], 1.7, i % 2 ? WHITE : RED); x.lineCap = 'round'
  // leg, body, arm
  seg([BUTT, kn, RFOOT], 3, INK); seg([BUTT, kn, RFOOT], 1.9, WHITE); seg([RFOOT, [RFOOT[0] + ux * 1.7, RFOOT[1] + uy * 1.7]], 2.2, INK)
  seg([BUTT, SHOULDER], 5, INK); seg([BUTT, SHOULDER], 3.8, WHITE)
  seg([RHAND, S(17.2, -.2)], .5, INK); seg([SHOULDER, el, RHAND], 2.5, INK); seg([SHOULDER, el, RHAND], 1.5, WHITE); x.fillStyle = INK; x.beginPath(); x.arc(...RHAND, 1.05, 0, TAU); x.fill()
  // head with a bobble hat
  x.save(); x.translate(...head); x.rotate(Math.atan2(fy, fx)); x.fillStyle = WHITE; x.strokeStyle = INK; x.lineWidth = .65
  x.beginPath(); x.arc(0, 0, 3.3, 0, TAU); x.fill(); x.stroke(); x.beginPath(); x.moveTo(3.2, .1); x.lineTo(4.3, .9); x.lineTo(3, 1.3); x.fill(); x.stroke()
  x.fillStyle = INK; x.beginPath(); x.ellipse(1.7, -.1, .42, .7, 0, 0, TAU); x.fill()
  x.fillStyle = WHITE; x.beginPath(); x.moveTo(-3.5, -.9); x.quadraticCurveTo(-3.6, -4.9, -.2, -4.9); x.quadraticCurveTo(3, -4.8, 3.3, -1.5); x.closePath(); x.fill(); x.stroke(); seg([[-3.5, -.95], [3.3, -1.5]], 1.3, INK); x.fillStyle = WHITE; x.strokeStyle = INK; x.lineWidth = .6; x.beginPath(); x.arc(-.6, -5.5, 1.15, 0, TAU); x.fill(); x.stroke(); x.restore()
  // scarf round the neck
  seg([B(.5, -1.6), B(.6, 1.7)], 2.5, INK); seg([B(.5, -1.5), B(.6, 1.6)], 1.7, RED); x.restore()
}
module.exports = { drawRider }
