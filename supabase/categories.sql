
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
