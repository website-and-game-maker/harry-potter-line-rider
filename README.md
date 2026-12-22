# Hedwig's Theme: a Line Rider journey

A two-minute Line Rider film synced to the main Harry Potter theme. The finished video is
[`hedwigs-theme-line-rider.mp4`](hedwigs-theme-line-rider.mp4) (1080p, 60 fps).

- **Real physics.** The ride is simulated in [lr-core](https://github.com/conundrumer/lr-core), the open-source Line Rider engine. From the first note to the final ramp, nothing about the rider is animated by hand. The two exceptions are Hedwig carrying him in before the first note and away after the last.
- **Exact sync.** The engine runs at 40 fps, so the music uses tempos where every note is a whole number of physics frames. All 247 tracked notes are hit on their exact frame.
- **Playable.** `hedwigs-theme.track.json` is written in linerider.com's track format. Scenery exists only in the film.

## How it works

| Step | File | What it does |
|---|---|---|
| 1 | `src/score.py` | Arrangement, written in physics frames; lists the notes the sled must hit |
| 2 | `src/mix.py` | Renders the instruments with FluidSynth, adds a concert hall, masters to -14.5 LUFS |
| 3 | `src/track.js` | Beam search: at each note, lays a stroke the sled first touches on that frame |
| 4 | `src/export.js` | Exports the track, replays it in lr-core, fails unless every note is exact |
| 5 | `src/scene.js`, `src/art.js`, `src/rider.js`, `src/timeline.js` | Artwork, camera, rider |
| 6 | `src/build_video.sh` | Renders 60 fps with 4 sub-frames of motion blur each, then muxes |
| 7 | `src/encode_share.sh` | Two-pass encode of the master to under 100 MB, GitHub's file limit |
| 8 | `src/check_audio.py`, `src/check_motion.js`, `src/judge_video.py` | Measure note onsets, camera jerk, and sync in the finished file |

## Rebuild

Needs Node 22, Python 3, ffmpeg, FluidSynth and the MuseScore General soundfont
(`apt install ffmpeg fluidsynth musescore-general-soundfont`; the mix expects `MuseScore_General_Full.sf3`, or set `SOUNDFONT`).

```bash
npm install && pip install -r requirements.txt
```

```bash
npm run score && npm run music && npm run track && npm run video && npm run share
```

Measure the result:

```bash
npm run judge
```

## Credits

- Based on the ideas of **DoodleChaos** and their music-synced Line Rider videos.
- **Line Rider** was created by **Boštjan Čadež (fšk)**. Physics engine `lr-core` (MIT) by David Lu, of linerider.com.
- "Hedwig's Theme" composed by **John Williams**. This is a new arrangement, not the film recording.
- Fonts: Cinzel Decorative and IM Fell English (SIL OFL). Sounds: MuseScore General soundfont (MIT).

This is a non-commercial fan tribute, not affiliated with Warner Bros. or Line Rider. The composition is still under copyright, so public uploads may be claimed or need a licence.
