-- =============================================================================
-- SIM INVENTORY PAMUNGKAS COLLECTION v2.0 — SUPABASE POSTGRESQL SCHEMA & RLS
-- =============================================================================
-- Mencakup:
-- 1. 6 Role Resmi (owner, admin_finance, koordinator_produksi, admin_gudang,
--    admin_produksi, admin_inventory)
-- 2. Gudang Bahan Baku Kain per Roll (Foto Motif, Yard spesifik/roll, Harga/Yard,
--    QR unik Anti-Double Scan)
-- 3. Produksi WIP: SPK/Seri (SR), Hasil Cutting Akurat (Pcs), Waste/Majun (Kg),
--    Master Penjahit Dinamis (Internal & Eksternal CMT), Pembagian Garapan
-- 4. QC (In-Process & Final), Rework/Permak, Grade B (Tanpa Afkir/Approval),
--    dan Input Tempat Uap/Steam (Seri, Model, Motif, Pcs)
-- 5. Gudang Barang Jadi / Warehouse (QR Hybrid Satuan & Batch + Anti-Double Scan)
-- 6. Inventory Aksesoris & Sparepart Manual (Harga Beli, Custom Item, Opname)
-- 7. Proteksi Privasi Harga & Valuasi Aset (Hanya Owner & Admin Finance)
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. PROFILES & ROLE-BASED ACCESS CONTROL (6 ROLES)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null check (
    role in (
      'owner',
      'admin_finance',
      'koordinator_produksi',
      'admin_gudang',
      'admin_produksi',
      'admin_inventory'
    )
  ),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and is_active = true;
$$;

-- -----------------------------------------------------------------------------
-- 2. MASTER JENIS BAHAN & MOTIF KAIN (GUDANG BAHAN BAKU)
-- -----------------------------------------------------------------------------
create table if not exists public.fabric_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.fabric_motifs (
  id uuid primary key default gen_random_uuid(),
  fabric_type_id uuid not null references public.fabric_types(id) on delete restrict,
  fabric_type_name text not null,
  motif_name text not null,
  color_note text not null default '',
  photo_url text,
  supplier_name text not null default '',
  price_per_yard numeric(14, 2) not null default 0 check (price_per_yard >= 0),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.fabric_rolls (
  id uuid primary key default gen_random_uuid(),
  motif_id uuid not null references public.fabric_motifs(id) on delete cascade,
  qr_code text not null unique, -- Unique Constraint untuk Anti-Double Scan
  roll_number int not null check (roll_number > 0),
  yard_length numeric(10, 2) not null check (yard_length > 0),
  unit_price_per_yard numeric(14, 2) not null default 0 check (unit_price_per_yard >= 0),
  rack_location text not null default 'RAK-A1',
  status text not null default 'pending_scan_in' check (
    status in ('pending_scan_in', 'in_stock', 'issued_to_cutting')
  ),
  scanned_in_at timestamptz,
  scanned_out_at timestamptz,
  issued_spk_seri text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists idx_fabric_rolls_qr on public.fabric_rolls(qr_code);
create index if not exists idx_fabric_rolls_status on public.fabric_rolls(status);
create index if not exists idx_fabric_rolls_motif on public.fabric_rolls(motif_id);

-- -----------------------------------------------------------------------------
-- 3. PRODUKSI SPK / SERI (SR), CUTTING, WASTE MAJUN & PENJAHIT DINAMIS
-- -----------------------------------------------------------------------------
create table if not exists public.production_spk (
  id uuid primary key default gen_random_uuid(),
  seri_code text not null unique, -- contoh: SR-60, SR-70
  model_name text not null,       -- contoh: Melissa, Lala, Bella
  motif_id uuid not null references public.fabric_motifs(id) on delete restrict,
  motif_name text not null,
  fabric_type_name text not null,
  rolls_count int not null default 0,
  total_yards_issued numeric(12, 2) not null default 0,
  fabric_cost_total_rp numeric(16, 2) not null default 0,
  accessories_cost_allocated_rp numeric(16, 2) not null default 0,
  cut_pcs_actual int not null default 0,
  fabric_defect_note text not null default '', -- Cacat pabrik terdeteksi saat gelar cutting
  remnant_large_note text not null default '', -- Sisa kain besar (>1m) cadangan permak
  waste_majun_kg numeric(10, 2) not null default 0,
  status text not null default 'cutting' check (
    status in ('cutting', 'sewing', 'qc', 'steam', 'completed')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_production_spk_seri on public.production_spk(seri_code);
create index if not exists idx_production_spk_status on public.production_spk(status);

create table if not exists public.spk_rolls (
  id uuid primary key default gen_random_uuid(),
  spk_id uuid not null references public.production_spk(id) on delete cascade,
  roll_id uuid not null unique references public.fabric_rolls(id) on delete restrict
);

create table if not exists public.tailors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('internal', 'eksternal_cmt')),
  phone_or_note text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.sewing_assignments (
  id uuid primary key default gen_random_uuid(),
  spk_id uuid not null references public.production_spk(id) on delete cascade,
  seri_code text not null,
  tailor_id uuid not null references public.tailors(id) on delete restrict,
  tailor_name text not null,
  tailor_type text not null,
  work_variant text not null, -- contoh: Polkadot Krem / Polkadot Hitam
  assigned_pcs int not null check (assigned_pcs > 0),
  in_process_qc_note text not null default '',
  passed_qc_pcs int not null default 0,
  rework_pcs int not null default 0,
  grade_b_pcs int not null default 0,
  status text not null default 'sewing' check (
    status in ('sewing', 'rework_pending', 'qc_completed')
  ),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 4. TEMPAT UAP / STEAM & GUDANG BARANG JADI (HYBRID QR + ANTI-DOUBLE SCAN)
-- -----------------------------------------------------------------------------
create table if not exists public.steam_entries (
  id uuid primary key default gen_random_uuid(),
  spk_id uuid not null references public.production_spk(id) on delete cascade,
  seri_code text not null,
  model_name text not null,
  motif_name text not null,
  qty_pcs int not null check (qty_pcs > 0),
  packed_and_handed_over boolean not null default false,
  recorded_by uuid references public.profiles(id),
  entered_at timestamptz not null default now()
);

create table if not exists public.finished_goods_batches (
  id uuid primary key default gen_random_uuid(),
  spk_id uuid references public.production_spk(id) on delete set null,
  batch_code text not null unique,
  seri_code text not null,
  model_name text not null,
  motif_name text not null,
  size_label text not null default 'All Size',
  grade text not null check (grade in ('grade_a', 'grade_b')),
  initial_qty int not null check (initial_qty >= 0),
  remaining_qty int not null check (remaining_qty >= 0),
  hpp_per_pcs_rp numeric(14, 2) not null default 0,
  rack_location text not null default 'WH-JADI-01',
  created_at timestamptz not null default now()
);

create table if not exists public.finished_goods_units (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.finished_goods_batches(id) on delete cascade,
  qr_code text not null unique, -- Unique Constraint untuk Anti-Double Scan
  unit_seq int not null,
  status text not null default 'pending_scan_in' check (
    status in ('pending_scan_in', 'in_warehouse', 'shipped', 'returned_qc')
  ),
  outbound_channel text,
  outbound_destination text,
  scanned_in_at timestamptz,
  scanned_out_at timestamptz
);

create index if not exists idx_fg_units_qr on public.finished_goods_units(qr_code);
create index if not exists idx_fg_units_batch_status on public.finished_goods_units(batch_id, status);

-- -----------------------------------------------------------------------------
-- 5. WASTE / MAJUN LOGS (KONTROL PENJUALAN HARI SABTU)
-- -----------------------------------------------------------------------------
create table if not exists public.waste_logs (
  id uuid primary key default gen_random_uuid(),
  spk_id uuid references public.production_spk(id) on delete set null,
  seri_code text not null,
  weight_kg numeric(10, 2) not null check (weight_kg > 0),
  status text not null default 'in_sack' check (status in ('in_sack', 'sold')),
  buyer_note text not null default '',
  sold_amount_rp numeric(14, 2) not null default 0,
  recorded_at timestamptz not null default now(),
  sold_at timestamptz
);

-- -----------------------------------------------------------------------------
-- 6. MODUL INVENTORY AKSESORIS & SPAREPART (INPUT MANUAL, TANPA BARCODE)
-- -----------------------------------------------------------------------------
create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('aksesoris', 'sparepart')),
  name text not null unique,
  specification text not null default '',
  unit text not null default 'Pcs',
  current_stock numeric(12, 2) not null default 0,
  min_stock_alert numeric(12, 2) not null default 10,
  last_buy_price_rp numeric(14, 2) not null default 0 check (last_buy_price_rp >= 0),
  is_default boolean not null default false,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.inventory_transactions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.inventory_items(id) on delete cascade,
  tx_type text not null check (tx_type in ('in', 'out', 'opname')),
  qty numeric(12, 2) not null,
  stock_after numeric(12, 2) not null,
  unit_price_rp numeric(14, 2) not null default 0,
  reference_note text not null default '',
  actor_name text not null default '',
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 7. IMMUTABLE AUDIT LOGS
-- -----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  actor_name text not null,
  actor_role text not null,
  action_code text not null,
  ref_code text not null,
  summary text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created_at on public.audit_logs(created_at desc);

-- -----------------------------------------------------------------------------
-- 8. SEED DEFAULT MASTER JENIS KAIN & 11 ITEM INVENTORY (9 AKSESORIS + 2 SPAREPART)
-- -----------------------------------------------------------------------------
insert into public.fabric_types (name)
values
  ('Rayon Motif'),
  ('Rayon Polos'),
  ('Twill'),
  ('Katun'),
  ('Brokat')
on conflict (name) do nothing;

insert into public.inventory_items (category, name, specification, unit, current_stock, min_stock_alert, last_buy_price_rp, is_default)
values
  ('aksesoris', 'Benang Jahit', '40/2 Polyester All Color', 'Cones', 120, 30, 14500, true),
  ('aksesoris', 'Benang Obras', 'Polyester Halus Putih/Hitam', 'Cones', 85, 25, 16000, true),
  ('aksesoris', 'Kancing', 'Kancing Kemeja/Daster 18L', 'Pcs', 4500, 1000, 180, true),
  ('aksesoris', 'Resleting', 'Resleting Jepang / Busui 25cm', 'Pcs', 650, 150, 2200, true),
  ('aksesoris', 'Plastik', 'Plastik Packing PP Bening 30x40', 'Pcs', 2800, 500, 350, true),
  ('aksesoris', 'Hangtag', 'Hangtag Pamungkas Collection + Tali', 'Pcs', 3200, 500, 450, true),
  ('aksesoris', 'Label', 'Woven Brand Label Pamungkas', 'Pcs', 3900, 800, 300, true),
  ('aksesoris', 'Size Label', 'Satin Size Tag (All Size / M / L / XL)', 'Pcs', 4100, 800, 150, true),
  ('aksesoris', 'Karet', 'Karet Pinggang Celana / Lengan 2.5cm', 'Roll', 32, 10, 48000, true),
  ('sparepart', 'Minyak / Grease', 'Minyak Mesin Jahit High-Speed Putih', 'Liter', 14, 4, 38000, true),
  ('sparepart', 'Jarum', 'Jarum Mesin Jahit DBx1 #11/#13 & DCx27', 'Bungkus', 45, 12, 18500, true)
on conflict (name) do nothing;

-- -----------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.fabric_types enable row level security;
alter table public.fabric_motifs enable row level security;
alter table public.fabric_rolls enable row level security;
alter table public.production_spk enable row level security;
alter table public.spk_rolls enable row level security;
alter table public.tailors enable row level security;
alter table public.sewing_assignments enable row level security;
alter table public.steam_entries enable row level security;
alter table public.finished_goods_batches enable row level security;
alter table public.finished_goods_units enable row level security;
alter table public.waste_logs enable row level security;
alter table public.inventory_items enable row level security;
alter table public.inventory_transactions enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles: Semua user aktif bisa baca profilnya sendiri; Owner bisa kelola semua user
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.current_user_role() = 'owner');

create policy "profiles_manage_owner_only" on public.profiles
  for all to authenticated
  using (public.current_user_role() = 'owner')
  with check (public.current_user_role() = 'owner');

-- Gudang Kain & Barang Jadi: Admin Gudang bisa Write; Owner, Finance, Koordinator bisa Read
create policy "gudang_read_authorized" on public.fabric_motifs
  for select to authenticated
  using (public.current_user_role() in ('owner', 'admin_finance', 'koordinator_produksi', 'admin_gudang', 'admin_produksi'));

create policy "gudang_write_admin_gudang" on public.fabric_motifs
  for all to authenticated
  using (public.current_user_role() in ('admin_gudang', 'owner'))
  with check (public.current_user_role() in ('admin_gudang', 'owner'));

create policy "rolls_read_authorized" on public.fabric_rolls
  for select to authenticated
  using (public.current_user_role() in ('owner', 'admin_finance', 'koordinator_produksi', 'admin_gudang', 'admin_produksi'));

create policy "rolls_write_admin_gudang" on public.fabric_rolls
  for all to authenticated
  using (public.current_user_role() in ('admin_gudang', 'owner'))
  with check (public.current_user_role() in ('admin_gudang', 'owner'));

-- Produksi WIP: Admin Produksi & Admin Gudang (saat buka SPK scan out) bisa Write; Owner, Finance, Koordinator Read
create policy "spk_read_authorized" on public.production_spk
  for select to authenticated
  using (public.current_user_role() in ('owner', 'admin_finance', 'koordinator_produksi', 'admin_gudang', 'admin_produksi'));

create policy "spk_write_prod_gudang" on public.production_spk
  for all to authenticated
  using (public.current_user_role() in ('admin_produksi', 'admin_gudang', 'owner'))
  with check (public.current_user_role() in ('admin_produksi', 'admin_gudang', 'owner'));

create policy "tailors_read_authorized" on public.tailors
  for select to authenticated
  using (public.current_user_role() in ('owner', 'admin_finance', 'koordinator_produksi', 'admin_produksi'));

create policy "tailors_write_admin_prod" on public.tailors
  for all to authenticated
  using (public.current_user_role() in ('admin_produksi', 'owner'))
  with check (public.current_user_role() in ('admin_produksi', 'owner'));

create policy "sewing_read_authorized" on public.sewing_assignments
  for select to authenticated
  using (public.current_user_role() in ('owner', 'admin_finance', 'koordinator_produksi', 'admin_produksi'));

create policy "sewing_write_admin_prod" on public.sewing_assignments
  for all to authenticated
  using (public.current_user_role() in ('admin_produksi', 'owner'))
  with check (public.current_user_role() in ('admin_produksi', 'owner'));

create policy "steam_read_authorized" on public.steam_entries
  for select to authenticated
  using (public.current_user_role() in ('owner', 'admin_finance', 'koordinator_produksi', 'admin_produksi', 'admin_gudang'));

create policy "steam_write_admin_prod" on public.steam_entries
  for all to authenticated
  using (public.current_user_role() in ('admin_produksi', 'admin_gudang', 'owner'))
  with check (public.current_user_role() in ('admin_produksi', 'admin_gudang', 'owner'));

-- Gudang Barang Jadi
create policy "fg_batches_read_authorized" on public.finished_goods_batches
  for select to authenticated
  using (public.current_user_role() in ('owner', 'admin_finance', 'koordinator_produksi', 'admin_gudang'));

create policy "fg_batches_write_gudang" on public.finished_goods_batches
  for all to authenticated
  using (public.current_user_role() in ('admin_gudang', 'owner'))
  with check (public.current_user_role() in ('admin_gudang', 'owner'));

create policy "fg_units_read_authorized" on public.finished_goods_units
  for select to authenticated
  using (public.current_user_role() in ('owner', 'admin_finance', 'koordinator_produksi', 'admin_gudang'));

create policy "fg_units_write_gudang" on public.finished_goods_units
  for all to authenticated
  using (public.current_user_role() in ('admin_gudang', 'owner'))
  with check (public.current_user_role() in ('admin_gudang', 'owner'));

-- Inventory Aksesoris & Sparepart: Owner, Finance, Koordinator, Admin Inventory bisa Read; Admin Inventory Write
create policy "inv_items_read_authorized" on public.inventory_items
  for select to authenticated
  using (public.current_user_role() in ('owner', 'admin_finance', 'koordinator_produksi', 'admin_inventory'));

create policy "inv_items_write_admin_inv" on public.inventory_items
  for all to authenticated
  using (public.current_user_role() in ('admin_inventory', 'owner'))
  with check (public.current_user_role() in ('admin_inventory', 'owner'));

create policy "inv_tx_read_authorized" on public.inventory_transactions
  for select to authenticated
  using (public.current_user_role() in ('owner', 'admin_finance', 'koordinator_produksi', 'admin_inventory'));

create policy "inv_tx_write_admin_inv" on public.inventory_transactions
  for all to authenticated
  using (public.current_user_role() in ('admin_inventory', 'owner'))
  with check (public.current_user_role() in ('admin_inventory', 'owner'));

-- View Aman khusus Valuasi Aset & HPP (Hanya Owner & Admin Finance)
create or replace view public.executive_asset_valuation
with (security_invoker = true) as
select
  (select coalesce(sum(yard_length * unit_price_per_yard), 0) from public.fabric_rolls where status = 'in_stock') as fabric_stock_value_rp,
  (select coalesce(sum(current_stock * last_buy_price_rp), 0) from public.inventory_items where is_active = true) as accessories_stock_value_rp,
  (select coalesce(sum(fabric_cost_total_rp + accessories_cost_allocated_rp), 0) from public.production_spk where status in ('cutting', 'sewing', 'qc', 'steam')) as wip_value_rp,
  (select coalesce(sum(remaining_qty * hpp_per_pcs_rp), 0) from public.finished_goods_batches) as finished_goods_value_rp
where public.current_user_role() in ('owner', 'admin_finance');
