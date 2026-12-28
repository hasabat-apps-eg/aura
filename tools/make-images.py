from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
from scipy import ndimage
import os

src = Image.open('/downloads/image-441d9c77.jpg').convert('RGB')
W, H = src.size
TEAL = (14, 107, 124)
NAVY = (6, 39, 48)


def trim(img, pad=4):
    a = np.asarray(img).astype(int)
    nw = (a.sum(axis=2) < 700)
    rows = np.where(nw.any(axis=1))[0]
    cols = np.where(nw.any(axis=0))[0]
    return img.crop((max(0, cols.min() - pad), max(0, rows.min() - pad),
                     min(img.width, cols.max() + 1 + pad), min(img.height, rows.max() + 1 + pad)))


logo_full = trim(src.crop((0, 0, W, 672)), pad=4)
print('logo', logo_full.size)
lw = 640
logo_small = logo_full.resize((lw, round(logo_full.height * lw / logo_full.width)), Image.LANCZOS)
logo_small.save('/workspace/aura/assets/img/logo.webp', quality=90, method=6)
logo_small.save('/workspace/aura/assets/img/logo.png', optimize=True)
print('logo sizes', os.path.getsize('/workspace/aura/assets/img/logo.webp'), os.path.getsize('/workspace/aura/assets/img/logo.png'))

glyph = src.crop((110, 285, 415, 672))
ga = np.asarray(glyph.convert('RGB')).astype(int)
mask = ndimage.binary_fill_holes(ga.sum(axis=2) < 700)
rows = np.where(mask.any(axis=1))[0]
cols = np.where(mask.any(axis=0))[0]
mask = mask[rows.min():rows.max() + 1, cols.min():cols.max() + 1]
mimg = Image.fromarray((mask * 255).astype('uint8'), 'L')
print('glyph', mimg.size)


def make_icon(size, radius_ratio=0.22):
    S = size * 4
    icon = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(icon)
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * radius_ratio), fill=TEAL)
    inner = int(S * 0.22)
    bw = S - 2 * inner
    bh = int(bw * mimg.height / mimg.width)
    if bh > S - 2 * inner:
        bh = S - 2 * inner
        bw = int(bh * mimg.width / mimg.height)
    g = mimg.resize((bw, bh), Image.LANCZOS)
    white = Image.new('RGBA', (bw, bh), (255, 255, 255, 0))
    white.putalpha(g)
    icon.alpha_composite(white, ((S - bw) // 2, (S - bh) // 2))
    return icon.resize((size, size), Image.LANCZOS)


for s, name in [(32, 'favicon-32.png'), (48, 'favicon-48.png'), (192, 'favicon-192.png'),
                (180, 'apple-touch-icon.png'), (512, 'icon-512.png')]:
    make_icon(s).save('/workspace/aura/assets/img/' + name, optimize=True)

og = Image.new('RGBA', (1200, 630), NAVY)
d = ImageDraw.Draw(og)
for y in range(630):
    t = y / 629
    d.line([(0, y), (1200, y)], fill=(int(6 + 4 * t), int(39 + 38 * t), int(48 + 44 * t)))
glow = Image.new('RGBA', (1200, 630), (0, 0, 0, 0))
ImageDraw.Draw(glow).ellipse([780, -260, 1420, 420], fill=(20, 144, 159, 95))
glow = glow.filter(ImageFilter.GaussianBlur(120))
og = Image.alpha_composite(og, glow)

logo = Image.open('/workspace/aura/assets/img/logo.png').convert('RGB')
lw2 = 600
logo = logo.resize((lw2, round(logo.height * lw2 / logo.width)), Image.LANCZOS)
cw, ch = logo.width + 80, logo.height + 70
card = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
ImageDraw.Draw(card).rounded_rectangle([0, 0, cw - 1, ch - 1], radius=26, fill=(255, 255, 255, 255))
card.alpha_composite(logo.convert('RGBA'), (40, 35))
og.alpha_composite(card, ((1200 - cw) // 2, 130))

d2 = ImageDraw.Draw(og)
fB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 30)
fS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 22)
d2.text((600, 505), 'WATCHES', font=fB, fill=(226, 240, 243), anchor='mm')
d2.text((600, 552), 'aura_ah4   ·   01120299223', font=fS, fill=(158, 188, 195), anchor='mm')
og.convert('RGB').save('/workspace/aura/assets/img/og.jpg', quality=86, optimize=True, progressive=True)

ph = Image.new('RGB', (600, 600), (238, 243, 244))
lg = Image.open('/workspace/aura/assets/img/logo.png').convert('RGB')
lg = lg.resize((360, round(lg.height * 360 / lg.width)), Image.LANCZOS)
ph.paste(lg, ((600 - lg.width) // 2, (600 - lg.height) // 2))
ph.save('/workspace/aura/assets/img/placeholder.png', optimize=True)

for f in sorted(os.listdir('/workspace/aura/assets/img')):
    print(f, os.path.getsize('/workspace/aura/assets/img/' + f))
