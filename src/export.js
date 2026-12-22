// Writes the track in linerider.com's format, then re-reads that file and replays it in lr-core to prove it.
const fs = require('fs'), P = require('./sim.js'), t = JSON.parse(fs.readFileSync('build/track.json')), OUT = 'hedwigs-theme.track.json'
fs.writeFileSync(OUT, JSON.stringify({ label: "Hedwig's Theme", creator: 'harry-potter-line-rider', description: 'Inspired by the Line Rider videos of DoodleChaos', duration: t.frames.length, version: '6.2', audio: null, startPosition: { x: 0, y: 0 }, riders: [{ startPosition: { x: 0, y: 0 }, startVelocity: { x: .4, y: 0 }, remountable: 0 }], layers: [{ id: 0, name: 'Track', visible: true }], lines: t.lines.map(l => ({ ...l, layer: 0 })) }))
const j = JSON.parse(fs.readFileSync(OUT)), score = JSON.parse(fs.readFileSync('build/score.json')), n = 4818 - t.start
const v = P.verify(j.lines, { position: j.riders[0].startPosition, velocity: j.riders[0].startVelocity }, n), first = new Map()
v.forEach((r, f) => r.touch.forEach(id => { const k = t.strokes.findIndex(s => id >= s.ids[0] && id <= s.ids[1]); if (!first.has(k)) first.set(k, f + t.start) }))
const exact = score.hits.filter((h, k) => first.get(k) === h.f).length, crash = v.findIndex(r => !r.ok)
console.log(`${exact}/${score.hits.length} notes hit on their exact physics frame; ${crash < 0 ? 'never crashes' : 'CRASH at ' + crash}; ${j.lines.length} lines`)
if (exact !== score.hits.length || crash >= 0) process.exit(1)
