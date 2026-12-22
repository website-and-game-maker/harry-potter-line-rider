// Hand-built vector artwork. Everything is drawn with canvas paths; no external images.
const { createCanvas } = require('@napi-rs/canvas')
const TAU = Math.PI * 2
const mul = a => { let s = a | 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const rgba = (c, a = 1) => { const v = typeof c === 'string' ? hex(c) : c; return `rgba(${v[0] | 0},${v[1] | 0},${v[2] | 0},${a})` }
const mix = (a, b, t) => { const A = typeof a === 'string' ? hex(a) : a, B = typeof b === 'string' ? hex(b) : b; return A.map((v, i) => v + (B[i] - v) * t) }

function sprite (w, h, draw, s = 2) { const c = createCanvas(Math.ceil(w * s), Math.ceil(h * s)), x = c.getContext('2d'); x.scale(s, s); draw(x); c.lw = w; c.lh = h; return c }
const glowCache = new Map()
function glow (color) { // soft radial light, cached per colour
  const k = color; if (glowCache.has(k)) return glowCache.get(k)
  const c = sprite(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, rgba(color, Math.pow(1 - i / 10, 2.4))); x.fillStyle = g; x.fillRect(0, 0, 128, 128) }, 1)
  glowCache.set(k, c); return c
}
function light (x, color, px, py, r, a) { if (a <= .003) return; const o = x.globalAlpha; x.globalAlpha = Math.min(1, a) * o; x.drawImage(glow(color), px - r, py - r, 2 * r, 2 * r); x.globalAlpha = o }

// ---- castle: [x, width, height, roof height]; y=0 is the ground line, up is negative
const TOWERS = [[-300, 26, 92, 44], [-262, 34, 128, 40], [-226, 20, 178, 62], [-190, 52, 108, 0], [-150, 28, 206, 70], [-118, 22, 152, 52], [-84, 60, 132, 0], [-40, 34, 246, 88], [-8, 20, 190, 60], [24, 74, 118, 46], [66, 24, 172, 58], [98, 40, 142, 0], [132, 26, 222, 74], [164, 18, 168, 54], [196, 48, 104, 34], [236, 24, 156, 60], [268, 34, 88, 40], [300, 18, 120, 44]]
function castlePath (x) {
  for (const [cx, w, h, r] of TOWERS) {
    x.moveTo(cx - w / 2, 0); x.lineTo(cx - w / 2, -h)
    if (r) { x.lineTo(cx - w / 2 - 3.5, -h); x.quadraticCurveTo(cx - w * .16, -h - r * .38, cx, -h - r); x.quadraticCurveTo(cx + w * .16, -h - r * .38, cx + w / 2 + 3.5, -h); x.lineTo(cx + w / 2, -h) } else { const n = Math.round(w / 7), s = w / (2 * n - 1); for (let i = 0; i < n; i++) { const a = cx - w / 2 + 2 * i * s; x.lineTo(a, -h - 6); x.lineTo(a + s, -h - 6); if (i < n - 1) { x.lineTo(a + s, -h); x.lineTo(a + 2 * s, -h) } } x.lineTo(cx + w / 2, -h) }
    x.lineTo(cx + w / 2, 0); x.closePath()
  }
}
function rockPath (x) { // crag the castle stands on
  const r = mul(5); x.moveTo(-470, 130)
  let px = -470; for (const [a, b] of [[-420, 96], [-392, 60], [-352, 38], [-330, 2], [320, -3], [348, 32], [392, 44], [420, 86], [476, 130]]) { x.quadraticCurveTo((px + a) / 2 + r() * 8, b + 14 * (r() - .2), a, b); px = a }
  x.closePath()
}
const WINDOWS = (() => { const r = mul(9), o = []; for (const [cx, w, h] of TOWERS) { const cols = Math.max(1, Math.floor(w / 13)); for (let y = 16; y < h - 8; y += 17) for (let c = 0; c < cols; c++) if (r() < .62) o.push([cx + (c - (cols - 1) / 2) * 12, -y, r()]) } return o })()
function castleNight (body, rim) {
  return sprite(960, 480, x => {
    x.translate(480, 345)
    x.fillStyle = rgba(body); x.beginPath(); rockPath(x); x.fill()
    x.beginPath(); castlePath(x); const g = x.createLinearGradient(0, -330, 0, 60); g.addColorStop(0, rgba(mix(body, rim, .34))); g.addColorStop(1, rgba(body)); x.fillStyle = g; x.fill('nonzero')
    x.lineWidth = 1.1; x.strokeStyle = rgba(rim, .55); x.stroke()
    x.fillStyle = rgba(body); x.fillRect(-318, -30, 640, 34)
    x.strokeStyle = rgba(rim, .25); x.beginPath(); for (let i = -300; i < 310; i += 26) { x.moveTo(i, 0); x.arc(i + 9, -8, 9, Math.PI, 0); x.lineTo(i + 18, 0) } x.stroke()
  })
}
function castleInk (ink) {
  return sprite(960, 480, x => {
    x.translate(480, 345); x.lineJoin = 'round'; x.strokeStyle = rgba(ink, .8); x.lineWidth = 1.7
    x.beginPath(); castlePath(x); x.fillStyle = 'rgba(243,226,189,1)'; x.fill(); x.stroke()
    x.lineWidth = .8; x.strokeStyle = rgba(ink, .5); x.beginPath() // hatching on the shaded side
    for (const [cx, w, h] of TOWERS) for (let y = 4; y < h - 3; y += 4.2) { x.moveTo(cx + w / 2 - w * .32, -y); x.lineTo(cx + w / 2 - 1, -y - 3) }
    x.stroke(); x.fillStyle = rgba(ink, .75); for (const [a, b] of WINDOWS) { x.beginPath(); x.arc(a, b - 2, 1.9, Math.PI, 0); x.rect(a - 1.9, b - 2, 3.8, 5); x.fill() }
    x.lineWidth = 1.6; x.strokeStyle = rgba(ink, .7); x.beginPath(); rockPath(x); x.stroke()
  })
}
// ---- trees
function bareTree (x, seed, h, col) {
  const r = mul(seed); x.strokeStyle = col; x.lineCap = 'round'
  const br = (px, py, a, l, w) => { if (w < .5) return; const bend = (r() - .5) * .5, mx = px + Math.cos(a) * l * .5, my = py + Math.sin(a) * l * .5, ex = mx + Math.cos(a + bend) * l * .5, ey = my + Math.sin(a + bend) * l * .5; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(mx, my, ex, ey); x.stroke(); const n = w > 4 ? 3 : 2; for (let i = 0; i < n; i++) br(ex, ey, a + bend + (i - (n - 1) / 2) * (.55 + r() * .5) + (r() - .5) * .3, l * (.62 + r() * .2), w * .62) }
  br(0, 0, -Math.PI / 2 + (r() - .5) * .16, h * .34, h * .055)
}
const treeSprite = (seed, col) => sprite(620, 420, x => { x.translate(310, 418); bareTree(x, seed, 320, col) }, 1.6)
function pine (x, px, py, h, col) { x.fillStyle = col; x.beginPath(); x.moveTo(px, py - h); for (let i = 1; i <= 5; i++) { const y = py - h + h * i / 5.4, w = h * .055 * (i + .6); x.lineTo(px + w, y); x.lineTo(px + w * .5, y - h * .02) } x.lineTo(px + h * .03, py); x.lineTo(px - h * .03, py); for (let i = 5; i >= 1; i--) { const y = py - h + h * i / 5.4, w = h * .055 * (i + .6); x.lineTo(px - w * .5, y - h * .02); x.lineTo(px - w, y) } x.closePath(); x.fill() }

// ---- Hogwarts Express, facing right. Origin: front coupling at rail height
function train (x, ph, ink, body, trim, lit) {
  const wheel = (cx, r) => { x.beginPath(); x.arc(cx, -r, r, 0, TAU); x.fillStyle = trim; x.fill(); x.stroke(); x.beginPath(); for (let i = 0; i < 4; i++) { const a = ph / r + i * Math.PI / 4; x.moveTo(cx - Math.cos(a) * r, -r - Math.sin(a) * r); x.lineTo(cx + Math.cos(a) * r, -r + Math.sin(a) * r) } x.stroke() }
  x.lineJoin = 'round'; x.strokeStyle = ink; x.lineWidth = 1.5
  for (let c = 0; c < 4; c++) { // carriages
    const o = -152 - c * 116; x.fillStyle = body; x.beginPath(); x.roundRect(o - 108, -50, 106, 40, 3); x.fill(); x.stroke()
    x.fillStyle = ink; x.beginPath(); x.moveTo(o - 111, -50); x.quadraticCurveTo(o - 55, -64, o + 1, -50); x.closePath(); x.fill()
    for (let i = 0; i < 6; i++) { x.fillStyle = lit; x.beginPath(); x.roundRect(o - 101 + i * 16.4, -43, 11, 14, 2); x.fill(); x.stroke() }
    x.beginPath(); x.moveTo(o - 108, -23); x.lineTo(o - 2, -23); x.stroke(); for (const k of [-94, -78, -32, -16]) wheel(o + k, 6.5)
    x.beginPath(); x.moveTo(o - 2, -14); x.lineTo(o + 8, -14); x.stroke()
  }
  x.fillStyle = body; x.beginPath(); x.roundRect(-150, -38, 34, 27, 2); x.fill(); x.stroke() // tender
  x.beginPath(); x.moveTo(-114, -12); x.lineTo(-114, -62); x.lineTo(-84, -62); x.lineTo(-84, -12); x.closePath(); x.fill(); x.stroke() // cab
  x.fillStyle = lit; x.fillRect(-107, -55, 15, 15); x.strokeRect(-107, -55, 15, 15); x.fillStyle = ink; x.fillRect(-118, -66, 38, 4.5)
  x.fillStyle = body; x.beginPath(); x.roundRect(-84, -47, 74, 27, [2, 9, 9, 2]); x.fill(); x.stroke() // boiler
  x.beginPath(); for (const k of [-66, -46, -26]) { x.moveTo(k, -47); x.lineTo(k, -20) } x.stroke()
  x.fillStyle = ink; x.beginPath(); x.moveTo(-26, -47); x.lineTo(-28, -64); x.lineTo(-12, -64); x.lineTo(-14, -47); x.fill()
  x.fillStyle = trim; x.beginPath(); x.arc(-52, -47, 6, Math.PI, 0); x.fill(); x.stroke()
  x.fillStyle = ink; x.fillRect(-84, -21, 80, 7); x.beginPath(); x.moveTo(-6, -14); x.lineTo(8, 0); x.lineTo(-14, 0); x.fill()
  for (const k of [-72, -51]) wheel(k, 11); wheel(-29, 7); wheel(-14, 7)
  x.lineWidth = 2.6; x.beginPath(); const q = ph / 11; x.moveTo(-72 + Math.cos(q) * 7, -11 + Math.sin(q) * 7); x.lineTo(-51 + Math.cos(q) * 7, -11 + Math.sin(q) * 7); x.lineTo(-22, -13); x.stroke()
}
function viaduct (x, x0, x1, h, col, line) {
  x.fillStyle = col; x.strokeStyle = line; x.lineWidth = 1.4; const step = 118
  x.beginPath(); const a = Math.floor(x0 / step) * step
  x.moveTo(a, 0); for (let p = a; p < x1; p += step) { x.lineTo(p, h); x.lineTo(p + 20, h); x.lineTo(p + 20, 68); x.arc(p + 69, 68, 49, Math.PI, 0); x.lineTo(p + step, h) } x.lineTo(x1 + step, h); x.lineTo(x1 + step, 0); x.closePath(); x.fill(); x.stroke()
  x.fillStyle = line; x.fillRect(a, -1, x1 - a + step, 3)
}
// ---- owl. flap in [-1,1] ; origin at the chest; faces right
function owl (x, flap, ink, white, shade) {
  x.lineJoin = 'round'; x.lineCap = 'round'; x.strokeStyle = ink; x.lineWidth = .7
  const wing = (s, back) => {
    const u = flap * s, tipY = -17 * u - 2, midY = -11 * u - 3
    x.fillStyle = back ? shade : white; x.beginPath(); x.moveTo(5, -2)
    x.quadraticCurveTo(2, midY * 1.15 - 2, -7, midY * 1.12 - 1); x.quadraticCurveTo(-16, tipY - 2, -25, tipY)
    for (let i = 0; i < 5; i++) { const t = (i + 1) / 5, ex = -25 + 24 * t, ey = tipY + (4.4 - tipY) * t; x.quadraticCurveTo(ex - 6.2, ey - (tipY > 0 ? 1 : -2.6) + 1.5, ex, ey) }
    x.closePath(); x.fill(); x.stroke()
  }
  x.save(); x.translate(2, 0); wing(.85, true); x.restore()
  x.fillStyle = shade; x.beginPath(); x.moveTo(-9, 1); x.lineTo(-19, 1); x.lineTo(-18.5, 4); x.lineTo(-20, 6.5); x.lineTo(-8, 5.5); x.closePath(); x.fill(); x.stroke()
  x.fillStyle = white; x.beginPath(); x.ellipse(-1, 1.5, 10.5, 5.6, -.12, 0, TAU); x.fill(); x.stroke()
  x.beginPath(); x.ellipse(9.5, -2.6, 5.6, 5.3, 0, 0, TAU); x.fill(); x.stroke()
  x.fillStyle = shade; for (const [a, b] of [[-6, 2], [-3, 4], [0, 2.5], [-2, .5], [3, 4]]) { x.beginPath(); x.ellipse(a, b, 1.1, .55, .4, 0, TAU); x.fill() }
  wing(1, false)
  x.fillStyle = '#f3b01c'; x.beginPath(); x.arc(11.3, -3.4, 1.55, 0, TAU); x.fill(); x.stroke(); x.fillStyle = '#111'; x.beginPath(); x.arc(11.6, -3.4, .8, 0, TAU); x.fill()
  x.fillStyle = '#3b3328'; x.beginPath(); x.moveTo(14.4, -2.8); x.quadraticCurveTo(17, -1.8, 15.2, .2); x.lineTo(13.8, -.8); x.closePath(); x.fill()
}
function envelope (x, ink, paper) { x.strokeStyle = ink; x.fillStyle = paper; x.lineWidth = .8; x.beginPath(); x.rect(-9, -6, 18, 12); x.fill(); x.stroke(); x.beginPath(); x.moveTo(-9, -6); x.lineTo(0, 1.5); x.lineTo(9, -6); x.moveTo(-9, 6); x.lineTo(-2.6, -.6); x.moveTo(9, 6); x.lineTo(2.6, -.6); x.stroke(); x.fillStyle = '#a81f1f'; x.beginPath(); x.arc(0, 1.2, 2.3, 0, TAU); x.fill() }
function candle (x, fl, h = 20) { // origin at the wick
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff3cf'); g.addColorStop(.35, '#e9cf98'); g.addColorStop(1, '#9c7443'); x.fillStyle = g
  x.beginPath(); x.moveTo(-2.4, 2); x.quadraticCurveTo(0, .8, 2.4, 2); x.lineTo(2.4, h); x.lineTo(-2.4, h); x.closePath(); x.fill(); x.beginPath(); x.roundRect(-3.1, 2, 1.7, h * .42, .8); x.roundRect(1.2, 2, 1.7, h * .28, .8); x.fill()
  x.save(); x.translate(0, 1); x.scale(1, 1 + fl * .16); x.rotate(fl * .07); x.fillStyle = '#ffb02e'; x.beginPath(); x.moveTo(0, -9.5); x.quadraticCurveTo(3.4, -3.2, 0, 0); x.quadraticCurveTo(-3.4, -3.2, 0, -9.5); x.fill(); x.fillStyle = '#fff6cf'; x.beginPath(); x.moveTo(0, -6.2); x.quadraticCurveTo(1.8, -2.4, 0, -.6); x.quadraticCurveTo(-1.8, -2.4, 0, -6.2); x.fill(); x.restore()
}
function snitch (x, ph) { for (const s of [-1, 1]) { x.save(); x.scale(s, 1); x.rotate(-.35 + Math.sin(ph) * .55); x.fillStyle = 'rgba(255,246,214,.85)'; x.strokeStyle = 'rgba(190,140,40,.8)'; x.lineWidth = .35; x.beginPath(); x.moveTo(2, -.5); x.quadraticCurveTo(9, -7, 17, -5.5); x.quadraticCurveTo(13, -3.6, 12, -2.6); x.quadraticCurveTo(8, -1, 2, .8); x.closePath(); x.fill(); x.stroke(); x.restore() } const g = x.createRadialGradient(-1.2, -1.2, .3, 0, 0, 3.8); g.addColorStop(0, '#fffbe0'); g.addColorStop(.4, '#ffd34a'); g.addColorStop(1, '#a86b10'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 3.6, 0, TAU); x.fill() }
function hoops (x, pole, gold) { x.lineCap = 'round'; for (const [a, h] of [[-62, 150], [0, 205], [62, 165]]) { x.strokeStyle = pole; x.lineWidth = 5; x.beginPath(); x.moveTo(a, 0); x.lineTo(a, -h); x.stroke(); x.strokeStyle = gold; x.lineWidth = 5.5; x.beginPath(); x.ellipse(a, -h - 27, 19, 27, 0, 0, TAU); x.stroke(); x.strokeStyle = 'rgba(255,255,240,.6)'; x.lineWidth = 1.3; x.beginPath(); x.ellipse(a - 1, -h - 28, 19, 27, 0, 2.6, 4.4); x.stroke() } }
function stand (x, c1, c2, dark) { x.fillStyle = dark; x.fillRect(-20, -150, 40, 150); for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? c2 : c1; x.fillRect(-20 + i * 10, -146, 10, 128) } x.fillStyle = c1; x.beginPath(); x.moveTo(-25, -150); x.lineTo(0, -200); x.lineTo(25, -150); x.closePath(); x.fill(); x.fillStyle = c2; x.beginPath(); x.moveTo(-8, -150); x.lineTo(0, -200); x.lineTo(8, -150); x.closePath(); x.fill(); x.strokeStyle = dark; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, -200); x.lineTo(0, -222); x.stroke(); x.fillStyle = c2; x.beginPath(); x.moveTo(0, -222); x.lineTo(16, -217); x.lineTo(0, -211); x.fill() }
function flyer (x, ph, robe, trim) { // distant player on a broom, flying right
  x.save(); x.rotate(Math.sin(ph) * .12); x.strokeStyle = '#5b3a1c'; x.lineWidth = 1.5; x.lineCap = 'round'; x.beginPath(); x.moveTo(-15, 2); x.lineTo(17, -1); x.stroke(); x.fillStyle = '#8a5f2c'; x.beginPath(); x.moveTo(-14, 2); x.lineTo(-27, -2); x.lineTo(-28, 2.4); x.lineTo(-27, 6.4); x.closePath(); x.fill()
  x.fillStyle = robe; x.beginPath(); x.moveTo(4, -8); x.quadraticCurveTo(-6, -9 + Math.sin(ph * 3) * 1.5, -20, -4 + Math.sin(ph * 3) * 3); x.quadraticCurveTo(-10, 1, -2, 2); x.lineTo(5, 0); x.closePath(); x.fill(); x.fillStyle = trim; x.fillRect(1.2, -8, 2.6, 2.6); x.fillStyle = '#e6b48c'; x.beginPath(); x.arc(6.5, -9.4, 2.9, 0, TAU); x.fill(); x.strokeStyle = robe; x.lineWidth = 2; x.beginPath(); x.moveTo(3, -6); x.lineTo(10, -1); x.stroke(); x.restore()
}
function dementor (x, ph, a) { // hooded, trailing rags
  const g = x.createLinearGradient(0, -34, 0, 74); g.addColorStop(0, `rgba(4,7,9,${.96 * a})`); g.addColorStop(.55, `rgba(8,13,16,${.8 * a})`); g.addColorStop(1, 'rgba(10,18,22,0)'); x.fillStyle = g
  x.beginPath(); x.moveTo(0, -34); x.bezierCurveTo(13, -34, 14, -18, 12, -12); x.bezierCurveTo(24, -4, 22, 16, 19, 34)
  for (let i = 0; i <= 6; i++) { const k = 19 - i * 7.6, d = 62 + Math.sin(ph + i * 1.7) * 11 + (i % 2) * 14; x.quadraticCurveTo(k + 2 + Math.sin(ph * .8 + i) * 4, 48, k - 4 - Math.sin(ph + i) * 5, d); x.lineTo(k - 6, 40) }
  x.bezierCurveTo(-24, 12, -23, -4, -12, -12); x.bezierCurveTo(-15, -20, -12, -34, 0, -34); x.fill()
  x.strokeStyle = `rgba(150,190,198,${.5 * a})`; x.lineWidth = .9; x.beginPath(); x.moveTo(-19, 14); x.bezierCurveTo(-23, -4, -16, -9, -12, -12); x.bezierCurveTo(-15, -20, -12, -34, 0, -34); x.bezierCurveTo(13, -34, 14, -18, 12, -12); x.bezierCurveTo(24, -4, 22, 16, 19, 34); x.stroke()
  x.fillStyle = `rgba(0,0,0,${a})`; x.beginPath(); x.ellipse(2, -20, 6, 8.4, 0, 0, TAU); x.fill()
  x.strokeStyle = `rgba(130,160,165,${.5 * a})`; x.lineWidth = 1.2; x.lineCap = 'round'; for (const s of [0, 1, 2]) { x.beginPath(); x.moveTo(17, 2 + s); x.quadraticCurveTo(26, 0 + s * 3, 30, 4 + s * 3.6 + Math.sin(ph + s)); x.stroke() }
}
// ---- Patronus stag, galloping right; ph is the stride phase in radians. Origin: mid-body
function stag (x, ph, a) {
  const leg = (hx, hy, p, L, front) => { const s = Math.sin(p), c = Math.cos(p), ax = hx + s * L * .42 + (front ? 2 : -2), ay = hy + L * .48, k = Math.max(0, c) * 9; return [[hx, hy], [ax, ay - k * .25], [ax + s * L * .3 - (front ? k * .7 : -k * .2), ay + L * .46 - k]] }
  const bob = Math.sin(ph * 2) * 1.5; x.save(); x.translate(0, bob); x.lineCap = 'round'; x.lineJoin = 'round'
  const body = () => { x.beginPath(); x.moveTo(-33, -9); x.bezierCurveTo(-20, -15, 4, -13, 18, -14); x.bezierCurveTo(25, -18, 29, -29, 34, -37); x.bezierCurveTo(37, -42, 42, -42, 45, -38); x.lineTo(54, -33); x.quadraticCurveTo(55, -30, 51, -29.5); x.lineTo(43, -30); x.bezierCurveTo(38, -22, 34, -8, 26, 2); x.bezierCurveTo(12, 8, -12, 3, -23, 5); x.bezierCurveTo(-33, 5, -37, -3, -33, -9); x.closePath() }
  const legs = [leg(22, 1, ph, 32, 1), leg(18, 1, ph + .7, 32, 1), leg(-26, 1, ph + Math.PI, 33, 0), leg(-30, 0, ph + Math.PI + .7, 33, 0)]
  const lines = () => { for (const l of legs) { x.beginPath(); x.moveTo(...l[0]); x.quadraticCurveTo(l[1][0], l[1][1], ...l[1]); x.lineTo(...l[2]); x.stroke() }
    for (const s of [0, 1]) { const o = s * 3.4; x.beginPath(); x.moveTo(38 - o, -41); x.bezierCurveTo(30 - o * 2, -52, 27 - o * 2, -60, 33 - o * 3, -73); x.moveTo(33.5 - o * 1.6, -49); x.quadraticCurveTo(41, -54, 43 - o, -63); x.moveTo(29.6 - o * 2, -58); x.quadraticCurveTo(38 - o, -62, 40 - o * 2, -72); x.moveTo(30 - o * 2, -60); x.quadraticCurveTo(24 - o, -64, 23 - o * 2, -71); x.stroke() }
    x.beginPath(); x.moveTo(-34, -7); x.quadraticCurveTo(-40, -6, -41, 1); x.stroke(); x.beginPath(); x.moveTo(37, -39); x.lineTo(31, -42); x.stroke() }
  for (const [w, al] of [[13, .06], [8, .1], [4.4, .2]]) { x.strokeStyle = `rgba(150,215,255,${al * a})`; x.lineWidth = w; body(); x.stroke(); lines() }
  body(); const g = x.createLinearGradient(-35, 0, 50, -35); g.addColorStop(0, `rgba(150,215,255,${.18 * a})`); g.addColorStop(1, `rgba(240,252,255,${.62 * a})`); x.fillStyle = g; x.fill(); x.strokeStyle = `rgba(240,252,255,${.95 * a})`; x.lineWidth = 1.5; x.stroke(); x.lineWidth = 1.9; lines(); x.fillStyle = `rgba(255,255,255,${a})`; x.beginPath(); x.arc(45.5, -35.5, 1.1, 0, TAU); x.fill(); x.restore()
}
function archWindow (x, w, h, col, lit) { x.beginPath(); x.moveTo(-w / 2, 0); x.lineTo(-w / 2, -h * .62); x.quadraticCurveTo(-w / 2, -h * .86, 0, -h); x.quadraticCurveTo(w / 2, -h * .86, w / 2, -h * .62); x.lineTo(w / 2, 0); x.closePath(); x.fillStyle = lit; x.fill(); x.strokeStyle = col; x.lineWidth = 5; x.stroke(); x.lineWidth = 2.6; x.beginPath(); for (const k of [-.17, .17]) { x.moveTo(w * k, 0); x.lineTo(w * k, -h * .8) } for (const k of [.2, .4, .6]) { x.moveTo(-w / 2, -h * k); x.lineTo(w / 2, -h * k) } x.stroke(); x.beginPath(); x.arc(0, -h * .75, w * .15, 0, TAU); x.stroke() }
function banner (x, sway, c1, c2) { x.save(); x.fillStyle = c1; const s = sway * 5; x.beginPath(); x.moveTo(-17, 0); x.lineTo(17, 0); x.quadraticCurveTo(17 + s * .3, 40, 17 + s, 92); x.lineTo(s, 74); x.lineTo(-17 + s, 92); x.quadraticCurveTo(-17 + s * .3, 40, -17, 0); x.fill(); x.fillStyle = c2; x.fillRect(-19, -3, 38, 5); x.strokeStyle = c2; x.lineWidth = 2; x.beginPath(); x.moveTo(-12, 3); x.quadraticCurveTo(-12 + s * .3, 40, -12 + s, 80); x.moveTo(12, 3); x.quadraticCurveTo(12 + s * .3, 40, 12 + s, 80); x.stroke(); x.beginPath(); x.moveTo(-6 + s * .2, 22); x.lineTo(6 + s * .2, 22); x.lineTo(6 + s * .3, 34); x.quadraticCurveTo(5 + s * .3, 42, s * .3, 46); x.quadraticCurveTo(-5 + s * .3, 42, -6 + s * .3, 34); x.closePath(); x.stroke(); x.restore() }
module.exports = { TAU, mul, rgba, mix, hex, sprite, light, castleNight, castleInk, WINDOWS, treeSprite, pine, train, viaduct, owl, envelope, candle, snitch, hoops, stand, flyer, dementor, stag, archWindow, banner }
