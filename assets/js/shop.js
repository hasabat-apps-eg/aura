import { db, loadSettings } from './api.js?v=4';
import { BRAND, CATEGORIES, catLabel } from './config.js?v=4';
import {
  paintChrome, esc, money, firstImage, discountPct, productQuery,
  waLink, toast,
} from './ui.js?v=4';

function paintContacts() {
  document.getElementById('contacts').innerHTML = `
  <a class="contact-card" href="${BRAND.instagram}" target="_blank" rel="noopener">
    <span class="ico">◉</span><b>إنستجرام</b><span>${BRAND.instagramHandle}</span>
  </a>
  <a class="contact-card" href="${BRAND.tiktok}" target="_blank" rel="noopener">
    <span class="ico">♪</span><b>تيك توك</b><span>${BRAND.tiktokHandle}</span>
  </a>
  <a class="contact-card" href="${waLink(BRAND.whatsapp, 'أهلاً، عايز أسأل عن AURA')}" target="_blank" rel="noopener">
    <span class="ico">✆</span><b>واتساب</b><span>${BRAND.whatsappLocal}</span>
  </a>`;
}

paintChrome('shop');
paintContacts();
// الإعدادات بتوصل بعد أول رسم — بنعيد الرسم بيها عشان الأرقام والجملة يبقوا محدّثين
loadSettings().then(() => { paintChrome('shop'); paintContacts(); orderChips(); });

const grid = document.getElementById('grid');
const chips = document.getElementById('chips');
let all = [];
let current = '';

function cardHTML(p) {
  const off = discountPct(p);
  return `
  <a class="card" href="./product.html?id=${encodeURIComponent(p.id)}">
    <div class="thumb">
      <img src="${firstImage(p)}" alt="${esc(p.name)}" loading="lazy" decoding="async" width="400" height="400">
      ${p.is_sold_out ? '<span class="badge sold">خلص</span>' : off ? `<span class="badge off">خصم <span dir="ltr">${off}%</span></span>` : ''}
    </div>
    <div class="body">
      <span class="cat">${esc(catLabel(p.category))}</span>
      <h3 class="name">${esc(p.name)}</h3>
      <p class="line">${esc(p.tagline || '')}</p>
      <div class="prices">
        <span class="price">${money(p.price)}<span class="cur">ج.م</span></span>
        ${p.old_price && p.old_price > p.price ? `<span class="old-price">${money(p.old_price)}</span>` : ''}
      </div>
    </div>
  </a>`;
}

function render() {
  const rows = current ? all.filter((p) => p.category === current) : all;
  if (!rows.length) {
    grid.innerHTML = `<div class="notice">مفيش حاجة في القسم ده دلوقتي. <a href="#" data-reset>شوف كل حاجة</a></div>`;
    const a = grid.querySelector('[data-reset]');
    if (a) a.addEventListener('click', (e) => { e.preventDefault(); select(''); });
  } else {
    grid.innerHTML = rows.map(cardHTML).join('');
  }
  document.getElementById('count').textContent = `${rows.length} حاجة`;
  chips.querySelectorAll('.chip').forEach((b) => b.classList.toggle('on', (b.dataset.cat || '') === current));
}

function select(cat) {
  current = cat;
  render();
}

// ترتيب الأقسام زي ما صاحب المتجر رتّبها من اللوحة
function orderChips() {
  const all = [...chips.querySelectorAll('.chip')];
  const first = all.find((c) => !c.dataset.cat);
  const rest = all.filter((c) => c.dataset.cat);
  const order = CATEGORIES.map((c) => c.key);
  rest.sort((a, b) => order.indexOf(a.dataset.cat) - order.indexOf(b.dataset.cat));
  if (first) chips.appendChild(first);
  rest.forEach((c) => chips.appendChild(c));
}

chips.addEventListener('click', (e) => {
  const b = e.target.closest('.chip');
  if (!b) return;
  select(b.dataset.cat || '');
});

// روابط الأقسام في الهيرو
document.querySelectorAll('[data-jump]').forEach((a) =>
  a.addEventListener('click', () => select(a.dataset.jump))
);

// اختيار القسم من اللينك (?cat=bags)
const fromUrl = new URLSearchParams(location.search).get('cat');
if (fromUrl) current = fromUrl;

async function load() {
  try {
    all = await db.get(productQuery('&is_hidden=eq.false&order=sort_order.asc,created_at.desc'));
    if (!all.length) {
      grid.innerHTML = '<div class="notice">مفيش منتجات معروضة دلوقتي. ابعتلنا على واتساب.</div>';
      return;
    }
    render();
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
