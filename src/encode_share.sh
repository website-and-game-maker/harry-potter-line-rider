#!/bin/bash
# Two-pass encode of the master down to a size GitHub accepts (<100 MB): src/encode_share.sh <master> <out> [video kbps]
set -e
IN=$1; OUT=$2; BR=${3:-5700}; LOG=build/x264pass
V="-c:v libx264 -preset slow -profile:v high -pix_fmt yuv420p -b:v ${BR}k -maxrate 14M -bufsize 24M -g 120 -r 60 -fps_mode cfr"
C="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv"
ffmpeg -y -loglevel error -i "$IN" $V $C -pass 1 -passlogfile $LOG -an -f null /dev/null
ffmpeg -y -loglevel error -i "$IN" -i build/music.wav -map 0:v -map 1:a -map_metadata 0 $V $C -pass 2 -passlogfile $LOG -c:a aac -b:a 256k -shortest -movflags +faststart "$OUT"
ls -la "$OUT"
