#!/bin/sh
# usage: src/build_video.sh <out.mp4> <scale> <subframes> <crf> <preset>   (renders 16 chunks, 4 at a time, then muxes)
set -e
OUT=$1; S=$2; SUB=$3; CRF=$4; PRE=$5; N=7440; C=16; D=build/seg-$S-$SUB; rm -rf "$D"; mkdir -p "$D"
seq 0 $((C-1)) | xargs -P 4 -I{} sh -c 'a=$(({}*'$N'/'$C')); b=$((({}+1)*'$N'/'$C')); node src/render.js video '$D'/$(printf %02d {}).mp4 $a $b '$S' '$SUB' '$CRF' '$PRE
for i in $(seq -w 0 $((C-1))); do echo "file '$i.mp4'"; done > "$D/list.txt"
ffmpeg -y -loglevel error -f concat -safe 0 -i "$D/list.txt" -i build/music.wav -c:v copy -c:a aac -b:a 256k -t 124 -movflags +faststart \
  -metadata title="Hedwig's Theme - a Line Rider journey" -metadata comment="Inspired by the Line Rider videos of DoodleChaos. Line Rider created by Bostjan Cadez (fsk)." "$OUT"
