-- عمود بيتحدد لما إيميل الإشعار يتبعت — بيمنع تكرار نفس الإيميل
alter table public.orders add column if not exists notified_at timestamptz;
