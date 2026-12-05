-- نفّذ هذا النص في Supabase SQL Editor بعد إنشاء مشروعك.
create extension if not exists pgcrypto;
create table public.marketers (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null,
 phone text,
 created_at timestamptz not null default now()
);
create table public.orders (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 marketer_id uuid not null references public.marketers(id) on delete cascade,
 product text not null,
 sale_amount numeric(12,2) not null check (sale_amount > 0),
 commission_rate numeric(5,2) not null check (commission_rate between 0 and 100),
 commission_amount numeric(12,2) not null check (commission_amount >= 0),
 order_date date not null default current_date,
 created_at timestamptz not null default now()
);
create table public.payments (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 marketer_id uuid not null references public.marketers(id) on delete cascade,
 amount numeric(12,2) not null check (amount > 0),
 paid_at timestamptz not null default now()
);
alter table public.marketers enable row level security;
alter table public.orders enable row level security;
alter table public.payments enable row level security;
create policy "owner manages own marketers" on public.marketers for all to authenticated using (owner_id=auth.uid()) with check (owner_id=auth.uid());
create policy "owner manages own orders" on public.orders for all to authenticated using (owner_id=auth.uid()) with check (owner_id=auth.uid());
create policy "owner manages own payments" on public.payments for all to authenticated using (owner_id=auth.uid()) with check (owner_id=auth.uid());
-- بعد إنشاء حساب الإدارة من لوحة Supabase: عطّل التسجيل العام من Authentication > Settings > Signups.
