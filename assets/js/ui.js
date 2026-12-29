// أدوات مشتركة: الأرقام، السلة، التواست، الهيدر/الفوتر
import { BRAND, SUPABASE_URL, BUCKET } from './config.js?v=6';

export const money = (n) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function toast(msg, isErr = false) {
  let host = document.getElementById('toast');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toast';
    document.body.appendChild(host);
  }
  host.innerHTML = `<div class="${isErr ? 'err' : ''}">${esc(msg)}</div>`;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (host.innerHTML = ''), 2600);
}

export const CART_KEY = 'aura_cart_v1';

export function getCart() {
  try {
    const c = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    return Array.isArray(c) ? c.filter((i) => i && i.id) : [];
  } catch {
    return [];
  }
}

export function setCart(items) {
  localStorage.setItem(CART_KEY, JSON.stringify(items.filter((i) => i.qty > 0)));
  paintCartCount();
}

export function addToCart(id, qty = 1) {
  const c = getCart();
  const found = c.find((i) => i.id === id);
  if (found) found.qty = Math.min(20, found.qty + qty);
  else c.push({ id, qty: Math.min(20, Math.max(1, qty)) });
  setCart(c);
}

export function paintCartCount() {
  const n = getCart().reduce((a, i) => a + i.qty, 0);
  document.querySelectorAll('[data-cart-count]').forEach((el) => {
    el.textContent = n ? String(n) : '';
    el.classList.toggle('hidden', !n);
  });
}

export function waLink(phone, text) {
  const p = String(phone || '').replace(/\D/g, '');
  const intl = p.startsWith('0') ? '2' + p : p;
  return `https://wa.me/${intl}${text ? '?text=' + encodeURIComponent(text) : ''}`;
}

export function headerHTML(active = '') {
  return `
  <header class="site-header">
    <div class="wrap">
      <a class="logo" href="./index.html" aria-label="${BRAND.name}">
        <img src="./assets/img/logo.webp?v=2" alt="${BRAND.name}" width="120" height="34">
      </a>
      <nav>
        <a href="./index.html#products" class="${active === 'shop' ? 'on' : ''}">المتجر</a>
        <a href="./index.html#about" class="hide-sm">البراند</a>
        <a href="./index.html#contact" class="hide-sm">تواصل</a>
        <a class="wa-pill" href="${waLink(BRAND.whatsapp, 'أهلاً، عايز أسأل عن ساعات AURA')}" target="_blank" rel="noopener">
          واتساب <span data-cart-count class="hidden" style="background:#fff;color:#0e6b7c;border-radius:999px;padding:0 6px;font-size:12px;font-weight:800"></span>
        </a>
      </nav>
    </div>
  </header>`;
}

export function footerHTML() {
  return `
  <footer class="site-footer" id="contact">
    <div class="wrap">
      <div class="footer-grid">
        <div>
          <h4>${BRAND.name} — ${BRAND.tagline}</h4>
          <p class="small" style="color:#b9d0d4;max-width:34ch">ساعات وإكسسوارات وشنط ومحافظ بتصميم هادي وتفاصيل نضيفة. الأوردر بيوصلك لحد الباب.</p>
          <p class="small ltr" style="color:#8fb0b6;margin:6px 0 0;max-width:34ch;text-wrap:balance">${esc(BRAND.line)}</p>
          <div class="footer-links">
            <a href="${BRAND.instagram}" target="_blank" rel="noopener">إنستجرام <span class="num">${BRAND.instagramHandle}</span></a>
            <a href="${BRAND.tiktok}" target="_blank" rel="noopener">تيك توك <span class="num">${BRAND.tiktokHandle}</span></a>
            <a href="${waLink(BRAND.whatsapp, 'أهلاً، عايز أسأل عن ساعات AURA')}" target="_blank" rel="noopener">واتساب <span class="num">${BRAND.whatsappLocal}</span></a>
          </div>
        </div>
        <div>
          <h4>الدفع</h4>
          <div class="footer-links">
            <span>إنستاباي <span class="num">${BRAND.instapay}</span></span>
            <span>فودافون كاش <span class="num">${BRAND.vodafone}</span></span>
            <span>أو كاش عند الاستلام</span>
          </div>
        </div>
        <div>
          <h4>الطلب والتوصيل</h4>
          <div class="footer-links">
            <span>من غير حساب — اسم ورقم وعنوان وخلاص</span>
            <span>${esc(BRAND.shippingNote)}</span>
            <a href="./admin.html">دخول صاحب المتجر</a>
          </div>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© ${new Date().getFullYear()} ${BRAND.name}. كل الحقوق محفوظة.</span>
        <span class="ltr">${esc(BRAND.line)}</span>
      </div>
    </div>
  </footer>`;
}

// بترسم الهيدر والفوتر. بتتنادى تاني بعد ما الإعدادات توصل عشان الأرقام تتحدّث.
export function paintChrome(active = '') {
  const h = document.getElementById('head');
  const f = document.getElementById('foot');
  if (h) h.innerHTML = headerHTML(active);
  if (f) f.innerHTML = footerHTML();
  paintCartCount();
}

export function productQuery(extra = '') {
  return `products?select=id,name,price,old_price,tagline,description,category,is_hidden,is_sold_out,sort_order,created_at,product_images(id,path,sort_order)${extra}`;
}

export function imagesOf(p) {
  const imgs = (p.product_images || []).slice().sort((a, b) => a.sort_order - b.sort_order);
  return imgs.map((i) => ({
    ...i,
    url: `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${i.path}`,
  }));
}

export function firstImage(p) {
  const imgs = imagesOf(p);
  return imgs.length ? imgs[0].url : './assets/img/placeholder.png';
}

export function discountPct(p) {
  if (!p.old_price || p.old_price <= p.price) return 0;
  return Math.round((1 - p.price / p.old_price) * 100);
}
