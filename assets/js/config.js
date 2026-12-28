// بيانات المتجر والاتصال بـ Supabase
// المفتاح ده «publishable» — آمن إنه يبان في المتصفح، والحماية كلها في قواعد RLS على قاعدة البيانات.

export const SUPABASE_URL = 'https://xveocaevxcgvkqystpaf.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_Xg3WxBJeSA4obcKeWfUqgA_GjdgUwBv';
export const BUCKET = 'product-images';

// مفتاح VAPID العام — ده مفتاح عام بطبيعته، بيستخدمه المتصفح عشان يسجّل الجهاز للإشعارات.
// المفتاح الخاص مكانه أسرار المشروع في Supabase، مش هنا.
export const VAPID_PUBLIC_KEY = 'BK57Vi9XamupZtaocKcqKgrTT6puDGfE-OPw5x20C0x_k1bhsSq9bVPXMPyi7SIdR8hmjmH2TE-wMWV1K-ArAO8';
export const PUSH_FN_URL = 'https://xveocaevxcgvkqystpaf.supabase.co/functions/v1/push-notify';

export const BRAND = {
  name: 'AURA',
  // السطر التعريفي بالبراند زي ما صاحب البراند كتبه
  line: 'watches, glasses, shoes, accessories, bags & wallet',
  tagline: 'ساعات AURA',
  instagram: 'https://instagram.com/aura_ah4',
  instagramHandle: '@aura_ah4',
  tiktok: 'https://www.tiktok.com/@aura_ah4',
  tiktokHandle: '@aura_ah4',
  // الرقم المحلي 01120299223 → بصيغة دولية للواتساب
  whatsapp: '201120299223',
  whatsappLocal: '01120299223',
  instapay: '01120299223',
  vodafone: '01043317924',
  // جملة الشحن اللي بتظهر في الفوتر — بتتعدل من اللوحة
  shippingNote: 'الشحن لكل محافظات مصر',
};

// الإعدادات اللي صاحب المتجر بيعدّلها من اللوحة (جدول settings) بتركب فوق القيم الافتراضية دي.
// لو النت قطع أو الجدول مش موجود، الموقع بيفضل شغال بالقيم اللي فوق.
export function applySettings(map) {
  if (!map) return;
  const digits = (v) => String(v == null ? '' : v).replace(/\D/g, '');
  const set = (v) => String(v == null ? '' : v).trim();
  if (set(map.brand_line)) BRAND.line = set(map.brand_line);
  if (digits(map.whatsapp)) {
    BRAND.whatsappLocal = digits(map.whatsapp);
    BRAND.whatsapp = digits(map.whatsapp);
  }
  if (digits(map.instapay)) BRAND.instapay = digits(map.instapay);
  if (digits(map.vodafone_cash)) BRAND.vodafone = digits(map.vodafone_cash);
  if (set(map.shipping_note)) BRAND.shippingNote = set(map.shipping_note);
  if (set(map.category_order)) applyCategoryOrder(map.category_order);
}

// الأقسام: الترتيب هنا هو ترتيب ظهورها
export const CATEGORIES = [
  { key: 'watches-men', label: 'ساعات رجالي' },
  { key: 'watches-women', label: 'ساعات حريمي' },
  { key: 'shoes', label: 'شوزات' },
  { key: 'glasses', label: 'نظارات' },
  { key: 'accessories', label: 'إكسسوارات' },
  { key: 'bags', label: 'شنط' },
  { key: 'wallets', label: 'محافظ' },
];

export const catLabel = (key) => (CATEGORIES.find((c) => c.key === key) || {}).label || '';

// ترتيب الأقسام بييجي من اللوحة (settings.category_order = watches,bags,...)
// أي قسم مش مذكور بيفضل في آخره، وأي قسم جديد في الكود مش بيتوه.
export function applyCategoryOrder(orderStr) {
  const keys = String(orderStr || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!keys.length) return;
  const current = CATEGORIES.slice();
  const ordered = keys.map((k) => current.find((c) => c.key === k)).filter(Boolean);
  current.forEach((c) => { if (!keys.includes(c.key)) ordered.push(c); });
  CATEGORIES.length = 0;
  CATEGORIES.push(...ordered);
}

export const STATUS = {
  new: { label: 'جديد', cls: 'st-new' },
  confirmed: { label: 'تم التأكيد', cls: 'st-confirmed' },
  shipped: { label: 'اتبعت', cls: 'st-shipped' },
  delivered: { label: 'اتسلّم', cls: 'st-delivered' },
  cancelled: { label: 'ملغي', cls: 'st-cancelled' },
};

export const PAYMENT = {
  cod: 'الدفع عند الاستلام',
  transfer: 'تحويل إنستاباي / فودافون كاش',
};
