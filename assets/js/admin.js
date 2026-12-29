import { db, upsert, signIn, currentUser, signOut, changePassword, getSession, uploadImage, deleteImage, imageUrl, requestRecovery, setPasswordWithToken, emailFromToken, saveSettings } from './api.js?v=6';
import { BRAND, STATUS, PAYMENT, CATEGORIES, catLabel, VAPID_PUBLIC_KEY, PUSH_FN_URL } from './config.js?v=6';
import { esc, money, toast, waLink, imagesOf, firstImage } from './ui.js?v=10';

const $ = (id) => document.getElementById(id);
const loginBox = $('login');
const app = $('app');

/* ================= الدخول ================= */
$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('loginErr');
  err.classList.add('hidden');
  const btn = $('loginBtn');
  btn.disabled = true;
  btn.textContent = 'بندخل…';
  try {
    await signIn($('email').value.trim(), $('pass').value);
    const ok = await boot();
    if (!ok) {
      err.textContent = 'الحساب ده مش حساب صاحب المتجر.';
      err.classList.remove('hidden');
      signOut();
      loginBox.classList.remove('hidden');
      app.classList.add('hidden');
    }
  } catch (ex) {
    err.textContent = /invalid|grant/i.test(ex.message) ? 'الإيميل أو كلمة السر غلط.' : ex.message;
    err.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'دخول';
  }
});

$('logout').addEventListener('click', () => {
  signOut();
  location.reload();
});

async function boot() {
  const user = await currentUser();
  if (!user) {
    loginBox.classList.remove('hidden');
    app.classList.add('hidden');
    return false;
  }
  // هل المستخدم ده أدمن؟ (السياسة بتسمحله يقرأ صفه بس)
  let admin = [];
  try {
    admin = await db.getAuth(`admins?select=user_id&user_id=eq.${user.id}`);
  } catch {
    admin = [];
  }
  if (!admin.length) {
    loginBox.classList.remove('hidden');
    app.classList.add('hidden');
    return false;
  }
  loginBox.classList.add('hidden');
  app.classList.remove('hidden');
  $('accEmail').textContent = user.email || '';
  await Promise.all([loadOrders(), loadProducts(), loadSettingsForm()]);
  return true;
}

/* ================= التابات ================= */
document.querySelectorAll('.tabs button').forEach((b) =>
  b.addEventListener('click', () => {
    document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
    ['orders', 'products', 'settings', 'account'].forEach((t) => $('tab-' + t).classList.toggle('hidden', t !== b.dataset.tab));
  })
);

/* ================= الإعدادات ================= */
// المفاتيح اللي بتتخزن في جدول settings والإنبوت اللي بيعرضها
const SETTING_FIELDS = [
  ['brand_line', 's_line'],
  ['whatsapp', 's_wa'],
  ['instapay', 's_ip'],
  ['vodafone_cash', 's_vc'],
  ['shipping_note', 's_ship'],
];

// ترتيب الأقسام: بنحفظه كنص واحد في settings.category_order
let catOrder = CATEGORIES.map((c) => c.key);

function renderCatOrder() {
  const box = $('catOrder');
  if (!box) return;
  box.innerHTML = catOrder
    .map(
      (k, i) => `<div class="co-row">
        <span class="co-name">${catLabel(k)}</span>
        <button type="button" class="btn sm ghost" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="طلّع ${catLabel(k)}">↑</button>
        <button type="button" class="btn sm ghost" data-down="${i}" ${i === catOrder.length - 1 ? 'disabled' : ''} aria-label="نزّل ${catLabel(k)}">↓</button>
      </div>`
    )
    .join('');
}

if ($('catOrder')) {
  $('catOrder').addEventListener('click', (e) => {
    const up = e.target.closest('[data-up]');
    const down = e.target.closest('[data-down]');
    if (!up && !down) return;
    const i = Number((up || down).dataset[up ? 'up' : 'down']);
    const j = up ? i - 1 : i + 1;
    if (j < 0 || j >= catOrder.length) return;
    const tmp = catOrder[i];
    catOrder[i] = catOrder[j];
    catOrder[j] = tmp;
    renderCatOrder();
  });
  renderCatOrder();
}

async function loadSettingsForm() {
  const err = $('setErr');
  err.classList.add('hidden');
  try {
    const rows = await db.get('settings?select=key,value');
    const map = {};
    rows.forEach((r) => { map[r.key] = r.value; });
    SETTING_FIELDS.forEach(([key, id]) => { $(id).value = map[key] || ''; });
    if (map.category_order) {
      const keys = map.category_order.split(',').map((s) => s.trim()).filter(Boolean);
      const known = CATEGORIES.map((c) => c.key);
      catOrder = keys.filter((k) => known.includes(k));
      known.forEach((k) => { if (!catOrder.includes(k)) catOrder.push(k); });
      renderCatOrder();
    }
  } catch (e) {
    err.textContent = 'مش عارف أجيب الإعدادات دلوقتي.';
    err.classList.remove('hidden');
    console.error(e);
  }
}

$('setForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('setErr');
  const ok = $('setOk');
  err.classList.add('hidden');
  ok.classList.add('hidden');
  const val = (id) => $(id).value.trim();
  const digits = (v) => v.replace(/\D/g, '');

  const wa = digits(val('s_wa'));
  const ip = digits(val('s_ip'));
  const vc = digits(val('s_vc'));
  if (!wa || wa.length < 10) {
    err.textContent = 'رقم الواتساب ناقص أو مش مظبوط.';
    err.classList.remove('hidden');
    return;
  }
  if (!val('s_line')) {
    err.textContent = 'السطر التعريفي بالبراند فاضي.';
    err.classList.remove('hidden');
    return;
  }

  const btn = $('setSave');
  btn.disabled = true;
  btn.textContent = 'بنحفظ…';
  try {
    await saveSettings([
      { key: 'brand_line', value: val('s_line') },
      { key: 'whatsapp', value: wa },
      { key: 'instapay', value: ip || wa },
      { key: 'vodafone_cash', value: vc },
      { key: 'shipping_note', value: val('s_ship') },
      { key: 'category_order', value: catOrder.join(',') },
    ]);
    ok.textContent = 'اتحفظت. اعمل تحديث لصفحة المتجر عشان تشوفها.';
    ok.classList.remove('hidden');
    toast('الإعدادات اتحفظت');
  } catch (ex) {
    err.textContent = 'مش عارف أحفظ: ' + (ex.message || '');
    err.classList.remove('hidden');
    console.error(ex);
  } finally {
    btn.disabled = false;
    btn.textContent = 'حفظ الإعدادات';
  }
});

/* ================= إشعارات الأوردرات ================= */
const b64ToBytes = (s) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

const sameKey = (buf, b64) => {
  if (!buf) return false;
  const a = new Uint8Array(buf);
  const b = b64ToBytes(b64);
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

function pushMsg(text, isErr = false) {
  const box = $('pushMsg');
  box.textContent = text;
  box.classList.toggle('err', isErr);
  box.classList.remove('hidden');
}

// شرح واضح بدل ما يقف عاجز: إزاي يسمح بالإشعارات من كروم على أندرويد
function showDeniedHelp() {
  const box = $('pushMsg');
  box.innerHTML = `
    <b>الإشعارات مقفولة للموقع ده في المتصفح — مش هيظهرلك سؤال تاني لوحده.</b>
    <ol style="margin:10px 0 6px;padding-inline-start:20px;line-height:2">
      <li>اتأكد إنك فاتح الصفحة في <b>كروم</b>. لو جيت من لينك في فيسبوك أو إنستجرام، دوس <b>«افتح في المتصفح»</b> الأول.</li>
      <li>دوس على <b>الأيقونة اللي جنب شريط العنوان</b> (علامة القفل أو علامة الإعدادات).</li>
      <li>اختار <b>الأذونات</b> ← <b>الإشعارات</b> ← <b>السماح</b>.</li>
      <li>اعمل <b>تحديث للصفحة</b>، وبعدها دوس <b>«شغّل إشعارات الأوردرات»</b> تاني.</li>
    </ol>
    <span class="small">على الآيفون: لازم تضيف الموقع للشاشة الرئيسية من سفاري الأول، وتفتحه من الأيقونة.</span>`;
  box.classList.remove('err');
  box.classList.remove('hidden');
}

const isInAppBrowser = () => /FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter/i.test(navigator.userAgent);

/* --- تشخيص حقيقي للحالة بدل التخمين من الإذن لوحده --- */
async function pushDiagnostics() {
  const d = {
    swSupported: 'serviceWorker' in navigator,
    pushSupported: 'PushManager' in window,
    notifSupported: 'Notification' in window,
    perm: 'Notification' in window ? Notification.permission : 'unsupported',
    permQuery: null,
    swScope: null,
    swActive: false,
    sub: null,
    keyMatches: null,
    serverCount: null,
    savedOnServer: null,
    error: null,
  };

  try {
    const st = await navigator.permissions.query({ name: 'notifications' });
    d.permQuery = st.state; // granted / denied / prompt — ده بيتحدّث لحظيًا
  } catch { /* بعض المتصفحات مش بتدعمه */ }

  if (d.swSupported) {
    try {
      const reg = (await navigator.serviceWorker.getRegistration('./')) || (await navigator.serviceWorker.getRegistration());
      if (reg) {
        d.swScope = reg.scope;
        d.swActive = !!reg.active;
        if (d.pushSupported) {
          d.sub = await reg.pushManager.getSubscription();
          if (d.sub) d.keyMatches = sameKey(d.sub.options && d.sub.options.applicationServerKey, VAPID_PUBLIC_KEY);
        }
      }
    } catch (e) { d.error = String(e.message || e); }
  }

  try {
    const rows = await db.getAuth('push_subscriptions?select=id,endpoint');
    d.serverCount = rows.length;
    d.savedOnServer = d.sub ? rows.some((r) => r.endpoint === d.sub.endpoint) : false;
  } catch (e) { d.error = d.error || String(e.message || e); }

  return d;
}

const yes = (v) => (v ? 'أيوه ✓' : 'لأ ✗');

function renderPushState(d) {
  const state = $('pushState');
  const enable = $('pushEnable');
  const off = $('pushOff');
  const check = $('pushCheck');
  const reload = $('pushReload');

  [enable, off, check, reload].forEach((b) => b && b.classList.add('hidden'));

  const permText =
    d.permQuery === 'granted' || d.perm === 'granted'
      ? 'مسموح ✓'
      : d.permQuery === 'denied' || d.perm === 'denied'
        ? 'مقفول ✗'
        : 'لسه ما اتسألش';

  const permChanged = d.permQuery === 'granted' && d.perm !== 'granted';

  state.innerHTML = `
    <span style="display:block">إذن الإشعارات في المتصفح: <b>${permText}</b></span>
    <span style="display:block">الجهاز ده متسجل للإشعارات: <b>${yes(!!d.sub)}</b></span>
    <span style="display:block">أجهزة مسجلة على السيرفر: <b>${d.serverCount === null ? '؟' : d.serverCount}</b></span>
    <span style="display:block">خدمة الإشعارات في الصفحة: <b>${d.swActive ? 'شغالة ✓' : d.swScope ? 'مسجلة بس مش شغالة' : 'مش مسجلة ✗'}</b></span>
    ${d.swScope ? `<span class="small muted" dir="ltr" style="display:block;unicode-bidi:isolate;word-break:break-all;margin-top:2px">${d.swScope}</span>` : ''}
  `;

  if (!d.swSupported || !d.pushSupported || !d.notifSupported) {
    state.insertAdjacentHTML('beforeend', '<span class="small muted">المتصفح ده مش بيدعم الإشعارات. جرّب كروم على أندرويد، أو على الآيفون ضيف الموقع للشاشة الرئيسية الأول.</span>');
    return;
  }

  if (permChanged) {
    state.insertAdjacentHTML('beforeend', '<span class="small" style="display:block;margin-top:6px">الإذن اتغيّر في المتصفح بعد ما الصفحة اتفتحت. اعمل تحديث للصفحة عشان نقراه من جديد.</span>');
    if (reload) reload.classList.remove('hidden');
    return;
  }

  if (d.perm === 'denied' || d.permQuery === 'denied') {
    if (check) check.classList.remove('hidden');
    if (reload) reload.classList.remove('hidden');
    showDeniedHelp();
    return;
  }

  if (isInAppBrowser()) {
    state.insertAdjacentHTML('beforeend', '<span class="small" style="display:block;margin-top:6px">إنت فاتح الصفحة من جوّه تطبيق (فيسبوك أو إنستجرام). الإشعارات مش بتشتغل من هناك — افتح اللوحة في كروم.</span>');
    return;
  }

  if (d.sub && d.perm === 'granted') {
    if (!d.savedOnServer) {
      state.insertAdjacentHTML('beforeend', '<span class="small" style="display:block;margin-top:6px">الجهاز متسجل في المتصفح بس مش محفوظ على السيرفر — بنسجّله تاني.</span>');
      saveSub(d.sub).then(() => refreshPushState()).catch((e) => pushMsg('مش عارف أسجّل الجهاز: ' + e.message, true));
      return;
    }
    if (d.keyMatches === false) {
      state.insertAdjacentHTML('beforeend', '<span class="small" style="display:block;margin-top:6px">تسجيل الجهاز قديم بمفتاح تاني — بنجدّده.</span>');
      if (enable) { enable.classList.remove('hidden'); enable.textContent = 'جدّد تسجيل الجهاز'; }
      return;
    }
    if (off) off.classList.remove('hidden');
    pushMsg('الإشعارات شغالة على الجهاز ده ✓');
    return;
  }

  if (enable) {
    enable.classList.remove('hidden');
    enable.textContent = d.perm === 'granted' ? 'سجّل الجهاز ده للإشعارات' : 'شغّل إشعارات الأوردرات';
  }
}

async function refreshPushState() {
  try {
    const d = await pushDiagnostics();
    renderPushState(d);
  } catch (e) {
    $('pushState').textContent = 'مش عارف أقرا حالة الإشعارات: ' + (e.message || e);
  }
}

async function saveSub(sub) {
  const j = sub.toJSON();
  await upsert('push_subscriptions', {
    endpoint: j.endpoint,
    p256dh: j.keys.p256dh,
    auth: j.keys.auth,
    ua: navigator.userAgent.slice(0, 180),
  }, 'endpoint');
}

async function enablePush() {
  const btn = $('pushEnable');
  const d = await pushDiagnostics().catch(() => null);

  // مقفولة خلاص: مفيش سؤال هيتعرض تاني، فبنوريه الخطوات
  if (d && (d.perm === 'denied' || d.permQuery === 'denied')) {
    showDeniedHelp();
    await refreshPushState();
    return;
  }
  if (isInAppBrowser()) {
    pushMsg('افتح اللوحة في كروم. المتصفح الداخلي لفيسبوك وإنستجرام مش بيدعم الإشعارات.', true);
    return;
  }
  if (d && d.permQuery === 'granted' && d.perm !== 'granted') {
    pushMsg('الإذن اتغيّر في المتصفح — اعمل تحديث للصفحة الأول.', true);
    return;
  }

  btn.disabled = true;
  btn.textContent = 'بنجهّز…';
  try {
    // الإذن مسموح خلاص؟ منسألش تاني، بنروح على التسجيل مباشرة
    if (!(d && d.perm === 'granted')) {
      const perm = await Notification.requestPermission();
      if (perm === 'denied') {
        showDeniedHelp();
        await refreshPushState();
        return;
      }
      if (perm !== 'granted') throw new Error('لازم توافق على الإشعارات من رسالة المتصفح');
    }

    const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
    await navigator.serviceWorker.ready;

    let sub = await reg.pushManager.getSubscription();
    // تسجيل قديم بمفتاح تاني (أو مش متسجل) — بنعمله من الأول
    if (sub && !sameKey(sub.options && sub.options.applicationServerKey, VAPID_PUBLIC_KEY)) {
      await sub.unsubscribe().catch(() => {});
      sub = null;
    }
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY),
      });
    }
    await saveSub(sub);
    pushMsg('تمام — الإشعارات شغالة على الجهاز ده.');
    await refreshPushState();
  } catch (e) {
    const msg = String(e.message || e);
    if (/permission denied|not allowed|Registration failed/i.test(msg)) {
      // المتصفح نفسه رافض التسجيل — بنوريه الخطوات مش رسالة إنجليزي
      pushMsg('المتصفح رفض تسجيل الإشعارات للجهاز ده.', true);
      showDeniedHelp();
      await refreshPushState();
      return;
    }
    pushMsg(/duplicate|conflict/i.test(msg) ? 'الجهاز ده متسجل بالفعل.' : 'مش عارف أفعّل الإشعارات: ' + msg, true);
  } finally {
    btn.disabled = false;
    btn.textContent = 'شغّل إشعارات الأوردرات';
  }
}

async function disablePush() {
  const d = await pushDiagnostics().catch(() => null);
  const sub = d && d.sub;
  if (sub) {
    await db.remove(`push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  pushMsg('اتقفلت الإشعارات على الجهاز ده.');
  await refreshPushState();
}

async function sendTestPush() {
  const btn = $('pushTest');
  btn.disabled = true;
  btn.textContent = 'بنبعت…';
  try {
    const s = getSession();
    const r = await fetch(PUSH_FN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (s ? s.access_token : '') },
      body: JSON.stringify({ test: true }),
    });
    const d = await r.json().catch(() => ({}));
    if (d.skipped === 'vapid_not_configured') pushMsg('الإشعارات لسه مش متظبطة على السيرفر (مفاتيح VAPID).', true);
    else if (d.ok && d.sent > 0) pushMsg(`اتبعت إشعار تجريبي على ${d.sent} جهاز.`);
    else if (d.ok) pushMsg('مفيش أجهزة مسجلة للإشعارات لسه — دوس «شغّل إشعارات الأوردرات» الأول.', true);
    else pushMsg('الإشعار فشل: ' + (d.error || 'خطأ غير معروف'), true);
  } catch (e) {
    pushMsg('مش عارف أبعت الإشعار: ' + (e.message || e), true);
  } finally {
    btn.disabled = false;
    btn.textContent = 'ابعت إشعار تجريبي';
  }
}

if ($('pushEnable')) {
  $('pushEnable').addEventListener('click', enablePush);
  $('pushTest').addEventListener('click', sendTestPush);
  $('pushOff').addEventListener('click', disablePush);
  if ($('pushCheck')) $('pushCheck').addEventListener('click', refreshPushState);
  if ($('pushReload')) $('pushReload').addEventListener('click', () => location.reload());
  refreshPushState();
}

/* ================= الطلبات ================= */
let orders = [];

async function loadOrders() {
  const list = $('ordersList');
  list.innerHTML = '<div class="panel muted small">بنجيب الطلبات…</div>';
  try {
    orders = await db.getAuth(
      'orders?select=*,order_items(*)&order=created_at.desc&limit=300'
    );
    renderOrders();
  } catch (e) {
    list.innerHTML = `<div class="notice err">مش عارف أجيب الطلبات: ${esc(e.message)}</div>`;
  }
}

function renderOrders() {
  const filter = $('statusFilter').value;
  const rows = orders.filter((o) => !filter || o.status === filter);
  // عدّاد الطلبات اللي لسه ما اتفتحتش — بيبان حتى لو الإشعارات مقفولة
  const unread = orders.filter((o) => !o.opened_at).length;
  $('ordersCount').textContent = unread ? `(${unread} لسه ما اتفتحتش)` : '';
  const dot = $('ordersDot');
  if (dot) dot.classList.toggle('hidden', !unread);
  $('ordersMeta').textContent = `${rows.length} طلب`;
  const list = $('ordersList');

  if (!rows.length) {
    list.innerHTML = '<div class="panel muted">مفيش طلبات هنا لسه.</div>';
    return;
  }

  list.innerHTML = rows
    .map((o) => {
      const st = STATUS[o.status] || STATUS.new;
      const items = (o.order_items || [])
        .map((i) => `<li><span>${esc(i.product_name)} × ${i.qty}</span><b>${money(i.price * i.qty)} ج.م</b></li>`)
        .join('');
      const waMsg = `أهلاً ${o.customer_name}، بخصوص أوردر AURA رقم ${o.code} …`;
      const when = new Date(o.created_at).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' });
      return `
      <article class="order-card${o.opened_at ? '' : ' unread'}" data-id="${o.id}" data-opened="${o.opened_at ? '1' : ''}">
        <div class="order-head">
          <span class="code">${esc(o.code)}</span>
          <span class="when">${esc(when)}</span>
          <span class="st ${st.cls}">${st.label}</span>
          <div class="right">
            <select class="status-sel" data-status="${o.id}">
              ${Object.entries(STATUS)
                .map(([k, v]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${v.label}</option>`)
                .join('')}
            </select>
            <a class="btn sm wa" href="${waLink(o.phone, waMsg)}" target="_blank" rel="noopener">واتساب</a>
          </div>
        </div>
        <div class="order-body">
          <div>
            <div class="kv"><b>الاسم</b><span>${esc(o.customer_name)}</span></div>
            <div class="kv"><b>الموبايل</b><a href="tel:${esc(o.phone)}" class="ltr">${esc(o.phone)}</a></div>
            <div class="kv"><b>العنوان</b><span>${esc(o.address)}</span></div>
            ${o.note ? `<div class="kv"><b>ملاحظة</b><span>${esc(o.note)}</span></div>` : ''}
            <div class="kv"><b>الدفع</b><span>${esc(PAYMENT[o.payment_method] || o.payment_method)}</span></div>
          </div>
          <div>
            <ul class="items-list">${items}</ul>
            <div class="total-row" style="border-top:0;padding-top:6px"><span>الإجمالي</span><span class="price">${money(o.total)} ج.م</span></div>
          </div>
        </div>
      </article>`;
    })
    .join('');

  // أول ما يفتح الطلب بيتعلّم إنه اتفتح، والعدّاد ينقص
  list.querySelectorAll('.order-card').forEach((card) =>
    card.addEventListener('click', async (ev) => {
      if (ev.target.closest('a,select,option,button')) return;
      if (card.dataset.opened === '1') return;
      const id = card.dataset.id;
      card.dataset.opened = '1';
      card.classList.remove('unread');
      const o = orders.find((x) => x.id === id);
      if (o) o.opened_at = new Date().toISOString();
      const unread = orders.filter((x) => !x.opened_at).length;
      $('ordersCount').textContent = unread ? `(${unread} لسه ما اتفتحتش)` : '';
      const dot = $('ordersDot');
      if (dot) dot.classList.toggle('hidden', !unread);
      await db.update(`orders?id=eq.${id}`, { opened_at: new Date().toISOString() }).catch(() => {});
    })
  );

  list.querySelectorAll('[data-status]').forEach((sel) =>
    sel.addEventListener('change', async () => {
      const id = sel.dataset.status;
      const val = sel.value;
      sel.disabled = true;
      try {
        await db.update(`orders?id=eq.${id}`, { status: val, updated_at: new Date().toISOString() });
        const o = orders.find((x) => x.id === id);
        if (o) o.status = val;
        renderOrders();
        toast('اتحدّثت حالة الطلب');
      } catch (e) {
        toast('مش عارف أحدّث الحالة: ' + e.message, true);
        sel.disabled = false;
      }
    })
  );
}

$('statusFilter').addEventListener('change', renderOrders);
$('refreshOrders').addEventListener('click', loadOrders);

/* ================= المنتجات ================= */
let products = [];

async function loadProducts() {
  const box = $('productsList');
  try {
    products = await db.getAuth('products?select=*,product_images(id,path,sort_order)&order=sort_order.asc,created_at.desc');
    $('productsMeta').textContent = `${products.length} منتج`;
    renderProducts();
  } catch (e) {
    box.innerHTML = `<div class="notice err">مش عارف أجيب المنتجات: ${esc(e.message)}</div>`;
  }
}

function renderProducts() {
  const box = $('productsList');
  if (!products.length) {
    box.innerHTML = '<p class="muted">مفيش منتجات. اضغط «+ منتج جديد».</p>';
    return;
  }
  box.innerHTML = products
    .map((p) => {
      const badges = [
        p.is_hidden ? '<span class="st st-cancelled">مخفي</span>' : '',
        p.is_sold_out ? '<span class="st st-shipped">خلص</span>' : '',
        !p.is_hidden && !p.is_sold_out ? '<span class="st st-confirmed">معروض</span>' : '',
      ].join(' ');
      return `
      <div class="prod-row" data-id="${p.id}">
        <img src="${firstImage(p)}" alt="">
        <div class="g">
          <div class="nm">${esc(p.name)}</div>
          <div class="mt">${esc(catLabel(p.category))} · ${money(p.price)} ج.م ${p.old_price ? `<s>${money(p.old_price)}</s>` : ''} · ${(p.product_images || []).length} صورة</div>
          <div style="margin-top:4px">${badges}</div>
        </div>
        <div class="acts">
          <button class="btn sm ghost" data-edit="${p.id}" type="button">تعديل</button>
          <button class="btn sm danger" data-del="${p.id}" type="button">حذف</button>
        </div>
      </div>`;
    })
    .join('');

  box.querySelectorAll('[data-edit]').forEach((b) =>
    b.addEventListener('click', () => openEditor(products.find((p) => p.id === b.dataset.edit)))
  );
  box.querySelectorAll('[data-del]').forEach((b) =>
    b.addEventListener('click', async () => {
      const p = products.find((x) => x.id === b.dataset.del);
      if (!confirm(`حذف «${p.name}» نهائي؟ الصور بتاعته هتتشال كمان.`)) return;
      b.disabled = true;
      try {
        for (const im of p.product_images || []) await deleteImage(im.path);
        await db.remove(`products?id=eq.${p.id}`);
        toast('اتحذف');
        await loadProducts();
      } catch (e) {
        toast('مش عارف أحذف: ' + e.message, true);
        b.disabled = false;
      }
    })
  );
}

$('newProduct').addEventListener('click', () => openEditor(null));

/* ---------- محرر المنتج ---------- */
let editing = null; // {product, removed:[paths], newFiles:[]}

function openEditor(p) {
  editing = { product: p, removed: [], keep: (p?.product_images || []).slice().sort((a, b) => a.sort_order - b.sort_order) };
  const isNew = !p;
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
  <div class="modal-card">
    <div class="modal-head">
      <h3>${isNew ? 'منتج جديد' : 'تعديل المنتج'}</h3>
      <button type="button" data-close>✕</button>
    </div>
    <form id="pform" novalidate>
      <div class="field">
        <label>القسم</label>
        <select id="f_cat">
          ${CATEGORIES.map((c) => `<option value="${c.key}" ${(p?.category || CATEGORIES[0].key) === c.key ? 'selected' : ''}>${c.label}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>اسم المنتج</label>
        <input id="f_name" type="text" maxlength="120" value="${esc(p?.name || '')}" required>
      </div>
      <div class="row-2">
        <div class="field">
          <label>السعر (ج.م)</label>
          <input id="f_price" type="number" min="0" step="1" inputmode="decimal" value="${p ? p.price : ''}" required>
        </div>
        <div class="field">
          <label>السعر القديم <span class="hint">— اختياري</span></label>
          <input id="f_old" type="number" min="0" step="1" inputmode="decimal" value="${p?.old_price ?? ''}">
        </div>
      </div>
      <div class="field">
        <label>سطر قصير تحت الاسم <span class="hint">— بيظهر في الكارت</span></label>
        <input id="f_tag" type="text" maxlength="120" value="${esc(p?.tagline || '')}">
      </div>
      <div class="field">
        <label>الوصف</label>
        <textarea id="f_desc" maxlength="2000">${esc(p?.description || '')}</textarea>
      </div>
      <div class="field">
        <label>ترتيب الظهور <span class="hint">— الأصغر يظهر الأول</span></label>
        <input id="f_sort" type="number" step="1" value="${p?.sort_order ?? 0}">
      </div>
      <div class="switch"><input type="checkbox" id="f_hidden" ${p?.is_hidden ? 'checked' : ''}><label for="f_hidden" style="margin:0">مخفي (مش بيظهر في المتجر)</label></div>
      <div class="switch"><input type="checkbox" id="f_sold" ${p?.is_sold_out ? 'checked' : ''}><label for="f_sold" style="margin:0">خلص من المخزن (بيظهر بس مينفعش يتطلب)</label></div>

      <div class="field">
        <label>الصور <span class="hint">— تختار أكتر من صورة مرة واحدة</span></label>
        <div class="thumb-grid" id="thumbs"></div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px">
          <label class="btn sm ghost" for="f_files" style="cursor:pointer">اختار صور من الجهاز</label>
          <span class="small muted" id="filesNote">مفيش صور مختارة</span>
          <input id="f_files" type="file" accept="image/*" multiple style="position:absolute;width:1px;height:1px;opacity:0;overflow:hidden">
        </div>
        <div class="small muted">الصور بتتصغّر أوتوماتيك قبل الرفع عشان الموقع يفضل سريع.</div>
      </div>

      <div id="pErr" class="notice err hidden"></div>
      <div style="display:flex;gap:10px;margin-top:8px">
        <button class="btn" type="submit" id="pSave">حفظ</button>
        <button class="btn ghost" type="button" data-close>إلغاء</button>
      </div>
    </form>
  </div>`;
  document.body.appendChild(modal);
  modal.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => modal.remove()));
  paintThumbs(modal);

  modal.querySelector('#f_files').addEventListener('change', () => paintThumbs(modal));
  modal.querySelector('#pform').addEventListener('submit', (e) => saveProduct(e, modal));
}

function paintThumbs(modal) {
  const box = modal.querySelector('#thumbs');
  const files = Array.from(modal.querySelector('#f_files').files || []);
  const note = modal.querySelector('#filesNote');
  if (note) {
    const kept = editing.keep.length, fresh = files.length;
    note.textContent = kept + fresh === 0
      ? 'مفيش صور للمنتج — أضف صورة واحدة على الأقل'
      : fresh
        ? `${fresh} ${fresh === 1 ? 'صورة جديدة' : 'صور جديدة'} للرفع${kept ? ` + ${kept} محفوظة` : ''}`
        : `${kept} ${kept === 1 ? 'صورة محفوظة' : 'صور محفوظة'}`;
  }
  box.innerHTML =
    editing.keep
      .map(
        (im) => `<div class="t"><img src="${imageUrl(im.path)}" alt=""><button type="button" data-rm="${im.id}" data-path="${esc(im.path)}">✕</button></div>`
      )
      .join('') +
    files.map((f) => `<div class="t"><img src="${URL.createObjectURL(f)}" alt=""><span style="position:absolute;bottom:0;inset-inline:0;background:rgba(6,39,48,.75);color:#fff;font-size:10px;text-align:center">جديد</span></div>`).join('');

  box.querySelectorAll('[data-rm]').forEach((b) =>
    b.addEventListener('click', () => {
      editing.removed.push({ id: b.dataset.rm, path: b.dataset.path });
      editing.keep = editing.keep.filter((x) => x.id !== b.dataset.rm);
      paintThumbs(modal);
    })
  );
}

async function saveProduct(e, modal) {
  e.preventDefault();
  const err = modal.querySelector('#pErr');
  err.classList.add('hidden');
  const name = modal.querySelector('#f_name').value.trim();
  const price = parseFloat(modal.querySelector('#f_price').value);
  const oldPrice = modal.querySelector('#f_old').value.trim();
  if (name.length < 2) return showErr(err, 'اكتب اسم المنتج');
  if (!Number.isFinite(price) || price < 0) return showErr(err, 'السعر مش صح');
  const payload = {
    name,
    category: modal.querySelector('#f_cat').value,
    price,
    old_price: oldPrice === '' ? null : parseFloat(oldPrice),
    tagline: modal.querySelector('#f_tag').value.trim(),
    description: modal.querySelector('#f_desc').value.trim(),
    sort_order: parseInt(modal.querySelector('#f_sort').value, 10) || 0,
    is_hidden: modal.querySelector('#f_hidden').checked,
    is_sold_out: modal.querySelector('#f_sold').checked,
    updated_at: new Date().toISOString(),
  };

  const btn = modal.querySelector('#pSave');
  btn.disabled = true;
  btn.textContent = 'بيتحفظ…';
  try {
    let productId = editing.product?.id;
    if (productId) {
      await db.update(`products?id=eq.${productId}`, payload);
    } else {
      const created = await db.insert('products', payload);
      productId = created[0].id;
    }

    for (const r of editing.removed) {
      await deleteImage(r.path);
      await db.remove(`product_images?id=eq.${r.id}`);
    }

    const files = Array.from(modal.querySelector('#f_files').files || []);
    let order = editing.keep.length;
    for (const f of files) {
      btn.textContent = `برفع الصور… (${order + 1}/${editing.keep.length + files.length})`;
      const path = await uploadImage(f, productId);
      await db.insert('product_images', { product_id: productId, path, sort_order: order++ });
    }

    toast('اتحفظ');
    modal.remove();
    await loadProducts();
  } catch (ex) {
    console.error(ex);
    showErr(err, 'مش عارف أحفظ: ' + ex.message);
    btn.disabled = false;
    btn.textContent = 'حفظ';
  }
}

function showErr(el, msg) {
  el.textContent = msg;
  el.classList.remove('hidden');
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

/* ================= الحساب ================= */
$('passForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('passErr');
  err.classList.add('hidden');
  const a = $('np1').value;
  const b = $('np2').value;
  if (a.length < 6) return showErr(err, 'كلمة السر لازم ٦ حروف على الأقل');
  if (a !== b) return showErr(err, 'كلمتين السر مش زي بعض');
  try {
    await changePassword(a);
    $('np1').value = '';
    $('np2').value = '';
    toast('اتغيرت كلمة السر');
  } catch (ex) {
    showErr(err, ex.message);
  }
});

/* ================= بدء ================= */
boot();

/* ================= استعادة كلمة السر ================= */
const forgotForm = $('forgotForm');
const resetForm = $('resetForm');
const loginForm = $('loginForm');

$('forgotBtn').addEventListener('click', () => {
  loginForm.classList.add('hidden');
  forgotForm.classList.remove('hidden');
  $('femail').focus();
});

$('backToLogin').addEventListener('click', () => {
  forgotForm.classList.add('hidden');
  resetForm.classList.add('hidden');
  loginForm.classList.remove('hidden');
});

forgotForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('forgotMsg');
  const btn = $('forgotSubmit');
  const email = $('femail').value.trim();
  msg.className = 'notice hidden';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    msg.textContent = 'اكتب إيميل صح';
    msg.className = 'notice err';
    return;
  }
  btn.disabled = true;
  btn.textContent = 'بنبعت…';
  try {
    const redirect = location.origin + location.pathname;
    await requestRecovery(email, redirect);
    msg.textContent = 'لو الإيميل ده عليه حساب، وصلك لينك فيه كلمة سر جديدة. بص في الوارد والسبام كمان.';
    msg.className = 'notice ok';
  } catch (ex) {
    msg.textContent = ex.message;
    msg.className = 'notice err';
  } finally {
    btn.disabled = false;
    btn.textContent = 'ابعت اللينك';
  }
});

function recoveryTokenFromHash() {
  const h = location.hash.startsWith('#') ? location.hash.slice(1) : location.hash;
  const p = new URLSearchParams(h);
  if (p.get('type') !== 'recovery') return '';
  return p.get('access_token') || '';
}

const recoveryToken = recoveryTokenFromHash();

if (recoveryToken) {
  loginBox.classList.remove('hidden');
  app.classList.add('hidden');
  loginForm.classList.add('hidden');
  forgotForm.classList.add('hidden');
  resetForm.classList.remove('hidden');
  history.replaceState(null, '', location.pathname + location.search);

  resetForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('resetMsg');
    msg.className = 'notice hidden';
    const a = $('rp1').value;
    const b = $('rp2').value;
    if (a.length < 6) {
      msg.textContent = 'كلمة السر لازم ٦ حروف على الأقل';
      msg.className = 'notice err';
      return;
    }
    if (a !== b) {
      msg.textContent = 'كلمتين السر مش زي بعض';
      msg.className = 'notice err';
      return;
    }
    const btn = $('resetSubmit');
    btn.disabled = true;
    btn.textContent = 'بنحفظ…';
    try {
      await setPasswordWithToken(recoveryToken, a);
      const email = emailFromToken(recoveryToken);
      msg.textContent = 'اتغيرت كلمة السر. بندخّلك…';
      msg.className = 'notice ok';
      if (email) {
        try {
          await signIn(email, a);
          location.replace(location.pathname);
          return;
        } catch {}
      }
      resetForm.classList.add('hidden');
      loginForm.classList.remove('hidden');
      $('email').value = email;
      $('loginErr').textContent = 'كلمة السر اتغيرت — ادخل بيها.';
      $('loginErr').className = 'notice ok';
    } catch (ex) {
      msg.textContent = ex.message;
      msg.className = 'notice err';
      btn.disabled = false;
      btn.textContent = 'حفظ كلمة السر والدخول';
    }
  });
}
