import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Calculator,
  CheckCircle2,
  Coins,
  Layers,
  Lock,
  Package,
  Printer,
  Scissors,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
} from 'lucide-react';
import {
  GARMENT_SIZES,
  type InventoryV2State,
  type RoleId,
  type TimeGranularity,
} from '../types/inventory';
import {
  ROLE_CONFIG,
  computeBestSellerProducts,
  computeChannelBreakdown,
  computeCompanyValuation,
  computePeriodAnalytics,
  formatNum,
  formatRp,
} from '../utils/formatters';

interface TabLaporanProps {
  role: RoleId;
  state: InventoryV2State;
}

const CHANNEL_COLORS = [
  '#0F3D3E',
  '#B5895A',
  '#2D7D6E',
  '#475569',
  '#8C6239',
  '#1E293B',
];

const STAGE_LABEL_MAP: Record<string, { label: string; cls: string }> = {
  cutting: { label: 'Cutting', cls: 'bg-stone-100 text-stone-700 border-stone-200' },
  sewing: { label: 'Penjahitan', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  qc: { label: 'QC Final', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  steam: { label: 'Tempat Uap', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  partial_warehouse: {
    label: 'Parsial Gudang',
    cls: 'bg-[#FAF3E6] text-[#8C6239] border-[#D4AF7A]/50',
  },
  completed: {
    label: 'Selesai',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

function computeNiceAxisMax(maxVal: number): number {
  if (maxVal <= 0) return 40;
  const rawStep = maxVal / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  let niceStep = magnitude;
  if (normalized <= 1) niceStep = 1 * magnitude;
  else if (normalized <= 2) niceStep = 2 * magnitude;
  else if (normalized <= 2.5) niceStep = 2.5 * magnitude;
  else if (normalized <= 5) niceStep = 5 * magnitude;
  else niceStep = 10 * magnitude;
  return Math.ceil(maxVal / niceStep) * niceStep;
}

export const TabLaporan: React.FC<TabLaporanProps> = ({ role, state }) => {
  const canViewFinancials = ROLE_CONFIG[role].canViewFinancials;

  // Interactive UI states
  const [granularity, setGranularity] = useState<TimeGranularity>('weekly');
  const [showAllDaily, setShowAllDaily] = useState(false);
  const [activePeriodKey, setActivePeriodKey] = useState<string | null>(null);
  const [inventoryCategoryFilter, setInventoryCategoryFilter] = useState<
    'all' | 'aksesoris' | 'sparepart'
  >('all');

  // HPP Margin Simulator states (Layer 3)
  const [selectedSpkId, setSelectedSpkId] = useState<string>('');
  const [cmtPerPcsRp, setCmtPerPcsRp] = useState<number>(12000);
  const [overheadPerPcsRp, setOverheadPerPcsRp] = useState<number>(3000);
  const [targetSellPriceRp, setTargetSellPriceRp] = useState<number>(95000);

  const valuation = useMemo(() => computeCompanyValuation(state), [state]);
  const periodRows = useMemo(
    () => computePeriodAnalytics(state, granularity),
    [state, granularity]
  );
  const channelRows = useMemo(() => computeChannelBreakdown(state), [state]);
  const bestSellers = useMemo(() => computeBestSellerProducts(state), [state]);

  // Live HPP lookup (mirrors computeCompanyValuation for 0-drift batch audit)
  const liveHppMaps = useMemo(() => {
    const bySpkId = new Map<string, number>();
    const bySeri = new Map<string, number>();
    for (let i = 0; i < valuation.spkHppList.length; i += 1) {
      const row = valuation.spkHppList[i];
      if (row.cutPcs > 0) {
        bySpkId.set(row.spkId, row.hppPerPcsRp);
        bySeri.set(row.seriCode, row.hppPerPcsRp);
      }
    }
    return { bySpkId, bySeri };
  }, [valuation.spkHppList]);

  // Zero-leak unit & Rp reconciliation across all SPKs
  const reconciliation = useMemo(() => {
    let wipFloorPcs = 0;
    let wipFloorRp = 0;
    let pendingScanInPcs = 0;
    let pendingScanInRp = 0;
    let readyProdPcs = 0;
    let readyProdRp = 0;
    let shippedProdPcs = 0;
    let shippedProdRp = 0;
    let totalSpkCostRp = 0;
    let totalFabricCostRp = 0;
    let totalAccAllocatedRp = 0;

    for (let i = 0; i < valuation.spkHppList.length; i += 1) {
      const s = valuation.spkHppList[i];
      totalSpkCostRp += s.totalProductionCostRp;
      totalFabricCostRp += s.fabricCostRp;
      totalAccAllocatedRp += s.accessoriesCostRp;
      wipFloorPcs += s.wipFloorPcs;
      pendingScanInPcs += s.pendingScanInPcs;
      readyProdPcs += s.readyWarehousePcs;
      shippedProdPcs += s.shippedPcs;

      if (s.cutPcs <= 0) {
        wipFloorRp += s.wipValueRp;
      } else {
        wipFloorRp += s.wipFloorPcs * s.hppPerPcsRp;
        pendingScanInRp += s.pendingScanInPcs * s.hppPerPcsRp;
        readyProdRp += s.readyWarehousePcs * s.hppPerPcsRp;
        shippedProdRp += s.shippedPcs * s.hppPerPcsRp;
      }
    }

    const totalAccountedPcs = wipFloorPcs + pendingScanInPcs + readyProdPcs + shippedProdPcs;
    const totalAccountedRp = wipFloorRp + pendingScanInRp + readyProdRp + shippedProdRp;
    const unitDiff = valuation.totalCutPcs - totalAccountedPcs;
    const costDriftRp = Math.abs(totalSpkCostRp - totalAccountedRp);
    const isBalanced = unitDiff === 0 && costDriftRp < 1;
    const restockExtraReadyPcs = Math.max(0, valuation.totalReadyWarehousePcs - readyProdPcs);

    return {
      wipFloorPcs,
      wipFloorRp,
      pendingScanInPcs,
      pendingScanInRp,
      readyProdPcs,
      readyProdRp,
      shippedProdPcs,
      shippedProdRp,
      totalAccountedPcs,
      totalSpkCostRp,
      totalFabricCostRp,
      totalAccAllocatedRp,
      unitDiff,
      costDriftRp,
      isBalanced,
      restockExtraReadyPcs,
    };
  }, [valuation]);

  // Period chart rows & aggregates
  const chartRows = useMemo(() => {
    if (granularity === 'daily' && !showAllDaily && periodRows.length > 14) {
      return periodRows.slice(-14);
    }
    return periodRows;
  }, [granularity, showAllDaily, periodRows]);

  const periodTotals = useMemo(() => {
    return periodRows.reduce(
      (acc, r) => ({
        cutPcs: acc.cutPcs + r.cutPcs,
        qcPassedPcs: acc.qcPassedPcs + r.qcPassedPcs,
        gradeBPcs: acc.gradeBPcs + r.gradeBPcs,
        outboundPcs: acc.outboundPcs + r.outboundPcs,
        outboundCogsRp: acc.outboundCogsRp + r.outboundCogsRp,
        materialPurchaseRp: acc.materialPurchaseRp + r.materialPurchaseRp,
        wasteKg: acc.wasteKg + r.wasteKg,
        wasteRevenueRp: acc.wasteRevenueRp + r.wasteRevenueRp,
      }),
      {
        cutPcs: 0,
        qcPassedPcs: 0,
        gradeBPcs: 0,
        outboundPcs: 0,
        outboundCogsRp: 0,
        materialPurchaseRp: 0,
        wasteKg: 0,
        wasteRevenueRp: 0,
      }
    );
  }, [periodRows]);

  const channelTotals = useMemo(() => {
    return channelRows.reduce(
      (acc, r) => ({
        qtyPcs: acc.qtyPcs + r.qtyPcs,
        cogsRp: acc.cogsRp + r.cogsRp,
        txCount: acc.txCount + r.txCount,
      }),
      { qtyPcs: 0, cogsRp: 0, txCount: 0 }
    );
  }, [channelRows]);

  const activePeriodRow = useMemo(() => {
    if (chartRows.length === 0) return null;
    if (activePeriodKey) {
      const found = chartRows.find((r) => r.key === activePeriodKey);
      if (found) return found;
    }
    return chartRows[chartRows.length - 1];
  }, [chartRows, activePeriodKey]);

  // Simulator selected SPK
  const selectedSpk = useMemo(() => {
    if (valuation.spkHppList.length === 0) return null;
    if (selectedSpkId) {
      const found = valuation.spkHppList.find((s) => s.spkId === selectedSpkId);
      if (found) return found;
    }
    // Prefer an SPK that has Grade B if available so Grade B dilution is visible immediately
    return (
      valuation.spkHppList.find((s) => s.gradeBPcs > 0) ?? valuation.spkHppList[0]
    );
  }, [valuation.spkHppList, selectedSpkId]);

  const simulation = useMemo(() => {
    const materialHpp = selectedSpk?.hppPerPcsRp ?? 0;
    const effectiveMaterialHpp = selectedSpk?.effectiveGradeAHppRp ?? materialHpp;
    const conversionCost = Math.max(0, cmtPerPcsRp) + Math.max(0, overheadPerPcsRp);
    const fullHpp = materialHpp + conversionCost;
    const effectiveFullHpp = effectiveMaterialHpp + conversionCost;
    const sellPrice = Math.max(0, targetSellPriceRp);

    const grossMarginRp = sellPrice - fullHpp;
    const grossMarginPct = sellPrice > 0 ? (grossMarginRp / sellPrice) * 100 : 0;

    const effectiveMarginRp = sellPrice - effectiveFullHpp;
    const effectiveMarginPct = sellPrice > 0 ? (effectiveMarginRp / sellPrice) * 100 : 0;

    const gradeBDilutionRp = Math.max(0, effectiveMaterialHpp - materialHpp);
    const gradeBDilutionPct =
      materialHpp > 0 ? (gradeBDilutionRp / materialHpp) * 100 : 0;

    const unallocatedPerCutPcsRp =
      valuation.totalCutPcs > 0
        ? valuation.totalUnallocatedOutRp / valuation.totalCutPcs
        : 0;

    const portfolioAvgMaterialHpp =
      valuation.totalCutPcs > 0
        ? reconciliation.totalSpkCostRp / valuation.totalCutPcs
        : 0;

    return {
      materialHpp,
      effectiveMaterialHpp,
      conversionCost,
      fullHpp,
      effectiveFullHpp,
      sellPrice,
      grossMarginRp,
      grossMarginPct,
      effectiveMarginRp,
      effectiveMarginPct,
      gradeBDilutionRp,
      gradeBDilutionPct,
      unallocatedPerCutPcsRp,
      portfolioAvgMaterialHpp,
    };
  }, [
    selectedSpk,
    cmtPerPcsRp,
    overheadPerPcsRp,
    targetSellPriceRp,
    valuation.totalCutPcs,
    valuation.totalUnallocatedOutRp,
    reconciliation.totalSpkCostRp,
  ]);

  // Filtered active inventory items for Audit Table 3
  const filteredInventoryItems = useMemo(() => {
    return state.inventoryItems
      .filter((i) => i.isActive)
      .filter((i) =>
        inventoryCategoryFilter === 'all' ? true : i.category === inventoryCategoryFilter
      )
      .sort(
        (a, b) =>
          b.currentStock * b.lastBuyPriceRp - a.currentStock * a.lastBuyPriceRp
      );
  }, [state.inventoryItems, inventoryCategoryFilter]);

  const filteredInventoryTotalRp = useMemo(
    () =>
      filteredInventoryItems.reduce(
        (sum, i) => sum + i.currentStock * i.lastBuyPriceRp,
        0
      ),
    [filteredInventoryItems]
  );

  // Batch audit enriched rows
  const batchAuditRows = useMemo(() => {
    return state.fgBatches.map((b) => {
      const unitHpp =
        (b.spkId ? liveHppMaps.bySpkId.get(b.spkId) : undefined) ??
        (!b.spkId ? liveHppMaps.bySeri.get(b.seriCode) : undefined) ??
        b.hppPerPcsRp;
      const pendingQty = Math.max(0, b.initialQty - b.scannedInQty);
      const shippedQty = Math.max(0, b.scannedInQty - b.remainingQty);
      const readyValueRp = b.remainingQty * unitHpp;
      return {
        batch: b,
        unitHpp,
        pendingQty,
        shippedQty,
        readyValueRp,
      };
    });
  }, [state.fgBatches, liveHppMaps]);

  if (!canViewFinancials) {
    return (
      <div className="rounded-2xl border border-[#D4AF7A]/50 bg-[#FAF9F5] p-10 text-center max-w-xl mx-auto">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#14171A] text-[#D4AF7A]">
          <Lock className="h-5 w-5" />
        </div>
        <h3 className="mt-4 font-editorial text-2xl font-bold text-[#14171A]">
          Modul Terkunci — Khusus Owner & Admin Finance
        </h3>
        <p className="mt-2 text-xs text-[#5A6065] leading-relaxed">
          Rincian valuasi aset perusahaan (Rp), HPP bahan & aksesoris, serta analitik margin
          eksekutif hanya dapat diakses oleh akun Owner dan Admin Finance.
        </p>
      </div>
    );
  }

  // Pillar percentage helpers
  const totalAssetBase = Math.max(1, valuation.totalCompanyAssetRp);
  const fabricSharePct = (valuation.fabricStockValueRp / totalAssetBase) * 100;
  const accSharePct = (valuation.totalInventoryAccValueRp / totalAssetBase) * 100;
  const wipSharePct = (valuation.wipValueRp / totalAssetBase) * 100;
  const fgSharePct = (valuation.totalFinishedGoodsValueRp / totalAssetBase) * 100;

  // Unit reconciliation segment shares
  const cutBase = Math.max(1, valuation.totalCutPcs);
  const wipFloorPct = (reconciliation.wipFloorPcs / cutBase) * 100;
  const pendingPct = (reconciliation.pendingScanInPcs / cutBase) * 100;
  const readyPct = (reconciliation.readyProdPcs / cutBase) * 100;
  const shippedPct = (reconciliation.shippedProdPcs / cutBase) * 100;

  // SVG Chart geometry
  const maxBarVal = chartRows.reduce(
    (mx, r) => Math.max(mx, r.cutPcs, r.outboundPcs),
    0
  );
  const yAxisMax = computeNiceAxisMax(maxBarVal);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(yAxisMax * t));
  const svgHeight = 264;
  const padTop = 30;
  const padBottom = 48;
  const padLeft = 38;
  const padRight = 14;
  const plotHeight = svgHeight - padTop - padBottom;
  const minSlotWidth =
    granularity === 'daily'
      ? showAllDaily
        ? 44
        : 48
      : granularity === 'weekly'
      ? 64
      : 140;
  const svgWidth = Math.max(640, padLeft + padRight + chartRows.length * minSlotWidth);
  const plotWidth = svgWidth - padLeft - padRight;
  const slotWidth = chartRows.length > 0 ? plotWidth / chartRows.length : plotWidth;
  const barWidth = Math.min(22, Math.max(7, slotWidth * 0.28));
  const barGap = Math.max(3, Math.min(6, slotWidth * 0.08));

  const splitAxisLabel = (label: string): [string, string | null] => {
    if (label.length <= 9) return [label, null];
    const dashIdx = label.indexOf('–');
    if (dashIdx > 0) {
      return [label.slice(0, dashIdx).trim(), `–${label.slice(dashIdx + 1).trim()}`];
    }
    const spaceIdx = label.indexOf(' ');
    if (spaceIdx > 0) {
      return [label.slice(0, spaceIdx), label.slice(spaceIdx + 1)];
    }
    return [label, null];
  };

  // Simulator stacked cost bar percentages (of sellPrice)
  const simBasePrice = Math.max(1, simulation.sellPrice);
  const simMatPct = Math.min(100, (simulation.materialHpp / simBasePrice) * 100);
  const simCmtPct = Math.min(
    100 - simMatPct,
    (Math.max(0, cmtPerPcsRp) / simBasePrice) * 100
  );
  const simOhPct = Math.min(
    100 - simMatPct - simCmtPct,
    (Math.max(0, overheadPerPcsRp) / simBasePrice) * 100
  );
  const simMarginBarPct = Math.max(0, 100 - simMatPct - simCmtPct - simOhPct);

  return (
    <div className="space-y-6">
      {/* HEADER EKSEKUTIF */}
      <header className="rounded-2xl border border-[#DEDAD0] bg-white px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0F3D3E]/20 bg-[#0F3D3E]/5 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#0F3D3E]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Ledger Eksekutif • Khusus Owner & Admin Finance</span>
          </div>
          <h2 className="mt-1.5 font-editorial text-2xl sm:text-3xl font-bold text-[#14171A] leading-tight">
            Valuasi Aset, Realita HPP & Analitik Eksekutif
          </h2>
          <p className="mt-0.5 text-xs text-[#5A6065]">
            Akuntansi proporsional bebas double-count, tren periodik, kanal penjualan, katalog
            best-seller & simulator margin.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-2 rounded-xl bg-[#14171A] border border-[#B5895A]/40 px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1F2429] transition-colors shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <Printer className="h-4 w-4 text-[#D4AF7A]" />
          <span>Cetak Laporan (PDF/A4)</span>
        </button>
      </header>

      {/* SECTION A — 4 PILAR ASET + GRAND TOTAL + ZERO-LEAK UNIT RECONCILIATION */}
      <section className="space-y-3.5 break-inside-avoid">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3.5 tabular-nums">
          {/* Grand Total Obsidian Hero Card */}
          <div className="md:col-span-2 xl:col-span-4 rounded-2xl border border-[#B5895A]/40 bg-[#14171A] p-5 text-white relative overflow-hidden">
            <div
              className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-20"
              style={{
                background: 'radial-gradient(circle, #D4AF7A 0%, transparent 70%)',
              }}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF7A]">
                Total Aset Perusahaan
              </span>
              <span className="rounded-full bg-[#0F3D3E] border border-[#2D7D6E]/60 px-2 py-0.5 text-[10px] font-bold text-[#9BD3CE]">
                4 Pilar Aktif
              </span>
            </div>
            <div className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {formatRp(valuation.totalCompanyAssetRp)}
            </div>
            <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <div className="text-slate-400">COGS Terkirim</div>
                <div className="font-mono font-bold text-[#9BD3CE]">
                  {formatRp(valuation.totalShippedCogsRp)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Kas Majun Terjual</div>
                <div className="font-mono font-bold text-[#D4AF7A]">
                  {formatRp(valuation.wasteSoldRevenueRp)}
                </div>
              </div>
            </div>
          </div>

          {/* 4 Pillar Cards */}
          <div className="xl:col-span-2 rounded-2xl border border-[#DEDAD0] bg-white p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-[#5A6065]">
                <span>1. Kain Gudang</span>
                <Layers className="h-3.5 w-3.5 text-[#0F3D3E]" />
              </div>
              <div className="mt-2 text-lg font-extrabold text-[#14171A]">
                {formatRp(valuation.fabricStockValueRp)}
              </div>
              <div className="mt-1 text-[11px] text-[#5A6065]">
                {valuation.fabricStockRolls} Roll • {formatNum(valuation.fabricStockYards)} Yd
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-[#EAE7DF] flex items-center justify-between text-[10px] font-semibold text-[#0F3D3E]">
              <span>Porsi Aset</span>
              <span>{fabricSharePct.toFixed(1)}%</span>
            </div>
          </div>

          <div className="xl:col-span-2 rounded-2xl border border-[#DEDAD0] bg-white p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-[#5A6065]">
                <span>2. Aksesoris & Part</span>
                <Coins className="h-3.5 w-3.5 text-[#B5895A]" />
              </div>
              <div className="mt-2 text-lg font-extrabold text-[#14171A]">
                {formatRp(valuation.totalInventoryAccValueRp)}
              </div>
              <div className="mt-1 text-[11px] text-[#5A6065]">
                Acc {formatRp(valuation.accessoriesValueRp)} • Part{' '}
                {formatRp(valuation.sparepartsValueRp)}
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-[#EAE7DF] flex items-center justify-between text-[10px] font-semibold text-[#8C6239]">
              <span>Porsi Aset</span>
              <span>{accSharePct.toFixed(1)}%</span>
            </div>
          </div>

          <div className="xl:col-span-2 rounded-2xl border border-[#DEDAD0] bg-white p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-[#5A6065]">
                <span>3. WIP & Transit</span>
                <Scissors className="h-3.5 w-3.5 text-[#B5895A]" />
              </div>
              <div className="mt-2 text-lg font-extrabold text-[#14171A]">
                {formatRp(valuation.wipValueRp)}
              </div>
              <div className="mt-1 text-[11px] text-[#5A6065]">
                {valuation.totalWipFloorPcs} WIP + {valuation.totalPendingScanInPcs} Transit (
                {valuation.wipActiveSpkCount} SPK)
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-[#EAE7DF] flex items-center justify-between text-[10px] font-semibold text-amber-800">
              <span>Porsi Aset</span>
              <span>{wipSharePct.toFixed(1)}%</span>
            </div>
          </div>

          <div className="xl:col-span-2 rounded-2xl border border-[#0F3D3E]/25 bg-[#FAF9F5] p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-[#0F3D3E]">
                <span>4. Barang Jadi</span>
                <Package className="h-3.5 w-3.5 text-[#0F3D3E]" />
              </div>
              <div className="mt-2 text-lg font-extrabold text-[#0F3D3E]">
                {formatRp(valuation.totalFinishedGoodsValueRp)}
              </div>
              <div className="mt-1 text-[11px] text-[#5A6065]">
                {valuation.fgGradeAPcs} Grade A • {valuation.fgGradeBPcs} Grade B
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-[#E3E0D7] flex items-center justify-between text-[10px] font-semibold text-[#0F3D3E]">
              <span>Porsi Aset</span>
              <span>{fgSharePct.toFixed(1)}%</span>
            </div>
          </div>
        </div>

        {/* ZERO-LEAK UNIT RECONCILIATION BAR */}
        <div className="rounded-2xl border border-[#DEDAD0] bg-white p-4 sm:p-5 tabular-nums">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-[#14171A]">
                Rekonsiliasi Keseimbangan Unit (Zero-Leak Accounting Check)
              </h3>
              <span className="rounded-md bg-[#F6F5F1] border border-[#E3E0D7] px-2 py-0.5 font-mono text-xs font-bold text-[#14171A]">
                Total Potong: {formatNum(valuation.totalCutPcs, 0)} Pcs (
                {formatRp(reconciliation.totalSpkCostRp)})
              </span>
            </div>

            {reconciliation.isBalanced ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-emerald-800 self-start sm:self-auto">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Seimbang 100% — Bebas Double-Count</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-300 px-3 py-1 text-[11px] font-bold text-amber-900 self-start sm:self-auto">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>
                  Perlu Cek Selisih: {reconciliation.unitDiff} Pcs • Drift{' '}
                  {formatRp(reconciliation.costDriftRp)}
                </span>
              </span>
            )}
          </div>

          {/* Stacked Progress Bar */}
          <div className="mt-3.5 h-3.5 w-full overflow-hidden rounded-full bg-[#F0EDE6] flex p-0.5 gap-0.5">
            {wipFloorPct > 0 ? (
              <div
                style={{ width: `${wipFloorPct}%` }}
                className="h-full rounded-l-full bg-[#B5895A] transition-all"
                title={`WIP Lantai Produksi: ${reconciliation.wipFloorPcs} Pcs (${wipFloorPct.toFixed(1)}%)`}
              />
            ) : null}
            {pendingPct > 0 ? (
              <div
                style={{ width: `${Math.max(pendingPct, 1.5)}%` }}
                className="h-full bg-amber-500 transition-all"
                title={`Transit Pending Scan-In: ${reconciliation.pendingScanInPcs} Pcs (${pendingPct.toFixed(1)}%)`}
              />
            ) : null}
            {readyPct > 0 ? (
              <div
                style={{ width: `${readyPct}%` }}
                className="h-full bg-[#0F3D3E] transition-all"
                title={`Ready Gudang (Grade A & B): ${reconciliation.readyProdPcs} Pcs (${readyPct.toFixed(1)}%)`}
              />
            ) : null}
            {shippedPct > 0 ? (
              <div
                style={{ width: `${shippedPct}%` }}
                className="h-full rounded-r-full bg-[#2D7D6E] transition-all"
                title={`Terkirim / COGS: ${reconciliation.shippedProdPcs} Pcs (${shippedPct.toFixed(1)}%)`}
              />
            ) : null}
          </div>

          {/* 4-Bucket Mini Breakdown */}
          <div className="mt-3.5 grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-xl border border-[#EAE7DF] bg-[#FAF9F5] px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5A6065]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#B5895A]" />
                <span>WIP Lantai Produksi</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="text-sm font-extrabold text-[#14171A]">
                  {reconciliation.wipFloorPcs} Pcs
                </span>
                <span className="text-[11px] font-semibold text-[#8C6239]">
                  {wipFloorPct.toFixed(1)}%
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[#5A6065]">
                {formatRp(reconciliation.wipFloorRp)}
              </div>
            </div>

            <div className="rounded-xl border border-[#EAE7DF] bg-[#FAF9F5] px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5A6065]">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <span>Transit Pending Scan-In</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="text-sm font-extrabold text-[#14171A]">
                  {reconciliation.pendingScanInPcs} Pcs
                </span>
                <span className="text-[11px] font-semibold text-amber-700">
                  {pendingPct.toFixed(1)}%
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[#5A6065]">
                {formatRp(reconciliation.pendingScanInRp)}
              </div>
            </div>

            <div className="rounded-xl border border-[#EAE7DF] bg-[#FAF9F5] px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5A6065]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0F3D3E]" />
                <span>Ready Gudang (Grade A & B)</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="text-sm font-extrabold text-[#0F3D3E]">
                  {reconciliation.readyProdPcs} Pcs
                </span>
                <span className="text-[11px] font-semibold text-[#0F3D3E]">
                  {readyPct.toFixed(1)}%
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[#5A6065]">
                {formatRp(reconciliation.readyProdRp)}
                {reconciliation.restockExtraReadyPcs > 0
                  ? ` (+${reconciliation.restockExtraReadyPcs} Retur)`
                  : ` (${valuation.fgGradeAPcs}A / ${valuation.fgGradeBPcs}B)`}
              </div>
            </div>

            <div className="rounded-xl border border-[#EAE7DF] bg-[#FAF9F5] px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5A6065]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2D7D6E]" />
                <span>Terkirim / COGS</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="text-sm font-extrabold text-emerald-900">
                  {reconciliation.shippedProdPcs} Pcs
                </span>
                <span className="text-[11px] font-semibold text-emerald-800">
                  {shippedPct.toFixed(1)}%
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[#5A6065]">
                {formatRp(reconciliation.shippedProdRp)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION B — VISUAL GRAFIS & REKAP PERIODE (HARIAN | MINGGUAN | BULANAN) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8C6239]">
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Analitik Tren & Kanal Distribusi</span>
            </div>
            <h3 className="font-editorial text-2xl font-bold text-[#14171A]">
              Visual Grafis Produksi vs Penjualan & Rekap Periode
            </h3>
          </div>

          {/* Interactive Segmented Toggle */}
          <div className="no-print inline-flex items-center rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] p-1 self-start sm:self-auto">
            {(
              [
                { id: 'daily', label: 'Harian' },
                { id: 'weekly', label: 'Mingguan' },
                { id: 'monthly', label: 'Bulanan' },
              ] as { id: TimeGranularity; label: string }[]
            ).map((opt) => {
              const active = granularity === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setGranularity(opt.id);
                    setActivePeriodKey(null);
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#14171A] text-white shadow-xs'
                      : 'text-[#5A6065] hover:text-[#14171A]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chart + Channel Breakdown Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Custom SVG Multi-Series Bar/Column Chart */}
          <div className="lg:col-span-7 rounded-2xl border border-[#DEDAD0] bg-white p-5 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-[#14171A]">
                    Output Cutting vs Barang Terjual / Keluar (Pcs)
                  </h4>
                  <p className="text-[11px] text-[#5A6065]">
                    Arahkan kursor atau klik batang untuk memeriksa detail periode.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-[#14171A]">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#0F3D3E]" />
                    <span>Cutting ({periodTotals.cutPcs} Pcs)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#14171A]">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#B5895A]" />
                    <span>Terjual ({periodTotals.outboundPcs} Pcs)</span>
                  </span>
                  {granularity === 'daily' && periodRows.length > 14 ? (
                    <button
                      type="button"
                      onClick={() => setShowAllDaily((prev) => !prev)}
                      className="no-print rounded-md border border-[#DEDAD0] bg-[#FAF9F5] px-2 py-0.5 text-[10px] font-bold text-[#0F3D3E] hover:bg-[#F0EDE6] cursor-pointer"
                    >
                      {showAllDaily
                        ? '14 Hari Terakhir'
                        : `Semua (${periodRows.length} Hari)`}
                    </button>
                  ) : null}
                </div>
              </div>

              {chartRows.length === 0 ? (
                <div className="mt-6 rounded-xl border border-dashed border-[#DEDAD0] bg-[#FAF9F5] p-8 text-center text-xs text-[#5A6065]">
                  Belum ada data transaksi pada rentang periode ini.
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto pb-1">
                  <svg
                    viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                    className={
                      granularity === 'daily' && showAllDaily
                        ? 'h-[240px] w-auto min-w-full'
                        : 'w-full h-auto'
                    }
                    role="img"
                    aria-label="Grafik perbandingan Output Cutting dan Barang Terjual per periode"
                  >
                    {/* Horizontal gridlines & Y-axis labels */}
                    {yTicks.map((tick) => {
                      const yPos = padTop + plotHeight - (tick / yAxisMax) * plotHeight;
                      return (
                        <g key={tick}>
                          <line
                            x1={padLeft}
                            y1={yPos}
                            x2={svgWidth - padRight}
                            y2={yPos}
                            stroke={tick === 0 ? '#CBC6B9' : '#ECE9E1'}
                            strokeWidth={tick === 0 ? 1.2 : 1}
                            strokeDasharray={tick === 0 ? undefined : '3 3'}
                          />
                          <text
                            x={padLeft - 8}
                            y={yPos + 3.5}
                            textAnchor="end"
                            fontSize="10"
                            fill="#6B7280"
                            className="tabular-nums"
                          >
                            {tick}
                          </text>
                        </g>
                      );
                    })}

                    {/* Bar groups */}
                    {chartRows.map((row, idx) => {
                      const slotX = padLeft + idx * slotWidth;
                      const centerX = slotX + slotWidth / 2;
                      const isActive = activePeriodRow?.key === row.key;
                      const [line1, line2] = splitAxisLabel(row.label);

                      const cutHeight =
                        row.cutPcs > 0
                          ? Math.max(3, (row.cutPcs / yAxisMax) * plotHeight)
                          : 0;
                      const outHeight =
                        row.outboundPcs > 0
                          ? Math.max(3, (row.outboundPcs / yAxisMax) * plotHeight)
                          : 0;

                      const cutX = centerX - barWidth - barGap / 2;
                      const outX = centerX + barGap / 2;
                      const cutY = padTop + plotHeight - cutHeight;
                      const outY = padTop + plotHeight - outHeight;

                      return (
                        <g
                          key={row.key}
                          onMouseEnter={() => setActivePeriodKey(row.key)}
                          onClick={() => setActivePeriodKey(row.key)}
                          className="cursor-pointer"
                        >
                          {/* Subtle hover band */}
                          <rect
                            x={slotX + 2}
                            y={padTop - 4}
                            width={Math.max(4, slotWidth - 4)}
                            height={plotHeight + 6}
                            rx={6}
                            fill={isActive ? '#F6F5F1' : 'transparent'}
                          />

                          {/* Cutting bar */}
                          {cutHeight > 0 ? (
                            <>
                              <rect
                                x={cutX}
                                y={cutY}
                                width={barWidth}
                                height={cutHeight}
                                rx={3}
                                fill={isActive ? '#0B2F30' : '#0F3D3E'}
                              />
                              {(chartRows.length <= 12 || isActive) && (
                                <text
                                  x={cutX + barWidth / 2}
                                  y={cutY - 5}
                                  textAnchor="middle"
                                  fontSize="9.5"
                                  fontWeight="700"
                                  fill="#0F3D3E"
                                >
                                  {row.cutPcs}
                                </text>
                              )}
                            </>
                          ) : null}

                          {/* Outbound / Sold bar */}
                          {outHeight > 0 ? (
                            <>
                              <rect
                                x={outX}
                                y={outY}
                                width={barWidth}
                                height={outHeight}
                                rx={3}
                                fill={isActive ? '#9C6D3E' : '#B5895A'}
                              />
                              {(chartRows.length <= 12 || isActive) && (
                                <text
                                  x={outX + barWidth / 2}
                                  y={outY - 5}
                                  textAnchor="middle"
                                  fontSize="9.5"
                                  fontWeight="700"
                                  fill="#8C6239"
                                >
                                  {row.outboundPcs}
                                </text>
                              )}
                            </>
                          ) : null}

                          {/* X-axis label (collision-free 1 or 2 horizontal lines) */}
                          <text
                            x={centerX}
                            y={line2 ? svgHeight - 28 : svgHeight - 20}
                            textAnchor="middle"
                            fontSize={chartRows.length > 10 ? '9' : '9.5'}
                            fontWeight={isActive ? '700' : '500'}
                            fill={isActive ? '#14171A' : '#5A6065'}
                          >
                            <tspan x={centerX} dy="0">
                              {line1}
                            </tspan>
                            {line2 ? (
                              <tspan x={centerX} dy="11">
                                {line2}
                              </tspan>
                            ) : null}
                          </text>
                        </g>
                      );
                    })}

                    {/* Clamped SVG Hover Pill for Active Period */}
                    {activePeriodRow
                      ? (() => {
                          const idx = chartRows.findIndex(
                            (r) => r.key === activePeriodRow.key
                          );
                          if (idx < 0) return null;
                          const centerX = padLeft + idx * slotWidth + slotWidth / 2;
                          const pillW = 148;
                          const pillX = Math.max(
                            padLeft,
                            Math.min(svgWidth - padRight - pillW, centerX - pillW / 2)
                          );
                          return (
                            <g className="pointer-events-none">
                              <rect
                                x={pillX}
                                y={2}
                                width={pillW}
                                height={20}
                                rx={6}
                                fill="#14171A"
                              />
                              <text
                                x={pillX + pillW / 2}
                                y={15}
                                textAnchor="middle"
                                fontSize="9.5"
                                fontWeight="700"
                                fill="#FAF9F5"
                              >
                                {activePeriodRow.label} • Cut {activePeriodRow.cutPcs} / Out{' '}
                                {activePeriodRow.outboundPcs}
                              </text>
                            </g>
                          );
                        })()
                      : null}
                  </svg>
                </div>
              )}
            </div>

            {/* Interactive Active Period Tooltip Strip */}
            {activePeriodRow ? (
              <div className="mt-3 rounded-xl border border-[#E3E0D7] bg-[#FAF9F5] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#14171A] px-2 py-0.5 font-bold text-[#D4AF7A]">
                    {activePeriodRow.label}
                  </span>
                  <span className="text-[#5A6065]">
                    Cutting <strong className="text-[#0F3D3E]">{activePeriodRow.cutPcs}</strong> •
                    Lolos Uap <strong className="text-[#14171A]">{activePeriodRow.qcPassedPcs}</strong>{' '}
                    • Terjual <strong className="text-[#8C6239]">{activePeriodRow.outboundPcs}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono">
                  <span className="text-[#5A6065]">
                    COGS{' '}
                    <strong className="text-[#14171A]">
                      {formatRp(activePeriodRow.outboundCogsRp)}
                    </strong>
                  </span>
                  {activePeriodRow.materialPurchaseRp > 0 ? (
                    <span className="text-[#5A6065]">
                      Belanja{' '}
                      <strong className="text-[#0F3D3E]">
                        {formatRp(activePeriodRow.materialPurchaseRp)}
                      </strong>
                    </span>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {/* Companion: Distribusi Kanal Penjualan */}
          <div className="lg:col-span-5 rounded-2xl border border-[#DEDAD0] bg-white p-5 flex flex-col justify-between tabular-nums">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-[#14171A]">
                    Distribusi Kanal Penjualan
                  </h4>
                  <p className="text-[11px] text-[#5A6065]">
                    Kontribusi unit terkirim & COGS per saluran distribusi.
                  </p>
                </div>
                <Store className="h-4 w-4 text-[#B5895A] shrink-0" />
              </div>

              {channelRows.length === 0 ? (
                <p className="mt-6 text-xs text-[#5A6065]">
                  Belum ada pengiriman keluar tercatat.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {channelRows.map((ch, idx) => {
                    const barColor = CHANNEL_COLORS[idx % CHANNEL_COLORS.length];
                    return (
                      <div key={ch.channel} className="space-y-1">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: barColor }}
                            />
                            <span className="font-semibold text-[#14171A] truncate">
                              {ch.channel}
                            </span>
                            <span className="text-[10px] text-[#5A6065] shrink-0">
                              ({ch.txCount}x)
                            </span>
                          </div>
                          <div className="flex items-baseline gap-2 shrink-0">
                            <span className="font-bold text-[#14171A]">{ch.qtyPcs} Pcs</span>
                            <span className="w-11 text-right font-mono text-[11px] font-bold text-[#0F3D3E]">
                              {ch.sharePct.toFixed(1)}%
                            </span>
                          </div>
                        </div>

                        <div className="h-2 w-full rounded-full bg-[#F1EFE9] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.max(2, ch.sharePct)}%`,
                              backgroundColor: barColor,
                            }}
                          />
                        </div>

                        <div className="flex justify-end text-[10px] font-mono text-[#5A6065]">
                          COGS {formatRp(ch.cogsRp)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-[#EAE7DF] flex items-center justify-between text-xs">
              <span className="font-semibold text-[#5A6065]">
                Total {channelTotals.txCount} Pengiriman
              </span>
              <div className="text-right">
                <span className="font-extrabold text-[#14171A] mr-2">
                  {channelTotals.qtyPcs} Pcs
                </span>
                <span className="font-mono font-bold text-[#0F3D3E]">
                  {formatRp(channelTotals.cogsRp)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Compact Tabel Rekap Periode */}
        <div className="rounded-2xl border border-[#DEDAD0] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#14171A]">
              Tabel Rekap Periode (
              {granularity === 'daily'
                ? 'Harian'
                : granularity === 'weekly'
                ? 'Mingguan'
                : 'Bulanan'}
              )
            </h4>
            <span className="text-[11px] font-semibold text-[#5A6065]">
              {periodRows.length} periode tercatat
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E3E0D7] max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065] sticky top-0 z-10">
                <tr>
                  <th className="px-3.5 py-2.5">Periode</th>
                  <th className="px-3 py-2.5 text-right">Cutting</th>
                  <th className="px-3 py-2.5 text-right">Lolos Uap</th>
                  <th className="px-3 py-2.5 text-right">Terkirim</th>
                  <th className="px-3 py-2.5 text-right">Nilai HPP Terjual / COGS</th>
                  <th className="px-3 py-2.5 text-right">Belanja Bahan/Acc</th>
                  <th className="px-3.5 py-2.5 text-right">Waste (Kg & Rp)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE7DF]">
                {periodRows.map((row) => {
                  const highlighted = activePeriodRow?.key === row.key;
                  return (
                    <tr
                      key={row.key}
                      onMouseEnter={() => setActivePeriodKey(row.key)}
                      className={
                        highlighted ? 'bg-[#FAF3E6]/60' : 'hover:bg-[#FAF9F5]'
                      }
                    >
                      <td className="px-3.5 py-2.5 font-semibold text-[#14171A] whitespace-nowrap">
                        {row.label}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-[#0F3D3E]">
                        {row.cutPcs > 0 ? `${row.cutPcs} Pcs` : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[#14171A]">
                        {row.qcPassedPcs > 0 ? `${row.qcPassedPcs} Pcs` : '—'}
                        {row.gradeBPcs > 0 ? (
                          <span className="ml-1 text-[10px] font-bold text-amber-700">
                            ({row.gradeBPcs} B)
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-[#8C6239]">
                        {row.outboundPcs > 0 ? `${row.outboundPcs} Pcs` : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#14171A]">
                        {row.outboundCogsRp > 0 ? formatRp(row.outboundCogsRp) : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-[#4A5056]">
                        {row.materialPurchaseRp > 0
                          ? formatRp(row.materialPurchaseRp)
                          : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        {row.wasteKg > 0 || row.wasteRevenueRp > 0 ? (
                          <div className="inline-flex items-center gap-1.5">
                            {row.wasteKg > 0 ? (
                              <span className="font-semibold text-[#14171A]">
                                {formatNum(row.wasteKg)} Kg
                              </span>
                            ) : null}
                            {row.wasteRevenueRp > 0 ? (
                              <span className="font-mono text-[11px] font-bold text-emerald-700">
                                +{formatRp(row.wasteRevenueRp)}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-[#14171A] text-white font-bold text-xs sticky bottom-0">
                <tr>
                  <td className="px-3.5 py-2.5">TOTAL</td>
                  <td className="px-3 py-2.5 text-right text-[#9BD3CE]">
                    {periodTotals.cutPcs} Pcs
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {periodTotals.qcPassedPcs} Pcs
                  </td>
                  <td className="px-3 py-2.5 text-right text-[#D4AF7A]">
                    {periodTotals.outboundPcs} Pcs
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">
                    {formatRp(periodTotals.outboundCogsRp)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-300">
                    {formatRp(periodTotals.materialPurchaseRp)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right">
                    {formatNum(periodTotals.wasteKg)} Kg •{' '}
                    <span className="font-mono text-[#9BD3CE]">
                      {formatRp(periodTotals.wasteRevenueRp)}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>

      {/* SECTION C — KATALOG VISUAL PRODUK, BAHAN & MOTIF TERLARIS (BEST-SELLER INTELLIGENCE) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F3D3E]">
              <Award className="h-3.5 w-3.5 text-[#B5895A]" />
              <span>Best-Seller Visual Intelligence • Panduan Repeat Order</span>
            </div>
            <h3 className="font-editorial text-2xl font-bold text-[#14171A]">
              Katalog Visual Produk, Bahan & Motif Terlaris
            </h3>
          </div>
          <span className="text-xs text-[#5A6065]">
            Diurutkan berdasarkan volume terkirim (Pcs) & kecepatan serapan (Sell-Through %)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 tabular-nums">
          {bestSellers.map((item) => {
            const isTopOne = item.rank === 1;
            const velocityCls =
              item.velocityTag === 'Best Seller'
                ? 'bg-[#0F3D3E] text-[#D4AF7A] border border-[#B5895A]/40'
                : item.velocityTag === 'Stabil'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-[#F6F5F1] text-[#5A6065] border border-[#DEDAD0]';

            const barColor =
              item.sellThroughPct >= 70
                ? 'bg-[#0F3D3E]'
                : item.sellThroughPct >= 30
                ? 'bg-[#B5895A]'
                : 'bg-slate-400';

            const activeSizes = GARMENT_SIZES.filter((sz) => (item.sizeStock[sz] ?? 0) > 0);

            return (
              <article
                key={item.key}
                className={`rounded-2xl border bg-white overflow-hidden transition-shadow hover:shadow-md break-inside-avoid ${
                  isTopOne
                    ? 'border-[#B5895A]/70 ring-1 ring-[#D4AF7A]/30'
                    : 'border-[#DEDAD0]'
                }`}
              >
                {/* Top Ranking Ribbon */}
                <div className="px-4 py-2.5 bg-[#FAF9F5] border-b border-[#EAE7DF] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold ${
                        isTopOne
                          ? 'bg-[#14171A] text-[#D4AF7A]'
                          : 'bg-[#E9E5DC] text-[#14171A]'
                      }`}
                    >
                      {isTopOne ? <Sparkles className="h-3 w-3" /> : null}
                      <span>
                        #{item.rank} {isTopOne ? 'Best Seller' : 'Peringkat'}
                      </span>
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${velocityCls}`}>
                      {item.velocityTag}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {item.seriCodes.map((seri) => (
                      <span
                        key={seri}
                        className="rounded bg-white border border-[#DEDAD0] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#14171A]"
                      >
                        {seri}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Side-by-Side Visual Preview: Product Photo + Fabric Motif Swatch */}
                <div className="p-4 space-y-3.5">
                  <div className="grid grid-cols-12 gap-2.5">
                    <div className="col-span-7 relative rounded-xl overflow-hidden border border-[#E3E0D7] bg-[#FAF9F5] aspect-[4/3]">
                      {item.productPhotoUrl ? (
                        <img
                          src={item.productPhotoUrl}
                          alt={`${item.modelName} ${item.motifName}`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[11px] text-[#5A6065]">
                          Belum ada foto produk
                        </div>
                      )}
                    </div>

                    <div className="col-span-5 relative rounded-xl overflow-hidden border border-[#E3E0D7] bg-[#F6F5F1] aspect-[4/3] sm:aspect-auto">
                      {item.motifPhotoUrl ? (
                        <img
                          src={item.motifPhotoUrl}
                          alt={`Swatch ${item.motifName}`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[11px] text-[#5A6065]">
                          Swatch motif
                        </div>
                      )}
                      <span className="absolute top-2 left-2 rounded-md bg-white/90 border border-[#DEDAD0] px-2 py-0.5 text-[10px] font-bold text-[#0F3D3E]">
                        {item.fabricType}
                      </span>
                    </div>
                  </div>

                  {/* Product Title & Top Channel */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-base font-extrabold text-[#14171A] leading-snug">
                        {item.modelName}
                      </h4>
                      <div className="text-xs font-medium text-[#5A6065]">
                        Motif <span className="text-[#14171A] font-semibold">{item.motifName}</span>{' '}
                        • {item.fabricType}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[10px] uppercase font-bold text-[#5A6065]">
                        Kanal Terlaris
                      </div>
                      <div className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-[#F6F5F1] border border-[#E3E0D7] px-2 py-0.5 text-[11px] font-bold text-[#0F3D3E]">
                        <TrendingUp className="h-3 w-3 text-[#B5895A]" />
                        <span>{item.topChannel}</span>
                      </div>
                    </div>
                  </div>

                  {/* Sell-Through Progress Bar */}
                  <div className="rounded-xl border border-[#EAE7DF] bg-[#FAF9F5] p-3 space-y-2">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-semibold text-[#5A6065]">
                        Sell-Through Rate ({item.shippedPcs} / {item.producedPcs} Pcs laku)
                      </span>
                      <span className="text-sm font-extrabold text-[#0F3D3E]">
                        {item.sellThroughPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#E7E3D9] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${Math.max(2, item.sellThroughPct)}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                      <div>
                        <span className="text-[#5A6065] block">Terkirim / Laku</span>
                        <span className="font-extrabold text-[#14171A]">
                          {item.shippedPcs} Pcs
                        </span>
                      </div>
                      <div>
                        <span className="text-[#5A6065] block">HPP Material/Pcs</span>
                        <span className="font-mono font-bold text-[#0F3D3E]">
                          {formatRp(item.avgHppPerPcsRp)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[#5A6065] block">COGS Terjual</span>
                        <span className="font-mono font-bold text-[#14171A]">
                          {formatRp(item.shippedCogsRp)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Ready Stock per Size + Pending Scan-In */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-bold text-[#5A6065] mr-0.5">
                        Ready ({item.readyPcs} Pcs):
                      </span>
                      {activeSizes.length > 0 ? (
                        activeSizes.map((sz) => (
                          <span
                            key={sz}
                            className="rounded-md bg-[#0F3D3E]/8 border border-[#0F3D3E]/20 px-2 py-0.5 text-[11px] font-bold text-[#0F3D3E]"
                          >
                            {sz}: {item.sizeStock[sz]}
                          </span>
                        ))
                      ) : (
                        <span className="rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                          Habis — Prioritas Repeat Order
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {item.pendingScanInPcs > 0 ? (
                        <span className="rounded-md bg-amber-50 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          Pending Scan-In: {item.pendingScanInPcs}
                        </span>
                      ) : null}
                      {item.gradeBPcs > 0 ? (
                        <span className="rounded-md bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                          Grade B: {item.gradeBPcs}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* SECTION D — PANEL REALITA STRUKTUR HPP KONVEKSI & SIMULATOR MARGIN EKSEKUTIF */}
      <section className="rounded-2xl border border-[#DEDAD0] bg-white overflow-hidden break-inside-avoid">
        <div className="bg-[#14171A] px-5 py-4 sm:px-6 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#B5895A]/30">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D4AF7A]">
              <Calculator className="h-3.5 w-3.5" />
              <span>Transparansi 3 Lapis Biaya Konveksi</span>
            </div>
            <h3 className="mt-0.5 font-editorial text-2xl font-bold text-white">
              Realita Struktur HPP Konveksi & Simulator Margin Eksekutif
            </h3>
          </div>
          <span className="text-[11px] text-slate-300">
            Pisahkan HPP Material sistem dari biaya konversi & beban overhead non-SPK
          </span>
        </div>

        <div className="p-5 sm:p-6 space-y-5 tabular-nums">
          {/* Layer 1 & Layer 2 Side-by-Side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Layer 1 */}
            <div className="rounded-xl border border-[#0F3D3E]/20 bg-[#FAF9F5] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#0F3D3E]">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0F3D3E] text-[10px] text-white">
                    1
                  </span>
                  <span>Layer 1 — HPP Material Aktual (Otomatis Sistem)</span>
                </span>
              </div>
              <p className="text-[11px] text-[#5A6065]">
                Kain roll aktual yang di-scan out + aksesoris terikat nomor SPK ÷ hasil hitung
                cutting.
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-lg border border-[#E3E0D7] bg-white p-2.5">
                  <div className="text-[10px] font-bold uppercase text-[#5A6065]">
                    Total Kain SPK
                  </div>
                  <div className="mt-1 font-mono text-xs font-extrabold text-[#14171A]">
                    {formatRp(reconciliation.totalFabricCostRp)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E3E0D7] bg-white p-2.5">
                  <div className="text-[10px] font-bold uppercase text-[#5A6065]">
                    Acc Terikat SPK
                  </div>
                  <div className="mt-1 font-mono text-xs font-extrabold text-[#14171A]">
                    {formatRp(reconciliation.totalAccAllocatedRp)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#0F3D3E]/25 bg-[#0F3D3E]/5 p-2.5">
                  <div className="text-[10px] font-bold uppercase text-[#0F3D3E]">
                    Rata2 Material/Pcs
                  </div>
                  <div className="mt-1 font-mono text-xs font-extrabold text-[#0F3D3E]">
                    {formatRp(simulation.portfolioAvgMaterialHpp)}
                  </div>
                </div>
              </div>
            </div>

            {/* Layer 2 */}
            <div className="rounded-xl border border-[#B5895A]/40 bg-[#FAF3E6]/45 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#8C6239]">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#B5895A] text-[10px] text-white">
                    2
                  </span>
                  <span>Layer 2 — Overhead Non-SPK & Dilusi Grade B</span>
                </span>
                <span className="rounded-md bg-white border border-[#D4AF7A]/60 px-2 py-0.5 text-[10px] font-bold text-[#8C6239]">
                  Yield {formatNum(valuation.avgYardsPerPcs, 2)} Yd/Pcs
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-lg border border-[#E6D6BC] bg-white p-2.5">
                  <div className="text-[10px] font-bold uppercase text-[#5A6065]">
                    Acc Umum (Non-SPK)
                  </div>
                  <div className="mt-1 font-mono text-xs font-extrabold text-[#14171A]">
                    {formatRp(valuation.unallocatedAccessoriesOutRp)}
                  </div>
                  <div className="text-[10px] text-[#5A6065]">Benang, karet, dll</div>
                </div>
                <div className="rounded-lg border border-[#E6D6BC] bg-white p-2.5">
                  <div className="text-[10px] font-bold uppercase text-[#5A6065]">
                    Sparepart Keluar
                  </div>
                  <div className="mt-1 font-mono text-xs font-extrabold text-[#14171A]">
                    {formatRp(valuation.unallocatedSparepartsOutRp)}
                  </div>
                  <div className="text-[10px] text-[#5A6065]">Jarum, minyak mesin</div>
                </div>
                <div className="rounded-lg border border-[#B5895A]/50 bg-white p-2.5">
                  <div className="text-[10px] font-bold uppercase text-[#8C6239]">
                    Beban Non-SPK / Pcs
                  </div>
                  <div className="mt-1 font-mono text-xs font-extrabold text-[#8C6239]">
                    +{formatRp(simulation.unallocatedPerCutPcsRp)}
                  </div>
                  <div className="text-[10px] text-[#5A6065]">
                    Total {formatRp(valuation.totalUnallocatedOutRp)}
                  </div>
                </div>
              </div>

              {selectedSpk ? (
                <div className="rounded-lg border border-[#E6D6BC] bg-white/90 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#5A6065]">
                    Dampak Dilusi Grade B pada{' '}
                    <strong className="text-[#14171A]">{selectedSpk.seriCode}</strong> (
                    {selectedSpk.gradeBPcs} Pcs Grade B):
                  </span>
                  <span className="font-mono font-bold text-[#8C6239]">
                    {formatRp(selectedSpk.hppPerPcsRp)} →{' '}
                    {formatRp(selectedSpk.effectiveGradeAHppRp)} / Grade A (
                    {simulation.gradeBDilutionRp > 0
                      ? `+${formatRp(simulation.gradeBDilutionRp)} / +${simulation.gradeBDilutionPct.toFixed(1)}%`
                      : '0% dilusi'}
                    )
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          {/* Layer 3 — Interactive Full HPP & Gross Margin Simulator */}
          <div className="rounded-2xl border border-[#DEDAD0] bg-[#FAF9F5] p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-[#E3E0D7]">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#14171A] text-[10px] font-bold text-[#D4AF7A]">
                  3
                </span>
                <h4 className="text-sm font-extrabold text-[#14171A]">
                  Layer 3 — Simulator Interaktif HPP Produksi Penuh & Margin Kotor
                </h4>
              </div>

              {selectedSpk ? (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="sim-spk-select"
                    className="text-[11px] font-bold text-[#5A6065]"
                  >
                    Pilih Seri SPK:
                  </label>
                  <select
                    id="sim-spk-select"
                    value={selectedSpk.spkId}
                    onChange={(e) => setSelectedSpkId(e.target.value)}
                    className="rounded-lg border border-[#CBC6B9] bg-white px-3 py-1.5 text-xs font-bold text-[#14171A] focus:outline-none focus:border-[#0F3D3E]"
                  >
                    {valuation.spkHppList.map((s) => (
                      <option key={s.spkId} value={s.spkId}>
                        {s.seriCode} — {s.modelName} ({formatRp(s.hppPerPcsRp)}/pcs)
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>

            <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Inputs Column */}
              <div className="lg:col-span-5 space-y-3.5">
                {/* Input 1: CMT / Jahit */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="sim-cmt" className="font-bold text-[#14171A]">
                      Ongkos Jahit / CMT per Pcs (Rp)
                    </label>
                    <div className="no-print flex items-center gap-1">
                      {[10000, 12000, 15000, 18000].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setCmtPerPcsRp(preset)}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                            cmtPerPcsRp === preset
                              ? 'bg-[#0F3D3E] text-white'
                              : 'bg-white border border-[#DEDAD0] text-[#5A6065] hover:text-[#14171A]'
                          }`}
                        >
                          {preset / 1000}rb
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    id="sim-cmt"
                    type="number"
                    min={0}
                    step={500}
                    value={cmtPerPcsRp}
                    onChange={(e) => setCmtPerPcsRp(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-xl border border-[#CBC6B9] bg-white px-3 py-2 font-mono text-sm font-bold text-[#14171A] focus:outline-none focus:border-[#0F3D3E]"
                  />
                </div>

                {/* Input 2: Steam, Packing & Overhead */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="sim-oh" className="font-bold text-[#14171A]">
                      Uap, Packing & Overhead / Pcs (Rp)
                    </label>
                    <div className="no-print flex items-center gap-1">
                      {[2500, 3000, 5000, Math.round(simulation.unallocatedPerCutPcsRp + 2500)].map(
                        (preset, i) => (
                          <button
                            key={`${preset}-${i}`}
                            type="button"
                            onClick={() => setOverheadPerPcsRp(preset)}
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                              overheadPerPcsRp === preset
                                ? 'bg-[#0F3D3E] text-white'
                                : 'bg-white border border-[#DEDAD0] text-[#5A6065] hover:text-[#14171A]'
                            }`}
                          >
                            {i === 3 ? 'Aktual+' : `${formatNum(preset / 1000, 1)}rb`}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <input
                    id="sim-oh"
                    type="number"
                    min={0}
                    step={500}
                    value={overheadPerPcsRp}
                    onChange={(e) =>
                      setOverheadPerPcsRp(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full rounded-xl border border-[#CBC6B9] bg-white px-3 py-2 font-mono text-sm font-bold text-[#14171A] focus:outline-none focus:border-[#0F3D3E]"
                  />
                </div>

                {/* Input 3: Target Harga Jual */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="sim-sell" className="font-bold text-[#14171A]">
                      Target Harga Jual per Pcs (Rp)
                    </label>
                    <div className="no-print flex items-center gap-1">
                      {[85000, 95000, 115000, 135000].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setTargetSellPriceRp(preset)}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                            targetSellPriceRp === preset
                              ? 'bg-[#B5895A] text-white'
                              : 'bg-white border border-[#DEDAD0] text-[#5A6065] hover:text-[#14171A]'
                          }`}
                        >
                          {preset / 1000}rb
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    id="sim-sell"
                    type="number"
                    min={0}
                    step={1000}
                    value={targetSellPriceRp}
                    onChange={(e) =>
                      setTargetSellPriceRp(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full rounded-xl border border-[#B5895A]/70 bg-white px-3 py-2 font-mono text-sm font-bold text-[#14171A] focus:outline-none focus:border-[#B5895A]"
                  />
                </div>
              </div>

              {/* Live Calculation Output Ledger */}
              <div className="lg:col-span-7 rounded-2xl bg-[#14171A] p-5 text-white flex flex-col justify-between space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <div className="text-[10px] uppercase font-semibold text-slate-400">
                      HPP Material (Sistem)
                    </div>
                    <div className="mt-1 font-mono text-base font-bold text-white">
                      {formatRp(simulation.materialHpp)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {selectedSpk ? `${selectedSpk.seriCode} • ${selectedSpk.modelName}` : '-'}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <div className="text-[10px] uppercase font-semibold text-slate-400">
                      + Biaya Konversi
                    </div>
                    <div className="mt-1 font-mono text-base font-bold text-[#D4AF7A]">
                      {formatRp(simulation.conversionCost)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      CMT {formatRp(cmtPerPcsRp)} + OH {formatRp(overheadPerPcsRp)}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#2D7D6E]/60 bg-[#0F3D3E]/70 p-3">
                    <div className="text-[10px] uppercase font-semibold text-[#9BD3CE]">
                      = Estimasi HPP Penuh
                    </div>
                    <div className="mt-1 font-mono text-base font-extrabold text-white">
                      {formatRp(simulation.fullHpp)}
                    </div>
                    <div className="text-[10px] text-[#9BD3CE]">
                      {simulation.sellPrice > 0
                        ? `${((simulation.fullHpp / simulation.sellPrice) * 100).toFixed(1)}% dari harga jual`
                        : '-'}
                    </div>
                  </div>
                </div>

                {/* Margin Readout Pair */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="rounded-xl border border-white/12 bg-white/5 p-3.5">
                    <div className="text-[11px] font-semibold text-slate-300">
                      Estimasi Margin Kotor / Pcs
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span
                        className={`font-mono text-xl font-extrabold ${
                          simulation.grossMarginRp >= 0 ? 'text-emerald-300' : 'text-rose-400'
                        }`}
                      >
                        {formatRp(simulation.grossMarginRp)}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                          simulation.grossMarginPct >= 30
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : simulation.grossMarginPct >= 15
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {simulation.grossMarginPct.toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#B5895A]/45 bg-[#B5895A]/12 p-3.5">
                    <div className="text-[11px] font-semibold text-[#E8CFA6]">
                      Margin Efektif (Setelah Beban Grade B)
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span
                        className={`font-mono text-xl font-extrabold ${
                          simulation.effectiveMarginRp >= 0
                            ? 'text-[#D4AF7A]'
                            : 'text-rose-400'
                        }`}
                      >
                        {formatRp(simulation.effectiveMarginRp)}
                      </span>
                      <span className="rounded-full bg-[#14171A] border border-[#B5895A]/40 px-2.5 py-0.5 text-xs font-extrabold text-[#D4AF7A]">
                        {simulation.effectiveMarginPct.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Visual Price Structure Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Komposisi Harga Jual ({formatRp(simulation.sellPrice)})</span>
                    <span>
                      Material {simMatPct.toFixed(0)}% • CMT {simCmtPct.toFixed(0)}% • OH{' '}
                      {simOhPct.toFixed(0)}% • Margin {simMarginBarPct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden flex">
                    <div
                      style={{ width: `${simMatPct}%` }}
                      className="h-full bg-[#2D7D6E]"
                    />
                    <div
                      style={{ width: `${simCmtPct}%` }}
                      className="h-full bg-[#B5895A]"
                    />
                    <div
                      style={{ width: `${simOhPct}%` }}
                      className="h-full bg-amber-400"
                    />
                    <div
                      style={{ width: `${simMarginBarPct}%` }}
                      className="h-full bg-emerald-400"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION E — RINCIAN TABEL AUDIT */}
      <section className="space-y-5">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#5A6065]">
            Audit Trail Finansial & Stock Opname
          </div>
          <h3 className="font-editorial text-2xl font-bold text-[#14171A]">
            Rincian Tabel Audit Persediaan & HPP
          </h3>
        </div>

        {/* Audit Table 1: HPP & Unit Reconciliation per SPK */}
        <div className="rounded-2xl border border-[#DEDAD0] bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#14171A]">
              1. Audit HPP Material, Efektif Grade A & Aliran Unit per Seri SPK
            </h4>
            <span className="text-[11px] font-semibold text-[#5A6065]">
              {valuation.spkHppList.length} Seri SPK tercatat
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E3E0D7]">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
                <tr>
                  <th className="px-3.5 py-2.5">Seri, Produk & Motif</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Kain & Yield</th>
                  <th className="px-3 py-2.5 text-right">Cut</th>
                  <th className="px-3 py-2.5 text-right">WIP / Tr</th>
                  <th className="px-3 py-2.5 text-right">Ready</th>
                  <th className="px-3 py-2.5 text-right">Terkirim</th>
                  <th className="px-3 py-2.5 text-right">Total Modal</th>
                  <th className="px-3 py-2.5 text-right">HPP / Pcs</th>
                  <th className="px-3.5 py-2.5 text-right">Nilai WIP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE7DF]">
                {valuation.spkHppList.map((row) => {
                  const stageMeta = STAGE_LABEL_MAP[row.stage] ?? {
                    label: row.stage,
                    cls: 'bg-stone-100 text-stone-700 border-stone-200',
                  };
                  return (
                    <tr key={row.spkId} className="hover:bg-[#FAF9F5]">
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex -space-x-2 shrink-0">
                            {row.productPhotoUrl ? (
                              <img
                                src={row.productPhotoUrl}
                                alt={row.modelName}
                                className="h-9 w-9 rounded-lg border border-white object-cover shadow-xs"
                              />
                            ) : null}
                            {row.motifPhotoUrl ? (
                              <img
                                src={row.motifPhotoUrl}
                                alt={row.motifName}
                                className="h-9 w-9 rounded-lg border border-white object-cover shadow-xs"
                              />
                            ) : null}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-[#14171A]">
                                {row.seriCode}
                              </span>
                              <span className="font-bold text-[#0F3D3E]">
                                {row.modelName}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#5A6065]">
                              {row.motifName} • {row.fabricType}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${stageMeta.cls}`}
                        >
                          {stageMeta.label}
                        </span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-semibold text-[#14171A]">
                          {row.rollsCount} Roll ({formatNum(row.totalYards)} Yd)
                        </div>
                        <div className="text-[10px] text-[#5A6065]">
                          {row.yardsPerPcs > 0
                            ? `${formatNum(row.yardsPerPcs, 2)} Yd/Pcs`
                            : 'Menunggu cutting'}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-[#14171A]">
                        {row.cutPcs}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <span className="font-semibold text-[#8C6239]">
                          {row.wipFloorPcs}
                        </span>
                        {row.pendingScanInPcs > 0 ? (
                          <span className="ml-1 rounded bg-amber-100 px-1 py-0.5 text-[10px] font-bold text-amber-800">
                            +{row.pendingScanInPcs}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-[#0F3D3E]">
                        {row.readyWarehousePcs}
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-emerald-800">
                        {row.shippedPcs}
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        <div className="font-semibold text-[#14171A]">
                          {formatRp(row.totalProductionCostRp)}
                        </div>
                        <div className="text-[10px] text-[#5A6065]">
                          Acc {formatRp(row.accessoriesCostRp)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        <div className="font-extrabold text-[#0F3D3E]">
                          {formatRp(row.hppPerPcsRp)}
                        </div>
                        {row.gradeBPcs > 0 ? (
                          <div className="text-[10px] text-[#8C6239]">
                            Ef. A: {formatRp(row.effectiveGradeAHppRp)}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono font-bold text-[#14171A]">
                        {row.wipValueRp > 0 ? formatRp(row.wipValueRp) : 'Rp 0'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-[#FAF9F5] border-t border-[#DEDAD0] font-bold text-xs">
                <tr>
                  <td colSpan={3} className="px-3.5 py-2.5 text-[#14171A]">
                    TOTAL PORTOFOLIO SPK
                  </td>
                  <td className="px-3 py-2.5 text-right text-[#14171A]">
                    {valuation.totalCutPcs}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[#8C6239]">
                    {reconciliation.wipFloorPcs}
                    {reconciliation.pendingScanInPcs > 0
                      ? ` (+${reconciliation.pendingScanInPcs})`
                      : ''}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[#0F3D3E]">
                    {reconciliation.readyProdPcs}
                  </td>
                  <td className="px-3 py-2.5 text-right text-emerald-800">
                    {reconciliation.shippedProdPcs}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#14171A]">
                    {formatRp(reconciliation.totalSpkCostRp)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#0F3D3E]">
                    {formatRp(simulation.portfolioAvgMaterialHpp)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono text-[#14171A]">
                    {formatRp(valuation.wipValueRp)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Audit Table 2 & 3 Side-by-Side */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Audit Table 2: Valuasi Batch Gudang Jadi per Size & Grade */}
          <div className="xl:col-span-7 rounded-2xl border border-[#DEDAD0] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-[#14171A]">
                2. Valuasi Batch Gudang Jadi per Size & Grade
              </h4>
              <span className="text-[11px] font-semibold text-[#0F3D3E]">
                {valuation.fgGradeAPcs} Grade A • {valuation.fgGradeBPcs} Grade B
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E3E0D7] max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065] sticky top-0 z-10">
                  <tr>
                    <th className="px-3 py-2.5">Batch, Produk & Motif</th>
                    <th className="px-2.5 py-2.5">Size & Grade</th>
                    <th className="px-2.5 py-2.5 text-right">Ready / Out</th>
                    <th className="px-2.5 py-2.5 text-right">HPP/Pcs</th>
                    <th className="px-3 py-2.5 text-right">Valuasi Ready</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE7DF]">
                  {batchAuditRows.map(({ batch, unitHpp, pendingQty, shippedQty, readyValueRp }) => (
                    <tr key={batch.id} className="hover:bg-[#FAF9F5]">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          {batch.productPhotoUrl ? (
                            <img
                              src={batch.productPhotoUrl}
                              alt={batch.modelName}
                              className="h-8 w-8 rounded-md border border-[#E3E0D7] object-cover shrink-0"
                            />
                          ) : null}
                          <div className="min-w-0">
                            <div className="font-semibold text-[#14171A] truncate">
                              <span className="font-mono font-bold mr-1">
                                {batch.seriCode}
                              </span>
                              {batch.modelName}
                            </div>
                            <div className="text-[10px] text-[#5A6065] truncate">
                              {batch.motifName} • Rak {batch.rackLocation}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span className="rounded bg-[#F6F5F1] border border-[#DEDAD0] px-1.5 py-0.5 text-[10px] font-bold text-[#14171A]">
                            {batch.sizeLabel}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              batch.grade === 'grade_a'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {batch.grade === 'grade_a' ? 'Grade A' : 'Grade B'}
                          </span>
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5 text-right whitespace-nowrap">
                        <div className="font-bold text-[#0F3D3E]">
                          {batch.remainingQty} Ready
                        </div>
                        <div className="text-[10px] text-[#5A6065]">
                          {shippedQty} Out
                          {pendingQty > 0 ? (
                            <span className="text-amber-700 font-bold">
                              {' '}
                              • {pendingQty} Pending
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-mono text-[#4A5056]">
                        {formatRp(unitHpp)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-[#0F3D3E]">
                        {formatRp(readyValueRp)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[#FAF9F5] border-t border-[#DEDAD0] font-bold text-xs sticky bottom-0">
                  <tr>
                    <td colSpan={2} className="px-3 py-2.5 text-[#14171A]">
                      TOTAL GUDANG JADI
                    </td>
                    <td className="px-2.5 py-2.5 text-right text-[#0F3D3E]">
                      {valuation.totalReadyWarehousePcs} Pcs
                    </td>
                    <td className="px-2.5 py-2.5 text-right text-[#5A6065]">—</td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#0F3D3E]">
                      {formatRp(valuation.totalFinishedGoodsValueRp)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Audit Table 3: Valuasi Aksesoris & Sparepart */}
          <div className="xl:col-span-5 rounded-2xl border border-[#DEDAD0] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-[#14171A]">
                3. Valuasi Aksesoris & Sparepart
              </h4>
              <div className="no-print inline-flex rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] p-0.5 text-[10px] font-bold">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'aksesoris', label: 'Aksesoris' },
                    { id: 'sparepart', label: 'Sparepart' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setInventoryCategoryFilter(f.id)}
                    className={`rounded-md px-2 py-1 cursor-pointer ${
                      inventoryCategoryFilter === f.id
                        ? 'bg-[#14171A] text-white'
                        : 'text-[#5A6065] hover:text-[#14171A]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E3E0D7] max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065] sticky top-0 z-10">
                  <tr>
                    <th className="px-3 py-2.5">Komponen</th>
                    <th className="px-2.5 py-2.5 text-right">Stok</th>
                    <th className="px-2.5 py-2.5 text-right">Harga</th>
                    <th className="px-3 py-2.5 text-right">Nilai Aset</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE7DF]">
                  {filteredInventoryItems.map((i) => {
                    const isLow = i.currentStock <= i.minStockAlert;
                    return (
                      <tr key={i.id} className="hover:bg-[#FAF9F5]">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-[#14171A]">{i.name}</div>
                          <div className="flex items-center gap-1.5 text-[10px] text-[#5A6065]">
                            <span className="uppercase font-bold text-[#8C6239]">
                              {i.category}
                            </span>
                            <span>• {i.specification}</span>
                          </div>
                        </td>
                        <td className="px-2.5 py-2.5 text-right whitespace-nowrap">
                          <span
                            className={`font-bold ${
                              isLow ? 'text-amber-700' : 'text-[#14171A]'
                            }`}
                          >
                            {formatNum(i.currentStock)} {i.unit}
                          </span>
                          {isLow ? (
                            <div className="text-[9px] font-bold uppercase text-amber-700">
                              Menipis
                            </div>
                          ) : null}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono text-[#5A6065]">
                          {formatRp(i.lastBuyPriceRp)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-[#14171A]">
                          {formatRp(i.currentStock * i.lastBuyPriceRp)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-[#FAF9F5] border-t border-[#DEDAD0] font-bold text-xs sticky bottom-0">
                  <tr>
                    <td colSpan={3} className="px-3 py-2.5 text-[#14171A]">
                      TOTAL VALUASI ({filteredInventoryItems.length} ITEM)
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#14171A]">
                      {formatRp(filteredInventoryTotalRp)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
