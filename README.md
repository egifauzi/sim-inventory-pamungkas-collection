# SIM Inventory — Pamungkas Collection (v2.0)

Sistem Informasi Manajemen Inventori & Tracking Produksi Garmen terpadu untuk **Pamungkas Collection**, dibangun khusus sesuai alur operasional lapangan pabrik: mulai dari penerimaan kain per roll berbasis **QR Code Thermal 58mm**, produksi cutting & jahit (internal/CMT), *double-check* QC/Rework/Grade B, Tempat Uap (Steam), Gudang Barang Jadi (**QR Hybrid** + **Anti-Double Scan**), modul khusus **Inventory Aksesoris & Sparepart** (input manual), hingga **Dashboard Valuasi Seluruh Aset & HPP** khusus Owner dan Admin Finance.

- **Repository**: `https://github.com/egifauzi/sim-inventory-pamungkas-collection.git`
- **Stack**: React 19 + TypeScript + Vite + Tailwind CSS v4 + Supabase (PostgreSQL, Auth, Storage, Realtime)

---

## Dokumentasi Sistem & Visualisasi Diagram

1. **[docs/ARSITEKTUR_DAN_DIAGRAM_SISTEM_V2.md](./docs/ARSITEKTUR_DAN_DIAGRAM_SISTEM_V2.md)** — Flowchart ACC Lapangan, Use Case Diagram 6 Role, Sequence Diagram, System Architecture, ERD PostgreSQL, Matriks RBAC, dan Rumus Valuasi Aset/HPP.
2. **[docs/VISUALISASI_DIAGRAM_V2.html](./docs/VISUALISASI_DIAGRAM_V2.html)** — Halaman visualisasi interaktif siap presentasi Zoom atau cetak PDF untuk Owner & Koordinator Produksi.
3. **[supabase/schema.sql](./supabase/schema.sql)** — Skema tabel PostgreSQL lengkap, indeks performa, *unique constraint* Anti-Double Scan, serta kebijakan Row Level Security (RLS) per jabatan.

---

## 6 Role Pengguna Resmi (RBAC)

| Role | Fokus Operasional | Visibilitas Harga & Valuasi |
| :--- | :--- | :--- |
| **Owner** | Dashboard Eksekutif, Valuasi Aset (Rp), Nilai Aset/Pcs, HPP, Manajemen User/Role/Password | **Penuh** |
| **Admin Finance** | Dashboard Valuasi Aset (Rp), Nilai Aset/Pcs, HPP Bahan + Aksesoris (*Read-only*) | **Penuh** |
| **Koordinator Produksi** | Monitoring Produksi, Stok Kain, Barang Jadi, & Stok Aksesoris/Sparepart | Disembunyikan |
| **Admin Gudang** | Scan In/Out Kain per Roll (Foto, Yard, Harga/Yard), Waste (kg), Scan In/Out Barang Jadi (Hybrid) | Harga satuan saat input saja |
| **Admin Produksi** | Input Cutting (pcs), Master & Pembagian Penjahit, QC (Lolos/Rework/Grade B), Input Tempat Uap | Disembunyikan |
| **Admin Inventory** | Input & Pengeluaran Manual Aksesoris & Sparepart (9 aksesoris + 2 sparepart default, tanpa ATK) | Harga beli saat input saja |

---

## Menjalankan & Menghubungkan ke Supabase

1. Instal dependensi:
   ```bash
   npm install
   ```
2. Salin konfigurasi environment:
   ```bash
   cp .env.example .env
   ```
   - Jalankan skrip SQL di `supabase/schema.sql` pada SQL Editor proyek Supabase Anda, lalu buat Storage Bucket publik bernama `fabric-motifs`.
   - Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di `.env` (atau di panel Environment Variables Vercel / Hosting Berbayar Perusahaan).
   - *(Jika `.env` belum diisi, sistem otomatis berjalan dalam Mode Sandbox Lokal Terproteksi dengan 6 akun siap uji).*
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
4. Build untuk produksi:
   ```bash
   npm run build
   ```
