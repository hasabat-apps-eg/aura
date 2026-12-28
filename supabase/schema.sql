-- ============================================================
-- AURA — متجر الساعات: مخطط قاعدة البيانات وقواعد الأمان
-- Supabase project: xveocaevxcgvkqystpaf (org: hisabatek)
-- شغّل الملف ده كامل في SQL Editor مرة واحدة.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- الأدمن ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

-- ---------- المنتجات ----------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(10,2) not null check (price >= 0),
  old_price numeric(10,2) check (old_price is null or old_price >= 0),
  tagline text not null default '',
  description text not null default '',
  is_hidden boolean not null default false,
  is_sold_out boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  path text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists product_images_product_idx on public.product_images(product_id);

-- ---------- الطلبات ----------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  customer_name text not null,
  phone text not null,
  address text not null,
  note text not null default '',
  payment_method text not null check (payment_method in ('cod','transfer')),
  total numeric(10,2) not null default 0,
  status text not null default 'new' check (status in ('new','confirmed','shipped','delivered','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  price numeric(10,2) not null,
  qty int not null check (qty > 0 and qty <= 20)
);
create index if not exists order_items_order_idx on public.order_items(order_id);

-- ---------- تفعيل RLS ----------
alter table public.admins        enable row level security;
alter table public.products      enable row level security;
alter table public.product_images enable row level security;
alter table public.orders        enable row level security;
alter table public.order_items   enable row level security;

-- ---------- السياسات ----------
drop policy if exists admins_read_self on public.admins;
create policy admins_read_self on public.admins for select to authenticated using (user_id = auth.uid());

drop policy if exists products_public_read on public.products;
create policy products_public_read on public.products for select to anon, authenticated using (is_hidden = false);

drop policy if exists products_admin_read on public.products;
create policy products_admin_read on public.products for select to authenticated using (public.is_admin());

drop policy if exists products_admin_insert on public.products;
create policy products_admin_insert on public.products for insert to authenticated with check (public.is_admin());

drop policy if exists products_admin_update on public.products;
create policy products_admin_update on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists products_admin_delete on public.products;
create policy products_admin_delete on public.products for delete to authenticated using (public.is_admin());

drop policy if exists pi_public_read on public.product_images;
create policy pi_public_read on public.product_images for select to anon, authenticated
  using (public.is_admin() or exists (
    select 1 from public.products p where p.id = product_id and p.is_hidden = false
  ));

drop policy if exists pi_admin_insert on public.product_images;
create policy pi_admin_insert on public.product_images for insert to authenticated with check (public.is_admin());

drop policy if exists pi_admin_update on public.product_images;
create policy pi_admin_update on public.product_images for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists pi_admin_delete on public.product_images;
create policy pi_admin_delete on public.product_images for delete to authenticated using (public.is_admin());

drop policy if exists orders_admin_read on public.orders;
create policy orders_admin_read on public.orders for select to authenticated using (public.is_admin());

drop policy if exists orders_admin_update on public.orders;
create policy orders_admin_update on public.orders for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists oi_admin_read on public.order_items;
create policy oi_admin_read on public.order_items for select to authenticated using (public.is_admin());

-- الزائر: ممنوع يقرأ أو يكتب طلبات مباشرة — الطلب بيمر على الدالة place_order بس
revoke insert, update, delete on public.orders from anon;
revoke insert, update, delete on public.order_items from anon;

-- ---------- دالة إنشاء الطلب (الزائر بينادي عليها بس) ----------
create or replace function public.place_order(
  p_name text,
  p_phone text,
  p_address text,
  p_note text,
  p_payment text,
  p_items jsonb
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_total numeric := 0;
  v_code text;
  v_order_id uuid;
  it jsonb;
  v_prod record;
  v_qty int;
  v_count int := 0;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'no_items';
  end if;
  if jsonb_array_length(p_items) > 20 then
    raise exception 'too_many_items';
  end if;
  if length(coalesce(btrim(p_name), '')) < 2 or length(p_name) > 80 then
    raise exception 'bad_name';
  end if;
  if length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 8 then
    raise exception 'bad_phone';
  end if;
  if length(coalesce(btrim(p_address), '')) < 5 or length(p_address) > 400 then
    raise exception 'bad_address';
  end if;
  if coalesce(length(p_note), 0) > 500 then
    raise exception 'bad_note';
  end if;
  if p_payment not in ('cod', 'transfer') then
    raise exception 'bad_payment';
  end if;

  v_code := 'A-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));

  insert into public.orders (code, customer_name, phone, address, note, payment_method, total)
  values (v_code, btrim(p_name), btrim(p_phone), btrim(p_address), coalesce(p_note, ''), p_payment, 0)
  returning id into v_order_id;

  for it in select * from jsonb_array_elements(p_items) loop
    v_qty := greatest(1, least(20, coalesce((it->>'qty')::int, 1)));
    v_prod := null;
    begin
      select id, name, price, is_hidden, is_sold_out into v_prod
        from public.products where id = (it->>'id')::uuid;
    exception when others then
      v_prod := null;
    end;
    if v_prod.id is null or v_prod.is_hidden or v_prod.is_sold_out then
      raise exception 'product_unavailable';
    end if;
    insert into public.order_items (order_id, product_id, product_name, price, qty)
    values (v_order_id, v_prod.id, v_prod.name, v_prod.price, v_qty);
    v_total := v_total + v_prod.price * v_qty;
    v_count := v_count + 1;
  end loop;

  if v_count = 0 then
    raise exception 'no_items';
  end if;

  update public.orders set total = v_total where id = v_order_id;

  return jsonb_build_object('code', v_code, 'total', v_total);
end $$;

revoke all on function public.place_order(text, text, text, text, text, jsonb) from public;
grant execute on function public.place_order(text, text, text, text, text, jsonb) to anon, authenticated;

-- ---------- صور المنتجات (Storage) ----------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists aura_img_public_read on storage.objects;
create policy aura_img_public_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists aura_img_admin_insert on storage.objects;
create policy aura_img_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists aura_img_admin_update on storage.objects;
create policy aura_img_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists aura_img_admin_delete on storage.objects;
create policy aura_img_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

-- ---------- منتجات تجريبية (بتتمسح من لوحة التحكم) ----------
insert into public.products (id, name, price, old_price, tagline, description, sort_order)
values
  ('11111111-1111-4111-8111-111111111111', 'ساعة AURA كلاسيك — منتج تجريبي', 1850, 2400,
   'ستيل بحزام جلد طبيعي — ٤٠ مم',
   'منتج تجريبي لعرض شكل الصفحة. ده مش منتج حقيقي ومفيش سعر حقيقي. صاحب البراند بيمسحه ويحط منتجاته.',
   1),
  ('22222222-2222-4222-8222-222222222222', 'ساعة AURA سبورت — منتج تجريبي', 2250, null,
   'مقاومة للماء ٥٠ متر — إطار أسود',
   'منتج تجريبي لعرض شكل الصفحة. ده مش منتج حقيقي ومفيش سعر حقيقي.',
   2),
  ('33333333-3333-4333-8333-333333333333', 'ساعة AURA سمارت — منتج تجريبي', 3200, 3800,
   'شاشة AMOLED — إشعارات وعدّاد خطوات',
   'منتج تجريبي لعرض شكل الصفحة. ده مش منتج حقيقي ومفيش سعر حقيقي.',
   3),
  ('44444444-4444-4444-8444-444444444444', 'ساعة AURA سيلفر — منتج تجريبي', 2750, null,
   'لون فضي — إصدار محدود (نموذج «خلص»)',
   'منتج تجريبي بيوضح شكل المنتج اللي خلص من المخزن. ده مش منتج حقيقي.',
   4)
on conflict (id) do nothing;

update public.products set is_sold_out = true where id = '44444444-4444-4444-8444-444444444444';

insert into public.product_images (id, product_id, path, sort_order)
values
  ('a1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'sample/classic.png', 1),
  ('a2222222-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222', 'sample/sport.png', 1),
  ('a3333333-3333-4333-8333-333333333333', '33333333-3333-4333-8333-333333333333', 'sample/smart.png', 1),
  ('a4444444-4444-4444-8444-444444444444', '44444444-4444-4444-8444-444444444444', 'sample/silver.png', 1)
on conflict (id) do nothing;

-- ---------- الصلاحيات (الجدول الجديد في Supabase مش بياخد grants أوتوماتيك) ----------
grant usage on schema public to anon, authenticated;

grant select on public.products to anon;
grant select on public.product_images to anon;

grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.product_images to authenticated;
grant select on public.admins to authenticated;
grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;

-- ---------- الأقسام (ساعات / إكسسوارات / شنط / محافظ) ----------
alter table public.products add column if not exists category text not null default 'watches';
do $$
begin
  alter table public.products add constraint products_category_chk
    check (category in ('watches','accessories','bags','wallets'));
exception when duplicate_object then null;
end $$;
create index if not exists products_category_idx on public.products(category);

update public.products set category = 'watches'
 where id in ('11111111-1111-4111-8111-111111111111',
              '22222222-2222-4222-8222-222222222222',
              '44444444-4444-4444-8444-444444444444');

delete from public.products where id = '33333333-3333-4333-8333-333333333333';

insert into public.products (id, name, price, old_price, tagline, description, sort_order, category)
values
  ('55555555-5555-4555-8555-555555555555', 'حزام جلد إضافي — منتج تجريبي', 350, 450,
   'جلد طبيعي — مقاسات ٢٠ / ٢٢ مم', 'منتج تجريبي لعرض قسم الإكسسوارات. ده مش منتج حقيقي.', 5, 'accessories'),
  ('66666666-6666-4666-8666-666666666666', 'شنطة كتف صغيرة — منتج تجريبي', 1450, null,
   'قماش مقاوم للماء — جيب داخلي', 'منتج تجريبي لعرض قسم الشنط. ده مش منتج حقيقي.', 6, 'bags'),
  ('77777777-7777-4777-8777-777777777777', 'محفظة جلد — منتج تجريبي', 650, 800,
   '٨ كروت — جيب للعملات', 'منتج تجريبي لعرض قسم المحافظ. ده مش منتج حقيقي.', 7, 'wallets')
on conflict (id) do nothing;

insert into public.product_images (id, product_id, path, sort_order)
values
  ('a5555555-5555-4555-8555-555555555555', '55555555-5555-4555-8555-555555555555', 'sample/strap.png', 1),
  ('a6666666-6666-4666-8666-666666666666', '66666666-6666-4666-8666-666666666666', 'sample/bag.png', 1),
  ('a7777777-7777-4777-8777-777777777777', '77777777-7777-4777-8777-777777777777', 'sample/wallet.png', 1)
on conflict (id) do nothing;
