-- إعدادات المتجر: أرقام التواصل وجملة الشحن — بتتعدل من اللوحة من غير كود
create table if not exists public.settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.settings enable row level security;

drop policy if exists "settings readable by everyone" on public.settings;
create policy "settings readable by everyone" on public.settings
  for select to anon, authenticated using (true);

drop policy if exists "settings admin write" on public.settings;
create policy "settings admin write" on public.settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.settings to anon, authenticated;
grant insert, update, delete on public.settings to authenticated;

insert into public.settings (key, value) values
  ('brand_line', 'watches, Accessories, bags & wallet'),
  ('whatsapp', '01120299223'),
  ('instapay', '01120299223'),
  ('vodafone_cash', '01043317924'),
  ('shipping_note', convert_from(decode('2KfZhNi02K3ZhiDZhNmD2YQg2YXYrdin2YHYuNin2Kog2YXYtdix','base64'),'UTF8'))
on conflict (key) do nothing;

create or replace function public.touch_settings() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_settings();

select key, value from public.settings order by key;
