"""Prepares the short films in art-raw/ (intro.mp4, stolen.mp4, returned.mp4) for the web.

    python tools/video.py

Portrait 720 x 1280, at most 10.5 seconds, playable everywhere, and small. Only the files that exist are listed
in public/video/list.json; the game skips the others.
"""
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / 'art-raw', ROOT / 'public' / 'video'
OUT.mkdir(parents=True, exist_ok=True)
names = []
for name in ('intro', 'stolen', 'returned'):
    src = next((p for p in (RAW / f'{name}{e}' for e in ('.mp4', '.mov', '.webm')) if p.exists()), None)
    if not src:
        continue
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(src), '-t', '10.5', '-vf', 'scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=24',
                    '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-maxrate', '1600k', '-bufsize', '3200k', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-ac', '2',
                    '-movflags', '+faststart', str(OUT / f'{name}.mp4')], check=True)
    names.append(name)
    print(f'{name}: {(OUT / f"{name}.mp4").stat().st_size / 1e6:.2f} MB')
(OUT / 'list.json').write_text(json.dumps(names) + '\n', newline='\n')
print('films:', ', '.join(names) or 'none yet')
