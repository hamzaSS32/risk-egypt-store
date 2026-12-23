-- RISK EGYPT — Supabase setup
-- Run this once in: Supabase Project -> SQL Editor -> New query -> Run.
-- Safe to re-run.
--
-- After running it, create the owner login:
--   Supabase -> Authentication -> Users -> Add user (email + password).
--   Then turn OFF "Allow new users to sign up" (Authentication -> Sign In / Providers),
--   so only the owner account can ever read orders.

create table if not exists public.orders (
  id bigint generated always as identity primary key,
  order_id text not null unique,
  order_date text not null,
  created_at_iso timestamptz not null default now(),
  customer_name text not null,
  customer_phone text not null,
  governorate text not null,
  address text not null,
  custom_canister_name text default '',
  color text not null,
  size text not null,
  quantity integer not null default 1,
  items jsonb not null default '[]'::jsonb,
  subtotal integer not null default 0,
  shipping integer not null default 0,
  savings integer not null default 0,
  total integer not null default 0,
  payment_method text not null,
  notes text default '',
  eta text default ''
);

-- Basic data-quality rules so junk or abusive rows are rejected by the database.
alter table public.orders drop constraint if exists orders_phone_format;
alter table public.orders add constraint orders_phone_format check (customer_phone ~ '^01[0125][0-9]{8}$');

alter table public.orders drop constraint if exists orders_reasonable_values;
alter table public.orders add constraint orders_reasonable_values check (
  quantity between 1 and 50
  and subtotal >= 0 and shipping >= 0 and total >= 0
  and char_length(customer_name) between 2 and 120
  and char_length(address) between 6 and 500
  and char_length(coalesce(notes, '')) <= 500
  and char_length(coalesce(custom_canister_name, '')) <= 30
);

-- Row Level Security
alter table public.orders enable row level security;

-- Remove the old policy that let ANY website visitor read every customer's
-- name, phone number and address.
drop policy if exists "Allow public read orders" on public.orders;
drop policy if exists "Allow public insert orders" on public.orders;
drop policy if exists "Customers can place orders" on public.orders;
drop policy if exists "Owner can read orders" on public.orders;

-- Customers (anonymous visitors) may only INSERT orders.
create policy "Customers can place orders"
  on public.orders
  for insert
  to anon
  with check (true);

-- Only the signed-in owner account may read orders.
create policy "Owner can read orders"
  on public.orders
  for select
  to authenticated
  using (true);

-- Public order counter for the "First 100 Orders" banner.
-- Returns only a number, never customer data.
create or replace function public.orders_count()
returns bigint
language sql
security definer
set search_path = public
stable
as $$
  select count(*) from public.orders;
$$;

revoke all on function public.orders_count() from public;
grant execute on function public.orders_count() to anon, authenticated;
