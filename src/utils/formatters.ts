import {
  GARMENT_SIZES,
  type AuditLogEntry,
  type FinishedGoodsBatch,
  type GarmentSize,
  type InventoryV2State,
  type OutboundChannel,
  type RoleId,
  type RoleMeta,
  type TabId,
  type TimeGranularity,
} from '../types/inventory';

export const STORAGE_KEY_V2 = 'pamungkas_ims_v3_state';
export const SESSION_KEY_V2 = 'pamungkas_ims_v3_session';

export const ROLE_CONFIG: Record<RoleId, RoleMeta> = {
  owner: {
    id: 'owner',
    label: 'Owner',
    shortLabel: 'Owner',
    actorExample: 'Pak Salas',
    badgeClass: 'bg-[#0F3D3E] text-white',
    description:
      'Read-only operasional harian; akses penuh Valuasi Aset, HPP, Grafik Periode, Best-Seller, serta Kelola User & Role.',
    jobdeskSummary:
      'Read-only operasional • Valuasi Aset, HPP & Best-Seller • Kelola User & Role',
    primaryTab: 'dashboard',
    allowedTabs: [
      'dashboard',
      'valuasi_hpp',
      'gudang_kain',
      'produksi',
      'qc_uap',
      'gudang_jadi',
      'inventory_acc',
    ],
    canViewFinancials: true,
    canManageUsers: true,
  },
  admin_finance: {
    id: 'admin_finance',
    label: 'Admin Finance',
    shortLabel: 'Finance',
    actorExample: 'Divisi Keuangan',
    badgeClass: 'bg-slate-800 text-white',
    description:
      'Read-only Finansial, Valuasi Aset (Rp), HPP Bahan + Aksesoris & Analitik Best-Seller.',
    jobdeskSummary:
      'Read-only Finansial, Valuasi Aset, HPP & Analitik Best-Seller',
    primaryTab: 'valuasi_hpp',
    allowedTabs: ['valuasi_hpp', 'dashboard', 'gudang_kain', 'gudang_jadi', 'inventory_acc'],
    canViewFinancials: true,
    canManageUsers: false,
  },
  koordinator_produksi: {
    id: 'koordinator_produksi',
    label: 'Koordinator Produksi',
    shortLabel: 'Koordinator',
    actorExample: 'Pak Amin',
    badgeClass: 'bg-emerald-800 text-white',
    description:
      'Supervisi operasional fisik lintas divisi & pantau stok aksesoris/sparepart untuk pengajuan PO.',
    jobdeskSummary:
      'Supervisi operasional fisik & pantau stok aksesoris/sparepart',
    primaryTab: 'dashboard',
    allowedTabs: [
      'dashboard',
      'gudang_kain',
      'produksi',
      'qc_uap',
      'gudang_jadi',
      'inventory_acc',
    ],
    canViewFinancials: false,
    canManageUsers: false,
  },
  admin_gudang: {
    id: 'admin_gudang',
    label: 'Admin Gudang',
    shortLabel: 'Admin Gudang',
    actorExample: 'Gudang Kain & Jadi',
    badgeClass: 'bg-amber-800 text-white',
    description:
      'Kelola Gudang Kain (+harga/yard, roll, foto, QR) & Gudang Jadi (QR Hybrid Grade A & B).',
    jobdeskSummary:
      'Gudang Kain (QR Roll & Harga/Yd) • Gudang Jadi (QR Hybrid Grade A & B)',
    primaryTab: 'gudang_kain',
    allowedTabs: ['gudang_kain', 'gudang_jadi'],
    canViewFinancials: false,
    canManageUsers: false,
  },
  admin_produksi: {
    id: 'admin_produksi',
    label: 'Admin Produksi',
    shortLabel: 'Admin Produksi',
    actorExample: 'WIP Lantai Produksi',
    badgeClass: 'bg-sky-900 text-white',
    description:
      'Cutting (+opsi Size & foto produk), PIC tunggal Waste/Majun (Kg), Penjahit, QC/Rework/Grade B & Tempat Uap.',
    jobdeskSummary:
      'Cutting (Size & Foto) • PIC Waste/Majun (Kg) • Penjahit, QC & Tempat Uap',
    primaryTab: 'produksi',
    allowedTabs: ['produksi', 'qc_uap'],
    canViewFinancials: false,
    canManageUsers: false,
  },
  admin_inventory: {
    id: 'admin_inventory',
    label: 'Admin Inventory',
    shortLabel: 'Admin Inventory',
    actorExample: 'Aksesoris & Sparepart',
    badgeClass: 'bg-stone-800 text-white',
    description:
      'Input manual stok masuk (+harga beli), pengeluaran ke produksi & stock opname Aksesoris/Sparepart.',
    jobdeskSummary:
      'Stok Masuk (+Harga Beli), Pengeluaran & Opname Aksesoris/Sparepart',
    primaryTab: 'inventory_acc',
    allowedTabs: ['inventory_acc'],
    canViewFinancials: false,
    canManageUsers: false,
  },
};

export const TAB_META: {
  id: TabId;
  label: string;
  shortLabel: string;
  moduleGroup: 'eksekutif' | 'produksi_kain' | 'inventory_acc';
}[] = [
  {
    id: 'dashboard',
    label: 'Ringkasan Eksekutif & Operasional',
    shortLabel: 'Ringkasan',
    moduleGroup: 'eksekutif',
  },
  {
    id: 'gudang_kain',
    label: '1. Gudang Kain (QR Roll)',
    shortLabel: 'Gudang Kain',
    moduleGroup: 'produksi_kain',
  },
  {
    id: 'produksi',
    label: '2. Cutting, Waste & Penjahit',
    shortLabel: 'Cutting & Jahit',
    moduleGroup: 'produksi_kain',
  },
  {
    id: 'qc_uap',
    label: '3. QC, Rework & Tempat Uap',
    shortLabel: 'QC & Uap',
    moduleGroup: 'produksi_kain',
  },
  {
    id: 'gudang_jadi',
    label: '4. Gudang Jadi (QR Hybrid)',
    shortLabel: 'Gudang Jadi',
    moduleGroup: 'produksi_kain',
  },
  {
    id: 'inventory_acc',
    label: 'Aksesoris & Sparepart',
    shortLabel: 'Aksesoris',
    moduleGroup: 'inventory_acc',
  },
  {
    id: 'valuasi_hpp',
    label: 'Valuasi Aset & HPP',
    shortLabel: 'Valuasi & HPP',
    moduleGroup: 'eksekutif',
  },
];

export function formatRp(value: number): string {
  return 'Rp ' + Math.round(value).toLocaleString('id-ID');
}

export function formatNum(value: number, maxDecimals = 1): string {
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateShort(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function createAuditEntry(
  prevLogs: AuditLogEntry[],
  payload: Omit<AuditLogEntry, 'id' | 'seq' | 'timestamp'>
): AuditLogEntry {
  const maxSeq = prevLogs.length > 0 ? Math.max(...prevLogs.map((l) => l.seq)) : 0;
  const seq = maxSeq + 1;
  return {
    id: `aud-${seq}-${Date.now()}`,
    seq,
    timestamp: new Date().toISOString(),
    ...payload,
  };
}

export interface SpkHppSummary {
  spkId: string;
  seriCode: string;
  modelName: string;
  motifName: string;
  fabricType: string;
  productPhotoUrl?: string;
  motifPhotoUrl?: string;
  stage: string;
  rollsCount: number;
  totalYards: number;
  cutPcs: number;
  fabricCostRp: number;
  accessoriesCostRp: number;
  totalProductionCostRp: number;
  hppPerPcsRp: number;
  effectiveGradeAHppRp: number;
  yardsPerPcs: number;
  wipFloorPcs: number;
  pendingScanInPcs: number;
  readyWarehousePcs: number;
  shippedPcs: number;
  gradeBPcs: number;
  wipValueRp: number;
}

export interface CompanyAssetValuation {
  fabricStockRolls: number;
  fabricStockYards: number;
  fabricStockValueRp: number;
  accessoriesValueRp: number;
  sparepartsValueRp: number;
  totalInventoryAccValueRp: number;
  wipActiveSpkCount: number;
  wipEstimatedPcs: number;
  wipValueRp: number;
  fgGradeAPcs: number;
  fgGradeAValueRp: number;
  fgGradeBPcs: number;
  fgGradeBValueRp: number;
  totalFinishedGoodsValueRp: number;
  totalCompanyAssetRp: number;
  wasteUnsoldKg: number;
  wasteSoldRevenueRp: number;
  totalCutPcs: number;
  totalWipFloorPcs: number;
  totalPendingScanInPcs: number;
  totalReadyWarehousePcs: number;
  totalShippedPcs: number;
  totalShippedCogsRp: number;
  unallocatedAccessoriesOutRp: number;
  unallocatedSparepartsOutRp: number;
  totalUnallocatedOutRp: number;
  avgYardsPerPcs: number;
  spkHppList: SpkHppSummary[];
}

export interface PeriodAnalyticsRow {
  key: string;
  label: string;
  cutPcs: number;
  qcPassedPcs: number;
  gradeBPcs: number;
  outboundPcs: number;
  outboundCogsRp: number;
  materialPurchaseRp: number;
  wasteKg: number;
  wasteRevenueRp: number;
}

export interface ChannelBreakdownRow {
  channel: OutboundChannel;
  qtyPcs: number;
  sharePct: number;
  cogsRp: number;
  txCount: number;
}

export interface BestSellerProductItem {
  key: string;
  rank: number;
  modelName: string;
  motifName: string;
  fabricType: string;
  productPhotoUrl?: string;
  motifPhotoUrl?: string;
  seriCodes: string[];
  producedPcs: number;
  shippedPcs: number;
  readyPcs: number;
  pendingScanInPcs: number;
  gradeBPcs: number;
  sellThroughPct: number;
  avgHppPerPcsRp: number;
  shippedCogsRp: number;
  readyValueRp: number;
  topChannel: string;
  sizeStock: Partial<Record<GarmentSize, number>>;
  velocityTag: 'Best Seller' | 'Stabil' | 'Stok Baru';
}

function normalizeGarmentSize(raw?: string): GarmentSize {
  if (raw && (GARMENT_SIZES as string[]).includes(raw)) {
    return raw as GarmentSize;
  }
  return 'All Size';
}

/**
 * Membangun peta HPP langsung (live unit-proportional HPP) per SPK/Seri
 * untuk memastikan zero-drift antara Valuasi WIP, Gudang Jadi, dan COGS Terkirim.
 */
function buildLiveHppContext(state: InventoryV2State) {
  const accBySeri = new Map<string, number>();
  let unallocatedAccessoriesOutRp = 0;
  let unallocatedSparepartsOutRp = 0;

  for (let i = 0; i < state.inventoryTransactions.length; i += 1) {
    const tx = state.inventoryTransactions[i];
    if (tx.txType !== 'out') continue;
    const cost = tx.qty * tx.unitPriceRp;
    const ref = tx.referenceSpkSeri?.trim();
    if (ref) {
      accBySeri.set(ref, (accBySeri.get(ref) ?? 0) + cost);
    } else if (tx.category === 'aksesoris') {
      unallocatedAccessoriesOutRp += cost;
    } else {
      unallocatedSparepartsOutRp += cost;
    }
  }

  const spkIdBySeri = new Map<string, string>();
  const liveHppBySpkId = new Map<string, number>();
  const liveHppBySeri = new Map<string, number>();

  for (let i = 0; i < state.spks.length; i += 1) {
    const spk = state.spks[i];
    spkIdBySeri.set(spk.seriCode, spk.id);
    const accessoriesCostRp = Math.max(
      spk.accessoriesCostAllocatedRp,
      accBySeri.get(spk.seriCode) ?? 0
    );
    const totalProductionCostRp = spk.fabricCostTotalRp + accessoriesCostRp;
    if (spk.cutPcsActual > 0) {
      const liveHpp = totalProductionCostRp / spk.cutPcsActual;
      liveHppBySpkId.set(spk.id, liveHpp);
      liveHppBySeri.set(spk.seriCode, liveHpp);
    }
  }

  return {
    accBySeri,
    unallocatedAccessoriesOutRp,
    unallocatedSparepartsOutRp,
    spkIdBySeri,
    liveHppBySpkId,
    liveHppBySeri,
  };
}

/**
 * Menghitung seluruh nilai aset perusahaan & HPP bahan + aksesoris per pcs
 * dengan akuntansi proporsional per unit (Zero-Leak & Zero-Double-Count):
 * spkWipValueRp + fgReadyValueRp + shippedCogsRp === totalProductionCostRp (0 drift).
 */
export function computeCompanyValuation(state: InventoryV2State): CompanyAssetValuation {
  // 1. Valuasi Stok Kain di Rak Gudang
  let fabricStockRolls = 0;
  let fabricStockYards = 0;
  let fabricStockValueRp = 0;
  for (let i = 0; i < state.rolls.length; i += 1) {
    const r = state.rolls[i];
    if (r.status === 'in_stock') {
      fabricStockRolls += 1;
      fabricStockYards += r.yardLength;
      fabricStockValueRp += r.yardLength * r.unitPricePerYard;
    }
  }

  const motifById = new Map<string, string>();
  for (let i = 0; i < state.motifs.length; i += 1) {
    motifById.set(state.motifs[i].id, state.motifs[i].photoUrl);
  }

  // 2. Valuasi Aksesoris & Sparepart
  let accessoriesValueRp = 0;
  let sparepartsValueRp = 0;
  for (let i = 0; i < state.inventoryItems.length; i += 1) {
    const item = state.inventoryItems[i];
    if (!item.isActive) continue;
    const val = item.currentStock * item.lastBuyPriceRp;
    if (item.category === 'aksesoris') {
      accessoriesValueRp += val;
    } else {
      sparepartsValueRp += val;
    }
  }
  const totalInventoryAccValueRp = accessoriesValueRp + sparepartsValueRp;

  // 3. Pemakaian Aksesoris & Sparepart (Teralokasi ke SPK vs Umum/Unallocated)
  const {
    accBySeri,
    unallocatedAccessoriesOutRp,
    unallocatedSparepartsOutRp,
    spkIdBySeri,
    liveHppBySpkId,
    liveHppBySeri,
  } = buildLiveHppContext(state);
  const totalUnallocatedOutRp = unallocatedAccessoriesOutRp + unallocatedSparepartsOutRp;

  // Kelompokkan batch produksi (bukan return_restock) berdasarkan spkId (fallback seriCode)
  const prodBatchesByKey = new Map<string, FinishedGoodsBatch[]>();
  for (let i = 0; i < state.fgBatches.length; i += 1) {
    const b = state.fgBatches[i];
    if (b.sourceType === 'return_restock') continue;
    const key = b.spkId || spkIdBySeri.get(b.seriCode) || b.seriCode;
    const existing = prodBatchesByKey.get(key);
    if (existing) {
      existing.push(b);
    } else {
      prodBatchesByKey.set(key, [b]);
    }
  }

  // 4. Valuasi WIP Proporsional & HPP per SPK
  let wipActiveSpkCount = 0;
  let wipEstimatedPcs = 0;
  let wipValueRp = 0;
  let totalCutPcs = 0;
  let totalWipFloorPcs = 0;
  let totalPendingScanInPcs = 0;
  let cutYardsSum = 0;
  let cutPcsForRatioSum = 0;
  const spkHppList: SpkHppSummary[] = [];

  for (let i = 0; i < state.spks.length; i += 1) {
    const spk = state.spks[i];
    const accessoriesCostRp = Math.max(
      spk.accessoriesCostAllocatedRp,
      accBySeri.get(spk.seriCode) ?? 0
    );
    const totalProductionCostRp = spk.fabricCostTotalRp + accessoriesCostRp;
    const linkedBatches = prodBatchesByKey.get(spk.id) ?? [];

    let scannedInFgPcs = 0;
    let pendingScanInFgPcs = 0;
    let readyWarehouseSpkPcs = 0;
    let gradeBSpkPcs = 0;

    for (let j = 0; j < linkedBatches.length; j += 1) {
      const b = linkedBatches[j];
      scannedInFgPcs += b.scannedInQty;
      pendingScanInFgPcs += Math.max(0, b.initialQty - b.scannedInQty);
      readyWarehouseSpkPcs += b.remainingQty;
      if (b.grade === 'grade_b') {
        gradeBSpkPcs += b.initialQty;
      }
    }
    const shippedSpkPcs = Math.max(0, scannedInFgPcs - readyWarehouseSpkPcs);

    let hppPerPcsRp = 0;
    let wipAndTransitPcs = 0;
    let wipFloorPcs = 0;
    let spkWipValueRp = 0;

    if (spk.cutPcsActual <= 0) {
      wipAndTransitPcs = 0;
      wipFloorPcs = 0;
      spkWipValueRp = totalProductionCostRp;
      hppPerPcsRp = totalProductionCostRp / Math.max(1, Math.round(spk.totalYardsIssued / 2.4));
    } else {
      hppPerPcsRp = totalProductionCostRp / spk.cutPcsActual;
      wipAndTransitPcs = Math.max(0, spk.cutPcsActual - scannedInFgPcs);
      wipFloorPcs = Math.max(0, wipAndTransitPcs - pendingScanInFgPcs);
      spkWipValueRp = wipAndTransitPcs * hppPerPcsRp;
      cutYardsSum += spk.totalYardsIssued;
      cutPcsForRatioSum += spk.cutPcsActual;
    }

    const effectiveGradeAHppRp =
      spk.cutPcsActual > gradeBSpkPcs
        ? totalProductionCostRp / (spk.cutPcsActual - gradeBSpkPcs)
        : hppPerPcsRp;
    const yardsPerPcs = spk.cutPcsActual > 0 ? spk.totalYardsIssued / spk.cutPcsActual : 0;

    if (spk.cutPcsActual === 0 || wipAndTransitPcs > 0 || spk.stage !== 'completed') {
      wipActiveSpkCount += 1;
    }

    wipValueRp += spkWipValueRp;
    wipEstimatedPcs += wipAndTransitPcs;
    totalCutPcs += spk.cutPcsActual;
    totalWipFloorPcs += wipFloorPcs;
    totalPendingScanInPcs += pendingScanInFgPcs;

    spkHppList.push({
      spkId: spk.id,
      seriCode: spk.seriCode,
      modelName: spk.modelName,
      motifName: spk.motifName,
      fabricType: spk.fabricType,
      productPhotoUrl: spk.productPhotoUrl,
      motifPhotoUrl: motifById.get(spk.motifId),
      stage: spk.stage,
      rollsCount: spk.rollsCount,
      totalYards: spk.totalYardsIssued,
      cutPcs: spk.cutPcsActual,
      fabricCostRp: spk.fabricCostTotalRp,
      accessoriesCostRp,
      totalProductionCostRp,
      hppPerPcsRp,
      effectiveGradeAHppRp,
      yardsPerPcs,
      wipFloorPcs,
      pendingScanInPcs: pendingScanInFgPcs,
      readyWarehousePcs: readyWarehouseSpkPcs,
      shippedPcs: shippedSpkPcs,
      gradeBPcs: gradeBSpkPcs,
      wipValueRp: spkWipValueRp,
    });
  }

  // 5. Valuasi Barang Jadi (Warehouse) & COGS Terkirim (menggunakan live HPP SPK -> 0 drift)
  let fgGradeAPcs = 0;
  let fgGradeAValueRp = 0;
  let fgGradeBPcs = 0;
  let fgGradeBValueRp = 0;
  let totalShippedPcs = 0;
  let totalShippedCogsRp = 0;

  for (let i = 0; i < state.fgBatches.length; i += 1) {
    const b = state.fgBatches[i];
    const unitHpp =
      (b.spkId ? liveHppBySpkId.get(b.spkId) : undefined) ??
      (!b.spkId ? liveHppBySeri.get(b.seriCode) : undefined) ??
      b.hppPerPcsRp;

    const batchVal = b.remainingQty * unitHpp;
    if (b.grade === 'grade_a') {
      fgGradeAPcs += b.remainingQty;
      fgGradeAValueRp += batchVal;
    } else {
      fgGradeBPcs += b.remainingQty;
      fgGradeBValueRp += batchVal;
    }

    const batchShippedPcs = Math.max(0, b.scannedInQty - b.remainingQty);
    totalShippedPcs += batchShippedPcs;
    totalShippedCogsRp += batchShippedPcs * unitHpp;
  }

  const totalReadyWarehousePcs = fgGradeAPcs + fgGradeBPcs;
  const totalFinishedGoodsValueRp = fgGradeAValueRp + fgGradeBValueRp;

  // 6. Waste / Majun
  let wasteUnsoldKg = 0;
  let wasteSoldRevenueRp = 0;
  for (let i = 0; i < state.wasteLogs.length; i += 1) {
    const w = state.wasteLogs[i];
    if (w.status === 'in_sack') {
      wasteUnsoldKg += w.weightKg;
    } else {
      wasteSoldRevenueRp += w.soldAmountRp;
    }
  }

  const avgYardsPerPcs = cutPcsForRatioSum > 0 ? cutYardsSum / cutPcsForRatioSum : 0;
  const totalCompanyAssetRp =
    fabricStockValueRp + totalInventoryAccValueRp + wipValueRp + totalFinishedGoodsValueRp;

  return {
    fabricStockRolls,
    fabricStockYards,
    fabricStockValueRp,
    accessoriesValueRp,
    sparepartsValueRp,
    totalInventoryAccValueRp,
    wipActiveSpkCount,
    wipEstimatedPcs,
    wipValueRp,
    fgGradeAPcs,
    fgGradeAValueRp,
    fgGradeBPcs,
    fgGradeBValueRp,
    totalFinishedGoodsValueRp,
    totalCompanyAssetRp,
    wasteUnsoldKg: Math.round(wasteUnsoldKg * 100) / 100,
    wasteSoldRevenueRp,
    totalCutPcs,
    totalWipFloorPcs,
    totalPendingScanInPcs,
    totalReadyWarehousePcs,
    totalShippedPcs,
    totalShippedCogsRp,
    unallocatedAccessoriesOutRp,
    unallocatedSparepartsOutRp,
    totalUnallocatedOutRp,
    avgYardsPerPcs,
    spkHppList,
  };
}

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function resolvePeriodBucket(
  iso: string | undefined,
  granularity: TimeGranularity
): { key: string; label: string } | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;

  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  const day = d.getUTCDate();

  if (granularity === 'monthly') {
    return {
      key: `${year}-${pad2(month + 1)}`,
      label: `${MONTH_SHORT_ID[month]} ${year}`,
    };
  }

  if (granularity === 'weekly') {
    const monday = new Date(Date.UTC(year, month, day));
    const dayOfWeek = monday.getUTCDay() || 7; // 1 = Senin .. 7 = Minggu
    monday.setUTCDate(monday.getUTCDate() - (dayOfWeek - 1));

    const sunday = new Date(monday.getTime());
    sunday.setUTCDate(sunday.getUTCDate() + 6);

    const mYear = monday.getUTCFullYear();
    const mMonth = monday.getUTCMonth();
    const mDay = monday.getUTCDate();
    const sMonth = sunday.getUTCMonth();
    const sDay = sunday.getUTCDate();

    const label =
      mMonth === sMonth
        ? `${mDay}–${sDay} ${MONTH_SHORT_ID[mMonth]}`
        : `${mDay} ${MONTH_SHORT_ID[mMonth]}–${sDay} ${MONTH_SHORT_ID[sMonth]}`;

    return {
      key: `${mYear}-${pad2(mMonth + 1)}-${pad2(mDay)}`,
      label,
    };
  }

  // daily
  return {
    key: `${year}-${pad2(month + 1)}-${pad2(day)}`,
    label: `${pad2(day)} ${MONTH_SHORT_ID[month]}`,
  };
}

/**
 * Agregasi tren produksi, outbound, pembelian material, & waste per periode
 * (Harian / Mingguan / Bulanan), diurutkan kronologis.
 */
export function computePeriodAnalytics(
  state: InventoryV2State,
  granularity: TimeGranularity
): PeriodAnalyticsRow[] {
  const { liveHppBySpkId, liveHppBySeri } = buildLiveHppContext(state);

  const batchUnitHpp = new Map<string, number>();
  for (let i = 0; i < state.fgBatches.length; i += 1) {
    const b = state.fgBatches[i];
    const unitHpp =
      (b.spkId ? liveHppBySpkId.get(b.spkId) : undefined) ??
      (!b.spkId ? liveHppBySeri.get(b.seriCode) : undefined) ??
      b.hppPerPcsRp;
    batchUnitHpp.set(b.id, unitHpp);
  }

  const buckets = new Map<string, PeriodAnalyticsRow>();
  const ensureRow = (iso?: string): PeriodAnalyticsRow | null => {
    const resolved = resolvePeriodBucket(iso, granularity);
    if (!resolved) return null;
    let row = buckets.get(resolved.key);
    if (!row) {
      row = {
        key: resolved.key,
        label: resolved.label,
        cutPcs: 0,
        qcPassedPcs: 0,
        gradeBPcs: 0,
        outboundPcs: 0,
        outboundCogsRp: 0,
        materialPurchaseRp: 0,
        wasteKg: 0,
        wasteRevenueRp: 0,
      };
      buckets.set(resolved.key, row);
    }
    return row;
  };

  for (let i = 0; i < state.spks.length; i += 1) {
    const spk = state.spks[i];
    const row = ensureRow(spk.createdAt);
    if (row) row.cutPcs += spk.cutPcsActual;
  }

  for (let i = 0; i < state.steamEntries.length; i += 1) {
    const stm = state.steamEntries[i];
    const row = ensureRow(stm.enteredAt);
    if (row) row.qcPassedPcs += stm.qtyPcs;
  }

  for (let i = 0; i < state.fgBatches.length; i += 1) {
    const b = state.fgBatches[i];
    if (b.grade === 'grade_b' && b.sourceType !== 'return_restock') {
      const row = ensureRow(b.createdAt);
      if (row) row.gradeBPcs += b.initialQty;
    }
  }

  for (let i = 0; i < state.outboundLogs.length; i += 1) {
    const log = state.outboundLogs[i];
    const row = ensureRow(log.createdAt);
    if (row) {
      const unitHpp = batchUnitHpp.get(log.batchId) ?? liveHppBySeri.get(log.seriCode) ?? 0;
      row.outboundPcs += log.qty;
      row.outboundCogsRp += log.qty * unitHpp;
    }
  }

  for (let i = 0; i < state.rolls.length; i += 1) {
    const roll = state.rolls[i];
    const row = ensureRow(roll.createdAt);
    if (row) row.materialPurchaseRp += roll.yardLength * roll.unitPricePerYard;
  }

  for (let i = 0; i < state.inventoryTransactions.length; i += 1) {
    const tx = state.inventoryTransactions[i];
    if (tx.txType === 'in') {
      const row = ensureRow(tx.createdAt);
      if (row) row.materialPurchaseRp += tx.qty * tx.unitPriceRp;
    }
  }

  for (let i = 0; i < state.wasteLogs.length; i += 1) {
    const w = state.wasteLogs[i];
    const recRow = ensureRow(w.recordedAt);
    if (recRow) recRow.wasteKg += w.weightKg;
    if (w.status === 'sold' && w.soldAmountRp > 0) {
      const soldRow = ensureRow(w.soldAt ?? w.recordedAt);
      if (soldRow) soldRow.wasteRevenueRp += w.soldAmountRp;
    }
  }

  return Array.from(buckets.values())
    .map((r) => ({ ...r, wasteKg: Math.round(r.wasteKg * 100) / 100 }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

/**
 * Distribusi pengiriman barang keluar per channel penjualan.
 */
export function computeChannelBreakdown(state: InventoryV2State): ChannelBreakdownRow[] {
  const { liveHppBySpkId, liveHppBySeri } = buildLiveHppContext(state);

  const batchUnitHpp = new Map<string, number>();
  for (let i = 0; i < state.fgBatches.length; i += 1) {
    const b = state.fgBatches[i];
    const unitHpp =
      (b.spkId ? liveHppBySpkId.get(b.spkId) : undefined) ??
      (!b.spkId ? liveHppBySeri.get(b.seriCode) : undefined) ??
      b.hppPerPcsRp;
    batchUnitHpp.set(b.id, unitHpp);
  }

  const byChannel = new Map<
    OutboundChannel,
    { qtyPcs: number; cogsRp: number; txCount: number }
  >();
  let totalQty = 0;

  for (let i = 0; i < state.outboundLogs.length; i += 1) {
    const log = state.outboundLogs[i];
    const unitHpp = batchUnitHpp.get(log.batchId) ?? liveHppBySeri.get(log.seriCode) ?? 0;
    const prev = byChannel.get(log.channel) ?? { qtyPcs: 0, cogsRp: 0, txCount: 0 };
    prev.qtyPcs += log.qty;
    prev.cogsRp += log.qty * unitHpp;
    prev.txCount += 1;
    byChannel.set(log.channel, prev);
    totalQty += log.qty;
  }

  const rows: ChannelBreakdownRow[] = [];
  byChannel.forEach((stats, channel) => {
    rows.push({
      channel,
      qtyPcs: stats.qtyPcs,
      sharePct: totalQty > 0 ? (stats.qtyPcs / totalQty) * 100 : 0,
      cogsRp: stats.cogsRp,
      txCount: stats.txCount,
    });
  });

  return rows.sort((a, b) => b.qtyPcs - a.qtyPcs || b.cogsRp - a.cogsRp);
}

/**
 * Peringkat produk terlaris (Best-Seller) dikelompokkan berdasarkan Model + Motif,
 * dilengkapi foto produk/motif, sell-through %, stok per ukuran, dan channel terkuat.
 */
export function computeBestSellerProducts(state: InventoryV2State): BestSellerProductItem[] {
  const { accBySeri, liveHppBySpkId, liveHppBySeri } = buildLiveHppContext(state);

  const motifById = new Map<string, { photoUrl: string; fabricType: string }>();
  for (let i = 0; i < state.motifs.length; i += 1) {
    const m = state.motifs[i];
    motifById.set(m.id, { photoUrl: m.photoUrl, fabricType: m.fabricType });
  }

  interface ProductAccumulator {
    key: string;
    modelName: string;
    motifName: string;
    fabricType: string;
    productPhotoUrl?: string;
    motifPhotoUrl?: string;
    seriSet: Set<string>;
    producedPcs: number;
    batchInitialFallbackPcs: number;
    shippedPcs: number;
    readyPcs: number;
    pendingScanInPcs: number;
    gradeBPcs: number;
    costNumeratorRp: number;
    costDenomPcs: number;
    shippedCogsRp: number;
    readyValueRp: number;
    channelQty: Map<string, number>;
    sizeStock: Partial<Record<GarmentSize, number>>;
  }

  const groups = new Map<string, ProductAccumulator>();
  const makeKey = (modelName: string, motifName: string) =>
    `${modelName.trim().toLowerCase()}::${motifName.trim().toLowerCase()}`;

  const ensureGroup = (
    modelName: string,
    motifName: string,
    fabricType?: string,
    productPhotoUrl?: string,
    motifPhotoUrl?: string
  ): ProductAccumulator => {
    const key = makeKey(modelName, motifName);
    let g = groups.get(key);
    if (!g) {
      g = {
        key,
        modelName: modelName.trim(),
        motifName: motifName.trim(),
        fabricType: fabricType || 'Rayon',
        productPhotoUrl,
        motifPhotoUrl,
        seriSet: new Set<string>(),
        producedPcs: 0,
        batchInitialFallbackPcs: 0,
        shippedPcs: 0,
        readyPcs: 0,
        pendingScanInPcs: 0,
        gradeBPcs: 0,
        costNumeratorRp: 0,
        costDenomPcs: 0,
        shippedCogsRp: 0,
        readyValueRp: 0,
        channelQty: new Map<string, number>(),
        sizeStock: {},
      };
      groups.set(key, g);
    } else {
      if (!g.productPhotoUrl && productPhotoUrl) g.productPhotoUrl = productPhotoUrl;
      if (!g.motifPhotoUrl && motifPhotoUrl) g.motifPhotoUrl = motifPhotoUrl;
      if ((!g.fabricType || g.fabricType === 'Rayon') && fabricType) g.fabricType = fabricType;
    }
    return g;
  };

  for (let i = 0; i < state.spks.length; i += 1) {
    const spk = state.spks[i];
    const mInfo = motifById.get(spk.motifId);
    const g = ensureGroup(
      spk.modelName,
      spk.motifName,
      spk.fabricType || mInfo?.fabricType,
      spk.productPhotoUrl,
      mInfo?.photoUrl
    );
    g.seriSet.add(spk.seriCode);
    g.producedPcs += spk.cutPcsActual;
    const accCost = Math.max(spk.accessoriesCostAllocatedRp, accBySeri.get(spk.seriCode) ?? 0);
    if (spk.cutPcsActual > 0) {
      g.costNumeratorRp += spk.fabricCostTotalRp + accCost;
      g.costDenomPcs += spk.cutPcsActual;
    }
  }

  // Hitung unit ready per batch & size dari fgUnits jika tersedia
  const unitSizeReadyByBatch = new Map<string, Partial<Record<GarmentSize, number>>>();
  const batchHasUnits = new Set<string>();
  for (let i = 0; i < state.fgUnits.length; i += 1) {
    const u = state.fgUnits[i];
    batchHasUnits.add(u.batchId);
    if (u.status !== 'in_warehouse') continue;
    const sz = normalizeGarmentSize(u.sizeLabel);
    let rec = unitSizeReadyByBatch.get(u.batchId);
    if (!rec) {
      rec = {};
      unitSizeReadyByBatch.set(u.batchId, rec);
    }
    rec[sz] = (rec[sz] ?? 0) + 1;
  }

  for (let i = 0; i < state.fgBatches.length; i += 1) {
    const b = state.fgBatches[i];
    const g = ensureGroup(
      b.modelName,
      b.motifName,
      b.fabricType,
      b.productPhotoUrl,
      b.motifPhotoUrl
    );
    g.seriSet.add(b.seriCode);

    const unitHpp =
      (b.spkId ? liveHppBySpkId.get(b.spkId) : undefined) ??
      (!b.spkId ? liveHppBySeri.get(b.seriCode) : undefined) ??
      b.hppPerPcsRp;

    const batchShipped = Math.max(0, b.scannedInQty - b.remainingQty);
    const batchPending = Math.max(0, b.initialQty - b.scannedInQty);

    if (b.sourceType !== 'return_restock') {
      g.batchInitialFallbackPcs += b.initialQty;
      if (b.grade === 'grade_b') {
        g.gradeBPcs += b.initialQty;
      }
    }

    g.shippedPcs += batchShipped;
    g.readyPcs += b.remainingQty;
    g.pendingScanInPcs += batchPending;
    g.shippedCogsRp += batchShipped * unitHpp;
    g.readyValueRp += b.remainingQty * unitHpp;

    if (g.costDenomPcs === 0 && b.initialQty > 0) {
      g.costNumeratorRp += b.initialQty * unitHpp;
      g.costDenomPcs += b.initialQty;
    }

    if (batchHasUnits.has(b.id)) {
      const batchSizes = unitSizeReadyByBatch.get(b.id);
      if (batchSizes) {
        for (let s = 0; s < GARMENT_SIZES.length; s += 1) {
          const sz = GARMENT_SIZES[s];
          const qty = batchSizes[sz] ?? 0;
          if (qty > 0) {
            g.sizeStock[sz] = (g.sizeStock[sz] ?? 0) + qty;
          }
        }
      }
    } else if (b.remainingQty > 0) {
      const sz = normalizeGarmentSize(b.sizeLabel);
      g.sizeStock[sz] = (g.sizeStock[sz] ?? 0) + b.remainingQty;
    }
  }

  for (let i = 0; i < state.outboundLogs.length; i += 1) {
    const log = state.outboundLogs[i];
    const g = groups.get(makeKey(log.modelName, log.motifName));
    if (!g) continue;
    g.channelQty.set(log.channel, (g.channelQty.get(log.channel) ?? 0) + log.qty);
  }

  const results: BestSellerProductItem[] = [];
  groups.forEach((g) => {
    const producedPcs = Math.max(g.producedPcs, g.batchInitialFallbackPcs);
    const sellThroughPct =
      producedPcs > 0 ? Math.min(100, (g.shippedPcs / producedPcs) * 100) : 0;
    const avgHppPerPcsRp = g.costDenomPcs > 0 ? g.costNumeratorRp / g.costDenomPcs : 0;

    let topChannel = '-';
    let topChannelQty = 0;
    g.channelQty.forEach((qty, ch) => {
      if (qty > topChannelQty) {
        topChannelQty = qty;
        topChannel = ch;
      }
    });

    let velocityTag: 'Best Seller' | 'Stabil' | 'Stok Baru' = 'Stok Baru';
    if (sellThroughPct >= 70 && g.shippedPcs >= 30) {
      velocityTag = 'Best Seller';
    } else if (sellThroughPct >= 30 || g.shippedPcs >= 15) {
      velocityTag = 'Stabil';
    }

    results.push({
      key: g.key,
      rank: 0,
      modelName: g.modelName,
      motifName: g.motifName,
      fabricType: g.fabricType,
      productPhotoUrl: g.productPhotoUrl,
      motifPhotoUrl: g.motifPhotoUrl,
      seriCodes: Array.from(g.seriSet).sort(),
      producedPcs,
      shippedPcs: g.shippedPcs,
      readyPcs: g.readyPcs,
      pendingScanInPcs: g.pendingScanInPcs,
      gradeBPcs: g.gradeBPcs,
      sellThroughPct,
      avgHppPerPcsRp,
      shippedCogsRp: g.shippedCogsRp,
      readyValueRp: g.readyValueRp,
      topChannel,
      sizeStock: g.sizeStock,
      velocityTag,
    });
  });

  results.sort((a, b) => b.shippedPcs - a.shippedPcs || b.sellThroughPct - a.sellThroughPct);
  for (let i = 0; i < results.length; i += 1) {
    results[i].rank = i + 1;
  }

  return results;
}
