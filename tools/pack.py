"""Zips dist/ for itch.io: index.html at the top level, forward slashes, nothing unused."""
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST, OUT = ROOT / 'dist', ROOT / 'release' / 'happy-new-heist.zip'

OUT.parent.mkdir(exist_ok=True)
files = [p for p in sorted(DIST.rglob('*')) if p.is_file()]
assert (DIST / 'index.html').exists(), 'run the build first'
with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for p in files:
        z.write(p, p.relative_to(DIST).as_posix())
print(f'{OUT.relative_to(ROOT)}  {len(files)} files, {OUT.stat().st_size / 1e6:.2f} MB')
