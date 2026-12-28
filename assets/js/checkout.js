import { db } from './api.js';
import { BRAND } from './config.js';
import {
  headerHTML, footerHTML, esc, money, getCart, setCart, firstImage, imagesOf,
  paintCartCount, waLink, toast,
} from './ui.js';

document.getElementById('head').innerHTML = headerHTML('shop');
document.getElementById('foot').innerHTML = footerHTML();
paintCartCount();

const summary = document.getElementById('summary');
const form = document.getElementById('form');
const formErr = document.getElementById('formErr');
let items = []; // [{id, qty, name, price, img}]

async function loadCart() {
  const cart = getCart();
  if (!cart.length) {
    document.getElementById('empty').classList.remove('hidden');
    document.getElementById('checkout').classList.add('hidden');
    return;
  }
  try {
    const ids = cart.map((i) => i.id).join(',');
    const rows = await db.get(
      `products?select=id,name,price,old_price,is_sold_out,product_images(path,sort_order)&id=in.(${encodeURIComponent(ids)})&is_hidden=eq.false`
    );
    items = cart
      .map((c) => {
        const p = rows.find((r) => r.id === c.id);
        if (!p) return null;
        const imgs = imagesOf(p);
        return { id: p.id, qty: c.qty, name: p.name, price: Number(p.price), img: imgs[0] ? imgs[0].url : './assets/img/placeholder.png', soldOut: p.is_sold_out };
      })
      .filter(Boolean);

    if (!items.length) {
      setCart([]);
      document.getElementById('empty').classList.remove('hidden');
      document.getElementById('checkout').classList.add('hidden');
      return;
    }
    document.getElementById('checkout').classList.remove('hidden');
    renderSummary();
  } catch (e) {
    console.error(e);
    toast('مش عارف أحمل السلة', true);
  }
}

function total() {
  return items.reduce((a, i) => a + i.price * i.qty, 0);
}

function renderSummary() {
  const soldOut = items.some((i) => i.soldOut);
  summary.innerHTML = `
    <h3>ملخص الطلب</h3>
    ${items
      .map(
        (i) => `
      <div class="line-item" data-id="${i.id}">
        <img class="li-thumb" src="${i.img}" alt="" loading="lazy">
        <div class="li-name">
          ${esc(i.name)}
          <div class="li-meta">
            <span>${money(i.price)} ج.م × ${i.qty}</span>
            <button class="link-x" data-rm="${i.id}" type="button">شيل</button>
          </div>
        </div>
        <div class="li-price">${money(i.price * i.qty)} ج.م</div>
      </div>`
      )
      .join('')}
    <div class="total-row"><span>الإجمالي</span><span class="price">${money(total())}<span class="cur">ج.م</span></span></div>
    ${soldOut ? '<div class="notice err" style="margin-top:10px">في منتج في السلة خلص من المخزن — شيله عشان تقدر تكمّل.</div>' : ''}
    <p class="small muted" style="margin:10px 0 0">سعر الشحن بيتحدد مع المتجر حسب المحافظة.</p>`;

  summary.querySelectorAll('[data-rm]').forEach((b) =>
    b.addEventListener('click', () => {
      items = items.filter((i) => i.id !== b.dataset.rm);
      setCart(items.map((i) => ({ id: i.id, qty: i.qty })));
      if (!items.length) {
        document.getElementById('empty').classList.remove('hidden');
        document.getElementById('checkout').classList.add('hidden');
        summary.innerHTML = '';
      } else renderSummary();
    })
  );
}

document.querySelectorAll('.pay-opt').forEach((o) => {
  o.addEventListener('click', () => {
    document.querySelectorAll('.pay-opt').forEach((x) => x.classList.toggle('on', x === o));
    o.querySelector('input').checked = true;
  });
});

document.querySelectorAll('.copy-num').forEach((b) =>
  b.addEventListener('click', async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const num = b.dataset.copy;
    try {
      await navigator.clipboard.writeText(num);
      toast('اتنسخ: ' + num);
    } catch {
      toast(num);
    }
  })
);

const phoneDigits = (s) => String(s || '').replace(/\D/g, '');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  formErr.classList.add('hidden');
  if (!items.length) return toast('السلة فاضية', true);

  const name = form.name.value.trim();
  const phone = form.phone.value.trim();
  const address = form.address.value.trim();
  const note = form.note.value.trim();
  const pay = form.querySelector('input[name="pay"]:checked').value;

  const problems = [];
  if (name.length < 2) problems.push('اكتب اسمك');
  if (phoneDigits(phone).length < 8) problems.push('رقم الموبايل ناقص');
  if (address.length < 5) problems.push('اكتب العنوان بالتفصيل');
  if (items.some((i) => i.soldOut)) problems.push('في منتج خلص من المخزن');
  if (problems.length) {
    formErr.textContent = problems.join(' · ');
    formErr.classList.remove('hidden');
    formErr.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return;
  }

  const btn = document.getElementById('submit');
  btn.disabled = true;
  btn.textContent = 'بنسجّل الطلب…';
  try {
    const res = await db.rpc('place_order', {
      p_name: name,
      p_phone: phone,
      p_address: address,
      p_note: note,
      p_payment: pay,
      p_items: items.map((i) => ({ id: i.id, qty: i.qty })),
    });
    const code = res && res.code ? res.code : '';
    const sum = res && res.total != null ? Number(res.total) : total();

    setCart([]);
    document.getElementById('checkout').classList.add('hidden');
    document.getElementById('empty').classList.add('hidden');
    const done = document.getElementById('done');
    done.classList.remove('hidden');
    document.getElementById('orderCode').textContent = code;

    const payNote = document.getElementById('payNote');
    if (pay === 'transfer') {
      payNote.innerHTML = `حوّل <b>${money(sum)} ج.م</b> على إنستاباي <b class="ltr">${BRAND.instapay}</b> أو فودافون كاش <b class="ltr">${BRAND.vodafone}</b>، وابعت صورة التحويل على واتساب مع رقم الأوردر <b class="ltr">${esc(code)}</b>.`;
    } else {
      payNote.innerHTML = `هتدفع <b>${money(sum)} ج.م</b> كاش للمندوب عند الاستلام.`;
    }

    const msg =
      `أوردر AURA\n` +
      `رقم الأوردر: ${code}\n` +
      `الاسم: ${name}\n` +
      `الموبايل: ${phone}\n` +
      `العنوان: ${address}\n` +
      (note ? `ملاحظة: ${note}\n` : '') +
      `الدفع: ${pay === 'transfer' ? 'تحويل إنستاباي / فودافون كاش' : 'عند الاستلام'}\n` +
      `المنتجات: ${items.map((i) => `${i.name} × ${i.qty}`).join('، ')}\n` +
      `الإجمالي: ${money(sum)} ج.م`;
    document.getElementById('waSend').href = waLink(BRAND.whatsapp, msg);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    console.error(err);
    const msg = String(err.message || '');
    formErr.textContent =
      msg.includes('product_unavailable')
        ? 'في منتج في السلة خلص من المخزن. شيله وجرب تاني.'
        : msg.includes('bad_phone')
        ? 'رقم الموبايل مش واضح.'
        : 'مش عارف أسجّل الطلب دلوقتي. اتأكد من النت وجرب تاني.';
    formErr.classList.remove('hidden');
    btn.disabled = false;
    btn.textContent = 'تأكيد الطلب';
  }
});

loadCart();
