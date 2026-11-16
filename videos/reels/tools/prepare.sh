#!/bin/sh
# Turns the captures (tools/capture.mjs) and the launch film's sound into the reels' assets.
# Usage, from videos/reels: sh tools/prepare.sh
set -e
L=../launch/assets
S=assets/shots
for n in map list company role after-apply after-later saved visa-map visa-list visa-company plans cluster search; do
  magick "$S/$n.png" -quality 93 "assets/$n.jpg"
done
# A drag becomes a clip: 0.9 s at rest, the recorded frames at 30 fps, then a hold on the last one.
enc() {
  ffmpeg -v error -y -framerate 30 -i "$S/$1/f%03d.jpg" \
    -vf "tpad=start_mode=clone:start_duration=0.9:stop_mode=clone:stop_duration=$2,format=yuv420p" \
    -c:v libx264 -preset medium -crf 14 -g 15 -r 30 -movflags +faststart "assets/$1.mp4"
}
enc pull 2.2
enc swipe-right 1.3
enc swipe-left 1.3
cp "$L/dive.mp4" "$L/google-sans-flex-latin.woff2" "$L/ezjobs-mark.svg" assets/
mkdir -p assets/sfx
cp "$L"/sfx/*.mp3 assets/sfx/
# The launch music from a bar line, so its final hit (31.667 s) lands on each reel's mark.
cut() { ffmpeg -v error -y -ss "$2" -t "$3" -i "$L/music-120.mp3" -af "afade=t=in:d=0.06" -q:a 2 "assets/$1.mp3"; }
cut music-a 17.24 17.78
cut music-b 20.69 14.34
cut music-c 18.97 16.06
