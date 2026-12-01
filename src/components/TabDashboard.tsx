import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Layers,
  Package,
  Scale,
  Scissors,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  GARMENT_SIZES,
  type InventoryV2State,
  type RoleId,
  type TabId,
} from '../types/inventory';
import {
  ROLE_CONFIG,
  computeBestSellerProducts,
  computeCompanyValuation,
  formatDateTime,
  formatNum,
  formatRp,
} from '../utils/formatters';

interface TabDashboardProps {
  role: RoleId;
  state: InventoryV2State;
  onNavigateTab: (tab: TabId) => void;
}

export const TabDashboard: React.FC<TabDashboardProps> = ({ role, state, onNavigateTab }) => {
  const roleMeta = ROLE_CONFIG[role];
  const canViewFinancials = roleMeta.canViewFinancials;

  const valuation = useMemo(() => computeCompanyValuation(state), [state]);
  const topBestSellers = useMemo(
    () => computeBestSellerProducts(state).slice(0, 3),
    [state]
  );

  const totalReworkPcs = useMemo(
    () => state.sewingAssignments.reduce((s, a) => s + a.reworkPcs, 0),
    [state.sewingAssignments]
  );

  const lowStockItems = useMemo(
    () => state.inventoryItems.filter((i) => i.isActive && i.currentStock <= i.minStockAlert),
    [state.inventoryItems]
  );

  const pendingSteamCount = useMemo(
    () =>
      state.steamEntries
        .filter((st) => !st.packedAndHandedOver)
        .reduce((s, st) => s + st.qtyPcs, 0),
    [state.steamEntries]
  );

  const unitBalance = useMemo(() => {
    let wipFloorPcs = 0;
    let pendingScanInPcs = 0;
    let readyProdPcs = 0;
    let shippedProdPcs = 0;
    for (let i = 0; i < valuation.spkHppList.length; i += 1) {
      const s = valuation.spkHppList[i];
      wipFloorPcs += s.wipFloorPcs;
      pendingScanInPcs += s.pendingScanInPcs;
      readyProdPcs += s.readyWarehousePcs;
      shippedProdPcs += s.shippedPcs;
    }
    const accounted = wipFloorPcs + pendingScanInPcs + readyProdPcs + shippedProdPcs;
    return {
      wipFloorPcs,
      pendingScanInPcs,
      readyProdPcs,
      shippedProdPcs,
      isBalanced: accounted === valuation.totalCutPcs,
    };
  }, [valuation]);

  const totalAssetBase = Math.max(1, valuation.totalCompanyAssetRp);

  return (
    <div className="space-y-6">
      {/* EXECUTIVE ASSET BANNER — STRICTLY GATED TO OWNER & ADMIN FINANCE */}
      {canViewFinancials ? (
        <section className="rounded-2xl border border-[#B5895A]/45 bg-[#14171A] p-5 sm:p-6 text-white relative overflow-hidden">
          <div
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-20"
            style={{
              background: 'radial-gradient(circle, #D4AF7A 0%, transparent 70%)',
            }}
          />

          <div className="relative flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0F3D3E] border border-[#2D7D6E]/60 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#9BD3CE]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#D4AF7A]" />
                <span>Valuasi Aset Real-Time • Khusus Owner & Finance</span>
              </div>
              <h2 className="mt-2.5 font-editorial text-xl sm:text-2xl font-semibold text-[#E8DFCE]">
                Total Nilai Aset Persediaan & Produksi Pamungkas
              </h2>
              <div className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums text-white">
                {formatRp(valuation.totalCompanyAssetRp)}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('valuasi_hpp')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D3E] border border-[#B5895A]/50 px-4 py-2.5 text-xs font-bold text-white hover:bg-[#145254] transition-colors self-start lg:self-auto cursor-pointer shrink-0"
            >
              <span>Buka Valuasi, Grafik & Best-Seller</span>
              <ArrowRight className="h-4 w-4 text-[#D4AF7A]" />
            </button>
          </div>

          {/* 4 Pillars */}
          <div className="relative mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                <span>1. Aset Kain Gudang</span>
                <span className="text-[#9BD3CE]">
                  {((valuation.fabricStockValueRp / totalAssetBase) * 100).toFixed(0)}%
                </span>
              </div>
              <div className="mt-1 text-lg font-extrabold text-white">
                {formatRp(valuation.fabricStockValueRp)}
              </div>
              <div className="mt-0.5 text-[11px] text-[#9BD3CE]">
                {valuation.fabricStockRolls} Roll ({formatNum(valuation.fabricStockYards)} Yd)
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                <span>2. Aksesoris & Part</span>
                <span className="text-[#D4AF7A]">
                  {((valuation.totalInventoryAccValueRp / totalAssetBase) * 100).toFixed(0)}%
                </span>
              </div>
              <div className="mt-1 text-lg font-extrabold text-white">
                {formatRp(valuation.totalInventoryAccValueRp)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300">
                Acc {formatRp(valuation.accessoriesValueRp)}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                <span>3. WIP & Transit Produksi</span>
                <span className="text-[#D4AF7A]">
                  {((valuation.wipValueRp / totalAssetBase) * 100).toFixed(0)}%
                </span>
              </div>
              <div className="mt-1 text-lg font-extrabold text-white">
                {formatRp(valuation.wipValueRp)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300">
                {unitBalance.wipFloorPcs} WIP + {unitBalance.pendingScanInPcs} Transit (
                {valuation.wipActiveSpkCount} SPK)
              </div>
            </div>

            <div className="rounded-xl border border-[#B5895A]/35 bg-[#0F3D3E]/40 p-3.5">
              <div className="flex items-center justify-between text-[11px] text-[#E8DFCE] font-semibold">
                <span>4. Barang Jadi Ready</span>
                <span className="text-emerald-300">
                  {((valuation.totalFinishedGoodsValueRp / totalAssetBase) * 100).toFixed(0)}%
                </span>
              </div>
              <div className="mt-1 text-lg font-extrabold text-white">
                {formatRp(valuation.totalFinishedGoodsValueRp)}
              </div>
              <div className="mt-0.5 text-[11px] text-emerald-300">
                {valuation.fgGradeAPcs} Grade A • {valuation.fgGradeBPcs} Grade B
              </div>
            </div>
          </div>

          {/* Quick Zero-Leak Unit Reconciliation Strip */}
          <div className="relative mt-4 pt-3.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
            <div className="flex flex-wrap items-center gap-2 text-slate-300">
              <span className="font-bold text-[#D4AF7A]">Zero-Leak Unit:</span>
              <span>
                <strong className="text-white">{valuation.totalCutPcs}</strong> Potong =
              </span>
              <span className="rounded bg-white/8 px-2 py-0.5">
                {unitBalance.wipFloorPcs} WIP
              </span>
              <span>+</span>
              <span className="rounded bg-amber-500/20 text-amber-200 px-2 py-0.5">
                {unitBalance.pendingScanInPcs} Transit
              </span>
              <span>+</span>
              <span className="rounded bg-[#0F3D3E] text-[#9BD3CE] px-2 py-0.5">
                {unitBalance.readyProdPcs} Ready
              </span>
              <span>+</span>
              <span className="rounded bg-emerald-500/20 text-emerald-200 px-2 py-0.5">
                {unitBalance.shippedProdPcs} Terkirim ({formatRp(valuation.totalShippedCogsRp)})
              </span>
            </div>

            {unitBalance.isBalanced ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                <span>Seimbang 100%</span>
              </span>
            ) : null}
          </div>
        </section>
      ) : (
        /* PHYSICAL-ONLY CONTROL BANNER FOR KOORDINATOR PRODUKSI (ZERO RP VALUES) */
        <section className="rounded-2xl border border-[#0F3D3E]/25 bg-[#0F3D3E] p-5 text-white tabular-nums">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF7A]">
                Supervisi Operasional Fisik • Bebas Akses Finansial
              </div>
              <h2 className="mt-1 font-editorial text-2xl font-bold text-white">
                Keseimbangan Alur Unit Lintas Divisi
              </h2>
            </div>

            {unitBalance.isBalanced ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-3 py-1 text-[11px] font-bold text-[#9BD3CE] self-start md:self-auto">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Unit Seimbang 100%</span>
              </span>
            ) : null}
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-lg bg-white/10 px-3 py-1.5 font-bold">
              {valuation.totalCutPcs} Pcs Potong
            </span>
            <span className="text-[#9BD3CE]">=</span>
            <span className="rounded-lg bg-white/10 px-3 py-1.5">
              <strong>{unitBalance.wipFloorPcs}</strong> WIP Produksi
            </span>
            <span className="text-[#9BD3CE]">+</span>
            <span className="rounded-lg bg-amber-500/25 text-amber-100 px-3 py-1.5">
              <strong>{unitBalance.pendingScanInPcs}</strong> Pending Scan-In
            </span>
            <span className="text-[#9BD3CE]">+</span>
            <span className="rounded-lg bg-white/15 px-3 py-1.5">
              <strong>{unitBalance.readyProdPcs}</strong> Ready Gudang
            </span>
            <span className="text-[#9BD3CE]">+</span>
            <span className="rounded-lg bg-emerald-500/25 text-emerald-100 px-3 py-1.5">
              <strong>{unitBalance.shippedProdPcs}</strong> Terkirim
            </span>
          </div>
        </section>
      )}

      {/* 4 CRISP PHYSICAL KPI CARDS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="rounded-2xl border border-[#DEDAD0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#5A6065]">
            <span>Stok Kain Roll & Yard</span>
            <Layers className="h-4 w-4 text-[#0F3D3E]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#14171A]">
            {valuation.fabricStockRolls} Roll
          </div>
          <div className="mt-1 text-xs text-[#5A6065]">
            <strong>{formatNum(valuation.fabricStockYards)} Yard</strong> siap naik cutting
          </div>
        </div>

        <div className="rounded-2xl border border-[#DEDAD0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#5A6065]">
            <span>WIP, Pending Scan-In & Permak</span>
            <Scissors className="h-4 w-4 text-[#B5895A]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-[#14171A]">
              {valuation.wipActiveSpkCount} SPK
            </span>
            <span className="text-xs font-bold text-[#8C6239]">
              ({unitBalance.wipFloorPcs} WIP)
            </span>
          </div>
          <div className="mt-1 text-xs text-amber-800 font-semibold">
            {unitBalance.pendingScanInPcs} Pending Scan • {totalReworkPcs} Permak •{' '}
            {pendingSteamCount} Uap
          </div>
        </div>

        <div className="rounded-2xl border border-[#DEDAD0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#5A6065]">
            <span>Barang Jadi Ready (Grade A/B)</span>
            <Package className="h-4 w-4 text-[#0F3D3E]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#0F3D3E]">
            {valuation.totalReadyWarehousePcs} Pcs
          </div>
          <div className="mt-1 text-xs text-[#5A6065]">
            <strong>{valuation.fgGradeAPcs}</strong> Grade A •{' '}
            <strong>{valuation.fgGradeBPcs}</strong> Grade B Obral
          </div>
        </div>

        <div className="rounded-2xl border border-[#DEDAD0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#5A6065]">
            <span>Karung Waste / Majun</span>
            <Scale className="h-4 w-4 text-[#0F3D3E]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#14171A]">
            {formatNum(valuation.wasteUnsoldKg)} Kg
          </div>
          <div className="mt-1 text-xs text-[#5A6065]">
            {canViewFinancials ? (
              <>
                Kas terjual:{' '}
                <strong className="font-mono text-[#0F3D3E]">
                  {formatRp(valuation.wasteSoldRevenueRp)}
                </strong>
              </>
            ) : (
              'Tercatat oleh Admin Produksi (PIC Waste)'
            )}
          </div>
        </div>
      </section>

      {/* SPOTLIGHT TOP 3 PRODUK & MOTIF TERLARIS */}
      <section className="rounded-2xl border border-[#DEDAD0] bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8C6239]">
              <Award className="h-3.5 w-3.5 text-[#B5895A]" />
              <span>Spotlight Performa Koleksi</span>
            </div>
            <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#14171A]">
              Top 3 Produk & Motif Terlaris
            </h3>
          </div>

          {canViewFinancials && roleMeta.allowedTabs.includes('valuasi_hpp') ? (
            <button
              type="button"
              onClick={() => onNavigateTab('valuasi_hpp')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0F3D3E] hover:underline self-start sm:self-auto cursor-pointer"
            >
              <span>Lihat Katalog & Analitik Lengkap</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
          {topBestSellers.map((item) => {
            const isTop = item.rank === 1;
            const activeSizes = GARMENT_SIZES.filter((sz) => (item.sizeStock[sz] ?? 0) > 0);
            const velocityCls =
              item.velocityTag === 'Best Seller'
                ? 'bg-[#0F3D3E] text-[#D4AF7A]'
                : item.velocityTag === 'Stabil'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-[#F6F5F1] text-[#5A6065] border border-[#DEDAD0]';

            return (
              <div
                key={item.key}
                className={`rounded-xl border bg-[#FAF9F5] p-3.5 flex flex-col justify-between space-y-3 ${
                  isTop ? 'border-[#B5895A]/70' : 'border-[#E3E0D7]'
                }`}
              >
                <div className="space-y-2.5">
                  {/* Rank & Velocity */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                        isTop
                          ? 'bg-[#14171A] text-[#D4AF7A]'
                          : 'bg-white border border-[#DEDAD0] text-[#14171A]'
                      }`}
                    >
                      {isTop ? <Sparkles className="h-3 w-3" /> : null}
                      <span>#{item.rank}</span>
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${velocityCls}`}>
                      {item.velocityTag}
                    </span>
                  </div>

                  {/* Product Photo + Motif Swatch */}
                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-7 relative rounded-lg overflow-hidden border border-[#E3E0D7] bg-white aspect-[4/3]">
                      {item.productPhotoUrl ? (
                        <img
                          src={item.productPhotoUrl}
                          alt={item.modelName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] text-[#5A6065]">
                          Foto Produk
                        </div>
                      )}
                    </div>
                    <div className="col-span-5 relative rounded-lg overflow-hidden border border-[#E3E0D7] bg-white aspect-[4/3] sm:aspect-auto">
                      {item.motifPhotoUrl ? (
                        <img
                          src={item.motifPhotoUrl}
                          alt={item.motifName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] text-[#5A6065]">
                          Motif
                        </div>
                      )}
                      <span className="absolute top-2 left-2 rounded-md bg-white/90 border border-[#DEDAD0] px-1.5 py-0.5 text-[9px] font-bold text-[#0F3D3E]">
                        {item.fabricType}
                      </span>
                    </div>
                  </div>

                  {/* Model & Motif */}
                  <div>
                    <div className="font-bold text-sm text-[#14171A] leading-snug">
                      {item.modelName}
                    </div>
                    <div className="text-[11px] text-[#5A6065] truncate">
                      {item.motifName} • {item.seriCodes.join(', ')}
                    </div>
                  </div>
                </div>

                {/* Metrics & Sell-Through */}
                <div className="space-y-2 pt-2 border-t border-[#EAE7DF]">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-bold text-[#14171A]">
                      Terjual {item.shippedPcs} Pcs
                    </span>
                    <span className="font-extrabold text-[#0F3D3E]">
                      {item.sellThroughPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#E7E3D9] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0F3D3E]"
                      style={{ width: `${Math.max(3, item.sellThroughPct)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#5A6065]">
                    <span className="inline-flex items-center gap-1 truncate">
                      <TrendingUp className="h-3 w-3 text-[#B5895A] shrink-0" />
                      <span className="truncate">{item.topChannel}</span>
                    </span>
                    {canViewFinancials ? (
                      <span className="font-mono font-bold text-[#0F3D3E] shrink-0">
                        HPP {formatRp(item.avgHppPerPcsRp)}
                      </span>
                    ) : (
                      <span className="font-bold text-[#14171A] shrink-0">
                        Ready {item.readyPcs} Pcs
                      </span>
                    )}
                  </div>

                  {!canViewFinancials && activeSizes.length > 0 ? (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {activeSizes.map((sz) => (
                        <span
                          key={sz}
                          className="rounded bg-white border border-[#DEDAD0] px-1.5 py-0.5 text-[10px] font-bold text-[#0F3D3E]"
                        >
                          {sz}: {item.sizeStock[sz]}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SIDE-BY-SIDE: STOK MENIPIS AKSESORIS/SPAREPART & JEJAK AUDIT AKTIVITAS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl border border-[#DEDAD0] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
              <h3 className="text-sm font-bold text-[#14171A]">
                Stok Menipis Aksesoris & Part ({lowStockItems.length})
              </h3>
            </div>
            {roleMeta.allowedTabs.includes('inventory_acc') ? (
              <button
                type="button"
                onClick={() => onNavigateTab('inventory_acc')}
                className="text-xs font-bold text-[#0F3D3E] hover:underline cursor-pointer shrink-0"
              >
                Buka Inventory
              </button>
            ) : null}
          </div>

          {lowStockItems.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3 text-xs text-emerald-900">
              Seluruh stok aksesoris dan sparepart berada di atas batas aman.
            </div>
          ) : (
            <div className="space-y-2 tabular-nums">
              {lowStockItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/45 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[#14171A] truncate">{item.name}</div>
                    <div className="text-[11px] text-[#5A6065] truncate">
                      {item.specification}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-extrabold text-amber-900">
                      Sisa {formatNum(item.currentStock)} {item.unit}
                    </div>
                    <div className="text-[10px] text-[#5A6065]">
                      Min {formatNum(item.minStockAlert)} {item.unit}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Jejak Audit Aktivitas Real-Time */}
        <div className="lg:col-span-7 rounded-2xl border border-[#DEDAD0] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#14171A]">
              Jejak Audit Aktivitas Lintas Bagian
            </h3>
            <span className="text-[11px] font-semibold text-[#5A6065]">
              8 aktivitas terbaru
            </span>
          </div>
          <div className="overflow-x-auto rounded-xl border border-[#E3E0D7]">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
                <tr>
                  <th className="px-3 py-2.5">Pelaku & Waktu</th>
                  <th className="px-3 py-2.5">Ref</th>
                  <th className="px-3 py-2.5">Aktivitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE7DF]">
                {state.auditLogs.slice(0, 8).map((log) => (
                  <tr key={log.id} className="hover:bg-[#FAF9F5]">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-semibold text-[#14171A]">{log.actorName}</div>
                      <div className="text-[10px] text-[#5A6065]">
                        {formatDateTime(log.timestamp)}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-[#0F3D3E] whitespace-nowrap">
                      {log.refCode}
                    </td>
                    <td className="px-3 py-2.5 text-[#4A5056]">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
