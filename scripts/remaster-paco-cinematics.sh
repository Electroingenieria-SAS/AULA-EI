#!/usr/bin/env bash
# Original masters from Canva, not the compressed embedded previews.
# Usage: scripts/remaster-paco-cinematics.sh opening.mp4 season.mp4 finale.mp4
set -euo pipefail
if [[ $# -ne 3 ]]; then echo "Usage: $0 opening.mp4 season.mp4 finale.mp4" >&2; exit 2; fi
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/public/events/paco/assets/films"
mkdir -p "$OUT"
for file in "$@"; do ffprobe -v error -select_streams v:0 -show_entries stream=width,height,duration -of csv=p=0 "$file"; done
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
# Reverse visuals only. The original instrumental audio plays forwards.
ffmpeg -nostdin -hide_banner -loglevel error -y -i "$2" -map 0:v:0 -map '0:a?' -vf 'reverse,setpts=PTS-STARTPTS' -c:v libx264 -preset fast -crf 14 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "$tmp/season-normal.mp4"
names=(opening-anime season-winter finale-anime season-normal)
inputs=("$1" "$2" "$3" "$tmp/season-normal.mp4")
for i in "${!names[@]}"; do
 for spec in '1920:1080:4.2:' '3840:2160:5.1:-4k'; do
  IFS=: read -r w h level suffix <<< "$spec"
  target="$OUT/${names[$i]}${suffix}.mp4"
  ffmpeg -nostdin -hide_banner -loglevel error -y -i "${inputs[$i]}" -map 0:v:0 -map '0:a?' \
    -vf "scale=$w:$h:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos,pad=$w:$h:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1" \
    -c:v libx264 -profile:v high -level:v "$level" -preset medium -crf 18 -pix_fmt yuv420p \
    -c:a aac -b:a 192k -movflags +faststart "$tmp/render.mp4"
  test "$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$tmp/render.mp4")" = "$w,$h"
  mv "$tmp/render.mp4" "$target"
  printf '%s\n' "$target"
 done
done
