// إشعار ويب لصاحب المتجر لما طلب جديد ينزل.
// المفاتيح من أسرار المشروع: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT
// لو الأسرار ناقصة: بترجع ok من غير ما تبعت، والطلب محفوظ عادي.
import * as webpush from "jsr:@negrel/webpush@0.5.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:owner@aura.store";
const PANEL_URL = Deno.env.get("PANEL_URL") ?? "https://hasabat-apps-eg.github.io/aura/admin.html";

const b64uToBytes = (v: string) =>
  Uint8Array.from(atob(v.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const bytesToB64u = (b: Uint8Array) =>
  btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

// مفاتيح VAPID بتتخزن نص (base64url) وبتتحوّل هنا لصيغة JWK اللي المكتبة بتفهمها
function vapidJwks(pub: string, priv: string) {
  const p = b64uToBytes(pub);
  const x = bytesToB64u(p.slice(1, 33));
  const y = bytesToB64u(p.slice(33, 65));
  return {
    publicKey: { kty: "EC", crv: "P-256", x, y, ext: true },
    privateKey: { kty: "EC", crv: "P-256", x, y, d: priv, ext: true },
  };
}

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
const money = (n: number) => Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });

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
  const t = await r.text();
  if (!r.ok) throw new Error(`REST ${r.status}: ${t}`);
  return t ? JSON.parse(t) : null;
}

type Sub = { id: string; endpoint: string; p256dh: string; auth: string };

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);
  const body = await req.json().catch(() => ({} as any));

  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return json({ ok: true, skipped: "vapid_not_configured" });

  let appServer: webpush.ApplicationServer;
  try {
    const vapidKeys = await webpush.importVapidKeys(vapidJwks(VAPID_PUBLIC, VAPID_PRIVATE), { extractable: false });
    appServer = await webpush.ApplicationServer.new({ contactInformation: VAPID_SUBJECT, vapidKeys });
  } catch (e) {
    return json({ ok: false, error: "vapid_invalid: " + String((e as Error)?.message ?? e) }, 500);
  }

  let payload: Record<string, unknown>;
  let orderId: string | null = null;

  if (body?.test) {
    payload = {
      title: "إشعار تجريبي — AURA",
      body: "الإشعارات شغالة على الجهاز ده. هتلاقي هنا كل أوردر جديد.",
      url: PANEL_URL,
      tag: "aura-test",
    };
  } else {
    orderId = body?.record?.id ?? body?.order_id ?? null;
    if (!orderId) return json({ ok: false, error: "no_order_id" }, 400);

    const rows = await rest(`orders?id=eq.${orderId}&select=code,customer_name,phone,total,payment_method,pushed_at`);
    const order = rows?.[0];
    if (!order) return json({ ok: false, error: "order_not_found" }, 404);
    if (order.pushed_at) return json({ ok: true, skipped: "already_pushed" });

    payload = {
      title: `طلب جديد ${order.code}`,
      body: `${order.customer_name} — ${money(order.total)} ج.م`,
      url: PANEL_URL,
      tag: `order-${orderId}`,
    };
  }

  const subs = (await rest("push_subscriptions?select=id,endpoint,p256dh,auth")) as Sub[];
  let sent = 0, pruned = 0, failed = 0;

  for (const s of subs ?? []) {
    try {
      const subscriber = appServer.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } });
      await subscriber.pushTextMessage(JSON.stringify(payload), { ttl: 3600, urgency: webpush.Urgency.High });
      sent++;
    } catch (e) {
      // الاشتراك الميت (الجهاز شال الإشعارات أو غيّر المتصفح) بنمسحه ونكمل
      const gone = typeof (e as any)?.isGone === "function" ? (e as any).isGone() : false;
      if (gone) {
        try { await rest(`push_subscriptions?id=eq.${s.id}`, { method: "DELETE" }); pruned++; }
        catch { failed++; }
      } else {
        failed++;
        console.error("push failed", String((e as Error)?.message ?? e));
      }
    }
  }

  if (orderId && sent > 0) {
    try {
      await rest(`orders?id=eq.${orderId}`, {
        method: "PATCH",
        body: JSON.stringify({ pushed_at: new Date().toISOString() }),
        headers: { Prefer: "return=minimal" },
      });
    } catch { /* مش مشكلة: الإشعار اتبعت خلاص */ }
  }

  return json({ ok: true, sent, pruned, failed, subscriptions: (subs ?? []).length });
});
