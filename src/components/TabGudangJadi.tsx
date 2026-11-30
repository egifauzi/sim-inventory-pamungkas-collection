import React, { useState } from 'react';
import {
  QrCode,
  ScanLine,
  Truck,
  RotateCcw,
  PackageCheck,
} from 'lucide-react';
import type {
  FinishedGoodsBatch,
  FinishedGoodsUnit,
  OutboundChannel,
  OutboundLog,
  RoleId,
  ThermalQrItem,
} from '../types/inventory';
import { ROLE_CONFIG, formatDateTime, formatRp } from '../utils/formatters';
import type { LabelModalPayload } from './BarcodeQrModal';
import type { ScanOperationMode } from './QrScannerModal';

export interface BatchOutboundPayload {
  batchId: string;
  qty: number;
  channel: OutboundChannel;
  destination: string;
}

interface TabGudangJadiProps {
  role: RoleId;
  fgBatches: FinishedGoodsBatch[];
  fgUnits: FinishedGoodsUnit[];
  outboundLogs: OutboundLog[];
  onOpenPrintModal: (payload: LabelModalPayload) => void;
  onOpenScanner: (mode: ScanOperationMode) => void;
  onBatchScanInAllPending: (batchId: string) => void;
  onBatchOutbound: (payload: BatchOutboundPayload) => void;
  onRegisterCustomerReturn: (
    refOrder: string,
    channel: OutboundChannel,
    seriCode: string,
    modelName: string,
    motifName: string,
    qty: number,
    reason: string
  ) => void;
}

export const TabGudangJadi: React.FC<TabGudangJadiProps> = ({
  role,
  fgBatches,
  fgUnits,
  outboundLogs,
  onOpenPrintModal,
  onOpenScanner,
  onBatchScanInAllPending,
  onBatchOutbound,
  onRegisterCustomerReturn,
}) => {
  const canWrite = role === 'admin_gudang' || role === 'owner';
  const canViewFinancials = ROLE_CONFIG[role].canViewFinancials;

  // State Pengiriman Hybrid Batch Qty
  const [selectedBatchId, setSelectedBatchId] = useState(fgBatches[0]?.id || '');
  const [outQty, setOutQty] = useState('15');
  const [outChannel, setOutChannel] = useState<OutboundChannel>('Cabang Toko (Sambung)');
  const [outDest, setOutDest] = useState('Toko Sambung Tasikmalaya');

  // State Retur Paket
  const [retOrder, setRetOrder] = useState('');
  const [retChannel, setRetChannel] = useState<OutboundChannel>('Shopee');
  const [retSeri, setRetSeri] = useState('SR-60');
  const [retModel, setRetModel] = useState('Melissa');
  const [retMotif, setRetMotif] = useState('Polkadot Krem');
  const [retQty, setRetQty] = useState('1');
  const [retReason, setRetReason] = useState('COD Gagal Antar');

  const handlePrintBatchUnits = (batch: FinishedGoodsBatch) => {
    const units = fgUnits.filter((u) => u.batchId === batch.id);
    const items: ThermalQrItem[] = units.map((u) => ({
      qrCode: u.qrCode,
      headerTag:
        batch.grade === 'grade_a' ? 'PAMUNGKAS • READY SKU' : 'PAMUNGKAS • GRADE B OBRAL',
      title: `${batch.seriCode} — ${batch.modelName}`,
      subtitle: `${batch.motifName} (${batch.sizeLabel})`,
      metaLine1: `Unit #${String(u.unitSeq).padStart(3, '0')}`,
      metaLine2: `Rak: ${batch.rackLocation}`,
    }));

    onOpenPrintModal({
      batchTitle: `Cetak QR Barang Jadi — ${batch.seriCode} ${batch.modelName} (${items.length} Pcs)`,
      defaultPreset: '58mm_fg_50x30',
      items,
    });
  };

  const handleBatchOutboundSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = parseInt(outQty, 10);
    if (!selectedBatchId || Number.isNaN(q) || q <= 0) return;

    onBatchOutbound({
      batchId: selectedBatchId,
      qty: q,
      channel: outChannel,
      destination: outDest.trim() || outChannel,
    });
  };

  const handleReturnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = parseInt(retQty, 10);
    if (!retOrder.trim() || Number.isNaN(q) || q <= 0) return;
    onRegisterCustomerReturn(
      retOrder.trim().toUpperCase(),
      retChannel,
      retSeri.trim().toUpperCase(),
      retModel.trim(),
      retMotif.trim(),
      q,
      retReason.trim()
    );
    setRetOrder('');
  };

  return (
    <div className="space-y-6">
      {/* Header Gudang Barang Jadi Mode Hybrid */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F3D3E]">
            Modul 4 • Gudang Barang Jadi / Warehouse (Mode QR Hybrid)
          </span>
          <h2 className="mt-0.5 text-lg font-bold text-[#16181A]">
            Stok Pakaian Siap Kirim (Grade A & Grade B), Scan Satuan & Pengiriman Grosir Batch
          </h2>
          <p className="mt-1 text-xs text-[#5A6065]">
            Setiap pcs memiliki kode QR unik dengan proteksi Anti-Double Scan, dilengkapi mode pengiriman Batch Qty fleksibel untuk kiriman partai ke cabang (misal Sambung) atau agen grosir.
          </p>
        </div>

        {canWrite ? (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenScanner('FG_IN')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D3E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#145254] cursor-pointer"
            >
              <ScanLine className="h-4 w-4" />
              <span>Scan In Pcs Masuk</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenScanner('FG_OUT')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#14171A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              <QrCode className="h-4 w-4" />
              <span>Scan Out Satuan (Strict QR)</span>
            </button>
          </div>
        ) : null}
      </div>

      {/* Tabel Batch Stok Barang Jadi (Grade A & Grade B) */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#16181A]">
          Daftar Persediaan Gudang Barang Jadi ({fgBatches.length} Batch Seri)
        </h3>
        <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
              <tr>
                <th className="px-3.5 py-2.5">Seri & Model</th>
                <th className="px-3.5 py-2.5">Motif & Rak</th>
                <th className="px-3.5 py-2.5">Kategori Stok</th>
                <th className="px-3.5 py-2.5">Awal / Ready Saat Ini</th>
                {canViewFinancials ? (
                  <>
                    <th className="px-3.5 py-2.5">Nilai Aset / Pcs</th>
                    <th className="px-3.5 py-2.5">Total Valuasi Aset</th>
                  </>
                ) : null}
                <th className="px-3.5 py-2.5">Label QR & Scan In</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE7DF]">
              {fgBatches.map((b) => {
                const pendingUnits = fgUnits.filter(
                  (u) => u.batchId === b.id && u.status === 'pending_scan_in'
                ).length;

                return (
                  <tr key={b.id}>
                    <td className="px-3.5 py-3">
                      <div className="font-mono font-bold text-[#16181A]">{b.seriCode}</div>
                      <div className="font-semibold text-[#0F3D3E]">{b.modelName}</div>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="font-medium text-[#16181A]">{b.motifName}</div>
                      <div className="font-mono text-[11px] text-[#5A6065]">{b.rackLocation}</div>
                    </td>
                    <td className="px-3.5 py-3">
                      {b.grade === 'grade_a' ? (
                        <span className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          Grade A • Utama
                        </span>
                      ) : (
                        <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                          Grade B • Obral Cuci Gudang
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-3">
                      <span className="text-sm font-extrabold text-[#16181A]">
                        {b.remainingQty} Pcs Ready
                      </span>
                      <div className="text-[11px] text-[#5A6065]">
                        Dari total masuk {b.initialQty} pcs
                      </div>
                      {pendingUnits > 0 ? (
                        <div className="text-[11px] font-bold text-amber-800">
                          {pendingUnits} pcs belum Scan In
                        </div>
                      ) : null}
                    </td>
                    {canViewFinancials ? (
                      <>
                        <td className="px-3.5 py-3 font-mono font-semibold text-[#16181A]">
                          {formatRp(b.hppPerPcsRp)}
                        </td>
                        <td className="px-3.5 py-3 font-mono font-bold text-emerald-900">
                          {formatRp(b.remainingQty * b.hppPerPcsRp)}
                        </td>
                      </>
                    ) : null}
                    <td className="px-3.5 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePrintBatchUnits(b)}
                          className="inline-flex items-center gap-1 rounded border border-[#CFCBC0] bg-white px-2.5 py-1.5 text-[11px] font-semibold hover:border-[#0F3D3E] cursor-pointer"
                        >
                          <QrCode className="h-3.5 w-3.5 text-[#0F3D3E]" />
                          <span>Cetak QR</span>
                        </button>
                        {canWrite && pendingUnits > 0 ? (
                          <button
                            type="button"
                            onClick={() => onBatchScanInAllPending(b.id)}
                            className="inline-flex items-center gap-1 rounded bg-[#0F3D3E] px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                          >
                            <PackageCheck className="h-3.5 w-3.5" />
                            <span>Scan In Batch ({pendingUnits})</span>
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Form Pengeluaran Hybrid Batch Qty & Form Retur Paket */}
      {canWrite ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pengiriman Hybrid Batch Qty */}
          <form
            onSubmit={handleBatchOutboundSubmit}
            className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#EAE7DF] pb-3">
              <Truck className="h-4 w-4 text-[#0F3D3E]" />
              <div>
                <h3 className="text-sm font-bold text-[#16181A]">
                  Pengeluaran Barang Jadi — Mode Hybrid Batch Qty
                </h3>
                <p className="text-[11px] text-[#5A6065]">
                  Praktis untuk kirim puluhan pcs sekaligus ke Cabang Sambung / Grosir (otomatis menandai unit QR terkait menjadi terkirim).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Pilih Batch Barang Jadi Tersedia
                </label>
                <select
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
                >
                  {fgBatches
                    .filter((b) => b.remainingQty > 0)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.seriCode} — {b.modelName} ({b.motifName} •{' '}
                        {b.grade === 'grade_a' ? 'Grade A' : 'Grade B'} • Ready {b.remainingQty} Pcs)
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Jumlah Keluar (Pcs)
                </label>
                <input
                  type="number"
                  min={1}
                  value={outQty}
                  onChange={(e) => setOutQty(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono font-bold tabular-nums"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Saluran Barang Keluar
                </label>
                <select
                  value={outChannel}
                  onChange={(e) => setOutChannel(e.target.value as OutboundChannel)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
                >
                  <option value="Cabang Toko (Sambung)">Cabang Toko (Sambung)</option>
                  <option value="Agen / Grosir / WA">Agen / Grosir / WA</option>
                  <option value="Shopee">Shopee</option>
                  <option value="TikTok Shop">TikTok Shop</option>
                  <option value="Tokopedia">Tokopedia</option>
                  <option value="Host Live / KOL">Host Live / KOL</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Keterangan Tujuan / Surat Jalan / Resi
                </label>
                <input
                  type="text"
                  value={outDest}
                  onChange={(e) => setOutDest(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-[#0F3D3E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#145254] cursor-pointer"
            >
              Proses Pengeluaran Batch & Potong Stok Otomatis
            </button>
          </form>

          {/* Form Retur Paket Masuk -> Cek QC Ulang */}
          <form
            onSubmit={handleReturnSubmit}
            className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#EAE7DF] pb-3">
              <RotateCcw className="h-4 w-4 text-[#0F3D3E]" />
              <div>
                <h3 className="text-sm font-bold text-[#16181A]">
                  Registrasi Paket Retur / COD Gagal → Antrean QC Ulang
                </h3>
                <p className="text-[11px] text-[#5A6065]">
                  Barang retur tidak langsung masuk stok ready sebelum diperiksa ulang oleh QC.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  No. Pesanan / Resi
                </label>
                <input
                  type="text"
                  value={retOrder}
                  onChange={(e) => setRetOrder(e.target.value)}
                  placeholder="SHP-261130-..."
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono uppercase"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Kanal Asal
                </label>
                <select
                  value={retChannel}
                  onChange={(e) => setRetChannel(e.target.value as OutboundChannel)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
                >
                  <option value="Shopee">Shopee</option>
                  <option value="TikTok Shop">TikTok Shop</option>
                  <option value="Tokopedia">Tokopedia</option>
                  <option value="Agen / Grosir / WA">Agen / Grosir / WA</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Seri & Model
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={retSeri}
                    onChange={(e) => setRetSeri(e.target.value)}
                    className="w-20 rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-2 py-2 text-xs font-mono"
                  />
                  <input
                    type="text"
                    value={retModel}
                    onChange={(e) => setRetModel(e.target.value)}
                    className="flex-1 rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Motif & Qty
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={retMotif}
                    onChange={(e) => setRetMotif(e.target.value)}
                    className="flex-1 rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-2.5 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    value={retQty}
                    onChange={(e) => setRetQty(e.target.value)}
                    className="w-16 rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-2 py-2 text-xs font-mono font-bold"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Alasan Retur
                </label>
                <input
                  type="text"
                  value={retReason}
                  onChange={(e) => setRetReason(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-[#14171A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Kirim Paket Retur ke Antrean QC Ulang
            </button>
          </form>
        </div>
      ) : null}

      {/* Riwayat Pengeluaran Barang Jadi */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#16181A]">
          Riwayat Pengeluaran Barang Jadi ({outboundLogs.length} Transaksi)
        </h3>
        <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
              <tr>
                <th className="px-3.5 py-2.5">No. Dokumen & Waktu</th>
                <th className="px-3.5 py-2.5">Produk</th>
                <th className="px-3.5 py-2.5">Mode & Qty</th>
                <th className="px-3.5 py-2.5">Saluran & Tujuan</th>
                <th className="px-3.5 py-2.5">Sampel Unit QR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE7DF]">
              {outboundLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-3.5 py-2.5">
                    <div className="font-mono font-bold text-[#16181A]">{log.refNumber}</div>
                    <div className="text-[11px] text-[#5A6065]">
                      {formatDateTime(log.createdAt)}
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold">
                      {log.seriCode} — {log.modelName} ({log.motifName})
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span className="font-extrabold text-[#0F3D3E]">{log.qty} Pcs</span>
                    <div className="text-[10px] uppercase font-bold text-[#5A6065]">
                      {log.mode === 'single_qr' ? 'Scan QR Satuan' : 'Batch Hybrid'}
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold text-[#16181A]">{log.channel}</div>
                    <div className="text-[11px] text-[#5A6065]">{log.destination}</div>
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#5A6065]">
                    {log.qrCodesSample.slice(0, 2).join(', ')}
                    {log.qrCodesSample.length > 2 ? ' ...' : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
