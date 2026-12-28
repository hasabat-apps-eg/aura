-- توسيع الأقسام: ساعات رجالي / ساعات حريمي / شوزات / نظارات + الموجود
-- تعديل في المكان: مفيش أي حذف للمنتجات أو الطلبات أو الإعدادات.
alter table public.products drop constraint if exists products_category_chk;

update public.products set category = 'watches-men'
 where id in ('11111111-1111-4111-8111-111111111111',
              '22222222-2222-4222-8222-222222222222')
   and category = 'watches';

update public.products set category = 'watches-women'
 where id = '44444444-4444-4444-8444-444444444444'
   and category = 'watches';

update public.products set category = 'watches-men' where category = 'watches';

alter table public.products alter column category set default 'watches-men';

alter table public.products add constraint products_category_chk
  check (category in ('watches-men','watches-women','shoes','glasses','accessories','bags','wallets'));

update public.settings set value = 'watches, shoes, glasses, accessories, bags & wallet'
 where key = 'brand_line';

update public.settings set value = 'watches-men,watches-women,shoes,glasses,accessories,bags,wallets'
 where key = 'category_order';

insert into public.settings (key, value) values
  ('category_order', 'watches-men,watches-women,shoes,glasses,accessories,bags,wallets')
on conflict (key) do nothing;

select category, count(*) from public.products group by category order by category;
