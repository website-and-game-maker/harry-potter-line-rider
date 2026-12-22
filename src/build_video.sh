#!/bin/sh
# usage: src/build_video.sh <out.mp4> [scale] [crf] [preset]   (renders 16 chunks, 4 at a time, then muxes)
set -e
OUT=$1; S=${2:-1}; CRF=${3:-14}; PRE=${4:-medium}; N=7560; C=16; D=build/seg-$S; rm -rf "$D"; mkdir -p "$D"
seq 0 $((C-1)) | xargs -P 4 -I{} sh -c 'a=$(({}*'$N'/'$C')); b=$((({}+1)*'$N'/'$C')); node src/render.js video '$D'/$(printf %02d {}).mp4 $a $b '$S' '$CRF' '$PRE
for i in $(seq -w 0 $((C-1))); do echo "file '$i.mp4'"; done > "$D/list.txt"
# first contact is exactly on the note, but the sled's biggest jolt is one physics frame later: 25 ms puts that jolt on the sound
ffmpeg -y -loglevel error -f concat -safe 0 -i "$D/list.txt" -i build/music.wav -af adelay=25:all=1,apad -c:v copy -c:a aac -b:a 256k -t 126 -movflags +faststart \
  -metadata title="Hedwig's Theme - a Line Rider track" -metadata comment="Inspired by the Line Rider videos of DoodleChaos. Line Rider created by Bostjan Cadez (fsk)." "$OUT"
