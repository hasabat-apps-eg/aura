from PIL import Image, ImageDraw, ImageFont

REG = "/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf"
SEMI = "/usr/share/fonts/truetype/noto/NotoSansArabic-SemiBold.ttf"
BOLD = "/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf"
TEAL = (0, 84, 108)
INK = (16, 38, 45)
GREY = (109, 125, 129)
LINE = (206, 214, 216)
BEIGE = (247, 244, 238)
WHITE = (255, 255, 255)

W, H = 390, 700
im = Image.new("RGB", (W, H), WHITE)
d = ImageDraw.Draw(im)
f13 = ImageFont.truetype(REG, 13)
f14 = ImageFont.truetype(SEMI, 14)
f16 = ImageFont.truetype(SEMI, 16)
f18 = ImageFont.truetype(BOLD, 18)
f11 = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 11)


def center(text, y, font, fill):
    tw = d.textlength(text, font=font)
    d.text(((W - tw) / 2, y), text, font=font, fill=fill)


def rtl(text, right, y, font, fill):
    tw = d.textlength(text, font=font)
    d.text((right - tw, y), text, font=font, fill=fill)


def circle(x, y, n, r=12):
    d.ellipse([x - r, y - r, x + r, y + r], fill=TEAL, outline=WHITE, width=2)
    t = str(n)
    tw = d.textlength(t, font=ImageFont.truetype(BOLD, 15))
    d.text((x - tw / 2, y - 11), t, font=ImageFont.truetype(BOLD, 15), fill=WHITE)


# خلفية
d.rectangle([0, 0, W, H], fill=WHITE)

# عنوان
center("إزاي تسمح بالإشعارات من كروم", 18, f18, TEAL)

# لافتة "رسم توضيحي"
d.rounded_rectangle([62, 48, W - 62, 78], 15, fill=(255, 244, 226), outline=(230, 190, 120))
center("رسم توضيحي - مش صورة حقيقية", 55, f13, (140, 92, 20))

# ===== شريط العنوان =====
bar_x0, bar_y0, bar_x1, bar_y1 = 18, 100, W - 18, 148
d.rounded_rectangle([bar_x0, bar_y0, bar_x1, bar_y1], 12, fill=BEIGE, outline=LINE)
# أيقونة القفل/الإعدادات
icon_x = bar_x1 - 26
d.rounded_rectangle([icon_x - 13, bar_y0 + 12, icon_x + 13, bar_y1 - 12], 6, fill=WHITE, outline=TEAL, width=2)
d.ellipse([icon_x - 5, bar_y0 + 17, icon_x + 5, bar_y0 + 27], outline=TEAL, width=2)
d.line([icon_x - 3, bar_y0 + 27, icon_x - 3, bar_y0 + 32], fill=TEAL, width=2)
d.line([icon_x + 3, bar_y0 + 27, icon_x + 3, bar_y0 + 32], fill=TEAL, width=2)
d.line([icon_x - 3, bar_y0 + 32, icon_x + 3, bar_y0 + 32], fill=TEAL, width=2)
url="hasabat-apps-eg.github.io/aura/"
d.text((bar_x0+14, bar_y0+16), url, font=f11, fill=GREY)
rtl("شريط العنوان", bar_x1 - 6, bar_y0 - 22, f13, GREY)
circle(icon_x, bar_y1 + 2, 1)
# سهم من الدائرة للأسفل
d.line([icon_x, bar_y1 + 16, icon_x, bar_y1 + 40], fill=TEAL, width=3)
d.polygon([(icon_x, bar_y1 + 50), (icon_x - 7, bar_y1 + 38), (icon_x + 7, bar_y1 + 38)], fill=TEAL)

# ===== القائمة =====
mx0, my0, mx1, my1 = 18, 206, W - 18, 206 + 46 + 3 * 66 + 10
d.rounded_rectangle([mx0, my0, mx1, my1], 16, fill=WHITE, outline=LINE, width=2)
d.rounded_rectangle([mx0, my0, mx1, my0 + 46], 16, fill=BEIGE)
d.rectangle([mx0, my0 + 32, mx1, my0 + 46], fill=BEIGE)
rtl("الإعدادات", mx1 - 18, my0 + 14, f16, TEAL)
d.line([mx0, my0 + 46, mx1, my0 + 46], fill=LINE)

rows = ["الأذونات", "الإشعارات", "السماح"]
row_h = 66
for i, text in enumerate(rows):
    ry = my0 + 46 + i * row_h
    if i:
        d.line([mx0 + 14, ry, mx1 - 14, ry], fill=(238, 240, 240))
    rtl(text, mx1 - 24, ry + 22, f16, INK)
    circle(mx0 + 34, ry + row_h // 2, i + 2)

# ===== الشرح =====
y = 486
d.rounded_rectangle([18, y, W - 18, H - 12], 14, fill=BEIGE, outline=LINE)
items = [
    "1. افتح الموقع في كروم على الموبايل.",
    "2. دوس على أيقونة القفل جنب العنوان.",
    "3. اختار «الأذونات».",
    "4. اختار «الإشعارات».",
    "5. اختار «السماح».",
    "6. ارجع للوحة ودوس «تحقّق تاني»،",
    "     ولو لسه مقفول دوس «حدّث الصفحة».",
]
yy = y + 14
for it in items:
    rtl(it, W - 32, yy, f13, INK)
    yy += 26
im.save('/downloads/aura-guide-3.png', 'PNG')
print('saved', im.size)
