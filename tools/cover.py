"""The 630x500 picture for the store page, put together from the game's own art (saved at double size)."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ART, OUT = ROOT / 'public' / 'assets', ROOT / 'release' / 'itch'
W, H = 1260, 1000


def art(name, height):
    im = Image.open(ART / f'{name}.webp').convert('RGBA')
    return im.resize((round(im.width * height / im.height), height), Image.LANCZOS)


sky = Image.open(ART / 'title-bg.webp').convert('RGB')
k = W / sky.width
sky = sky.resize((W, round(sky.height * k)), Image.LANCZOS)
page = sky.crop((0, 760, W, 760 + H)).convert('RGBA')
shade = Image.new('L', (1, H))
shade.putdata([round(120 * max(0, 1 - y / 520)) for y in range(H)])
page.paste((8, 14, 46), (0, 0), shade.resize((W, H)))


def put(im, x, y, glow=None):
    if glow:
        pad = 70
        halo = Image.new('L', (im.width + 2 * pad, im.height + 2 * pad))
        halo.paste(im.getchannel('A'), (pad, pad))
        halo = halo.filter(ImageFilter.GaussianBlur(26)).point(lambda v: round(v * 0.75))
        page.paste(glow, (x - pad, y - pad), halo)
    page.alpha_composite(im, (x, y))


hero = art('hero', 760)
put(hero, W - hero.width - 30, H - 730, (255, 196, 92))
logo = art('logo', 560)
put(logo, 34, 34, (6, 10, 36))
OUT.mkdir(parents=True, exist_ok=True)
page.convert('RGB').save(OUT / 'cover-large.png')
page.convert('RGB').resize((630, 500), Image.LANCZOS).save(OUT / 'cover-630x500.png')
