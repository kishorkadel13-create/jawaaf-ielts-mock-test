#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command -v ffmpeg >/dev/null || { echo 'Install FFmpeg first.' >&2; exit 1; }
source_file="frontend/public/videos/instructor/ielts-writing.mp4"
output="local-media/good-answers/ielts-writing-optimized.mp4"
mkdir -p "$(dirname "$output")"
ffmpeg -hide_banner -n -i "$source_file" -c:v libx264 -preset fast -b:v 3500k \
  -maxrate 4200k -bufsize 7000k -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "$output"
echo "Created $output. Review playback before uploading."
