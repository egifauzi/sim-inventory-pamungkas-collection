import React, { useMemo } from 'react';
import {
  Layers,
  Scissors,
  Package,
  AlertTriangle,
  Scale,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import type { InventoryV2State, RoleId, TabId } from '../types/inventory';
import {
  ROLE_CONFIG,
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

  const totalReworkPcs = useMemo(
    () => state.sewingAssignments.reduce((s, a) => s + a.reworkPcs, 0),
    [state.sewingAssignments]
  );

  const lowStockItems = useMemo(
    () => state.inventoryItems.filter((i) => i.isActive && i.currentStock <= i.minStockAlert),
    [state.inventoryItems]
  );

  const pendingSteamCount = useMemo(
    () => state.steamEntries.filter((st) => !st.packedAndHandedOver).reduce((s, st) => s + st.qtyPcs, 0),
    [state.steamEntries]
  );

  return (
    <div className="space-y-6">
      {/* Panel Valuasi Seluruh Aset Perusahaan — EKSKLUSIF Owner & Admin Finance */}
      {canViewFinancials ? (
        <section className="rounded-xl border border-[#1E293B] bg-[#14171A] p-6 text-white">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded bg-[#0F3D3E] border border-[#286B6E] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#9BD3CE]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Valuasi Aset Real-Time (Khusus Owner & Finance)</span>
              </div>
              <div className="mt-3 text-xs uppercase tracking-wider text-slate-400 font-semibold">
                Total Nilai Seluruh Aset Persediaan & Produksi Pamungkas
              </div>
              <div className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums text-white">
                {formatRp(valuation.totalCompanyAssetRp)}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('valuasi_hpp')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D3E] border border-[#2D7578] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#16585A] self-start lg:self-auto cursor-pointer"
            >
              <span>Buka Rincian HPP per Pcs & Laporan Aset</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
            <div className="rounded-lg border border-white/10 bg-white/5 p-3.5">
              <div className="text-[11px] text-slate-400 font-semibold">
                1. Aset Kain di Gudang
              </div>
              <div className="mt-1 text-lg font-bold text-white">
                {formatRp(valuation.fabricStockValueRp)}
              </div>
              <div className="mt-0.5 text-[11px] text-[#9BD3CE]">
                {valuation.fabricStockRolls} Roll ({formatNum(valuation.fabricStockYards)} Yard)
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-white/5 p-3.5">
              <div className="text-[11px] text-slate-400 font-semibold">
                2. Aset Aksesoris & Sparepart
              </div>
              <div className="mt-1 text-lg font-bold text-white">
                {formatRp(valuation.totalInventoryAccValueRp)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300">
                Aksesoris {formatRp(valuation.accessoriesValueRp)}
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-white/5 p-3.5">
              <div className="text-[11px] text-slate-400 font-semibold">
                3. Aset WIP Lantai Produksi
              </div>
              <div className="mt-1 text-lg font-bold text-white">
                {formatRp(valuation.wipValueRp)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300">
                {valuation.wipActiveSpkCount} SPK Aktif ({valuation.wipEstimatedPcs} Pcs)
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-white/5 p-3.5">
              <div className="text-[11px] text-slate-400 font-semibold">
                4. Aset Barang Jadi (Warehouse)
              </div>
              <div className="mt-1 text-lg font-bold text-white">
                {formatRp(valuation.totalFinishedGoodsValueRp)}
              </div>
              <div className="mt-0.5 text-[11px] text-emerald-300">
                {valuation.fgGradeAPcs} Grade A • {valuation.fgGradeBPcs} Grade B
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* Kartu Metrik Operasional Fisik (Owner, Finance, Koordinator Produksi) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="rounded-xl border border-[#DEDAD0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#5A6065]">
            <span>Stok Kain Gudang</span>
            <Layers className="h-4 w-4 text-[#0F3D3E]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#16181A]">
            {valuation.fabricStockRolls} Roll
          </div>
          <div className="mt-1 text-xs text-[#5A6065]">
            Total <strong>{formatNum(valuation.fabricStockYards)} Yard</strong> siap naik cutting
          </div>
        </div>

        <div className="rounded-xl border border-[#DEDAD0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#5A6065]">
            <span>WIP Produksi & Permak</span>
            <Scissors className="h-4 w-4 text-[#0F3D3E]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#16181A]">
            {valuation.wipActiveSpkCount} SPK Aktif
          </div>
          <div className="mt-1 text-xs text-amber-800 font-semibold">
            {totalReworkPcs} Pcs Permak • {pendingSteamCount} Pcs di Tempat Uap
          </div>
        </div>

        <div className="rounded-xl border border-[#DEDAD0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#5A6065]">
            <span>Stok Barang Jadi Ready</span>
            <Package className="h-4 w-4 text-[#0F3D3E]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#0F3D3E]">
            {valuation.fgGradeAPcs} Pcs
          </div>
          <div className="mt-1 text-xs text-[#5A6065]">
            Grade A Utama + <strong>{valuation.fgGradeBPcs} Pcs</strong> Grade B Obral
          </div>
        </div>

        <div className="rounded-xl border border-[#DEDAD0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#5A6065]">
            <span>Karung Waste / Majun</span>
            <Scale className="h-4 w-4 text-[#0F3D3E]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#16181A]">
            {formatNum(valuation.wasteUnsoldKg)} Kg
          </div>
          <div className="mt-1 text-xs text-[#5A6065]">
            Siap timbang & jual hari Sabtu
          </div>
        </div>
      </section>

      {/* Peringatan Restock Aksesoris & Sparepart + Jejak Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              <h3 className="text-sm font-bold text-[#16181A]">
                Pantauan Stok Menipis Aksesoris & Sparepart ({lowStockItems.length})
              </h3>
            </div>
            {roleMeta.allowedTabs.includes('inventory_acc') ? (
              <button
                type="button"
                onClick={() => onNavigateTab('inventory_acc')}
                className="text-xs font-semibold text-[#0F3D3E] hover:underline cursor-pointer"
              >
                Buka Inventory
              </button>
            ) : null}
          </div>

          {lowStockItems.length === 0 ? (
            <p className="text-xs text-[#5A6065] py-2">
              Seluruh stok aksesoris dan sparepart mesin berada di atas batas aman.
            </p>
          ) : (
            <div className="space-y-2 tabular-nums">
              {lowStockItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-amber-200 bg-amber-50/50 px-3.5 py-2.5 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-[#16181A]">{item.name}</div>
                    <div className="text-[11px] text-[#5A6065]">{item.specification}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-extrabold text-amber-900">
                      Sisa {formatNum(item.currentStock)} {item.unit}
                    </div>
                    <div className="text-[10px] text-[#5A6065]">
                      Min: {formatNum(item.minStockAlert)} {item.unit}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Log Audit Aktivitas Real-Time */}
        <div className="lg:col-span-7 rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#16181A]">
            Jejak Audit Aktivitas Lintas Bagian (Akun Terpisah)
          </h3>
          <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
                <tr>
                  <th className="px-3 py-2.5">Waktu & Pelaku</th>
                  <th className="px-3 py-2.5">Ref</th>
                  <th className="px-3 py-2.5">Rincian Aktivitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE7DF]">
                {state.auditLogs.slice(0, 8).map((log) => (
                  <tr key={log.id}>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-semibold text-[#16181A]">{log.actorName}</div>
                      <div className="text-[11px] text-[#5A6065]">
                        {formatDateTime(log.timestamp)}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-[#0F3D3E]">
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
