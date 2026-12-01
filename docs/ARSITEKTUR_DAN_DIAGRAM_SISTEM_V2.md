# Blueprint Arsitektur, Diagram Sistem, & Spesifikasi RBAC — Pamungkas Collection — Inventory Management System (v3.0)

Dokumen ini merupakan spesifikasi teknis dan operasional resmi **Pamungkas Collection — Inventory Management System (v3.0)** yang disusun berdasarkan:
1. Validasi operasional lapangan bersama **Owner (Pak Salas)**, **Koordinator Produksi (Pak Amin)**, dan tim Pamungkas Collection.
2. Pembaruan tata kelola **Strict RBAC v3.0**: Owner *strict read-only* pada transaksi harian (+ eksklusif Manajemen User), **Admin Produksi sebagai PIC tunggal Waste/Majun (Kg)**, **Admin Gudang** fokus penuh Gudang Kain & Gudang Barang Jadi Grade A & B (QR Hybrid), serta dukungan **Opsi Size (`All Size`, `S`, `M`, `L`, `XL`)** dan **Foto Produk**.
3. Standar akuntansi persediaan **Zero-Leak & Zero-Double-Count Unit-Proportional Valuation**, analitik periode **Harian / Mingguan / Bulanan**, serta katalog **Best-Seller Produk** berbasis Supabase (PostgreSQL + Auth + Storage + RLS).

---

## 1. Flowchart Operasional End-to-End (v3.0)

Prinsip lapangan yang dikunci di v3.0:
- **Tanpa QC cacat di penerimaan kain** (cacat pabrik dideteksi saat digelar di meja *cutting*).
- **Tanpa retur kain utuh ke rak** (1 roll yang di-*scan out* dihabiskan penuh saat *cutting*; sisa besar >1m untuk cadangan permak, sisa perca kecil ditimbang **Kg** oleh **Admin Produksi** sebagai **PIC tunggal Waste/Majun**).
- **Tanpa Afkir/Reject Total & tanpa Approval bertingkat** (barang cacat masuk **Rework/Permak** balik ke penjahit asal -> QC ulang; jika kain cadangan habis baru masuk **Grade B / Obral Cuci Gudang** dan dikirim ke antrean *Pending Scan In* Gudang Jadi).
- **Opsi Size (`All Size`, `S`, `M`, `L`, `XL`) & Foto Produk** mengalir konsisten dari Cutting -> Pembagian Penjahit -> Tempat Uap/Steam -> Gudang Barang Jadi (Grade A & B) -> Analitik Best-Seller.
- **Pengiriman Parsial ke Gudang (`partial_warehouse`)**: barang yang sudah di-*scan in* berpindah nilai asetnya secara proporsional dari WIP ke Gudang Jadi tanpa menghapus sisa WIP yang masih dijahit / di-rework / menunggu scan in.

```mermaid
flowchart TD
    subgraph GUDANG_BAHAN["1. GUDANG BAHAN BAKU KAIN (Admin Gudang)"]
        A1["Kain Datang dari Supplier"] --> A2["Cek Kesesuaian Panjang Yard"]
        A2 --> A3["Input Kain Masuk: Jenis Bahan, Motif/Warna, Foto Motif, Roll, Yard/Roll, Harga/Yard"]
        A3 --> A4["Generate & Cetak QR Unik per Roll (Thermal 58mm + Lakban)"]
        A4 --> A5["Scan In QR -> Simpan di Rak Gudang Kain"]
        A5 --> A6["Naik SPK / Seri (SR) -> Scan Out QR Roll Penuh ke Cutting"]
    end

    subgraph PRODUKSI_WIP["2. PRODUKSI WIP & PIC WASTE/MAJUN (Admin Produksi)"]
        A6 --> B1["Gelar & Cutting (+ Foto Produk & Breakdown Size All Size / S / M / L / XL)"]
        B1 --> B2["Hitung Fisik Akurat -> Input Hasil Cutting (Pcs)"]
        B1 --> B3["Sisa Kain Besar (> 1m): Simpan Cadangan Permak"]
        B1 --> B4["PIC Tunggal Waste/Majun: Timbang Karung Perca (Kg) & Catat Penjualan Sabtu"]
        B2 --> B5["Bagi Garapan Penjahit Dinamis (Internal / CMT) + Size & Varian"]
        B5 --> B6["Proses Jahit + QC In-Process (Sampling Lapangan)"]
    end

    subgraph QC_UAP["3. FINAL QC, REWORK & TEMPAT UAP (Admin Produksi)"]
        B6 --> C1["Setor Hasil Jahit ke Final QC (Double Check)"]
        C1 -->|Lolos Grade A| C2["Input Tempat Uap / Steam (Seri, Model, Motif, Size, Foto, Qty)"]
        C1 -->|Cacat Bisa Diperbaiki| C3["Rework / Permak: Balik ke Penjahit Asal (WIP Terlacak)"]
        C3 -->|Selesai Permak| C1
        C3 -->|Kain Cadangan Habis| C4["Antrean Grade B Obral -> Pending Scan In Gudang Jadi"]
    end

    subgraph GUDANG_JADI["4. GUDANG BARANG JADI — QR HYBRID GRADE A & B (Admin Gudang)"]
        C2 --> D1["Finishing & Packing -> Generate QR Satuan (Grade A)"]
        C4 --> D2["Generate QR Grade B -> Pending Scan In Warehouse"]
        D1 --> D3["Scan In QR Grade A & B ke Rak Warehouse (Anti-Double Scan)"]
        D2 --> D3
        D3 --> D4{"Scan Out Hybrid (Satuan QR / Batch Qty + Anti-Double Scan)"}
        D4 --> D5["Marketplace (Shopee / TikTok Shop / Tokopedia)"]
        D4 --> D6["Cabang Toko (Sambung) / Agen / Grosir / WA"]
        D4 --> D7["Host Live / KOL"]
        D5 -->|COD Gagal / Retur| D8["Retur Masuk -> Cek QC Ulang"]
        D8 --> C1
    end

    subgraph INV_ACC["5. INVENTORY AKSESORIS & SPAREPART (Admin Inventory — Manual)"]
        E1["Pembelian Aksesoris & Sparepart"] --> E2["Input Manual Stok Masuk, Harga Beli & Item Custom"]
        E2 --> E3["Pengeluaran Manual (Alokasi SPK Seri vs Umum/Lantai Jahit) & Stock Opname"]
    end

    subgraph FINANCE_EXEC["6. EKSEKUTIF, VALUASI ZERO-LEAK & BEST-SELLER (Owner & Admin Finance)"]
        F1["Valuasi Aset Proporsional (Kain + Acc + WIP + FG), COGS Terkirim, HPP Efektif Grade A, Overhead Unallocated, Grafik Periode & Best-Seller"]
    end

    A3 -.-> F1
    B4 -.-> F1
    D3 -.-> F1
    D4 -.-> F1
    E3 -.-> F1
```

---

## 2. Use Case Diagram (6 Aktor Internal & Strict RBAC v3.0)

```mermaid
flowchart LR
    subgraph AKTOR["6 Peran Resmi (Akun Login Terpisah)"]
        OWN["Owner (Pak Salas — Read-Only Ops + User Mgmt)"]
        FIN["Admin Finance (Read-Only Finansial)"]
        KOR["Koordinator Produksi (Pak Amin — Supervisi Fisik)"]
        GDG["Admin Gudang (Gudang Kain & Gudang Jadi)"]
        PRD["Admin Produksi (WIP & PIC Waste/Majun)"]
        INV["Admin Inventory (Aksesoris & Sparepart)"]
    end

    subgraph MODUL_AUTH["Keamanan & Manajemen User"]
        UC1["Login Akun Pribadi (Supabase Auth)"]
        UC2["Kelola User, Role & Password (Eksklusif Owner)"]
    end

    subgraph MODUL_EXEC["Dashboard Eksekutif, Valuasi & Analitik"]
        UC3["Valuasi Aset Proporsional Zero-Leak (Rp), COGS & Unallocated Overhead"]
        UC4["HPP per SPK, HPP Efektif Grade A, Grafik Harian/Mingguan/Bulanan & Best-Seller"]
        UC5["Monitoring Operasional Fisik, Rework, Grade B, Waste (Kg) & Audit Log"]
    end

    subgraph MODUL_GUDANG["Modul Gudang Kain & Barang Jadi (Admin Gudang)"]
        UC6["Input Kain (+Harga/Yard, Roll, Foto) + Generate QR + Scan In / Scan Out"]
        UC7["Generate QR & Scan In/Out Gudang Jadi Hybrid Grade A & B (Anti-Double Scan)"]
    end

    subgraph MODUL_PROD["Modul Produksi WIP & Waste (Admin Produksi)"]
        UC8["Cutting (+Opsi Size S/M/L/XL & Foto Produk) + Master & Distribusi Penjahit"]
        UC9["PIC Tunggal Waste/Majun (Timbang Karung Kg & Catat Penjualan Sabtu)"]
        UC10["Final QC (Lolos / Rework / Grade B) & Input Tempat Uap (Steam)"]
    end

    subgraph MODUL_INV["Modul Inventory Aksesoris & Sparepart (Admin Inventory)"]
        UC11["Input Manual Stok Masuk (+Harga Beli), Pengeluaran (SPK / Umum) & Stock Opname"]
        UC12["Pantau Stok Minimum Aksesoris & Sparepart (Pengajuan PO)"]
    end

    OWN --> UC1
    OWN --> UC2
    OWN --> UC3
    OWN --> UC4
    OWN --> UC5
    OWN --> UC12

    FIN --> UC1
    FIN --> UC3
    FIN --> UC4
    FIN --> UC5

    KOR --> UC1
    KOR --> UC5
    KOR --> UC12

    GDG --> UC1
    GDG --> UC6
    GDG --> UC7

    PRD --> UC1
    PRD --> UC8
    PRD --> UC9
    PRD --> UC10

    INV --> UC1
    INV --> UC11
```

---

## 3. Sequence Diagram (Alur Parsial, Grade B Pending Scan In & Anti-Double Scan)

```mermaid
sequenceDiagram
    autonumber
    actor GDG as Admin Gudang
    actor PRD as Admin Produksi
    actor INV as Admin Inventory
    participant SYS as Pamungkas IMS v3.0 + Supabase RLS
    actor KOR as Koordinator Produksi
    actor FIN as Admin Finance
    actor OWN as Owner (Read-Only Ops)

    GDG->>SYS: Input Kain (Motif, Foto, Yard/Roll, Harga/Yard) -> Cetak QR -> Scan In
    GDG->>SYS: Scan Out Roll Penuh untuk SPK/Seri (SR)
    SYS-->>PRD: SPK Aktif di Modul Cutting

    PRD->>SYS: Input Cutting (Pcs, Breakdown Size, Foto Produk) + Waste/Majun (Kg)
    PRD->>SYS: Bagi Garapan ke Penjahit Internal / CMT (per Size & Varian)
    INV->>SYS: Input Manual Pengeluaran Aksesoris (Teralokasi ke Seri SPK / Umum Lantai Jahit)

    PRD->>SYS: Input Final QC (Lolos Grade A / Rework / Grade B)
    PRD->>SYS: Input Barang Lolos ke Tempat Uap (Steam) -> Serah Terima Parsial ke Gudang
    SYS-->>GDG: Batch Grade A & Grade B masuk Antrean Pending Scan In (Status SPK: partial_warehouse)

    GDG->>SYS: Scan In QR Grade A / B ke Rak Gudang Jadi
    SYS->>SYS: Kurangi WIP Proporsional & Tambah Aset FG Ready secara Atomik (Zero-Drift)
    GDG->>SYS: Scan Out Pengiriman (Single QR / Batch Qty) ke Channel Penjualan
    alt QR Sama Ter-Scan Ulang
        SYS-->>GDG: TOLAK 0ms + Alert Merah (Anti-Double Scan)
    end

    SYS-->>KOR: Update Fisik Real-Time (Roll, Yard, Pcs, Size, Waste Kg, Stok Min Acc)
    SYS-->>FIN: Update Valuasi Aset (Rp), WIP Proporsional, COGS, Grafik Periode & Best-Seller
    SYS-->>OWN: Update Dashboard Eksekutif Lengkap (Read-Only Ops) + Kelola User & Role
```

---

## 4. System Architecture Diagram (Supabase + Hosting Portabel)

```mermaid
flowchart TB
    subgraph CLIENT["Perangkat Pengguna (Multi-Device Real-Time)"]
        DEV1["HP / Tablet Operator Gudang & Produksi (Browser + Kamera Scan QR)"]
        DEV2["PC / Laptop Admin (Browser + USB/BT 2D Scanner + Printer Thermal 58mm)"]
        DEV3["Laptop / HP Owner, Koordinator & Admin Finance"]
    end

    subgraph APP["Frontend SPA Portabel (React 19 + TypeScript + Vite + Tailwind v4)"]
        UI1["Auth Gate & Strict RBAC Router (6 Role — Owner Read-Only Ops)"]
        UI2["Lazy Modules: Dashboard & Best-Seller, Gudang Kain, Cutting/Waste/Jahit, QC & Uap, Gudang Jadi, Aksesoris, Valuasi & HPP"]
        UI3["QR Engine (ISO Level H Thermal 58mm) + Anti-Double Scan + Zero-Leak Valuation Engine"]
    end

    subgraph CLOUD["Backend Terpusat (Supabase Platform)"]
        AUTH["Supabase Auth (Email/Password + JWT)"]
        DB[("PostgreSQL + Strict RLS v3.0 + View executive_asset_valuation")]
        STG["Supabase Storage (Foto Motif Kain & Foto Produk)"]
        RT["Supabase Realtime (Sinkronisasi Antar Perangkat)"]
    end

    subgraph HOSTING["Deployment & Portabilitas"]
        GH["GitHub Repo: sim-inventory-pamungkas-collection"]
        VRC["Vercel / Hosting Perusahaan (Migrasi 1-Step via .env)"]
    end

    DEV1 --> APP
    DEV2 --> APP
    DEV3 --> APP
    APP --> AUTH
    APP --> DB
    APP --> STG
    APP --> RT
    GH --> VRC
    VRC --> APP
```

---

## 5. Entity Relationship Diagram / ERD (Basis Data PostgreSQL v3.0)

```mermaid
erDiagram
    PROFILES {
        uuid id PK
        string full_name
        string email UK
        string role "owner|admin_finance|koordinator_produksi|admin_gudang|admin_produksi|admin_inventory"
        boolean is_active
        timestamp created_at
    }

    FABRIC_TYPES {
        uuid id PK
        string name UK "Rayon Motif, Twill, Katun Linen, Brokat"
        timestamp created_at
    }

    FABRIC_MOTIFS {
        uuid id PK
        uuid fabric_type_id FK
        string motif_name "Nama motif / warna polos"
        string photo_url
        numeric price_per_yard "Harga beli per yard (Rp)"
        timestamp created_at
    }

    FABRIC_ROLLS {
        uuid id PK
        uuid motif_id FK
        string qr_code UK "Unik per roll - Anti-Double Scan"
        int roll_number
        numeric yard_length
        numeric unit_price_per_yard
        string rack_location
        string status "pending_scan_in|in_stock|issued_to_cutting"
        timestamp scanned_in_at
        timestamp scanned_out_at
        string issued_spk_seri
    }

    PRODUCTION_SPK {
        uuid id PK
        string seri_code UK "SR-58, SR-59, SR-60, SR-61"
        string model_name "Bella Tunik, Nadine Gamis, Melissa Oneset, Lala Dress"
        uuid motif_id FK
        string product_photo_url
        jsonb size_breakdown "All Size / S / M / L / XL"
        numeric total_yards_issued
        numeric fabric_cost_total_rp
        numeric accessories_cost_allocated_rp
        int cut_pcs_actual
        numeric waste_majun_kg
        string status "cutting|sewing|qc|steam|partial_warehouse|completed"
        timestamp created_at
    }

    SPK_ROLLS {
        uuid id PK
        uuid spk_id FK
        uuid roll_id FK
    }

    TAILORS {
        uuid id PK
        string name
        string type "internal|eksternal_cmt"
        boolean is_active
        timestamp created_at
    }

    SEWING_ASSIGNMENTS {
        uuid id PK
        uuid spk_id FK
        uuid tailor_id FK
        string work_variant
        string size_label "All Size|S|M|L|XL"
        int assigned_pcs
        int passed_qc_pcs
        int rework_pcs
        int grade_b_pcs
        string status "sewing|rework_pending|qc_completed"
        timestamp updated_at
    }

    STEAM_ENTRIES {
        uuid id PK
        uuid spk_id FK
        string seri_code
        string model_name
        string motif_name
        string size_label "All Size|S|M|L|XL"
        string product_photo_url
        int qty_pcs
        boolean packed_and_handed_over
        timestamp entered_at
    }

    FINISHED_GOODS_BATCHES {
        uuid id PK
        uuid spk_id FK
        string batch_code UK
        string seri_code
        string model_name
        string motif_name
        string fabric_type
        string size_label "All Size|S|M|L|XL"
        string product_photo_url
        string motif_photo_url
        string source_type "production|return_restock"
        string grade "grade_a|grade_b"
        int initial_qty
        int scanned_in_qty
        int remaining_qty
        numeric hpp_per_pcs_rp
        timestamp created_at
    }

    FINISHED_GOODS_UNITS {
        uuid id PK
        uuid batch_id FK
        string qr_code UK "Unik per pcs - Anti-Double Scan"
        int unit_seq
        string size_label "All Size|S|M|L|XL"
        string status "pending_scan_in|in_warehouse|shipped|returned_qc"
        string outbound_channel
        string outbound_destination
        timestamp scanned_in_at
        timestamp scanned_out_at
    }

    INVENTORY_ITEMS {
        uuid id PK
        string category "aksesoris|sparepart"
        string name UK
        string unit
        numeric current_stock
        numeric min_stock_alert
        numeric last_buy_price_rp
        boolean is_active
    }

    INVENTORY_TRANSACTIONS {
        uuid id PK
        uuid item_id FK
        string tx_type "in|out|opname"
        numeric qty
        numeric unit_price_rp
        string reference_spk_seri "Null jika Umum / Lantai Jahit"
        string reference_note
        timestamp created_at
    }

    WASTE_LOGS {
        uuid id PK
        uuid spk_id FK
        string seri_code
        numeric weight_kg
        string status "in_sack|sold"
        numeric sold_amount_rp
        timestamp recorded_at
        timestamp sold_at
    }

    AUDIT_LOGS {
        uuid id PK
        uuid actor_id FK
        string actor_role
        string action_code
        string ref_code
        string summary
        timestamp created_at
    }

    FABRIC_TYPES ||--o{ FABRIC_MOTIFS : categorizes
    FABRIC_MOTIFS ||--o{ FABRIC_ROLLS : has_rolls
    FABRIC_MOTIFS ||--o{ PRODUCTION_SPK : used_in
    PRODUCTION_SPK ||--o{ SPK_ROLLS : consumes
    FABRIC_ROLLS ||--o| SPK_ROLLS : assigned_to
    PRODUCTION_SPK ||--o{ SEWING_ASSIGNMENTS : split_to
    TAILORS ||--o{ SEWING_ASSIGNMENTS : works_on
    PRODUCTION_SPK ||--o{ STEAM_ENTRIES : enters_steam
    PRODUCTION_SPK ||--o{ FINISHED_GOODS_BATCHES : produces
    FINISHED_GOODS_BATCHES ||--o{ FINISHED_GOODS_UNITS : contains_units
    PRODUCTION_SPK ||--o{ WASTE_LOGS : generates_waste
    INVENTORY_ITEMS ||--o{ INVENTORY_TRANSACTIONS : tracks_stock
    PROFILES ||--o{ AUDIT_LOGS : performs
```

---

## 6. Matriks Final 6 User, Role, Jobdesk & Strict RBAC (v3.0)

| No | Role | Hak Input (Write — Enforced via Supabase RLS) | Hak Output (Read / Dashboard) | Privasi Harga & Aset |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Owner** (Pak Salas) | **EKSKLUSIF Manajemen User & Role** (`public.profiles` saja). **STRICT READ-ONLY** pada seluruh transaksi operasional harian (tanpa tombol Scan QR / input gudang / input produksi). | **Full Dashboard Eksekutif**: Valuasi Aset Proporsional (Rp), HPP & HPP Efektif Grade A, Grafik Periode (Harian/Mingguan/Bulanan), Peringkat Best-Seller, Unallocated Overhead, Audit Log. | **Akses Penuh** semua angka Rupiah, valuasi aset, COGS & HPP. |
| **2** | **Admin Finance** | **Read-only penuh** (tanpa input operasional & tanpa kelola User/Role). | **Dashboard Finansial & Analitik**: Valuasi Aset Kain, Aksesoris/Sparepart, WIP Proporsional, Barang Jadi, COGS Terkirim, HPP per SPK, Grafik Periode & Best-Seller. | **Akses Penuh** semua angka Rupiah, valuasi aset, COGS & HPP. |
| **3** | **Koordinator Produksi** (Pak Amin) | **Read-only / Supervisi** (tidak input transaksi harian). | Monitoring seluruh alur fisik: stok kain (foto, roll, yard), cutting & size, penjahit, QC/rework/Grade B, uap, gudang jadi, waste (kg), & stok minimum Aksesoris/Sparepart untuk PO. | **Tersembunyi** (hanya satuan fisik: Roll, Yard, Pcs, Kg). |
| **4** | **Admin Gudang** | 1. **Gudang Kain**: input kain masuk (+harga/yard, roll, foto, yard/roll), cetak QR, **Scan In** & **Scan Out** roll ke cutting.<br>2. **Gudang Jadi**: cetak QR & **Scan In / Scan Out Hybrid** untuk **Grade A & Grade B** (Anti-Double Scan).<br>*(Tidak memiliki tugas Waste/Majun).* | Stok & riwayat mutasi Gudang Bahan Baku dan Gudang Barang Jadi (termasuk antrean *Pending Scan In* Grade A & B). | Hanya mengisi **harga/yard** di form kain masuk; **tidak melihat** total valuasi aset Rp & HPP. |
| **5** | **Admin Produksi** | 1. **Cutting**: input hasil cutting akurat (pcs), **opsi Size (`All Size`/`S`/`M`/`L`/`XL`)**, & **foto produk**.<br>2. **PIC Tunggal Waste/Majun (Kg)**: catat timbangan karung perca & konfirmasi penjualan hari Sabtu (`waste_logs`).<br>3. **Penjahit, QC & Uap**: master penjahit dinamis, bagi garapan per size, Final QC/Rework/Grade B, & input Tempat Uap. | SPK berjalan, breakdown size, distribusi penjahit, antrean Rework, log Waste/Majun (Kg), & daftar masuk Tempat Uap. | **Tersembunyi sepenuhnya**. |
| **6** | **Admin Inventory** | 1. Input manual stok masuk & **harga beli** Aksesoris & Sparepart.<br>2. Form pengeluaran manual (teralokasi ke Seri SPK **atau** *Umum / Lantai Jahit*).<br>3. Tambah item custom & Stock Opname berkala. | Daftar stok, mutasi, & peringatan stok minimum Aksesoris (9 item default) + Sparepart (2 item default) + item custom. | Hanya mengisi **harga beli satuan** di form input; **tidak melihat** total valuasi aset Rp & HPP. |

---

## 7. Rumus Akuntansi Valuasi Aset Zero-Leak & HPP Realistis (Khusus Owner & Admin Finance)

Sistem v3.0 menerapkan **akuntansi proporsional per unit** agar pengiriman parsial ke gudang (`partial_warehouse`) dan antrean *Pending Scan In* **tidak pernah menyebabkan double-counting maupun hilangnya nilai aset**.

### A. Biaya Produksi & HPP per SPK
1. **Biaya Aksesoris Teralokasi SPK**:
   $$\text{Biaya Acc SPK} = \max\Big(\text{Alokasi SPK},\ \sum_{\text{tx out ber-Seri SPK}} (\text{Qty} \times \text{Harga Satuan})\Big)$$
2. **Total Biaya Produksi SPK**:
   $$\text{Total Biaya SPK} = \text{Biaya Kain Roll Keluar} + \text{Biaya Acc SPK}$$
3. **Live HPP Standar per Pcs** (jika $\text{Cut Pcs Aktual} > 0$):
   $$\text{HPP per Pcs} = \frac{\text{Total Biaya SPK}}{\text{Cut Pcs Aktual}}$$
4. **HPP Efektif Grade A** (dampak realistis jika terdapat produk Grade B obral):
   $$\text{HPP Efektif Grade A} = \frac{\text{Total Biaya SPK}}{\text{Cut Pcs Aktual} - \text{Qty Grade B}}$$

### B. Pemisahan Fisik & Valuasi Proporsional (Zero-Double-Count)
Untuk setiap SPK (hanya menghitung batch produksi `source_type != 'return_restock'`):
- $\text{ScannedIn FG} = \sum \text{batch.scannedInQty}$
- $\text{Pending Scan In} = \sum \max(0,\ \text{batch.initialQty} - \text{batch.scannedInQty})$
- $\text{Ready Warehouse} = \sum \text{batch.remainingQty}$
- $\text{Shipped Pcs} = \max(0,\ \text{ScannedIn FG} - \text{Ready Warehouse})$
- $\text{WIP \& Transit Pcs} = \max(0,\ \text{Cut Pcs Aktual} - \text{ScannedIn FG})$
- $\text{WIP Lantai Produksi} = \max(0,\ \text{WIP \& Transit Pcs} - \text{Pending Scan In})$

Nilai Rupiah tiap ember:
1. **Aset WIP Proporsional SPK**:
   - Jika $\text{Cut Pcs Aktual} > 0$: $\text{WIP Value} = \text{WIP \& Transit Pcs} \times \text{HPP per Pcs}$
   - Jika $\text{Cut Pcs Aktual} = 0$ (baru buka SPK): $\text{WIP Value} = \text{Total Biaya SPK}$
2. **Aset Barang Jadi Ready (Warehouse)**:
   $$\text{FG Ready Value} = \sum (\text{batch.remainingQty} \times \text{Live HPP per Pcs})$$
3. **COGS Barang Terkirim (Keluar Gudang)**:
   $$\text{Shipped COGS} = \sum (\text{Shipped Pcs} \times \text{Live HPP per Pcs})$$

> **Invarian Rekonsiliasi Nol Selisih (Zero-Drift Invariant):**
> $$\text{WIP Value} + \text{FG Ready Value} + \text{Shipped COGS} \equiv \text{Total Biaya SPK}$$
> Contoh nyata `SR-60 Melissa Oneset` (63 cut, HPP Rp 55.050/pcs, Total Biaya Rp 3.468.150):
> `1 Rework (WIP Lantai) + 2 Grade B (Pending Scan In) = 3 WIP/Transit (Rp 165.150)` + `16 Ready Gudang (Rp 880.800)` + `44 Terkirim (Rp 2.422.200)` = **63 Pcs / Rp 3.468.150 (selisih Rp 0)**.

### C. Total Aset Perusahaan & Overhead Tak Teralokasi
1. **Aset Stok Kain**: $\sum_{\text{status}=\text{in\_stock}} (\text{Yard Roll} \times \text{Harga/Yard})$
2. **Aset Stok Aksesoris & Sparepart**: $\sum_{\text{aktif}} (\text{Stok Saat Ini} \times \text{Harga Beli Terakhir})$
3. **Total Nilai Aset Perusahaan**:
   $$\text{Total Aset} = \text{Aset Kain} + \text{Aset Aksesoris \& Sparepart} + \text{Aset WIP Proporsional} + \text{Aset Barang Jadi Ready}$$
4. **Biaya Overhead Tak Teralokasi (*Unallocated Out*)**:
   $$\text{Unallocated Overhead} = \sum_{\text{tx out tanpa Seri SPK}} (\text{Qty} \times \text{Harga Satuan})$$
   Dipisahkan antara **Aksesoris Umum** (benang jahit, benang obras, karet cadangan) dan **Sparepart Mesin** (minyak/grease, jarum) agar Owner & Finance melihat beban *consumables* lantai jahit secara transparan tanpa mendistorsi HPP per seri.

---

## 8. Glosarium Singkat
| Istilah | Arti di Operasional Pamungkas Collection |
| :--- | :--- |
| **SPK / Seri (`SR`)** | Kode urutan produksi (mis. `SR-58`, `SR-60`, `SR-61`) untuk membedakan batch dan melacak HPP akurat meski motif kainnya sama. |
| **Partial Warehouse (`partial_warehouse`)** | Status SPK ketika sebagian baju sudah *Scan In* ke Gudang Jadi sementara sisanya masih di jahit/rework/menunggu scan in — WIP tetap dihitung proporsional. |
| **Pending Scan In** | Baju Grade A atau Grade B yang sudah diserahkan dari produksi/QC namun belum di-*scan in* oleh Admin Gudang (nilainya tetap terlindungi di aset WIP/Transit). |
| **QR Hybrid Barang Jadi** | Setiap pcs (Grade A maupun Grade B) memiliki QR unik untuk *scan* satuan anti-double scan, dilengkapi mode *Batch Qty* untuk pengiriman grosir/cabang. |
| **PIC Tunggal Waste/Majun** | Admin Produksi bertanggung jawab penuh menimbang karung perca (Kg) hasil cutting dan mencatat penjualan hari Sabtu agar tidak ada selisih timbangan. |
| **Unallocated Overhead** | Pemakaian aksesoris umum & sparepart mesin (*Umum / Lantai Jahit*) yang tidak terikat ke satu seri SPK tertentu. |
| **Strict RBAC & RLS** | Proteksi di level UI dan PostgreSQL Row Level Security sehingga Owner bersifat *read-only* pada transaksi harian dan data finansial (Rp/HPP) tersembunyi total dari role non-eksekutif. |
