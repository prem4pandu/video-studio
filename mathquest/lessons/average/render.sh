#!/bin/sh
# Build → readcheck (page) → render → loudness-normalise → cut the app segments.
# The end scene opens on a still of the log's last frame: re-snapshot it whenever log changes.
set -e
cd "$(dirname "$0")"
HF="npx --yes hyperframes@0.10.28"
node build.mjs
SNAP=$(mktemp -d); $HF snapshot --at 76.37 --no-end --output "$SNAP" >/dev/null 2>&1; cp "$SNAP"/frame-00-*.png assets/img/log-final.png
node ../../qa/readcheck.mjs page
OUT=../../out; mkdir -p "$OUT/average-segments"
$HF render -o "$OUT/average-raw.mp4"
ffmpeg -v error -y -i "$OUT/average-raw.mp4" -c:v copy -af loudnorm=I=-15:TP=-1.5:LRA=11 -c:a aac -b:a 192k -ar 48000 "$OUT/average-fair-share.mp4"
rm "$OUT/average-raw.mp4"
node ../../qa/readcheck.mjs video "$OUT/average-fair-share.mp4"
node -e '
const s=require("./segments.json"),{execFileSync:x}=require("child_process");
s.segments.forEach((g,i)=>{const o=`../../out/average-segments/${i+1}-${g.id}.mp4`;
x("ffmpeg",["-v","error","-y","-ss",String(g.start),"-to",String(g.end),"-i","../../out/average-fair-share.mp4","-c:v","libx264","-crf","20","-c:a","aac","-b:a","160k","-af",`afade=t=out:st=${(g.end-g.start-0.25).toFixed(2)}:d=0.25`,o]);console.log(o);});'
cp segments.json "$OUT/average-segments/"
