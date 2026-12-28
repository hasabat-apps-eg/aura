from PIL import Image, ImageDraw, ImageFont

REG = "/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf"
SEMI = "/usr/share/fonts/truetype/noto/NotoSansArabic-SemiBold.ttf"
BOLD = "/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf"

TEAL = (0, 84, 108)
TEAL_D = (0, 48, 60)
INK = (16, 38, 45)
WHITE = (255, 255, 255)
GREY = (109, 125, 129)


def marker(d, x, y, n, r=13):
    d.ellipse([x - r, y - r, x + r, y + r], fill=TEAL, outline=WHITE, width=2)
    f = ImageFont.truetype(BOLD, 16)
    t = str(n)
    tw = d.textlength(t, font=f)
    d.text((x - tw / 2, y - 12), t, font=f, fill=WHITE)


def annotate(src, out, marks, legend, title, arrows=()):
    im = Image.open(src).convert("RGB")
    W, H = im.size
    pad = 18
    legend_h = 44 + 46 * len(legend)
    canvas = Image.new("RGB", (W, H + legend_h + 12), WHITE)
    canvas.paste(im, (0, 0))
    d = ImageDraw.Draw(canvas)

    # خط فاصل بين الصورة والشرح
    d.rectangle([0, H, W, H + 2], fill=(230, 230, 230))

    for (x, y, n) in marks:
        marker(d, x, y, n)

    for (x1, y1, x2, y2) in arrows:
        d.line([x1, y1, x2, y2], fill=TEAL, width=3)
        # رأس السهم
        import math
        ang = math.atan2(y2 - y1, x2 - x1)
        for a in (ang + 2.6, ang - 2.6):
            d.line([x2, y2, x2 + 11 * math.cos(a), y2 + 11 * math.sin(a)], fill=TEAL, width=3)

    top = H + 8
    tf = ImageFont.truetype(SEMI, 15)
    tw = d.textlength(title, font=tf)
    d.text(((W - tw) / 2, top), title, font=tf, fill=TEAL_D)

    lf = ImageFont.truetype(REG, 13.5)
    y = top + 34
    for i, line in enumerate(legend, start=1):
        marker(d, W - pad - 12, y + 10, i, r=11)
        tw = d.textlength(line, font=lf)
        d.text((W - pad - 32 - tw, y + 1), line, font=lf, fill=INK)
        y += 46
    canvas.save(out, "PNG")
    print("saved", out, canvas.size)
