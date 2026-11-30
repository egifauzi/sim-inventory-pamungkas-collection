# Blueprint Arsitektur, Diagram Sistem, & Spesifikasi RBAC — SIM Inventory Pamungkas Collection (v2.0)

Dokumen ini merupakan spesifikasi teknis dan operasional resmi **SIM Inventory Pamungkas Collection v2.0** yang disusun berdasarkan:
1. Rekaman meeting operasional (~2 jam, Segmen 1 & Segmen 2) bersama **Owner (Pak Salas)**, **Kepala/Koordinator Produksi (Pak Amin)**, dan tim Pamungkas.
2. Revisi visual flowchart dan catatan role (`IMG_6699`, `IMG_6700`, `IMG_6702`).
3. Keputusan teknis final: **Supabase (PostgreSQL + Auth + Storage)**, **QR Hybrid Barang Jadi**, **Valuasi Aset & HPP khusus Owner & Finance**, dan **Repository GitHub khusus** (`sim-inventory-pamungkas-collection`).

---

## 1. Flowchart Operasional End-to-End (Revisi ACC Lapangan)

Alur ini menggantikan alur pitching v1 dengan penyesuaian lapangan 100%:
- **Tanpa QC cacat di penerimaan kain** (belum ada mesin *inspect*; cacat pabrik terdeteksi saat digelar di meja *cutting*).
- **Tanpa retur kain utuh ke rak** (1 roll yang di-*scan out* selalu dihabiskan penuh saat *cutting*; sisa besar >1m disimpan untuk cadangan permak, sisa kecil/perca ditimbang dalam **kg** sebagai **Waste/Majun**).
- **Tanpa Afkir/Reject Total & tanpa Approval bertingkat** (barang cacat masuk **Rework/Permak** balik ke penjahit asal -> QC ulang; jika kain cadangan habis baru masuk **Grade B / Obral Cuci Gudang**).
- **Tambahan tahap Steam/Uap** (input **Seri**, **Model**, **Motif**, **Qty**) dan **Modul Inventory Aksesoris & Sparepart** (input & pengeluaran manual tanpa barcode).

```mermaid
flowchart TD
    subgraph GUDANG_BAHAN["1. PENERIMAAN & GUDANG BAHAN BAKU (Admin Gudang)"]
        A1["Kain Datang dari Supplier"] --> A2["Cek Kesesuaian Panjang Yard"]
        A2 --> A3["Input Kain Masuk: Jenis Bahan Custom, Motif/Warna, Foto Motif, Jumlah Roll, Yard per Roll, Harga per Yard"]
        A3 --> A4["Generate & Cetak QR Unik per Roll (Thermal 58mm + Lakban Transparan)"]
        A4 --> A5["Scan In QR -> Simpan di Rak Gudang Kain"]
        A5 --> A6["Naik SPK / Seri (SR) -> Scan Out QR per Roll (Habis Penuh 1 Roll)"]
    end

    subgraph PRODUKSI_WIP["2. PRODUKSI: CUTTING & JAHIT (Admin Produksi)"]
        A6 --> B1["Gelar & Proses Potong / Cutting (Cacat Pabrik Terdeteksi di Meja Gelar)"]
        B1 --> B2["Hitung Fisik Akurat dgn Alat Hitung -> Input Hasil Cutting (Pcs)"]
        B1 --> B3["Sisa Kain Besar (> 1m): Simpan Cadangan Permak"]
        B1 --> B4["Sisa Kain Kecil / Perca: Timbang & Input Waste / Majun (Kg)"]
        B2 --> B5["Input Pembagian Garapan Penjahit (List Penjahit Dinamis Internal / CMT + Motif Kerja)"]
        B5 --> B6["Proses Jahit + QC In-Process (Sampling Lapangan)"]
    end

    subgraph QC_UAP["3. QUALITY CONTROL, REWORK & STEAM/UAP (Admin Produksi)"]
        B6 --> C1["Setor Hasil Jahit ke Meja Final QC (Double Check)"]
        C1 -->|Lolos Grade A| C2["Input ke Tempat Uap / Steam (Seri SR, Model, Motif, Qty Pcs)"]
        C1 -->|Cacat / Bisa Diperbaiki| C3["Rework / Permak: Balik ke Penjahit Asal (Pakai Kain Cadangan jika Perlu)"]
        C3 -->|Selesai Diperbaiki| C1
        C3 -->|Kain Cadangan Habis| C4["Masuk Stok Grade B (Obral / Cuci Gudang)"]
    end

    subgraph GUDANG_JADI["4. GUDANG BARANG JADI / WAREHOUSE (Admin Gudang)"]
        C2 --> D1["Finishing & Packing Langsung"]
        D1 --> D2["Generate & Cetak QR Barang Jadi (Mode Hybrid) -> Scan In ke Gudang Jadi"]
        D2 --> D3{"Saluran Barang Keluar (Scan Out / Batch Qty + Anti-Double Scan)"}
        D3 --> D4["Marketplace (Shopee / TikTok / Tokopedia)"]
        D3 --> D5["Agen / Grosir / WA / Cabang Toko (mis. Sambung)"]
        D3 --> D6["Host Live / Endorse / KOL"]
        D4 -->|COD Gagal / Komplain| D7["Retur Masuk -> Cek QC Ulang"]
        D7 --> C1
    end

    subgraph INV_ACC["5. INVENTORY AKSESORIS & SPAREPART (Admin Inventory - Manual)"]
        E1["Pembelian Aksesoris & Sparepart (Tanpa ATK)"] --> E2["Input Manual: Kategori, Item Custom, Qty (Pcs/Unit), Harga Beli"]
        E2 --> E3["Form Pengeluaran Manual ke Produksi & Stock Opname Berkala"]
    end

    subgraph FINANCE_EXEC["6. VALUASI ASET, HPP & AUDIT (Owner & Admin Finance Only)"]
        F1["Dashboard Eksekutif & Finance: Valuasi Semua Aset (Rp), HPP Bahan + Aksesoris, Nilai Aset per Pcs, Audit Ledger"]
    end

    A3 -.-> F1
    B4 -.-> F1
    C4 -.-> F1
    D2 -.-> F1
    E2 -.-> F1
```

### Penjelasan Bahasa Awam (Untuk Presentasi Tim Pamungkas)
1. **Kain Datang**: Begitu kain datang, Admin Gudang mencocokkan panjang yard, lalu menginput jenis bahan, motif/warna, foto motif, panjang yard masing-masing roll, dan harga beli per yard. Sistem otomatis membuatkan QR Code unik untuk setiap roll, dicetak di printer thermal 58mm, dilakban bening, ditempel, lalu di-*scan in* masuk rak.
2. **Naik Cutting & Waste**: Saat ada SPK baru (misal `SR 60 Melissa`), Admin Gudang melakukan *scan out* roll yang keluar. Setiap roll yang keluar selalu dihabiskan penuh di meja potong. Setelah dipotong dan dihitung akurat dengan alat hitung fisik, Admin Produksi menginput jumlah pcs potongan yang jadi. Sisa kain besar disimpan untuk permak, sedangkan perca/majun ditimbang (kg) dan dicatat di sistem agar saat dijual hari Sabtu tidak ada selisih timbangan.
3. **Jahit & QC Double Check**: Admin Produksi mencatat pembagian garapan ke masing-masing penjahit (internal maupun borongan/CMT). Saat jahit berlangsung dilakukan *QC in-process*, lalu selesai jahit masuk *Final QC*. Barang lolos masuk ke **Tempat Uap (Steam)** dengan catatan Seri, Model, Motif, dan Qty. Barang cacat dikembalikan ke penjahit asal untuk **Rework/Permak** — jika kain cadangan habis dan tidak bisa diperbaiki, baru masuk stok **Grade B (Cuci Gudang)**.
4. **Barang Jadi (QR Hybrid)**: Selesai uap langsung *packing*, diserahkan ke Admin Gudang untuk dicetak QR dan *scan in* masuk Gudang Barang Jadi. Saat pengiriman keluar (Shopee/TikTok, Agen/Grosir, cabang Sambung, atau Live/KOL), bisa *scan out* satuan (dengan proteksi anti-double scan) atau *batch qty* untuk pengiriman grosir.
5. **Aksesoris & Sparepart (Terpisah, Manual)**: Di dashboard khusus *Inventory*, Admin Inventory mencatat masuk-keluar & harga beli untuk aksesoris (*benang jahit, benang obras, kancing, resleting, plastik, hangtag, label, size label, karet*) dan sparepart mesin (*minyak/grease, jarum*) secara manual tanpa barcode.
6. **Dashboard Valuasi & HPP (Khusus Owner & Finance)**: Semua data harga kain, aksesoris, WIP, dan barang jadi langsung dihitung otomatis menjadi **Nilai Aset Perusahaan (Rp)**, **Nilai Aset per Pcs**, dan **HPP Bahan + Aksesoris** yang **hanya bisa dilihat oleh Owner dan Admin Finance**.

---

## 2. Use Case Diagram (6 Aktor Internal & Hak Akses)

```mermaid
flowchart LR
    subgraph AKTOR["6 Peran Resmi (Akun Login Terpisah)"]
        OWN["Owner (Pak Salas)"]
        FIN["Admin Finance"]
        KOR["Koordinator Produksi (Pak Amin)"]
        GDG["Admin Gudang (Bahan Baku & Barang Jadi)"]
        PRD["Admin Produksi (WIP Lantai Produksi)"]
        INV["Admin Inventory (Aksesoris & Sparepart)"]
    end

    subgraph MODUL_AUTH["Keamanan & Manajemen User"]
        UC1["Login Akun Pribadi (Supabase Auth)"]
        UC2["Kelola User, Role & Reset Password"]
    end

    subgraph MODUL_EXEC["Dashboard Eksekutif & Finansial"]
        UC3["Lihat Dashboard Valuasi Seluruh Aset Perusahaan (Rp)"]
        UC4["Lihat HPP Bahan Baku + Aksesoris & Nilai Aset per Pcs"]
        UC5["Lihat Grafik Produksi, Rework, Grade B, Waste (Kg) & Audit Log"]
    end

    subgraph MODUL_GUDANG["Modul Gudang Kain & Barang Jadi"]
        UC6["Input Kain Masuk (Foto, Yard/Roll, Harga/Yard) + Generate QR + Scan In"]
        UC7["Scan Out Roll Kain ke Cutting (SPK/Seri)"]
        UC8["Input Timbangan Waste / Majun (Kg)"]
        UC9["Generate QR Barang Jadi + Scan In Warehouse"]
        UC10["Scan Out Barang Jadi (Hybrid Satuan / Batch + Anti-Double Scan)"]
    end

    subgraph MODUL_PROD["Modul Produksi WIP"]
        UC11["Input Hasil Cutting Akurat (Pcs)"]
        UC12["Kelola Master Penjahit Dinamis & Input Pembagian Garapan"]
        UC13["Input Hasil QC (Lolos / Rework / Grade B) & Masuk Tempat Uap (Seri, Model, Motif)"]
    end

    subgraph MODUL_INV["Modul Inventory Aksesoris & Sparepart"]
        UC14["Input Manual Stok Masuk, Harga Beli & Item Custom (Aksesoris / Sparepart)"]
        UC15["Input Form Pengeluaran Manual & Stock Opname"]
        UC16["Pantau Stok Kritis Aksesoris & Sparepart (Pengajuan PO)"]
    end

    OWN --> UC1
    OWN --> UC2
    OWN --> UC3
    OWN --> UC4
    OWN --> UC5
    OWN --> UC16

    FIN --> UC1
    FIN --> UC3
    FIN --> UC4
    FIN --> UC5

    KOR --> UC1
    KOR --> UC5
    KOR --> UC16

    GDG --> UC1
    GDG --> UC6
    GDG --> UC7
    GDG --> UC8
    GDG --> UC9
    GDG --> UC10

    PRD --> UC1
    PRD --> UC11
    PRD --> UC12
    PRD --> UC13

    INV --> UC1
    INV --> UC14
    INV --> UC15
```

---

## 3. Sequence Diagram (Urutan Interaksi Lintas Bagian & Anti-Double Scan)

```mermaid
sequenceDiagram
    autonumber
    actor GDG as Admin Gudang
    actor PRD as Admin Produksi
    actor INV as Admin Inventory
    participant SYS as SIM Inventory v2 + Supabase DB
    actor KOR as Koordinator Produksi (Pak Amin)
    actor FIN as Admin Finance
    actor OWN as Owner (Pak Salas)

    GDG->>SYS: Input Kain (Jenis, Motif, Foto, Yard per Roll, Harga/Yard)
    SYS-->>GDG: Generate QR Unik per Roll -> Cetak Thermal 58mm
    GDG->>SYS: Scan In QR Roll Kain ke Rak Gudang
    SYS->>SYS: Validasi Anti-Double Scan + Simpan Audit Log & Valuasi Kain (Rp)

    GDG->>SYS: Scan Out Roll Kain untuk SPK / Seri (1 Roll Habis Penuh)
    SYS-->>PRD: SPK Aktif di Modul Cutting

    PRD->>SYS: Input Hasil Cutting Akurat (Pcs) + Timbangan Waste/Majun (Kg)
    PRD->>SYS: Input Pembagian Garapan per Penjahit (Internal / CMT)
    INV->>SYS: Input Manual Pemakaian Aksesoris (Kancing, Benang, Label, Plastik)

    PRD->>SYS: Input Hasil Final QC (Lolos Grade A / Rework / Grade B)
    alt Ada Barang Rework / Permak
        SYS-->>PRD: Catat Antrean Rework ke Penjahit Asal (Selisih Terlacak 100%)
        PRD->>SYS: Selesaikan Rework (Lolos Ulang atau Pindah Grade B)
    end

    PRD->>SYS: Input Barang Lolos ke Tempat Uap / Steam (Seri, Model, Motif, Qty)
    SYS-->>GDG: Barang Siap Finishing & Packing -> Masuk Antrean Warehouse

    GDG->>SYS: Generate QR Barang Jadi (Hybrid) & Scan In Gudang Barang Jadi
    GDG->>SYS: Scan Out Pengiriman (Marketplace / Grosir / Cabang Sambung / Live)
    alt Barcode Sama Ter-Scan 2x
        SYS-->>GDG: TOLAK + Alert Merah (Anti-Double Scan Protection)
    end

    SYS-->>KOR: Update Real-Time Progres Produksi, Stok Kain, Barang Jadi & Aksesoris
    SYS-->>FIN: Update Real-Time Valuasi Semua Aset (Rp), Nilai Aset/Pcs & HPP
    SYS-->>OWN: Update Dashboard Eksekutif Lengkap + Kontrol Manajemen User
```

---

## 4. System Architecture Diagram (Supabase + Hosting Portabel)

Arsitektur dirancang **standar dan portabel** agar mudah di-deploy sementara ke **Vercel** dan dapat dipindahkan kapan saja ke **hosting berbayar perusahaan** (VPS/Managed Hosting/Custom Domain) hanya dengan mengganti variabel lingkungan (`.env`).

```mermaid
flowchart TB
    subgraph CLIENT["Perangkat Pengguna (Multi-Device Real-Time)"]
        DEV1["HP / Tablet Operator Gudang & Produksi (Browser + Kamera Scan QR)"]
        DEV2["PC / Laptop Admin (Browser + USB/BT 2D Scanner + Printer Thermal 58mm)"]
        DEV3["Laptop / HP Owner, Koordinator & Admin Finance"]
    end

    subgraph APP["Frontend SPA Portabel (React 19 + TypeScript + Vite + Tailwind v4)"]
        UI1["Auth Gate & RBAC Router (6 Role Terpisah)"]
        UI2["Lazy-Loaded Modules: Gudang Kain, Produksi WIP, QC & Uap, Gudang Jadi, Inventory Acc, Executive/Finance"]
        UI3["QR Engine: ISO QR Generator (Thermal 58mm Print CSS) + Hybrid Scanner + Client Image Compressor"]
    end

    subgraph CLOUD["Backend Terpusat (Supabase Platform)"]
        AUTH["Supabase Auth (Email/Password Login + Session JWT)"]
        DB[("PostgreSQL Database + Row Level Security (RLS) per Role + Unique QR Constraint")]
        STG["Supabase Storage (Bucket Foto Motif Kain Terkompresi WebP/JPEG)"]
        RT["Supabase Realtime (Sinkronisasi Instan Antar Perangkat)"]
    end

    subgraph HOSTING["Deployment & Maintenance"]
        GH["GitHub Repo Khusus: egifauzi/sim-inventory-pamungkas-collection"]
        VRC["Hosting Sementara: Vercel (Auto-Deploy) -> Siap Migrasi ke Hosting Berbayar Perusahaan"]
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

## 5. Entity Relationship Diagram / ERD (Basis Data PostgreSQL)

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
        string name UK "Rayon Motif, Twill, Katun, Brokat, Custom"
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
        string status "in_stock|issued_to_cutting"
        timestamp scanned_in_at
        timestamp scanned_out_at
        uuid created_by FK
    }

    PRODUCTION_SPK {
        uuid id PK
        string seri_code UK "SR-60, SR-70"
        string model_name "Melissa, Lala, Bella"
        uuid motif_id FK
        numeric total_yards_issued
        numeric fabric_cost_total_rp
        int cut_pcs_actual
        numeric waste_majun_kg
        string status "cutting|sewing|qc|steam|warehouse"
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
        string work_variant "ex: Polkadot Krem"
        int assigned_pcs
        int passed_qc_pcs
        int rework_pcs
        int grade_b_pcs
        string status "in_progress|qc_checked|rework|completed"
        timestamp updated_at
    }

    STEAM_ENTRIES {
        uuid id PK
        uuid spk_id FK
        string seri_code
        string model_name
        string motif_name
        int qty_pcs
        uuid recorded_by FK
        timestamp entered_at
    }

    FINISHED_GOODS_BATCHES {
        uuid id PK
        uuid spk_id FK
        string seri_code
        string model_name
        string motif_name
        string grade "grade_a|grade_b"
        int initial_qty
        int remaining_qty
        numeric hpp_per_pcs_rp "Nilai aset per pcs (Bahan + Aksesoris)"
        timestamp created_at
    }

    FINISHED_GOODS_UNITS {
        uuid id PK
        uuid batch_id FK
        string qr_code UK "Unik per pcs - Anti-Double Scan"
        string status "in_warehouse|shipped|returned"
        string outbound_channel "Shopee|TikTok|Tokopedia|Grosir/Cabang|Live/KOL"
        string outbound_destination
        timestamp scanned_in_at
        timestamp scanned_out_at
    }

    INVENTORY_ITEMS {
        uuid id PK
        string category "aksesoris|sparepart"
        string name UK "Benang Jahit, Kancing, Resleting, Jarum, dll"
        string unit "pcs|roll|pack|botol|box"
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
        string reference_note "Nomor Seri SPK / Nota Beli"
        uuid actor_id FK
        timestamp created_at
    }

    WASTE_LOGS {
        uuid id PK
        uuid spk_id FK
        numeric weight_kg
        string status "collected|sold"
        numeric sold_price_rp
        uuid recorded_by FK
        timestamp created_at
    }

    AUDIT_LOGS {
        uuid id PK
        uuid actor_id FK
        string actor_role
        string action
        string entity_type
        string ref_code
        jsonb detail_json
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

## 6. Matriks Final 6 User, Role, Jobdesk, Input & Output (RBAC)

Sesuai `IMG_6699`, hasil diskusi produktivitas Segmen 2, dan kebijakan privasi harga:

| No | Role | Akun | Hak Input (Write) | Hak Output (Read / Dashboard) | Privasi Harga & Aset |
| :---: | :--- | :---: | :--- | :--- | :--- |
| **1** | **Owner** (Pak Salas) | 1 | **Manajemen User** (tambah/nonaktifkan user, ubah role, reset password). *Tidak input operasional harian.* | **Full Dashboard Eksekutif**: Semua metrik produksi, stok kain, barang jadi, aksesoris/sparepart, **Valuasi Seluruh Aset Perusahaan (Rp)**, **Nilai Aset per Pcs**, **HPP Bahan + Aksesoris**, Rework, Grade B, Waste (kg), Audit Log. | **Akses Penuh** semua angka Rupiah, valuasi aset, dan HPP. |
| **2** | **Admin Finance** | 1 | *Tidak ada (Read-only).* **Tidak bisa** tambah/edit user, role, atau jobdesk. | **Dashboard Finansial & Aset** (mirip Owner): Valuasi persediaan kain (Rp), valuasi aksesoris & sparepart (Rp), valuasi WIP (Rp), **nilai aset per pcs & total barang jadi (Rp)**, HPP Bahan + Aksesoris, riwayat harga beli, rekap waste majun (kg). | **Akses Penuh** semua angka Rupiah, valuasi aset, dan HPP. |
| **3** | **Koordinator Produksi** (Pak Amin) | 1 | *Supervisi / Monitoring* (tidak input transaksi harian). | Monitoring seluruh alur: stok kain (foto, roll, yard), progres cutting, distribusi penjahit, QC/rework/Grade B, uap, barang jadi, **+ wajib lihat stok Aksesoris & Sparepart** (untuk pengajuan pembelian ke supplier). | **Tersembunyi** (fokus operasional fisik: Roll, Yard, Pcs, Kg). |
| **4** | **Admin Gudang** | 1 | 1. Input kain masuk (jenis custom, motif/warna, foto, roll, yard/roll, harga/yard), generate QR, **Scan In**.<br>2. **Scan Out** roll kain ke cutting.<br>3. Generate QR barang jadi & **Scan In** Warehouse.<br>4. **Scan Out** barang jadi (Hybrid satuan/batch + Anti-Double Scan).<br>5. Input timbangan **Waste/Majun (kg)**. | Daftar stok & riwayat keluar-masuk Gudang Bahan Baku dan Gudang Barang Jadi; notifikasi *double scan*. | Hanya melihat/mengisi **harga satuan per yard di form input**; **tidak melihat** total valuasi aset Rp & HPP. |
| **5** | **Admin Produksi** | 1 | 1. Input hasil cutting akurat (pcs).<br>2. Kelola **Master Penjahit** (tambah/hapus) & input **Pembagian Garapan** jahit.<br>3. Input hasil QC (Lolos / Rework / Grade B) & **Input ke Tempat Uap** (`Seri`, `Model`, `Motif`, `Pcs`). | Daftar SPK berjalan, konversi cutting, distribusi garapan per penjahit, antrean Rework, dan daftar masuk Uap. | **Tersembunyi sepenuhnya**. |
| **6** | **Admin Inventory** | 1 | 1. Input manual stok masuk & **harga beli** Aksesoris & Sparepart.<br>2. Form pengeluaran manual ke produksi.<br>3. Tambah item custom & Stock Opname berkala. | Daftar stok, mutasi, dan peringatan stok minimum untuk **Aksesoris** (*Benang jahit, Benang obras, Kancing, Resleting, Plastik, Hangtag, Label, Size label, Karet*) & **Sparepart** (*Minyak/grease, Jarum*). *(Tanpa ATK)*. | Hanya melihat/mengisi **harga beli satuan di form input**; **tidak melihat** total valuasi aset perusahaan & HPP. |

---

## 7. Rumus Valuasi Aset & HPP (Khusus Owner & Admin Finance)

1. **Nilai Aset Stok Kain Gudang**:
   $$\text{Aset Kain (Rp)} = \sum (\text{Yard Tersisa per Roll} \times \text{Harga Beli per Yard})$$
2. **Nilai Aset Aksesoris & Sparepart**:
   $$\text{Aset Inventory (Rp)} = \sum (\text{Stok Tersedia Item} \times \text{Harga Beli Terakhir})$$
3. **Nilai Aset WIP (Sedang Diproduksi)**:
   $$\text{Aset WIP (Rp)} = \sum (\text{Total Yard Keluar SPK Aktif} \times \text{Harga/Yard} + \text{Aksesoris Terpakai SPK})$$
4. **HPP Bahan & Nilai Aset per Pcs Produk Jadi**:
   $$\text{HPP per Pcs (Rp)} = \frac{\text{Total Biaya Kain SPK (Rp)} + \text{Biaya Aksesoris Terpakai (Rp)}}{\text{Total Pcs Hasil Produksi SPK}}$$
5. **Total Valuasi Aset Barang Jadi (Warehouse)**:
   $$\text{Aset Barang Jadi (Rp)} = \sum (\text{Stok Ready Pcs} \times \text{HPP per Pcs})$$
6. **Total Nilai Aset Perusahaan (Inventory & Produksi)**:
   $$\text{Total Aset (Rp)} = \text{Aset Kain} + \text{Aset Inventory} + \text{Aset WIP} + \text{Aset Barang Jadi}$$

---

## 8. Glosarium Singkat
| Istilah | Arti di Operasional Pamungkas |
| :--- | :--- |
| **SPK / Seri (`SR`)** | Kode urutan naik produksi (contoh: `SR-60 Melissa`, `SR-70 Lala`) untuk membedakan batch walau motif kainnya sama. |
| **QR Hybrid Barang Jadi** | Setiap pcs baju punya QR unik (untuk scan satuan ketat anti-double scan), namun tersedia juga mode *Batch Qty* saat pengiriman grosir puluhan pcs ke cabang (misal Sambung). |
| **Anti-Double Scan** | Proteksi otomatis (validasi klien + *unique constraint* database) yang langsung menolak dan memberi peringatan merah jika kode QR yang sama tidak sengaja ter-scan dua kali. |
| **Rework / Permak** | Baju cacat jahit yang dikembalikan ke penjahit asal untuk diperbaiki menggunakan kain sisa cadangan (>1m), lalu masuk QC ulang. |
| **Grade B** | Baju cacat yang tidak bisa dipermak lagi karena kain cadangan habis; dialihkan ke stok Obral / Cuci Gudang (tidak dibuang). |
| **Waste / Majun (Kg)** | Sisa potongan perca kecil dari meja cutting yang dikarungi, ditimbang (kg), dan dicatat sebagai kontrol penjualan majun mingguan (Sabtu). |
| **RLS (Row Level Security)** | Proteksi keamanan tingkat baris di database PostgreSQL/Supabase agar role operasional tidak pernah bisa mengambil data sensitif (seperti HPP/valuasi aset) bahkan lewat API langsung. |
