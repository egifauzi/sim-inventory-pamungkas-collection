import React, { useMemo } from 'react';
import { Lock, Printer, ShieldCheck } from 'lucide-react';
import type { InventoryV2State, RoleId } from '../types/inventory';
import {
  ROLE_CONFIG,
  computeCompanyValuation,
  formatNum,
  formatRp,
} from '../utils/formatters';

interface TabLaporanProps {
  role: RoleId;
  state: InventoryV2State;
}

export const TabLaporan: React.FC<TabLaporanProps> = ({ role, state }) => {
  const canViewFinancials = ROLE_CONFIG[role].canViewFinancials;
  const valuation = useMemo(() => computeCompanyValuation(state), [state]);

  if (!canViewFinancials) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-8 text-center">
        <Lock className="mx-auto h-8 w-8 text-amber-800" />
        <h3 className="mt-3 text-base font-bold text-amber-950">
          Modul Terkunci — Khusus Owner & Admin Finance
        </h3>
        <p className="mt-1 text-xs text-amber-900">
          Sesuai kebijakan privasi Pamungkas Collection, rincian nilai aset perusahaan (Rp) dan perhitungan HPP hanya dapat diakses oleh Owner dan Admin Finance.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Laporan Valuasi Aset & HPP */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F3D3E]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Dashboard Finansial & Stock Opname Akhir Bulan</span>
          </div>
          <h2 className="mt-0.5 text-lg font-bold text-[#16181A]">
            Valuasi Seluruh Aset Perusahaan (Rp), Nilai Aset per Pcs & HPP Bahan + Aksesoris
          </h2>
          <p className="mt-1 text-xs text-[#5A6065]">
            Seluruh angka dihitung otomatis dari stok fisik aktif kain per roll, stok aksesoris/sparepart, WIP produksi, dan barang jadi di warehouse.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-1.5 rounded-lg bg-[#14171A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 shrink-0 cursor-pointer"
        >
          <Printer className="h-4 w-4" />
          <span>Cetak Laporan Valuasi (PDF/A4)</span>
        </button>
      </div>

      {/* Ringkasan 4 Pilar Aset + Grand Total */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3.5 tabular-nums">
        <div className="md:col-span-1 rounded-xl border border-[#14171A] bg-[#14171A] p-4 text-white">
          <div className="text-[11px] uppercase font-semibold text-slate-400">
            Total Aset Perusahaan
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-[#8FD3CE]">
            {formatRp(valuation.totalCompanyAssetRp)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Akumulasi 4 pilar persediaan</div>
        </div>

        <div className="rounded-xl border border-[#DEDAD0] bg-white p-4">
          <div className="text-[11px] uppercase font-bold text-[#5A6065]">Aset Kain Gudang</div>
          <div className="mt-1.5 text-lg font-extrabold text-[#16181A]">
            {formatRp(valuation.fabricStockValueRp)}
          </div>
          <div className="mt-1 text-[11px] text-[#5A6065]">
            {valuation.fabricStockRolls} Roll • {formatNum(valuation.fabricStockYards)} Yard
          </div>
        </div>

        <div className="rounded-xl border border-[#DEDAD0] bg-white p-4">
          <div className="text-[11px] uppercase font-bold text-[#5A6065]">
            Aset Aksesoris & Part
          </div>
          <div className="mt-1.5 text-lg font-extrabold text-[#16181A]">
            {formatRp(valuation.totalInventoryAccValueRp)}
          </div>
          <div className="mt-1 text-[11px] text-[#5A6065]">
            Acc {formatRp(valuation.accessoriesValueRp)} • Part {formatRp(valuation.sparepartsValueRp)}
          </div>
        </div>

        <div className="rounded-xl border border-[#DEDAD0] bg-white p-4">
          <div className="text-[11px] uppercase font-bold text-[#5A6065]">Aset WIP Produksi</div>
          <div className="mt-1.5 text-lg font-extrabold text-[#16181A]">
            {formatRp(valuation.wipValueRp)}
          </div>
          <div className="mt-1 text-[11px] text-[#5A6065]">
            {valuation.wipActiveSpkCount} SPK berjalan
          </div>
        </div>

        <div className="rounded-xl border border-[#DEDAD0] bg-white p-4">
          <div className="text-[11px] uppercase font-bold text-[#5A6065]">Aset Barang Jadi</div>
          <div className="mt-1.5 text-lg font-extrabold text-emerald-900">
            {formatRp(valuation.totalFinishedGoodsValueRp)}
          </div>
          <div className="mt-1 text-[11px] text-[#5A6065]">
            {valuation.fgGradeAPcs + valuation.fgGradeBPcs} Pcs di Warehouse
          </div>
        </div>
      </div>

      {/* Tabel 1: HPP Bahan Baku + Aksesoris & Nilai Aset per Pcs Produk */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-[#16181A]">
            1. Rincian HPP (Bahan Baku + Aksesoris) & Nilai Aset per Pcs Produk per Seri SPK
          </h3>
          <p className="text-xs text-[#5A6065]">
            Biaya kain dihitung dari yard aktual roll yang di-scan out dikali harga per yard, ditambah alokasi aksesoris SPK dibagi hasil pcs cutting akurat.
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
              <tr>
                <th className="px-3.5 py-2.5">Seri & Model</th>
                <th className="px-3.5 py-2.5">Motif</th>
                <th className="px-3.5 py-2.5">Kain Terpakai</th>
                <th className="px-3.5 py-2.5">Hasil Pcs</th>
                <th className="px-3.5 py-2.5">Biaya Kain (Rp)</th>
                <th className="px-3.5 py-2.5">Biaya Aksesoris (Rp)</th>
                <th className="px-3.5 py-2.5">Total Modal Bahan</th>
                <th className="px-3.5 py-2.5">HPP / Nilai Aset per Pcs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE7DF]">
              {valuation.spkHppList.map((row) => (
                <tr key={row.spkId}>
                  <td className="px-3.5 py-3">
                    <div className="font-mono font-bold text-[#16181A]">{row.seriCode}</div>
                    <div className="font-semibold text-[#0F3D3E]">{row.modelName}</div>
                  </td>
                  <td className="px-3.5 py-3">{row.motifName}</td>
                  <td className="px-3.5 py-3">
                    {row.rollsCount} Roll ({formatNum(row.totalYards)} Yd)
                  </td>
                  <td className="px-3.5 py-3 font-bold">{row.cutPcs} Pcs</td>
                  <td className="px-3.5 py-3 font-mono">{formatRp(row.fabricCostRp)}</td>
                  <td className="px-3.5 py-3 font-mono">{formatRp(row.accessoriesCostRp)}</td>
                  <td className="px-3.5 py-3 font-mono font-semibold">
                    {formatRp(row.totalProductionCostRp)}
                  </td>
                  <td className="px-3.5 py-3 font-mono font-extrabold text-[#0F3D3E]">
                    {formatRp(row.hppPerPcsRp)} / pcs
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabel 2: Valuasi Barang Jadi per Batch & Valuasi Kain Gudang */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#16181A]">
            2. Valuasi Aset Barang Jadi per Pcs & Batch di Warehouse
          </h3>
          <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
                <tr>
                  <th className="px-3 py-2.5">Seri & Produk</th>
                  <th className="px-3 py-2.5">Ready</th>
                  <th className="px-3 py-2.5">Aset / Pcs</th>
                  <th className="px-3 py-2.5">Total Valuasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE7DF]">
                {state.fgBatches.map((b) => (
                  <tr key={b.id}>
                    <td className="px-3 py-2.5">
                      <div className="font-mono font-bold">
                        {b.seriCode} — {b.modelName}
                      </div>
                      <div className="text-[11px] text-[#5A6065]">
                        {b.motifName} ({b.grade === 'grade_a' ? 'Grade A' : 'Grade B'})
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-bold">{b.remainingQty} Pcs</td>
                    <td className="px-3 py-2.5 font-mono">{formatRp(b.hppPerPcsRp)}</td>
                    <td className="px-3 py-2.5 font-mono font-bold text-emerald-900">
                      {formatRp(b.remainingQty * b.hppPerPcsRp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#16181A]">
            3. Valuasi Aset Aksesoris & Sparepart (Per Item)
          </h3>
          <div className="overflow-x-auto rounded-lg border border-[#E3E0D7] max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065] sticky top-0">
                <tr>
                  <th className="px-3 py-2.5">Komponen</th>
                  <th className="px-3 py-2.5">Stok</th>
                  <th className="px-3 py-2.5">Harga Satuan</th>
                  <th className="px-3 py-2.5">Nilai Aset</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE7DF]">
                {state.inventoryItems
                  .filter((i) => i.isActive)
                  .map((i) => (
                    <tr key={i.id}>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-[#16181A]">{i.name}</div>
                        <div className="text-[10px] uppercase text-[#5A6065]">{i.category}</div>
                      </td>
                      <td className="px-3 py-2 font-semibold">
                        {formatNum(i.currentStock)} {i.unit}
                      </td>
                      <td className="px-3 py-2 font-mono">{formatRp(i.lastBuyPriceRp)}</td>
                      <td className="px-3 py-2 font-mono font-bold text-[#16181A]">
                        {formatRp(i.currentStock * i.lastBuyPriceRp)}
                      </td>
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
