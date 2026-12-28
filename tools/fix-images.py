from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
import os

SRC = '/downloads/image-441d9c77.jpg'
OUT = '/workspace/aura/assets/img'
SAMP = '/workspace/aura/sample-images'
os.makedirs(SAMP, exist_ok=True)

src = Image.open(SRC).convert('RGB')

# ---------- 1) شعار بخلفية شفافة ----------
crop = src.crop((0, 0, src.width, 672))
a = np.asarray(crop).astype(float)
L = a.max(axis=2)  # سطوع تقريبي
alpha = np.clip((250 - L) * (255 / 25.0), 0, 255)  # أبيض → شفاف، أي حاجة أغمق → معتم
rgba = np.dstack([a, alpha]).astype('uint8')
im = Image.fromarray(rgba, 'RGBA')
# قص على المحتوى
bbox = im.split()[3].point(lambda v: 255 if v > 8 else 0).getbbox()
im = im.crop(bbox)
pad = 6
canvas = Image.new('RGBA', (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
canvas.alpha_composite(im, (pad, pad))
w = 660
logo = canvas.resize((w, round(canvas.height * w / canvas.width)), Image.LANCZOS)
logo.save(f'{OUT}/logo.webp', quality=92, method=6)
logo.save(f'{OUT}/logo.png', optimize=True)
print('logo', logo.size, os.path.getsize(f'{OUT}/logo.webp'))

# ---------- 2) صور نماذج محايدة (بدون لوجو) ----------
font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 20)
items = [
    ('classic', 'WATCH', (120, 132, 134)),
    ('sport', 'WATCH', (104, 116, 118)),
    ('silver', 'WATCH', (140, 148, 150)),
    ('strap', 'STRAP', (118, 128, 130)),
    ('bag', 'BAG', (100, 110, 112)),
    ('wallet', 'WALLET', (126, 136, 138)),
]
S = 900
for name, tag, tone in items:
    im = Image.new('RGB', (S, S), (246, 244, 238))
    d = ImageDraw.Draw(im)
    for y in range(S):
        t = y / (S - 1)
        d.line([(0, y), (S, y)], fill=(int(248 - 10 * t), int(246 - 10 * t), int(240 - 9 * t)))
    # شكل ناعم في المنتصف يمثل المنتج
    cw, ch = int(S * 0.46), int(S * 0.46)
    x0, y0 = (S - cw) // 2, (S - ch) // 2 - 18
    shadow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        [x0 + 6, y0 + 14, x0 + cw + 6, y0 + ch + 14], radius=int(cw * 0.14), fill=(90, 100, 102, 55))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    im = Image.alpha_composite(im.convert('RGBA'), shadow)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([x0, y0, x0 + cw, y0 + ch], radius=int(cw * 0.14), fill=(238, 236, 229))
    d.rounded_rectangle([x0, y0, x0 + cw, y0 + ch], radius=int(cw * 0.14), outline=(214, 210, 200), width=2)
    # دائرة داخلية هادية
    m = int(cw * 0.30)
    d.ellipse([S // 2 - m, y0 + ch // 2 - m, S // 2 + m, y0 + ch // 2 + m], outline=(206, 202, 192), width=3)
    d.text((S // 2, y0 + ch + 62), tag, font=font, fill=tone, anchor='mm')
    d.text((S // 2, S - 44), 'SAMPLE', font=font, fill=(168, 172, 170), anchor='mm')
    im.convert('RGB').save(f'{SAMP}/{name}.png', optimize=True)
    print(name, os.path.getsize(f'{SAMP}/{name}.png'))
