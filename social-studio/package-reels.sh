#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
source_dir=${1:-"$HOME/Downloads"}
out="$here/exports"
mkdir -p "$out/covers" "$out/reports"
for name in 01-pitchfork 02-untitled-sans 03-enlargements 04-off-screen-red-film 05-off-screen-paper 06-hohhot; do
  suffix=""
  if [ -f "$source_dir/$name-v2-reel.h264" ]; then suffix="-v2"; fi
  [ -f "$source_dir/$name$suffix-reel.h264" ] || { printf '%s\n' "Missing H.264: $name" >&2; exit 1; }
  ffmpeg -hide_banner -loglevel error -y -r 30 -i "$source_dir/$name$suffix-reel.h264" -c:v copy -movflags +faststart -video_track_timescale 30000 "$out/$name-reel-1080x1920.mp4"
  cp "$source_dir/$name$suffix-cover.png" "$out/covers/$name-cover.png"
  cp "$source_dir/$name$suffix-report.json" "$out/reports/$name-report.json"
done
python3 - "$out" <<'PY'
import json,subprocess,sys
from pathlib import Path
out=Path(sys.argv[1])
for f in sorted(out.glob('*-reel-1080x1920.mp4')):
    name=f.name.removesuffix('-reel-1080x1920.mp4')
    report=json.loads((out/'reports'/f'{name}-report.json').read_text())
    data=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(f)]))
    s=data['streams'][0]
    assert (s['width'],s['height'],s['avg_frame_rate'],s['codec_name'],s['pix_fmt'])==(1080,1920,'30/1','h264','yuv420p'),name
    assert int(s['nb_frames'])==report['frames'],name
    assert abs(float(data['format']['duration'])-report['seconds'])<.04,name
    assert len(report['turns'])==report['final']['spread'] and not report['final']['turning'],name
    print(f"{name}: {report['seconds']:.1f}s / {len(report['turns'])} turns")
PY
