import { db } from './api.js';
import { BRAND } from './config.js';
import {
  headerHTML, footerHTML, esc, money, firstImage, discountPct, productQuery,
  paintCartCount, waLink, toast,
} from './ui.js';

document.getElementById('head').innerHTML = headerHTML('shop');
document.getElementById('foot').innerHTML = footerHTML();
paintCartCount();

document.getElementById('contacts').innerHTML = `
  <a class="contact-card" href="${BRAND.instagram}" target="_blank" rel="noopener">
    <span class="ico">◉</span><b>إنستجرام</b><span>${BRAND.instagramHandle}</span>
  </a>
  <a class="contact-card" href="${BRAND.tiktok}" target="_blank" rel="noopener">
    <span class="ico">♪</span><b>تيك توك</b><span>${BRAND.tiktokHandle}</span>
  </a>
  <a class="contact-card" href="${waLink(BRAND.whatsapp, 'أهلاً، عايز أسأل عن ساعات AURA')}" target="_blank" rel="noopener">
    <span class="ico">✆</span><b>واتساب</b><span>${BRAND.whatsappLocal}</span>
  </a>`;

const grid = document.getElementById('grid');

function cardHTML(p) {
  const off = discountPct(p);
  return `
  <a class="card" href="./product.html?id=${encodeURIComponent(p.id)}">
    <div class="thumb">
      <img src="${firstImage(p)}" alt="${esc(p.name)}" loading="lazy" decoding="async" width="400" height="400">
      ${p.is_sold_out ? '<span class="badge sold">خلص</span>' : off ? `<span class="badge off">−${off}%</span>` : ''}
    </div>
    <div class="body">
      <h3 class="name">${esc(p.name)}</h3>
      <p class="line">${esc(p.tagline || '')}</p>
      <div class="prices">
        <span class="price">${money(p.price)}<span class="cur">ج.م</span></span>
        ${p.old_price && p.old_price > p.price ? `<span class="old-price">${money(p.old_price)}</span>` : ''}
      </div>
    </div>
  </a>`;
}

async function load() {
  try {
    const rows = await db.get(productQuery('&is_hidden=eq.false&order=sort_order.asc,created_at.desc'));
    if (!rows.length) {
      grid.innerHTML = '<div class="notice">مفيش منتجات معروضة دلوقتي. ابعتلنا على واتساب.</div>';
      return;
    }
    grid.innerHTML = rows.map(cardHTML).join('');
    document.getElementById('count').textContent = `${rows.length} ساعة`;
  } catch (e) {
    grid.innerHTML = '';
    const box = document.getElementById('err');
    box.classList.remove('hidden');
    box.textContent = 'مش عارف أحمل المنتجات دلوقتي. اتأكد من النت وجرب تحدّث الصفحة.';
    console.error(e);
    toast('مشكلة في تحميل المنتجات', true);
  }
}

load();
