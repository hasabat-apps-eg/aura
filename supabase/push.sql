-- إشعارات الويب (Web Push) لأوردرات المتجر + عدّاد الطلبات اللي ما اتفتحتش
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  ua text not null default '',
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push admin all" on public.push_subscriptions;
create policy "push admin all" on public.push_subscriptions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- وقت ما الإشعار يتبعت (يمنع التكرار) ووقت ما صاحب المتجر يفتح الطلب
alter table public.orders add column if not exists pushed_at timestamptz;
alter table public.orders add column if not exists opened_at timestamptz;

create extension if not exists pg_net;

-- بعد أي طلب جديد: نداء غير متزامن للدالة اللي بتبعت الإشعار.
-- لو الدالة وقعت أو الإشعارات مش مفعّلة، الطلب بيتحفظ عادي — النداء مش بيستنى الرد.
create or replace function public.notify_new_order() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform net.http_post(
    url := 'https://xveocaevxcgvkqystpaf.supabase.co/functions/v1/push-notify',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object('type', 'INSERT', 'record', to_jsonb(new)),
    timeout_milliseconds := 5000
  );
  return new;
end $$;

drop trigger if exists orders_notify_push on public.orders;
create trigger orders_notify_push after insert on public.orders
  for each row execute function public.notify_new_order();
