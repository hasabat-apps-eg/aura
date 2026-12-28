// إشعار صاحب المتجر بإيميل لما طلب جديد ينزل.
// بيتبعت من Supabase Edge Function — مفيش أي بيانات دخول في الموقع نفسه.
// الإعدادات كلها من أسرار المشروع:
//   SMTP_HOST (افتراضي smtp.gmail.com) / SMTP_PORT (افتراضي 465)
//   SMTP_USER / SMTP_PASS  ← دول اللي لازم يتضافوا
//   NOTIFY_TO (اختياري: لو عايز الإشعار يوصل لعنوان تاني)
//   PANEL_URL (اختياري)
// لو SMTP_USER أو SMTP_PASS مش موجودين، الدالة بترجع ok من غير ما تبعت حاجة،
// والطلب نفسه بيتحفظ عادي جدًا.

import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SMTP_HOST = Deno.env.get("SMTP_HOST") ?? "smtp.gmail.com";
const SMTP_PORT = Number(Deno.env.get("SMTP_PORT") ?? "465");
const SMTP_USER = Deno.env.get("SMTP_USER") ?? "";
const SMTP_PASS = Deno.env.get("SMTP_PASS") ?? "";
const NOTIFY_TO = Deno.env.get("NOTIFY_TO") ?? SMTP_USER;
const PANEL_URL = Deno.env.get("PANEL_URL") ?? "https://hasabat-apps-eg.github.io/aura/admin.html";

const PAYMENT: Record<string, string> = {
  cod: "الدفع عند الاستلام",
  transfer: "تحويل إنستاباي / فودافون كاش",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const money = (n: number) => Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

type Order = {
  id: string; code: string; customer_name: string; phone: string; address: string;
  note?: string; payment_method: string; total: number; status: string; created_at: string;
  notified_at?: string | null;
};
type Item = { product_name: string; price: number; qty: number };

async function rest(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const text = await r.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!r.ok) throw new Error(`REST ${r.status}: ${typeof data === "string" ? data : JSON.stringify(data)}`);
  return data;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);

  let body: any = {};
  try { body = await req.json(); } catch { body = {}; }

  const record: Order | undefined = body?.record ?? body?.order ?? undefined;
  const orderId: string | undefined = record?.id ?? body?.order_id;

  if (!orderId) return json({ ok: false, error: "no_order_id" }, 400);

  // لو الأسرار ناقصة: منعملش أي حاجة، والطلب يفضل محفوظ زي ما هو
  if (!SMTP_USER || !SMTP_PASS) {
    return json({ ok: true, skipped: "smtp_not_configured", order_id: orderId });
  }

  try {
    // بنقرا الطلب من الداتابيز نفسها (مش من البودي) عشان نضمن إنه حقيقي
    const rows = (await rest(`orders?id=eq.${orderId}&select=*`)) as Order[];
    const order = rows?.[0];
    if (!order) return json({ ok: false, error: "order_not_found" }, 404);
    if (order.notified_at) return json({ ok: true, skipped: "already_notified", order_id: orderId });

    const items = (await rest(
      `order_items?order_id=eq.${orderId}&select=product_name,price,qty`,
    )) as Item[];

    const pay = PAYMENT[order.payment_method] ?? order.payment_method;
    const subject = `طلب جديد ${order.code} — ${money(order.total)} ج.م`;

    const lines = items.map(
      (i) => `• ${i.product_name} × ${i.qty} — ${money(i.price * i.qty)} ج.م`,
    );

    const text = [
      `طلب جديد على AURA`,
      ``,
      `رقم الطلب: ${order.code}`,
      `الاسم: ${order.customer_name}`,
      `الموبايل: ${order.phone}`,
      `العنوان: ${order.address}`,
      order.note ? `ملاحظة: ${order.note}` : null,
      `الدفع: ${pay}`,
      ``,
      `المنتجات:`,
      ...lines,
      ``,
      `الإجمالي: ${money(order.total)} ج.م`,
      ``,
      `افتح اللوحة: ${PANEL_URL}`,
    ].filter((l) => l !== null).join("\n");

    const html = `<!doctype html><html dir="rtl" lang="ar"><body style="margin:0;background:#f8f5ef;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#10262d">
  <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e6e7e7">
    <div style="background:#00303c;color:#fff;padding:16px 20px;font-size:18px">طلب جديد — ${esc(order.code)}</div>
    <div style="padding:20px">
      <p style="margin:0 0 14px;font-size:20px"><b>${money(order.total)} ج.م</b> — ${esc(pay)}</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <tr><td style="padding:6px 0;color:#6d7d81;width:90px">الاسم</td><td>${esc(order.customer_name)}</td></tr>
        <tr><td style="padding:6px 0;color:#6d7d81">الموبايل</td><td><a href="tel:${esc(order.phone)}" style="color:#00546c">${esc(order.phone)}</a></td></tr>
        <tr><td style="padding:6px 0;color:#6d7d81">العنوان</td><td>${esc(order.address)}</td></tr>
        ${order.note ? `<tr><td style="padding:6px 0;color:#6d7d81">ملاحظة</td><td>${esc(order.note)}</td></tr>` : ""}
      </table>
      <hr style="border:0;border-top:1px solid #e6e7e7;margin:16px 0">
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        ${items.map((i) => `<tr><td style="padding:6px 0">${esc(i.product_name)} × ${i.qty}</td><td style="padding:6px 0;text-align:left;white-space:nowrap">${money(i.price * i.qty)} ج.م</td></tr>`).join("")}
      </table>
      <p style="margin:16px 0 0;font-size:16px"><b>الإجمالي: ${money(order.total)} ج.م</b></p>
      <p style="margin:22px 0 0"><a href="${esc(PANEL_URL)}" style="display:inline-block;background:#00546c;color:#fff;padding:11px 18px;text-decoration:none">افتح لوحة الطلبات</a></p>
    </div>
  </div>
</body></html>`;

    const client = new SMTPClient({
      connection: { hostname: SMTP_HOST, port: SMTP_PORT, tls: true, auth: { username: SMTP_USER, password: SMTP_PASS } },
    });
    try {
      await client.send({
        from: `AURA <${SMTP_USER}>`,
        to: NOTIFY_TO,
        subject,
        content: text,
        html,
      });
    } finally {
      await client.close();
    }

    // بنعلّم الطلب إن الإشعار اتبعت عشان ما يتبعتش مرتين
    await rest(`orders?id=eq.${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({ notified_at: new Date().toISOString() }),
      headers: { Prefer: "return=minimal" },
    });

    return json({ ok: true, sent: true, order_id: orderId, to: NOTIFY_TO });
  } catch (e) {
    console.error("order-notify failed", e);
    return json({ ok: false, error: String((e as Error)?.message ?? e) }, 500);
  }
});
