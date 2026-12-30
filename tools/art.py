"""Turns the raw images in art-raw/ into game sprites.

    python tools/art.py install            every image that is there
    python tools/art.py install raccoon    only this one
    python tools/art.py status             what is still missing

Sheets are drawn on a flat purple backdrop. Image generators never keep the grid exactly, so the sheet is
not chopped into equal cells: every connected shape is found first and handed to the cell it belongs to.
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
from remove_bg import cut  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / 'art-raw', ROOT / 'public' / 'assets'
GUARD = ['run_r0', 'run_r1', 'run_d0', 'run_d1', 'run_u0', 'run_u1', 'alert', 'party']


def props(world): return dict(grid=(4, 2), cells=[f'{world}.{i}' for i in range(8)], px=300)


# px: longest side of one finished sprite. body=True keeps one common scale for all poses of a character.
PLAN = {
    'raccoon': dict(grid=(4, 2), cells=['raccoon.' + c for c in GUARD[:6] + ['panic', 'cheer']], px=260, body=True, hip=0.82, rim=6),
    'bulldog': dict(grid=(4, 2), cells=['bulldog.' + c for c in GUARD], px=280, body=True, hip=0.8),
    'treasures': dict(grid=(4, 3), cells=[f'loot.{y}' for y in range(2015, 2027)], px=380),
    'devices': dict(grid=(4, 3), cells=['dev.' + c for c in 'coin gift key manhole door_shut door_open laser plate clock box lever lantern'.split()], px=220),
    'props-bakery': props('bakery'),
    'floor-bakery': dict(floor='floor.bakery'),
    'logo': dict(one='logo', px=1100),
    'title-bg': dict(full='title-bg', px=1700),
    'hero': dict(one='hero', px=950),
    'owl': dict(grid=(2, 2), cells=['owl.front', 'owl.right', 'owl.back', 'owl.alert'], px=260, body=True),
    'props-museum': props('museum'),
    'floor-museum': dict(floor='floor.museum'),
    'goose': dict(grid=(4, 2), cells=['goose.' + c for c in GUARD], px=280, body=True, hip=0.82),
    'props-tower': props('tower'),
    'floor-tower': dict(floor='floor.tower'),
    'newspaper': dict(one='newspaper', px=1000),
    'ui-icons': dict(grid=(4, 3), cells=['ui.' + c for c in 'play rewind wait home sound mute star star_empty lock next watch hand'.split()], px=170),
    'ending': dict(full='ending', px=1700),
    # the second half: December goes on
    'ferret': dict(grid=(4, 2), cells=['ferret.' + c for c in GUARD[:6] + ['panic', 'cheer']], px=230, body=True, hip=0.84, rim=6),
    'nutcracker': dict(grid=(4, 2), cells=['nutcracker.' + c for c in GUARD], px=290, body=True,
                       swing={0: ([(.54, .772), (.72, .748), (.8, .742), (1, .742), (1, .96), (.68, .96)], (.62, .72), 40), 4: ([(0, .74), (.2, .738), (.28, .752), (.42, .778), (.45, .8), (.45, .93), (0, .95)], (.4, .75), -55)}),
    'raccoon-bare': dict(grid=(4, 2), cells=['bare.' + c for c in GUARD[:6] + ['panic', 'cheer']], px=260, body=True, hip=0.82, rim=6, u=250.9),
    'treasures-2': dict(grid=(4, 3), cells=[f'loot.d{d}' for d in range(32, 44)], px=380),
    'devices-2': dict(grid=(4, 3), cells=['dev.' + c for c in 'cap tube vent lever_up lever_down keyring stand medal_fast medal_live trophy calendar flame'.split()], px=220),
    'hats': dict(grid=(4, 3), cells=[f'hat.{i}' for i in range(12)], px=200),
    'props-police': props('police'),
    'floor-police': dict(floor='floor.police'),
    'props-factory': props('factory'),
    'floor-factory': dict(floor='floor.factory'),
    'props-bank': props('bank'),
    'floor-bank': dict(floor='floor.bank'),
    'ending-2': dict(full='ending-2', px=1700),
    'calendar-bg': dict(full='calendar-bg', px=1500),
    # the rest of the world: ice, carnival, rooftops and the tour of 24 midnights
    'world-map': dict(full='world-map', px=1600),
    'souvenirs-1': dict(grid=(4, 3), cells=[f'sou.{i}' for i in range(12)], px=260),
    'souvenirs-2': dict(grid=(4, 3), cells=[f'sou.{i}' for i in range(12, 24)], px=260),
    'dancers': dict(grid=(4, 2), cells=[f'dance.{c}_{r}' for r in range(2) for c in range(4)], px=230, body=True),
    'devices-3': dict(grid=(4, 3), cells='perk.smoke dev.parasol loot.last perk.life perk.speed perk.soft perk.long perk.tape perk.shades perk.key perk.clover perk.ball'.split(), px=320),
    'firework': dict(one='perk.late', px=256),
    'treasures-3': dict(grid=(4, 3), cells=[f'loot.{w}{i}' for w in 'irl' for i in range(1, 5)], px=380),
    'props-ice': props('ice'),
    'floor-ice': dict(floor='floor.ice', calm=0.72),
    'props-carnival': props('carnival'),
    'floor-carnival': dict(floor='floor.carnival', calm=0.42),
    'props-roof': props('roof'),
    'floor-roof': dict(floor='floor.roof'),
    'ending-3': dict(full='ending-3', px=1700),
}


def find(name):
    for ext in ('png', 'jpg', 'jpeg', 'webp'):
        p = RAW / f'{name}.{ext}'
        if p.exists():
            return p
    return None


def split(sheet, cols, rows):
    """RGBA sheet -> one RGBA image per cell (or None), plus warnings."""
    a = np.asarray(sheet)[..., 3]
    h, w = a.shape
    # label on a half-size mask with a small dilation so that pompoms and paws stay with their owner
    small = np.asarray(Image.fromarray((a > 60).astype(np.uint8) * 255).resize((w // 2, h // 2), Image.BOX)) > 90
    lab, n = ndimage.label(ndimage.binary_dilation(small, iterations=2), np.ones((3, 3)))
    if not n:
        return [None] * (cols * rows), ['nothing left after removing the backdrop']
    idx = np.arange(1, n + 1)
    area = ndimage.sum(small, lab, idx)
    mid = np.array(ndimage.center_of_mass(small + 1e-9, lab, idx)) * 2
    boxes = ndimage.find_objects(lab)
    cell_w, cell_h = w / cols, h / rows
    grid = np.array([[(r + 0.5) * cell_h, (c + 0.5) * cell_w] for r in range(rows) for c in range(cols)])
    big = area > max(area.max() * 0.06, 60)
    warn, owner = [], np.zeros(n, int) - 1
    for _ in range(4):  # let the grid drift towards where the drawings really are
        for i in np.nonzero(big)[0]:
            owner[i] = np.argmin((((mid[i] - grid) / (cell_h, cell_w)) ** 2).sum(1))
        for k in range(len(grid)):
            mine = np.nonzero(big & (owner == k))[0]
            if len(mine):
                grid[k] = 0.5 * grid[k] + 0.5 * np.average(mid[mine], axis=0, weights=area[mine])
    for i in np.nonzero(big)[0]:
        bw = (boxes[i][1].stop - boxes[i][1].start) * 2
        bh = (boxes[i][0].stop - boxes[i][0].start) * 2
        if bw > cell_w * 1.45 or bh > cell_h * 1.45:
            warn.append(f'two drawings touch near cell {owner[i] + 1}')
    # small bits go to the nearest big drawing, but only when they are close to it
    for i in np.nonzero(~big)[0]:
        y, x = mid[i]
        best, dist = -1, 1e9
        for j in np.nonzero(big)[0]:
            b = boxes[j]
            d = np.hypot(max(b[0].start * 2 - y, 0, y - b[0].stop * 2), max(b[1].start * 2 - x, 0, x - b[1].stop * 2))
            if d < dist:
                best, dist = j, d
        if dist < min(cell_w, cell_h) * 0.12:
            owner[i] = owner[best]
    full = np.asarray(Image.fromarray(lab.astype(np.int32)).resize((w, h), Image.NEAREST))
    look = np.concatenate([[-1], owner])
    who = look[full]
    rgba = np.asarray(sheet)
    out = []
    for k in range(cols * rows):
        m = who == k
        if m.sum() < 80:
            out.append(None)
            warn.append(f'cell {k + 1} is empty')
            continue
        cell = rgba.copy()
        cell[..., 3] = np.where(m, a, 0)
        ys, xs = np.nonzero(cell[..., 3] > 20)
        out.append(Image.fromarray(cell[max(0, ys.min() - 2):ys.max() + 3, max(0, xs.min() - 2):xs.max() + 3], 'RGBA'))
    return out, warn


def passing(img, hip):
    """Second step of a walk made from the first: below the hip the two legs swing together under the body."""
    a = np.asarray(img).astype(np.float32)
    a[..., :3] *= a[..., 3:] / 255
    h, w = a.shape[:2]
    y0, xs = int(h * hip), np.arange(w)
    foot = a[int(h * (hip + 1) / 2):, :, 3].sum(0)
    mid = int((foot * xs).sum() / foot.sum())
    left, right = ((foot * xs)[side].sum() / foot[side].sum() for side in (slice(0, mid), slice(mid, w)))
    out = a.copy()
    for y in range(y0, h):
        t = (y - y0) / (h - y0)
        d = (right - left) * 0.34 * min(1, t * 1.5) ** 1.4
        back, front = a[y].copy(), a[y].copy()
        back[mid:], front[:mid] = 0, 0
        move = lambda row, by: np.stack([np.interp(xs - by, xs, row[:, c], left=0, right=0) for c in range(4)], 1)
        back, front = move(back, d), move(front, -d)
        out[y] = front + back * (1 - front[:, 3:] / 255)
    out[..., :3] /= np.maximum(out[..., 3:], 1) / 255
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')


def swing(img, shape, pivot, deg):
    """A tin soldier's second step: the raised leg (shape) turns about the hip, behind the coat."""
    w, h = img.size
    m = Image.new('L', img.size)
    ImageDraw.Draw(m).polygon([(x * w, y * h) for x, y in shape], fill=255)
    none = Image.new('RGBA', img.size)
    leg = Image.composite(img, none, m).rotate(-deg, Image.BICUBIC, center=(pivot[0] * w, pivot[1] * h))
    return Image.alpha_composite(leg, Image.composite(none, img, m))


def rimmed(img, r):
    """A cream sticker edge, so that a grey raccoon is easy to spot in a dark room."""
    big = Image.new('RGBA', (img.width + 2 * r, img.height + 2 * r))
    big.paste(img, (r, r))
    a = np.asarray(big)[..., 3].astype(np.float32) / 255
    edge = np.clip(r + 0.5 - ndimage.distance_transform_edt(a < 0.5), 0, 1)
    under = Image.fromarray(np.dstack([np.full(a.shape, c, np.uint8) for c in (255, 240, 205)] + [(edge * 255).astype(np.uint8)]), 'RGBA')
    return Image.alpha_composite(under, big)


def store(img, name, manifest, **extra):
    file = name.replace('.', '-') + '.webp'
    img.save(OUT / file, quality=88, method=4)  # method 6 is 100 times slower with alpha and saves 2 %
    al = np.asarray(img)[..., 3].astype(float) if img.mode == 'RGBA' else None
    rec = dict(file=file, w=img.width, h=img.height, **extra)
    if al is not None:
        rec['ax'] = round(float((al.sum(0) * np.arange(img.width)).sum() / al.sum() / img.width), 3)
    manifest[name] = rec


def seam(img):
    """How visible the joint is when the texture repeats, against ordinary neighbouring pixels."""
    a = np.asarray(img.convert('RGB'), float)
    edge = np.abs(a[:, 0] - a[:, -1]).mean() + np.abs(a[0] - a[-1]).mean()
    inside = np.abs(np.diff(a, axis=1)).mean() + np.abs(np.diff(a, axis=0)).mean()
    return edge / (inside + 1)


def install(name):
    manifest = {}
    src, p = find(name), PLAN[name]
    img = Image.open(src)
    notes = []
    if 'full' in p:
        img = img.convert('RGB')
        img.thumbnail((p['px'], p['px']), Image.LANCZOS)
        store(img, p['full'], manifest)
    elif 'floor' in p:
        img = img.convert('RGB').resize((768, 768), Image.LANCZOS)
        if 'calm' in p:  # a loud pattern would hide the coins and the guards
            a = np.asarray(img, float)
            img = Image.fromarray((a.mean((0, 1)) * 0.94 * (1 - p['calm']) + a * p['calm']).clip(0, 255).astype(np.uint8))
        q = seam(img)
        if q > 3:
            notes.append(f'the edges do not repeat cleanly (seam {q:.1f})')
        store(img, p['floor'], manifest)
    elif 'one' in p:
        out, _ = cut(img, max_px=p['px'])
        store(out, p['one'], manifest)
    else:
        sheet, key = cut(img, no_trim=True, max_px=0)
        if np.linalg.norm(key - np.array([128, 0, 255])) > 120:
            notes.append(f'the backdrop is not purple: {key.astype(int).tolist()}')
        cells, warn = split(sheet, *p['grid'])
        notes += warn
        got = [c for c in cells if c]
        if p.get('hip') and cells[0]:
            cells[1] = passing(cells[0], p['hip'])  # the generator drew the same step twice
        for k, how in p.get('swing', {}).items():
            cells[k + 1] = swing(cells[k], *how)
        scale = min(1, p['px'] / max(max(c.size) for c in got)) if p.get('body') and got else None
        body = float(np.median([c.height for c in cells[:6] if c])) * scale if scale else None
        for cell, label in zip(cells, p['cells']):
            if cell is None:
                continue
            k = scale or min(1, p['px'] / max(cell.size))
            cell = cell.resize((max(1, round(cell.width * k)), max(1, round(cell.height * k))), Image.LANCZOS)
            if p.get('rim'):
                cell = rimmed(cell, p['rim'])
            store(cell, label, manifest, **({'u': p.get('u') or round(body, 1)} if body else {}))
    return f"{'!!' if notes else 'ok'} {name:<14} {'; '.join(notes)}", manifest


def contact(manifest):
    names = [n for n in manifest if not n.startswith(('title', 'ending', 'floor'))]
    if not names:
        return
    cols, s = 10, 130
    out = Image.new('RGB', (cols * s, -(-len(names) // cols) * (s + 16)), (58, 74, 104))
    d = ImageDraw.Draw(out)
    for i, n in enumerate(names):
        im = Image.open(OUT / manifest[n]['file']).convert('RGBA')
        im.thumbnail((s - 8, s - 8))
        x, y = (i % cols) * s, (i // cols) * (s + 16)
        out.paste(im, (x + (s - im.width) // 2, y + (s - im.height) // 2), im)
        d.text((x + 4, y + s), n, fill=(255, 255, 255))
    out.save(RAW / '_contact.png')


if __name__ == '__main__':
    cmd, *only = sys.argv[1:] or ['status']
    if cmd == 'status':
        for n in PLAN:
            print('ok ' if find(n) else ' . ', n)
    else:
        OUT.mkdir(parents=True, exist_ok=True)
        mf = OUT / 'manifest.json'
        manifest = json.loads(mf.read_text()) if mf.exists() else {}
        with ProcessPoolExecutor(4) as pool:
            for line, part in pool.map(install, [n for n in only or PLAN if find(n)]):
                print(line, flush=True)
                manifest.update(part)
        mf.write_text(json.dumps(manifest, indent=1) + '\n', encoding='utf-8', newline='\n')
        contact(manifest)
        print(len(manifest), 'sprites')
