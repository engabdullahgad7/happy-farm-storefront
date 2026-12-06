-- =====================================================================
-- HAPPY FARM | المزرعة السعيدة — Supabase PostgreSQL Schema
-- Mirrors src/types/store.ts, src/services/orders.ts & src/services/admin.ts 1:1.
-- Paste directly into Supabase SQL Editor to activate Full-Stack production mode.
-- =====================================================================

create table if not exists public.products (
  id text primary key,
  slug text unique not null,
  name_ar text not null,
  name_en text,
  category text not null check (category in ('steaks','daily','artisan','heritage','dairy','poultry')),
  pricing_mode text not null check (pricing_mode in ('per_kg','fixed_unit','daily_market_rate')),
  price_egp numeric(10,2),
  unit_label_ar text not null default 'كجم',
  short_desc_ar text not null,
  badge_ar text,
  cut_options jsonb not null default '[]'::jsonb,
  allowed_weights_kg jsonb default '[0.5, 1, 2]'::jsonb,
  image_path text not null,
  in_stock boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.bundles (
  id text primary key,
  slug text unique not null,
  name_ar text not null,
  kicker_ar text not null,
  summary_ar text not null,
  who_is_it_for_ar text not null,
  highlights_ar jsonb not null default '[]'::jsonb,
  tier text not null check (tier in ('standard','vip')),
  free_delivery_included boolean not null default false,
  image_path text not null,
  sizes jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.delivery_zones (
  id text primary key,
  name_ar text not null,
  fee_egp numeric(10,2) not null,
  free_above_egp numeric(10,2) not null default 2000,
  is_active boolean not null default true
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null,
  customer_name text not null,
  customer_phone text not null,
  delivery_zone text not null,
  address text not null,
  delivery_slot text not null,
  payment_method text not null check (payment_method in ('cod','instapay','ewallet')),
  items_json jsonb not null,
  subtotal_egp numeric(12,2) not null,
  delivery_fee_egp numeric(10,2) not null default 0,
  total_egp numeric(12,2) not null,
  status text not null default 'pending_confirmation' check (status in ('pending_confirmation','confirmed','preparing','delivered')),
  notes text,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (public storefront read + order submit; authenticated admin write)
alter table public.products enable row level security;
alter table public.bundles enable row level security;
alter table public.delivery_zones enable row level security;
alter table public.orders enable row level security;

create policy "Public read products" on public.products for select using (true);
create policy "Admin update products" on public.products for update to authenticated using (true) with check (true);
create policy "Admin insert products" on public.products for insert to authenticated with check (true);

create policy "Public read bundles" on public.bundles for select using (is_active = true);
create policy "Public read delivery zones" on public.delivery_zones for select using (is_active = true);

create policy "Public create order" on public.orders for insert with check (true);
create policy "Admin read orders" on public.orders for select to authenticated using (true);
create policy "Admin update orders" on public.orders for update to authenticated using (true) with check (true);
