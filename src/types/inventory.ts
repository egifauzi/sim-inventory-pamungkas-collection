export type RoleId =
  | 'owner'
  | 'admin_finance'
  | 'koordinator_produksi'
  | 'admin_gudang'
  | 'admin_produksi'
  | 'admin_inventory';

export type TabId =
  | 'dashboard'
  | 'gudang_kain'
  | 'produksi'
  | 'qc_uap'
  | 'gudang_jadi'
  | 'inventory_acc'
  | 'valuasi_hpp';

export type OutboundChannel =
  | 'Shopee'
  | 'TikTok Shop'
  | 'Tokopedia'
  | 'Agen / Grosir / WA'
  | 'Cabang Toko (Sambung)'
  | 'Host Live / KOL';

export type GarmentSize = 'All Size' | 'S' | 'M' | 'L' | 'XL';

export const GARMENT_SIZES: GarmentSize[] = ['All Size', 'S', 'M', 'L', 'XL'];

export type TimeGranularity = 'daily' | 'weekly' | 'monthly';

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  password: string; // digunakan pada mode sandbox lokal; pada Supabase ditangani Supabase Auth
  role: RoleId;
  jobTitle: string;
  isActive: boolean;
  createdAt: string;
}

export interface RoleMeta {
  id: RoleId;
  label: string;
  shortLabel: string;
  actorExample: string;
  badgeClass: string;
  description: string;
  jobdeskSummary: string;
  primaryTab: TabId;
  allowedTabs: TabId[];
  canViewFinancials: boolean; // HANYA true untuk owner & admin_finance
  canManageUsers: boolean;    // HANYA true untuk owner
}

// 1. GUDANG BAHAN BAKU KAIN (PER ROLL)
export interface FabricMotif {
  id: string;
  code: string;
  fabricType: string; // Rayon Motif, Twill, Katun, Brokat, atau Custom
  motifName: string;  // Nama motif atau nama warna jika polos
  colorNote: string;
  photoUrl: string;   // Terkompresi WebP/JPEG atau URL Supabase Storage
  supplierName: string;
  pricePerYard: number; // Diinput Admin Gudang; total valuasi disembunyikan dari non-Owner/Finance
  createdAt: string;
}

export type RollStatus = 'pending_scan_in' | 'in_stock' | 'issued_to_cutting';

export interface FabricRoll {
  id: string;
  motifId: string;
  qrCode: string;     // Unik per roll (contoh: KAIN-SR01-R01) - Anti-Double Scan
  rollNumber: number;
  yardLength: number; // Spesifik tiap roll (misal 150 yd, 134 yd, 148 yd)
  unitPricePerYard: number;
  rackLocation: string;
  status: RollStatus;
  scannedInAt?: string;
  scannedOutAt?: string;
  issuedSpkSeri?: string;
  createdAt: string;
}

// 2. PRODUKSI WIP: SPK/SERI (SR), CUTTING, WASTE MAJUN, & PENJAHIT DINAMIS
export type SpkStage =
  | 'cutting'
  | 'sewing'
  | 'qc'
  | 'steam'
  | 'partial_warehouse'
  | 'completed';

export interface ProductionSpk {
  id: string;
  seriCode: string;   // contoh: SR-60, SR-70
  modelName: string;  // contoh: Melissa, Lala, Bella
  motifId: string;
  motifName: string;
  fabricType: string;
  productPhotoUrl?: string;
  sizeBreakdown?: Partial<Record<GarmentSize, number>>;
  rollIds: string[];
  rollsCount: number;
  totalYardsIssued: number;
  fabricCostTotalRp: number;
  accessoriesCostAllocatedRp: number;
  cutPcsActual: number;       // Hasil hitung fisik akurat memakai alat hitung
  fabricDefectNote: string;   // Cacat pabrik (belang/bolong/misprint) terdeteksi di meja gelar
  remnantLargeNote: string;   // Sisa kain besar (>1m) disimpan untuk cadangan permak
  wasteMajunKg: number;       // Sisa perca kecil ditimbang dalam Kg
  stage: SpkStage;
  createdAt: string;
  updatedAt: string;
}

export type TailorType = 'internal' | 'eksternal_cmt';

export interface Tailor {
  id: string;
  name: string;
  type: TailorType;
  specialtyNote: string;
  isActive: boolean;
  createdAt: string;
}

export interface SewingAssignment {
  id: string;
  spkId: string;
  seriCode: string;
  modelName: string;
  tailorId: string;
  tailorName: string;
  tailorType: TailorType;
  workVariant: string;     // contoh: Polkadot Krem, Polkadot Hitam
  sizeLabel?: GarmentSize;
  assignedPcs: number;
  inProcessQcNote: string; // Sampling QC In-Process lapangan
  passedQcPcs: number;
  reworkPcs: number;       // Sedang dipermak kembali ke penjahit asal
  gradeBPcs: number;       // Kain cadangan habis -> masuk Grade B Obral/Cuci Gudang
  status: 'sewing' | 'rework_pending' | 'qc_completed';
  updatedAt: string;
}

// 3. TEMPAT UAP / STEAM
export interface SteamEntry {
  id: string;
  spkId: string;
  seriCode: string;
  modelName: string;
  motifName: string;
  sizeLabel?: GarmentSize;
  productPhotoUrl?: string;
  qtyPcs: number;
  packedAndHandedOver: boolean; // Diserahkan ke Admin Gudang Barang Jadi setelah packing
  enteredAt: string;
}

// 4. GUDANG BARANG JADI / WAREHOUSE (HYBRID QR)
export interface FinishedGoodsBatch {
  id: string;
  spkId?: string;
  batchCode: string;
  seriCode: string;
  modelName: string;
  motifName: string;
  sizeLabel: string;
  productPhotoUrl?: string;
  motifPhotoUrl?: string;
  fabricType?: string;
  sourceType?: 'production' | 'return_restock';
  grade: 'grade_a' | 'grade_b';
  initialQty: number;
  scannedInQty: number;
  remainingQty: number;
  hppPerPcsRp: number; // Nilai aset per pcs (Bahan + Aksesoris)
  rackLocation: string;
  createdAt: string;
}

export type FgUnitStatus = 'pending_scan_in' | 'in_warehouse' | 'shipped' | 'returned_qc';

export interface FinishedGoodsUnit {
  id: string;
  batchId: string;
  qrCode: string; // Unik per pcs (contoh: FG-SR60-MLS-001)
  unitSeq: number;
  seriCode: string;
  modelName: string;
  motifName: string;
  sizeLabel?: GarmentSize;
  grade: 'grade_a' | 'grade_b';
  status: FgUnitStatus;
  outboundChannel?: OutboundChannel;
  outboundDestination?: string;
  scannedInAt?: string;
  scannedOutAt?: string;
}

export interface OutboundLog {
  id: string;
  refNumber: string;
  batchId: string;
  seriCode: string;
  modelName: string;
  motifName: string;
  grade: 'grade_a' | 'grade_b';
  mode: 'single_qr' | 'batch_qty';
  qty: number;
  channel: OutboundChannel;
  destination: string;
  qrCodesSample: string[];
  createdAt: string;
}

export interface CustomerReturnItem {
  id: string;
  refOrder: string;
  channel: OutboundChannel;
  seriCode: string;
  modelName: string;
  motifName: string;
  qty: number;
  reason: string;
  status: 'menunggu_qc' | 'selesai_qc';
  resolutionNote?: string;
  createdAt: string;
}

// 5. WASTE / MAJUN (KG)
export interface WasteLog {
  id: string;
  spkId?: string;
  seriCode: string;
  weightKg: number;
  status: 'in_sack' | 'sold';
  buyerNote: string; // contoh: Pengepul Sabtu
  soldAmountRp: number;
  recordedAt: string;
  soldAt?: string;
}

// 6. INVENTORY AKSESORIS & SPAREPART (MANUAL TANPA BARCODE)
export type InventoryCategory = 'aksesoris' | 'sparepart';

export interface InventoryItem {
  id: string;
  category: InventoryCategory;
  name: string;
  specification: string;
  unit: string; // Pcs, Cones, Roll, Liter, Bungkus
  currentStock: number;
  minStockAlert: number;
  lastBuyPriceRp: number; // Harga beli satuan
  isDefault: boolean;
  isActive: boolean;
  updatedAt: string;
}

export interface InventoryTransaction {
  id: string;
  itemId: string;
  itemName: string;
  category: InventoryCategory;
  txType: 'in' | 'out' | 'opname';
  qty: number;
  unit: string;
  stockAfter: number;
  unitPriceRp: number;
  referenceSpkSeri?: string;
  note: string;
  actorName: string;
  createdAt: string;
}

// 7. IMMUTABLE AUDIT LOGS
export interface AuditLogEntry {
  id: string;
  seq: number;
  timestamp: string;
  actorName: string;
  actorRole: RoleId;
  actionCode: string;
  refCode: string;
  summary: string;
}

export interface InventoryV2State {
  schemaVersion: 3;
  users: UserAccount[];
  fabricTypes: string[];
  motifs: FabricMotif[];
  rolls: FabricRoll[];
  spks: ProductionSpk[];
  tailors: Tailor[];
  sewingAssignments: SewingAssignment[];
  steamEntries: SteamEntry[];
  fgBatches: FinishedGoodsBatch[];
  fgUnits: FinishedGoodsUnit[];
  outboundLogs: OutboundLog[];
  customerReturns: CustomerReturnItem[];
  wasteLogs: WasteLog[];
  inventoryItems: InventoryItem[];
  inventoryTransactions: InventoryTransaction[];
  scannedRegistry: string[]; // Daftar aksi scan unik (mis. IN:QR, OUT:QR) untuk proteksi Anti-Double Scan 0ms
  auditLogs: AuditLogEntry[];
  lastUpdated: string;
}

// Payload Cetak Label Thermal 58mm
export type ThermalLabelPreset = '58mm_roll_50x40' | '58mm_fg_50x30' | 'sticker_40x30';

export interface ThermalQrItem {
  qrCode: string;
  headerTag: string;
  title: string;
  subtitle: string;
  metaLine1: string;
  metaLine2: string;
}
