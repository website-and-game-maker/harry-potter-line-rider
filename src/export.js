// Adds the title and credits as scenery lines, writes the track in linerider.com's format, then re-reads that
// file and replays it in lr-core to prove every note. The film is rendered from this file and nothing else.
const fs = require('fs'), P = require('./sim.js'), t = JSON.parse(fs.readFileSync('build/track.json')), T = JSON.parse(fs.readFileSync('build/letters.json')), OUT = 'hedwigs-theme.track.json'
const lines = [...t.lines]; let id = Math.max(...lines.map(l => l.id)) + 1; const r2 = v => Math.round(v * 100) / 100
const write = (key, cx, y) => { const w = T[key], x = cx - w.width / 2; for (const [a, b, c, d] of w.lines) lines.push({ id: id++, type: 2, x1: r2(x + a), y1: r2(y + b), x2: r2(x + c), y2: r2(y + d) }) }
const title = { x: 185, y: -62 }, rest = t.frames[5000].PEG, end = { x: rest[0], y: rest[1] }
write('title', title.x, title.y); write('sub', title.x, title.y + 34)
write('c1', end.x, end.y - 128); write('c2', end.x, end.y - 98); write('c3', end.x, end.y - 68); write('c4', end.x, end.y - 42)
fs.writeFileSync(OUT, JSON.stringify({ label: "Hedwig's Theme", creator: 'harry-potter-line-rider', description: 'Inspired by the Line Rider videos of DoodleChaos', duration: t.frames.length, version: '6.2', audio: null, startPosition: { x: 0, y: 0 }, riders: [{ startPosition: { x: 0, y: 0 }, startVelocity: { x: .4, y: 0 }, remountable: 0 }], layers: [{ id: 0, name: 'Track', visible: true }], lines: lines.map(l => ({ ...l, layer: 0 })) }))
const j = JSON.parse(fs.readFileSync(OUT)), score = JSON.parse(fs.readFileSync('build/score.json')), first = new Map()
const v = P.verify(j.lines, { position: j.riders[0].startPosition, velocity: j.riders[0].startVelocity }, 5060)
const of = new Map(); t.strokes.forEach((s, k) => { for (let q = s.ids[0]; q <= s.ids[1]; q++) of.set(q, k) })
v.forEach((r, f) => r.touch.forEach(i => { const k = of.get(i); if (k !== undefined && !first.has(k)) first.set(k, f) }))
const exact = score.hits.filter((h, k) => first.get(k) === h.f).length, crash = v.findIndex(r => !r.ok), n = q => j.lines.filter(l => l.type === q).length
fs.writeFileSync('build/ride.json', JSON.stringify({ frames: v.map(r => r.pts), hits: score.hits.map((h, k) => { const p = v[h.f].pts; return { f: h.f, air: h.f > 0 && !v[h.f - 1].touch.length, x: (p.PEG[0] + p.NOSE[0]) / 2, y: (p.PEG[1] + p.NOSE[1]) / 2 } }), title, end }))
console.log(`${exact}/${score.hits.length} notes hit on their exact physics frame; ${crash < 0 ? 'never crashes' : 'CRASH at ' + crash}; ${n(0)} plain, ${n(1)} acceleration and ${n(2)} scenery lines`)
if (exact !== score.hits.length || crash >= 0) process.exit(1)
