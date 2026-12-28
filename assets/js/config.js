// بيانات المتجر والاتصال بـ Supabase
// المفتاح ده «publishable» — آمن إنه يبان في المتصفح، والحماية كلها في قواعد RLS على قاعدة البيانات.

export const SUPABASE_URL = 'https://xveocaevxcgvkqystpaf.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_Xg3WxBJeSA4obcKeWfUqgA_GjdgUwBv';
export const BUCKET = 'product-images';

export const BRAND = {
  name: 'AURA',
  // السطر التعريفي بالبراند زي ما صاحب البراند كتبه
  line: 'watches, Accessories, bags & wallet',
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
};

// الأقسام: الترتيب هنا هو ترتيب ظهورها
export const CATEGORIES = [
  { key: 'watches', label: 'ساعات' },
  { key: 'accessories', label: 'إكسسوارات' },
  { key: 'bags', label: 'شنط' },
  { key: 'wallets', label: 'محافظ' },
];

export const catLabel = (key) => (CATEGORIES.find((c) => c.key === key) || {}).label || '';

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
