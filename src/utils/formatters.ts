import type {
  AuditLogEntry,
  InventoryV2State,
  RoleId,
  RoleMeta,
  TabId,
} from '../types/inventory';

export const STORAGE_KEY_V2 = 'pamungkas_sim_inventory_v2_state';
export const SESSION_KEY_V2 = 'pamungkas_sim_inventory_v2_session';

export const ROLE_CONFIG: Record<RoleId, RoleMeta> = {
  owner: {
    id: 'owner',
    label: 'Owner',
    shortLabel: 'Owner',
    actorExample: 'Pak Salas',
    badgeClass: 'bg-[#0F3D3E] text-white',
    description:
      'Monitoring eksekutif seluruh operasional, valuasi aset perusahaan (Rp), HPP, serta kendali penuh manajemen akun & role.',
    jobdeskSummary:
      'Read-only operasional harian • Akses penuh Valuasi Aset & HPP • Kelola User, Role & Password',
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
      'Akses penuh (Read-only) ke valuasi seluruh aset perusahaan dalam Rupiah, nilai aset per pcs, HPP bahan + aksesoris, dan rekap waste.',
    jobdeskSummary:
      'Read-only Finansial & Persediaan • Cek Valuasi Akhir Bulan (Rp) & HPP • Tanpa akses kelola User/Role',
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
      'Supervisi alur produksi dari hulu ke hilir serta pemantauan stok aksesoris & sparepart untuk pengajuan pembelian ke supplier.',
    jobdeskSummary:
      'Monitoring Stok Kain, Cutting, Penjahit, QC/Rework, Uap, Barang Jadi, & Stok Aksesoris/Sparepart',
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
    actorExample: ' Bahan Baku & Jadi',
    badgeClass: 'bg-amber-800 text-white',
    description:
      'Mengelola keluar-masuk Gudang Bahan Baku Kain (QR per roll) dan Gudang Barang Jadi / Warehouse (QR Hybrid), serta timbangan waste majun.',
    jobdeskSummary:
      '1. Scan In Kain (+Foto & Harga/Yd) • 2. Scan Out Kain Cutting • 3. Scan In Barang Jadi • 4. Scan Out Kirim',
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
      'Pencatatan harian hasil cutting akurat, pembagian garapan penjahit (internal/CMT), hasil QC/Rework/Grade B, dan masuk Tempat Uap.',
    jobdeskSummary:
      '1. Input Hasil Cutting (Pcs) • 2. Master & Pembagian Garapan Penjahit • 3. Input QC & Tempat Uap (Steam)',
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
      'Dashboard khusus pengelolaan stok masuk, pengeluaran manual, harga beli, dan stock opname seluruh aksesoris jahit & sparepart mesin.',
    jobdeskSummary:
      'Input Manual Masuk/Keluar & Harga Beli Aksesoris (9 item) + Sparepart Mesin (2 item) + Item Custom',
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
    label: 'Ringkasan Operasional & Eksekutif',
    shortLabel: 'Ringkasan',
    moduleGroup: 'eksekutif',
  },
  {
    id: 'gudang_kain',
    label: '1. Gudang Kain & Waste (QR Roll)',
    shortLabel: 'Gudang Kain',
    moduleGroup: 'produksi_kain',
  },
  {
    id: 'produksi',
    label: '2. Cutting & Distribusi Penjahit',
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
    label: '4. Gudang Barang Jadi (QR Hybrid)',
    shortLabel: 'Gudang Jadi',
    moduleGroup: 'produksi_kain',
  },
  {
    id: 'inventory_acc',
    label: 'Inventory Aksesoris & Sparepart',
    shortLabel: 'Aksesoris & Sparepart',
    moduleGroup: 'inventory_acc',
  },
  {
    id: 'valuasi_hpp',
    label: 'Valuasi Aset & HPP (Owner / Finance)',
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
  stage: string;
  rollsCount: number;
  totalYards: number;
  cutPcs: number;
  fabricCostRp: number;
  accessoriesCostRp: number;
  totalProductionCostRp: number;
  hppPerPcsRp: number;
  yardsPerPcs: number;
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
  spkHppList: SpkHppSummary[];
}

/**
 * Menghitung seluruh nilai aset perusahaan & HPP bahan + aksesoris per pcs.
 * Menggunakan single-pass loops & Map untuk performa tinggi (O(N)).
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

  // Map pemakaian aksesoris per Seri SPK dari transaksi keluar
  const accBySeri = new Map<string, number>();
  for (let i = 0; i < state.inventoryTransactions.length; i += 1) {
    const tx = state.inventoryTransactions[i];
    if (tx.txType === 'out' && tx.referenceSpkSeri) {
      const prev = accBySeri.get(tx.referenceSpkSeri) ?? 0;
      accBySeri.set(tx.referenceSpkSeri, prev + tx.qty * tx.unitPriceRp);
    }
  }

  // 3. Valuasi WIP & HPP per SPK
  let wipActiveSpkCount = 0;
  let wipEstimatedPcs = 0;
  let wipValueRp = 0;
  const spkHppList: SpkHppSummary[] = [];

  for (let i = 0; i < state.spks.length; i += 1) {
    const spk = state.spks[i];
    const txAccCost = accBySeri.get(spk.seriCode) ?? 0;
    const accessoriesCostRp = Math.max(spk.accessoriesCostAllocatedRp, txAccCost);
    const totalProductionCostRp = spk.fabricCostTotalRp + accessoriesCostRp;
    const effectivePcs = spk.cutPcsActual > 0 ? spk.cutPcsActual : Math.max(1, Math.round(spk.totalYardsIssued / 2.4));
    const hppPerPcsRp = totalProductionCostRp / effectivePcs;
    const yardsPerPcs = spk.cutPcsActual > 0 ? spk.totalYardsIssued / spk.cutPcsActual : 0;

    if (spk.stage !== 'completed') {
      wipActiveSpkCount += 1;
      wipEstimatedPcs += spk.cutPcsActual;
      wipValueRp += totalProductionCostRp;
    }

    spkHppList.push({
      spkId: spk.id,
      seriCode: spk.seriCode,
      modelName: spk.modelName,
      motifName: spk.motifName,
      stage: spk.stage,
      rollsCount: spk.rollsCount,
      totalYards: spk.totalYardsIssued,
      cutPcs: spk.cutPcsActual,
      fabricCostRp: spk.fabricCostTotalRp,
      accessoriesCostRp,
      totalProductionCostRp,
      hppPerPcsRp,
      yardsPerPcs,
    });
  }

  // 4. Valuasi Barang Jadi (Warehouse)
  let fgGradeAPcs = 0;
  let fgGradeAValueRp = 0;
  let fgGradeBPcs = 0;
  let fgGradeBValueRp = 0;

  for (let i = 0; i < state.fgBatches.length; i += 1) {
    const b = state.fgBatches[i];
    const batchVal = b.remainingQty * b.hppPerPcsRp;
    if (b.grade === 'grade_a') {
      fgGradeAPcs += b.remainingQty;
      fgGradeAValueRp += batchVal;
    } else {
      fgGradeBPcs += b.remainingQty;
      fgGradeBValueRp += batchVal;
    }
  }
  const totalFinishedGoodsValueRp = fgGradeAValueRp + fgGradeBValueRp;

  // 5. Waste / Majun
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
    wasteUnsoldKg,
    wasteSoldRevenueRp,
    spkHppList,
  };
}
