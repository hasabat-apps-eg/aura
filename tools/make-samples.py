from PIL import Image, ImageDraw, ImageFont
import os

logo = Image.open('/workspace/aura/assets/img/logo.webp').convert('RGB')
S = 900
out = '/workspace/aura/sample-images'
os.makedirs(out, exist_ok=True)
font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 26)
font2 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 22)

items = [
    ('classic', 'WATCH', (14, 107, 124)),
    ('sport', 'WATCH', (6, 39, 48)),
    ('silver', 'WATCH', (150, 163, 170)),
    ('strap', 'STRAP', (14, 107, 124)),
    ('bag', 'BAG', (10, 58, 70)),
    ('wallet', 'WALLET', (18, 128, 143)),
]

for name, tag, accent in items:
    im = Image.new('RGB', (S, S), (240, 245, 246))
    d = ImageDraw.Draw(im)
    for y in range(S):
        t = y / (S - 1)
        d.line([(0, y), (S, y)], fill=(int(240 - 22 * t), int(246 - 18 * t), int(247 - 17 * t)))
    # شريط القسم في الأعلى
    d.rectangle([0, 0, S, 10], fill=accent)
    # ظل ناعم تحت الشعار
    lw = int(S * 0.56)
    lg = logo.resize((lw, round(logo.height * lw / logo.width)), Image.LANCZOS)
    x = (S - lg.width) // 2
    y = (S - lg.height) // 2 - 30
    shadow = Image.new('RGBA', (lg.width + 60, lg.height + 60), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle([20, 26, lg.width + 40, lg.height + 46], radius=24, fill=(6, 39, 48, 40))
    im.paste(shadow.convert('RGB'), (x - 30, y - 30), shadow.split()[3])
    im.paste(lg, (x, y))
    d = ImageDraw.Draw(im)
    d.text((S // 2, y + lg.height + 46), tag, font=font, fill=accent, anchor='mm')
    d.text((S // 2, S - 46), 'SAMPLE IMAGE', font=font2, fill=(140, 158, 163), anchor='mm')
    im.save(f'{out}/{name}.png', optimize=True)
    print(name, os.path.getsize(f'{out}/{name}.png'))
