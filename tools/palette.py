from PIL import Image
import numpy as np
from collections import Counter

im = Image.open('/downloads/image-441d9c77.jpg').convert('RGB')
a = np.asarray(im).astype(int)

# مناطق: الشعار (حروف) / الساعة (فضي) / أغمق درجة
def hx(c):
    return '#%02x%02x%02x' % tuple(int(v) for v in c)

# 1) التركواز: عيّنات من داخل حروف AURA (منطقة y 380-600, x 450-950)
word = a[380:600, 430:960].reshape(-1, 3)
# استبعد الأبيض والأسود
mask = (word.sum(axis=1) < 690) & (word.sum(axis=1) > 60)
word = word[mask]
print('word pixels', len(word))

def dominant(px, k=6):
    # تجميع تقريبي بالألوان
    q = (px // 12) * 12
    c = Counter(map(tuple, q))
    return [(hx(col), n) for col, n in c.most_common(k)]

print('WORD dominant:', dominant(word))

# 2) الأغمق (أغمق 2% من الحروف)
lum = word.sum(axis=1)
dark = word[lum < np.percentile(lum, 3)]
print('DARKEST:', hx(dark.mean(axis=0)))

# 3) التركواز المتوسط: البكسلات بين 30-60 percentiles
mid = word[(lum > np.percentile(lum, 40)) & (lum < np.percentile(lum, 60))]
print('TEAL MID:', hx(mid.mean(axis=0)))

# 4) الفضي: منطقة الساعة (x 1035-1140, y 310-540)
watch = a[310:540, 1030:1145].reshape(-1, 3)
wl = watch.sum(axis=1)
wsel = watch[(wl > 300) & (wl < 720)]
print('SILVER:', hx(wsel.mean(axis=0)))
print('SILVER dominant:', dominant(wsel, 4))
