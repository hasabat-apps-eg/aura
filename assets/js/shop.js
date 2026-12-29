import { db, loadSettings } from './api.js?v=6';
import { BRAND, CATEGORIES, catLabel } from './config.js?v=6';
import {
  paintChrome, esc, money, firstImage, discountPct, productQuery,
  waLink, toast,
} from './ui.js?v=10';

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
  const aw = document.getElementById('aboutWa');
  if (aw) {
    aw.href = waLink(BRAND.whatsapp, 'أهلاً، عايز أسأل عن AURA');
    aw.textContent = BRAND.whatsappLocal;
  }
}

paintChrome('shop');
paintContacts();
// الإعدادات بتوصل بعد أول رسم — بنعيد الرسم بيها عشان الأرقام والجملة يبقوا محدّثين
paintBrandLine();
loadSettings().then(() => { paintChrome('shop'); paintContacts(); paintBrandLine(); renderChips(); });

const grid = document.getElementById('grid');
const chips = document.getElementById('chips');
const catsEl = document.getElementById('cats');
let all = [];
let current = '';

// السطر التعريفي بالبراند بييجي من الإعدادات
function paintBrandLine() {
  const el = document.getElementById('brandline');
  if (el) el.textContent = BRAND.line;
}

// الأقسام اللي فيها منتجات ظاهرة بس — القسم الفاضي مش بيظهر للزوار
function availableCats() {
  const have = new Set(all.map((p) => p.category));
  return CATEGORIES.filter((c) => have.has(c.key));
}

function renderChips() {
  const cats = availableCats();
  chips.innerHTML =
    `<button class="chip${current === '' ? ' on' : ''}" type="button" data-cat="">الكل</button>` +
    cats
      .map((c) => `<button class="chip${current === c.key ? ' on' : ''}" type="button" data-cat="${esc(c.key)}">${esc(c.label)}</button>`)
      .join('');
  if (catsEl) {
    catsEl.innerHTML = cats
      .map((c) => `<a href="#products" data-jump="${esc(c.key)}">${esc(c.label)}</a>`)
      .join('');
  }
}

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
  if (current && !all.some((p) => p.category === current)) current = '';
  const rows = current ? all.filter((p) => p.category === current) : all;
  if (!rows.length) {
    grid.innerHTML = `<div class="notice">مفيش حاجة في القسم ده دلوقتي. <a href="#" data-reset>شوف كل حاجة</a></div>`;
    const a = grid.querySelector('[data-reset]');
    if (a) a.addEventListener('click', (e) => { e.preventDefault(); select(''); });
  } else {
    grid.innerHTML = rows.map(cardHTML).join('');
  }
  document.getElementById('count').textContent = `${rows.length} حاجة`;
  renderChips();
}

function select(cat) {
  current = cat;
  render();
}

chips.addEventListener('click', (e) => {
  const b = e.target.closest('.chip');
  if (!b) return;
  select(b.dataset.cat || '');
});

// روابط الأقسام في الهيرو (بتتبني مع الشرائح، فالحدث على الحاوية)
if (catsEl) {
  catsEl.addEventListener('click', (e) => {
    const a = e.target.closest('[data-jump]');
    if (!a) return;
    e.preventDefault();
    select(a.dataset.jump);
    document.getElementById('products').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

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
