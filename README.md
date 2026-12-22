# Hedwig's Theme: a Line Rider track

A plain Line Rider track synced to the main Harry Potter theme. The finished video is
[`hedwigs-theme-line-rider.mp4`](hedwigs-theme-line-rider.mp4) (1080p, 60 fps).

Nothing but Line Rider: a white page, black lines and the rider. Even the title and credits are drawn with Line Rider lines.

- **It is the track file.** `hedwigs-theme.track.json` (linerider.com's format) holds every line, and the film is rendered only from it.
- **Real physics.** The ride runs in [lr-core](https://github.com/conundrumer/lr-core), the open-source Line Rider engine. Nothing about the ride is animated by hand.
- **Exact sync.** The engine runs at 40 fps, so the music uses tempos where every note is a whole number of physics frames. All 247 tracked notes start a new line on their exact frame. In the film the music sits 25 ms (one frame) later, so the sled's thump, not its first touch, lands on the sound.
- **Only the basic lines:** normal, acceleration (extra push inside loops) and scenery (the lettering).

## How it works

| Step | File | What it does |
|---|---|---|
| 1 | `src/score.py` | Arrangement, written in physics frames; lists the notes the sled must hit |
| 2 | `src/mix.py` | Renders the instruments with FluidSynth, adds a concert hall, masters to -14.5 LUFS |
| 3 | `src/track.js`, `src/sim.js` | Beam search: at each note, lays a line the sled first touches on that frame; loops and spirals are cut into one piece per note |
| 4 | `src/letters.py` | Title and credits as pen strokes |
| 5 | `src/export.js` | Writes the track file, replays it in lr-core, fails unless every note is exact |
| 6 | `src/timeline.js`, `src/rider.js`, `src/render.js` | Camera, rider, drawing |
| 7 | `src/build_video.sh` | Renders 60 fps and adds the music |
| 8 | `src/check_audio.py`, `src/check_motion.js`, `src/judge_video.py` | Measure note onsets, camera jerk, and sync in the finished file |

## Rebuild

Needs Node 22, Python 3, ffmpeg, FluidSynth and the MuseScore General soundfont
(`apt install ffmpeg fluidsynth musescore-general-soundfont`; the mix expects `MuseScore_General_Full.sf3`, or set `SOUNDFONT`).

```bash
npm install && pip install -r requirements.txt
```

```bash
npm run score && npm run music && npm run track && npm run video
```

Measure the result:

```bash
npm run judge
```

## Credits

- Based on the ideas of **DoodleChaos** and their music-synced Line Rider videos.
- **Line Rider** was created by **Boštjan Čadež (fšk)**. Physics engine `lr-core` (MIT) by David Lu, of linerider.com.
- "Hedwig's Theme" composed by **John Williams**. This is a new arrangement, not the film recording.
- The rider is redrawn for this film in the style of the original.
- Lettering: Hershey fonts, via `Hershey-Fonts` (MIT). Sounds: MuseScore General soundfont (MIT).

This is a non-commercial fan tribute, not affiliated with Warner Bros. or Line Rider. The composition is still under copyright, so public uploads may be claimed or need a licence.
