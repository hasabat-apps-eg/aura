import { db } from './api.js';
import { BRAND, catLabel } from './config.js';
import {
  headerHTML, footerHTML, esc, money, imagesOf, discountPct, productQuery,
  paintCartCount, addToCart, waLink, toast,
} from './ui.js';

document.getElementById('head').innerHTML = headerHTML('shop');
document.getElementById('foot').innerHTML = footerHTML();
paintCartCount();

const params = new URLSearchParams(location.search);
const id = params.get('id');

const view = document.getElementById('view');
const loading = document.getElementById('loading');
const errBox = document.getElementById('err');

if (!id) {
  loading.classList.add('hidden');
  errBox.classList.remove('hidden');
  errBox.textContent = 'مفيش منتج محدد. ارجع لكل الساعات.';
} else {
  load();
}

async function load() {
  try {
    const rows = await db.get(
      productQuery(`&id=eq.${encodeURIComponent(id)}&is_hidden=eq.false&limit=1`)
    );
    loading.classList.add('hidden');
    if (!rows.length) {
      errBox.classList.remove('hidden');
      errBox.textContent = 'المنتج ده مش متاح دلوقتي أو اتشال.';
      return;
    }
    render(rows[0]);
  } catch (e) {
    loading.classList.add('hidden');
    errBox.classList.remove('hidden');
    errBox.textContent = 'مش عارف أحمل المنتج. جرب تحدّث الصفحة.';
    console.error(e);
  }
}

function render(p) {
  const imgs = imagesOf(p);
  const off = discountPct(p);
  document.title = `${p.name} — AURA`;
  const meta = document.querySelector('meta[property="og:title"]');
  if (meta) meta.setAttribute('content', p.name);

  view.classList.remove('hidden');
  view.innerHTML = `
  <div class="product-layout" style="margin-top:12px">
    <div>
      <div class="gallery-main"><img id="mainImg" src="${imgs[0] ? imgs[0].url : './assets/img/placeholder.png'}" alt="${esc(p.name)}" width="800" height="800"></div>
      ${imgs.length > 1 ? `<div class="thumbs" id="thumbs">${imgs
        .map((im, i) => `<button data-url="${im.url}" class="${i === 0 ? 'on' : ''}"><img src="${im.url}" alt="" loading="lazy"></button>`)
        .join('')}</div>` : ''}
    </div>
    <div>
      <a class="cat" href="./index.html?cat=${esc(p.category)}" style="font-size:13px;font-weight:700">${esc(catLabel(p.category))}</a>
      <h1 class="p-title">${esc(p.name)}</h1>
      ${p.tagline ? `<p class="muted" style="margin-top:-4px">${esc(p.tagline)}</p>` : ''}
      <div class="p-price">
        <span class="price">${money(p.price)}<span class="cur">ج.م</span></span>
        ${p.old_price && p.old_price > p.price ? `<span class="old-price">${money(p.old_price)} ج.م</span>` : ''}
        ${off ? `<span class="badge off" style="position:static">خصم <span dir="ltr">${off}%</span></span>` : ''}
      </div>

      ${p.is_sold_out
        ? `<div class="notice err">المنتج ده خلص من المخزن دلوقتي. ابعتلنا على واتساب ونقولك امتى يرجع.</div>`
        : `<div class="buy-row">
             <div class="qty">
               <button type="button" id="minus" aria-label="أقل">−</button>
               <input id="qty" type="number" value="1" min="1" max="20" inputmode="numeric" aria-label="الكمية">
               <button type="button" id="plus" aria-label="أكتر">+</button>
             </div>
             <button class="btn" id="order">اطلب</button>
           </div>`}

      <ul class="specs">
        <li><b>الدفع:</b> كاش عند الاستلام أو تحويل إنستاباي / فودافون كاش</li>
        <li><b>التوصيل:</b> لكل محافظات مصر</li>
        <li><b>الاستفسار:</b> <a href="${waLink(BRAND.whatsapp, 'أهلاً، عايز أسأل عن ' + p.name)}" target="_blank" rel="noopener">واتساب ${BRAND.whatsappLocal}</a></li>
      </ul>

      ${p.description ? `<h3 style="margin-top:22px;font-size:17px">الوصف</h3><div class="prose muted">${esc(p.description)}</div>` : ''}
    </div>
  </div>`;

  const thumbs = document.getElementById('thumbs');
  if (thumbs) {
    thumbs.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      document.getElementById('mainImg').src = b.dataset.url;
      thumbs.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    });
  }

  const qty = document.getElementById('qty');
  const clamp = () => {
    let v = parseInt(qty.value, 10);
    if (!Number.isFinite(v) || v < 1) v = 1;
    if (v > 20) v = 20;
    qty.value = v;
    return v;
  };
  document.getElementById('minus')?.addEventListener('click', () => { qty.value = Math.max(1, clamp() - 1); });
  document.getElementById('plus')?.addEventListener('click', () => { qty.value = Math.min(20, clamp() + 1); });
  qty?.addEventListener('blur', clamp);

  document.getElementById('order')?.addEventListener('click', () => {
    addToCart(p.id, clamp());
    toast('اتضاف للسلة');
    location.href = './checkout.html';
  });
}
