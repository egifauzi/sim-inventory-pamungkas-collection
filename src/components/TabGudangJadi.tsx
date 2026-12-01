import React, { useMemo, useState } from 'react';
import {
  QrCode,
  ScanLine,
  Truck,
  RotateCcw,
  PackageCheck,
} from 'lucide-react';
import {
  GARMENT_SIZES,
  type FinishedGoodsBatch,
  type FinishedGoodsUnit,
  type GarmentSize,
  type OutboundChannel,
  type OutboundLog,
  type RoleId,
  type ThermalQrItem,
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

type GradeFilter = 'all' | 'grade_a' | 'grade_b' | 'pending';
type SizeFilter = 'all' | GarmentSize;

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
  const canWrite = role === 'admin_gudang';
  const canViewFinancials = ROLE_CONFIG[role].canViewFinancials;

  // Filter Pills (Grade & Ukuran)
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [sizeFilter, setSizeFilter] = useState<SizeFilter>('all');

  // Hitung pending units per batch
  const pendingCountByBatch = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < fgUnits.length; i += 1) {
      const u = fgUnits[i];
      if (u.status === 'pending_scan_in') {
        map.set(u.batchId, (map.get(u.batchId) ?? 0) + 1);
      }
    }
    return map;
  }, [fgUnits]);

  const readyBatches = useMemo(
    () => fgBatches.filter((b) => b.remainingQty > 0),
    [fgBatches]
  );

  // State Pengiriman Hybrid Batch Qty (mendukung Grade A & Grade B)
  const [selectedBatchId, setSelectedBatchId] = useState(readyBatches[0]?.id || '');
  const effectiveBatchId = readyBatches.some((b) => b.id === selectedBatchId)
    ? selectedBatchId
    : readyBatches[0]?.id || '';
  const selectedReadyBatch = readyBatches.find((b) => b.id === effectiveBatchId);

  const [outQty, setOutQty] = useState('5');
  const [outChannel, setOutChannel] = useState<OutboundChannel>('Cabang Toko (Sambung)');
  const [outDest, setOutDest] = useState('Toko Sambung Tasikmalaya');

  // State Retur Paket
  const [retOrder, setRetOrder] = useState('');
  const [retChannel, setRetChannel] = useState<OutboundChannel>('Shopee');
  const [retSeri, setRetSeri] = useState('SR-60');
  const [retModel, setRetModel] = useState('Melissa Oneset');
  const [retMotif, setRetMotif] = useState('Polkadot Krem');
  const [retQty, setRetQty] = useState('1');
  const [retReason, setRetReason] = useState('COD Gagal Antar');

  const gradeCounts = useMemo(() => {
    let gradeA = 0;
    let gradeB = 0;
    let pending = 0;
    for (let i = 0; i < fgBatches.length; i += 1) {
      const b = fgBatches[i];
      if (b.grade === 'grade_a') gradeA += 1;
      else gradeB += 1;
      if ((pendingCountByBatch.get(b.id) ?? 0) > 0) pending += 1;
    }
    return { all: fgBatches.length, gradeA, gradeB, pending };
  }, [fgBatches, pendingCountByBatch]);

  const filteredBatches = useMemo(() => {
    return fgBatches.filter((b) => {
      const pending = pendingCountByBatch.get(b.id) ?? 0;
      if (gradeFilter === 'grade_a' && b.grade !== 'grade_a') return false;
      if (gradeFilter === 'grade_b' && b.grade !== 'grade_b') return false;
      if (gradeFilter === 'pending' && pending <= 0) return false;

      const normalizedSize = b.sizeLabel || 'All Size';
      if (sizeFilter !== 'all' && normalizedSize !== sizeFilter) return false;
      return true;
    });
  }, [fgBatches, pendingCountByBatch, gradeFilter, sizeFilter]);

  const handlePrintBatchUnits = (batch: FinishedGoodsBatch) => {
    const units = fgUnits.filter((u) => u.batchId === batch.id);
    const sizeText = batch.sizeLabel || 'All Size';
    const items: ThermalQrItem[] = units.map((u) => ({
      qrCode: u.qrCode,
      headerTag:
        batch.grade === 'grade_a' ? 'PAMUNGKAS • READY SKU' : 'PAMUNGKAS • GRADE B OBRAL',
      title: `${batch.seriCode} — ${batch.modelName}`,
      subtitle: `${batch.motifName} • ${sizeText}`,
      metaLine1: `Unit #${String(u.unitSeq).padStart(3, '0')}`,
      metaLine2: `Rak: ${batch.rackLocation}`,
    }));

    onOpenPrintModal({
      batchTitle: `Cetak QR Barang Jadi — ${batch.seriCode} ${batch.modelName} • ${sizeText} (${items.length} Pcs)`,
      defaultPreset: '58mm_fg_50x30',
      items,
    });
  };

  const handleBatchOutboundSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = parseInt(outQty, 10);
    if (!effectiveBatchId || Number.isNaN(q) || q <= 0) return;

    onBatchOutbound({
      batchId: effectiveBatchId,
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
            Modul 4 • Gudang Barang Jadi (QR Hybrid)
          </span>
          <h2 className="mt-0.5 text-lg font-bold text-[#14171A]">
            Stok Ready Grade A & Grade B, Scan QR & Pengiriman Batch
          </h2>
          <p className="mt-0.5 text-xs text-[#5A6065]">
            Scan In wajib (satuan atau batch) untuk Grade A, Grade B & retur sebelum stok siap kirim.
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

      {/* Tabel Batch Stok Barang Jadi (Grade A & Grade B) + Filter Pills */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#14171A]">
              Daftar Persediaan Gudang Barang Jadi ({filteredBatches.length} / {fgBatches.length} Batch)
            </h3>
          </div>

          {/* Filter Pills: Grade & Ukuran */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#EAE7DF] py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6065] mr-1">
                Grade:
              </span>
              {(
                [
                  { id: 'all', label: `Semua (${gradeCounts.all})` },
                  { id: 'grade_a', label: `Grade A (${gradeCounts.gradeA})` },
                  { id: 'grade_b', label: `Grade B (${gradeCounts.gradeB})` },
                  { id: 'pending', label: `Menunggu Scan-In (${gradeCounts.pending})` },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setGradeFilter(pill.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    gradeFilter === pill.id
                      ? 'bg-[#0F3D3E] text-white'
                      : 'border border-[#DCD8CC] bg-[#FAF9F6] text-[#4A5056] hover:border-[#B5895A]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6065] mr-1">
                Ukuran:
              </span>
              <button
                type="button"
                onClick={() => setSizeFilter('all')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  sizeFilter === 'all'
                    ? 'bg-[#14171A] text-white'
                    : 'border border-[#DCD8CC] bg-[#FAF9F6] text-[#4A5056] hover:border-[#B5895A]'
                }`}
              >
                Semua
              </button>
              {GARMENT_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSizeFilter(sz)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    sizeFilter === sz
                      ? 'bg-[#14171A] text-white'
                      : 'border border-[#DCD8CC] bg-[#FAF9F6] text-[#4A5056] hover:border-[#B5895A]'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
              <tr>
                <th className="px-3.5 py-2.5">Produk & Seri</th>
                <th className="px-3.5 py-2.5">Motif, Bahan & Rak</th>
                <th className="px-3.5 py-2.5">Kategori & Size</th>
                <th className="px-3.5 py-2.5">Ready / Total</th>
                {canViewFinancials ? (
                  <>
                    <th className="px-3.5 py-2.5">HPP / Pcs</th>
                    <th className="px-3.5 py-2.5">Valuasi Ready</th>
                  </>
                ) : null}
                <th className="px-3.5 py-2.5">Label QR & Scan In</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE7DF]">
              {filteredBatches.length === 0 ? (
                <tr>
                  <td
                    colSpan={canViewFinancials ? 7 : 5}
                    className="px-4 py-6 text-center text-xs text-[#5A6065]"
                  >
                    Tidak ada batch yang cocok dengan filter Grade & Ukuran saat ini.
                  </td>
                </tr>
              ) : (
                filteredBatches.map((b) => {
                  const pendingUnits = pendingCountByBatch.get(b.id) ?? 0;
                  const thumbUrl = b.productPhotoUrl || b.motifPhotoUrl;

                  return (
                    <tr key={b.id} className={pendingUnits > 0 ? 'bg-amber-50/35' : ''}>
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-2.5">
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={b.modelName}
                              loading="lazy"
                              className="h-10 w-10 rounded-md border border-[#DCD8CC] object-cover shrink-0 bg-[#FAF9F6]"
                            />
                          ) : null}
                          <div>
                            <div className="font-mono font-bold text-[#14171A]">{b.seriCode}</div>
                            <div className="font-semibold text-[#0F3D3E]">{b.modelName}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-medium text-[#14171A]">{b.motifName}</div>
                        <div className="text-[11px] text-[#5A6065]">
                          {b.fabricType ? `${b.fabricType} • ` : ''}
                          <span className="font-mono">{b.rackLocation}</span>
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          {b.grade === 'grade_a' ? (
                            <span className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              Grade A
                            </span>
                          ) : (
                            <span className="rounded bg-amber-50 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                              Grade B • Obral
                            </span>
                          )}
                          <span className="rounded border border-[#D4CFC2] bg-[#FAF9F6] px-1.5 py-0.5 text-[10px] font-bold text-[#14171A]">
                            {b.sizeLabel || 'All Size'}
                          </span>
                        </div>
                        {b.sourceType === 'return_restock' ? (
                          <div className="mt-1 text-[10px] font-semibold text-[#78532B]">
                            Retur Restock QC
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3.5 py-3">
                        <span className="text-sm font-extrabold text-[#14171A]">
                          {b.remainingQty} Pcs Ready
                        </span>
                        <div className="text-[11px] text-[#5A6065]">
                          Scan-In {b.scannedInQty} / {b.initialQty} pcs
                        </div>
                        {pendingUnits > 0 ? (
                          <div className="text-[11px] font-bold text-amber-800">
                            {pendingUnits} pcs menunggu Scan In
                          </div>
                        ) : null}
                      </td>
                      {canViewFinancials ? (
                        <>
                          <td className="px-3.5 py-3 font-mono font-semibold text-[#14171A]">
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
                              className="inline-flex items-center gap-1 rounded bg-[#0F3D3E] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#145254] cursor-pointer"
                            >
                              <PackageCheck className="h-3.5 w-3.5" />
                              <span>Scan In Batch ({pendingUnits})</span>
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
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
                <h3 className="text-sm font-bold text-[#14171A]">
                  Pengeluaran Batch Qty (Grade A & Grade B)
                </h3>
                <p className="text-[11px] text-[#5A6065]">
                  Potong stok partai sekaligus & tandai unit QR terkait terkirim secara otomatis.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Batch Barang Jadi Ready (Grade A / Grade B)
                </label>
                <select
                  value={effectiveBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
                >
                  {readyBatches.length === 0 ? (
                    <option value="">Belum ada stok ready (Scan In terlebih dahulu)</option>
                  ) : (
                    readyBatches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.seriCode} — {b.modelName} [{b.sizeLabel || 'All Size'}] •{' '}
                        {b.grade === 'grade_a' ? 'Grade A' : 'Grade B'} • Ready {b.remainingQty} Pcs
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Jumlah Keluar (Pcs)
                  {selectedReadyBatch ? (
                    <span className="ml-1 font-normal text-[#5A6065]">
                      (Maks {selectedReadyBatch.remainingQty})
                    </span>
                  ) : null}
                </label>
                <input
                  type="number"
                  min={1}
                  max={selectedReadyBatch?.remainingQty}
                  value={outQty}
                  onChange={(e) => setOutQty(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono font-bold tabular-nums"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Saluran Keluar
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
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Tujuan / Surat Jalan / Resi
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
              disabled={!effectiveBatchId}
              className="w-full rounded-lg bg-[#0F3D3E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#145254] disabled:opacity-50 cursor-pointer"
            >
              Proses Pengeluaran Batch & Potong Stok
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
                <h3 className="text-sm font-bold text-[#14171A]">
                  Registrasi Paket Retur / COD Gagal → Antrean QC
                </h3>
                <p className="text-[11px] text-[#5A6065]">
                  Paket retur diperiksa ulang QC, lalu masuk antrean Scan In Hybrid sebelum ready kembali.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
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
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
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
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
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
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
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
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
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
        <h3 className="text-sm font-bold text-[#14171A]">
          Riwayat Pengeluaran Barang Jadi ({outboundLogs.length} Transaksi)
        </h3>
        <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
              <tr>
                <th className="px-3.5 py-2.5">No. Dokumen & Waktu</th>
                <th className="px-3.5 py-2.5">Produk & Grade</th>
                <th className="px-3.5 py-2.5">Mode & Qty</th>
                <th className="px-3.5 py-2.5">Saluran & Tujuan</th>
                <th className="px-3.5 py-2.5">Sampel Unit QR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE7DF]">
              {outboundLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-3.5 py-2.5">
                    <div className="font-mono font-bold text-[#14171A]">{log.refNumber}</div>
                    <div className="text-[11px] text-[#5A6065]">
                      {formatDateTime(log.createdAt)}
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold">
                      {log.seriCode} — {log.modelName} ({log.motifName})
                    </div>
                    <span
                      className={`inline-block mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        log.grade === 'grade_a'
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {log.grade === 'grade_a' ? 'Grade A' : 'Grade B'}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span className="font-extrabold text-[#0F3D3E]">{log.qty} Pcs</span>
                    <div className="text-[10px] uppercase font-bold text-[#5A6065]">
                      {log.mode === 'single_qr' ? 'Scan QR Satuan' : 'Batch Hybrid'}
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold text-[#14171A]">{log.channel}</div>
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
