import React, { useMemo, useState } from 'react';
import {
  Plus,
  QrCode,
  Upload,
  Scale,
  CheckCircle2,
  ScanLine,
  ArrowUpRight,
  PackageCheck,
} from 'lucide-react';
import type {
  FabricMotif,
  FabricRoll,
  RoleId,
  ThermalQrItem,
  WasteLog,
} from '../types/inventory';
import { ROLE_CONFIG, formatDateShort, formatNum, formatRp } from '../utils/formatters';
import { compressMotifImage } from '../utils/imageCompressor';
import { uploadFabricMotifPhoto } from '../lib/supabase';
import type { LabelModalPayload } from './BarcodeQrModal';
import type { ScanOperationMode } from './QrScannerModal';

export interface InboundFabricRollPayload {
  fabricType: string;
  newCustomType?: string;
  motifName: string;
  colorNote: string;
  supplierName: string;
  rackLocation: string;
  pricePerYard: number;
  photoUrl: string;
  rollYards: number[];
}

interface TabGudangKainProps {
  role: RoleId;
  fabricTypes: string[];
  motifs: FabricMotif[];
  rolls: FabricRoll[];
  wasteLogs: WasteLog[];
  onReceiveFabricRolls: (payload: InboundFabricRollPayload) => void;
  onOpenPrintModal: (payload: LabelModalPayload) => void;
  onOpenScanner: (mode: ScanOperationMode) => void;
  onAddManualWaste: (seriCode: string, weightKg: number, note: string) => void;
  onMarkWasteSold: (wasteId: string, buyerNote: string, soldAmountRp: number) => void;
}

export const TabGudangKain: React.FC<TabGudangKainProps> = ({
  role,
  fabricTypes,
  motifs,
  rolls,
  wasteLogs,
  onReceiveFabricRolls,
  onOpenPrintModal,
  onOpenScanner,
  onAddManualWaste,
  onMarkWasteSold,
}) => {
  const canWrite = role === 'admin_gudang' || role === 'owner';
  const canViewFinancials = ROLE_CONFIG[role].canViewFinancials;

  // State Form Inbound Kain per Roll
  const [selectedType, setSelectedType] = useState(fabricTypes[0] || 'Rayon Motif');
  const [isCustomType, setIsCustomType] = useState(false);
  const [customTypeInput, setCustomTypeInput] = useState('');
  const [motifName, setMotifName] = useState('');
  const [colorNote, setColorNote] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [rackLocation, setRackLocation] = useState('RAK-A03');
  const [pricePerYard, setPricePerYard] = useState<string>('21500');
  const [rollYardsInput, setRollYardsInput] = useState<string[]>(['150', '145', '138']);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string>('');
  const [photoInfoText, setPhotoInfoText] = useState<string>('Belum ada foto dipilih');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // State Waste / Majun
  const [wasteSeri, setWasteSeri] = useState('SR-62');
  const [wasteKg, setWasteKg] = useState('3.5');
  const [wasteNote, setWasteNote] = useState('Karung Sisa Perca Cutting');
  const [sellTargetId, setSellTargetId] = useState<string | null>(null);
  const [sellBuyer, setSellBuyer] = useState('Amang Pengepul Sabtu');
  const [sellAmount, setSellAmount] = useState('20000');

  const motifSummaryList = useMemo(() => {
    const rollsByMotif = new Map<string, FabricRoll[]>();
    for (let i = 0; i < rolls.length; i += 1) {
      const r = rolls[i];
      const list = rollsByMotif.get(r.motifId) ?? [];
      list.push(r);
      rollsByMotif.set(r.motifId, list);
    }

    return motifs.map((m) => {
      const mRolls = rollsByMotif.get(m.id) ?? [];
      let inStockRolls = 0;
      let inStockYards = 0;
      let pendingRolls = 0;
      let issuedRolls = 0;

      for (let i = 0; i < mRolls.length; i += 1) {
        const r = mRolls[i];
        if (r.status === 'in_stock') {
          inStockRolls += 1;
          inStockYards += r.yardLength;
        } else if (r.status === 'pending_scan_in') {
          pendingRolls += 1;
        } else {
          issuedRolls += 1;
        }
      }

      return {
        motif: m,
        rolls: mRolls,
        inStockRolls,
        inStockYards,
        pendingRolls,
        issuedRolls,
        totalValueRp: inStockYards * m.pricePerYard,
      };
    });
  }, [motifs, rolls]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const compressed = await compressMotifImage(file, 900, 0.78);
      const uploadedUrl = await uploadFabricMotifPhoto(
        compressed.blob,
        compressed.dataUrl,
        motifName || 'motif'
      );
      setPhotoPreviewUrl(uploadedUrl);
      setPhotoInfoText(
        `Terkompresi WebP (${compressed.width}×${compressed.height}px • ${Math.round(
          compressed.sizeBytes / 1024
        )} KB)`
      );
    } catch {
      setPhotoInfoText('Gagal memproses foto, silakan coba gambar lain.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleChangeRollCount = (delta: number) => {
    setRollYardsInput((prev) => {
      const nextLen = Math.max(1, Math.min(20, prev.length + delta));
      if (nextLen > prev.length) {
        return [...prev, ...Array(nextLen - prev.length).fill('150')];
      }
      return prev.slice(0, nextLen);
    });
  };

  const handleSubmitInbound = (e: React.FormEvent) => {
    e.preventDefault();
    const finalType = isCustomType ? customTypeInput.trim() : selectedType;
    const parsedYards = rollYardsInput
      .map((v) => parseFloat(v))
      .filter((n) => !Number.isNaN(n) && n > 0);
    const parsedPrice = Math.max(0, parseFloat(pricePerYard) || 0);

    if (!finalType || !motifName.trim() || parsedYards.length === 0) {
      return;
    }

    const fallbackSvg = `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="220"><rect width="320" height="220" fill="#DDD7C8"/><text x="20" y="115" font-family="Inter,sans-serif" font-size="14" font-weight="700" fill="#16181A">${finalType} - ${motifName.trim()}</text></svg>`
    )}`;

    onReceiveFabricRolls({
      fabricType: finalType,
      newCustomType: isCustomType ? finalType : undefined,
      motifName: motifName.trim(),
      colorNote: colorNote.trim() || 'Sesuai sampel fisik',
      supplierName: supplierName.trim() || 'Supplier Kain',
      rackLocation: rackLocation.trim().toUpperCase() || 'RAK-A01',
      pricePerYard: parsedPrice,
      photoUrl: photoPreviewUrl || fallbackSvg,
      rollYards: parsedYards,
    });

    setMotifName('');
    setColorNote('');
    setPhotoPreviewUrl('');
    setPhotoInfoText('Belum ada foto dipilih');
    setIsCustomType(false);
    setCustomTypeInput('');
  };

  const handlePrintMotifRolls = (motif: FabricMotif, mRolls: FabricRoll[]) => {
    const items: ThermalQrItem[] = mRolls.map((r) => ({
      qrCode: r.qrCode,
      headerTag: 'PAMUNGKAS • KAIN ROLL',
      title: `${motif.fabricType} — ${motif.motifName}`,
      subtitle: `Roll #${r.rollNumber} • ${formatNum(r.yardLength)} Yard`,
      metaLine1: `Rak: ${r.rackLocation}`,
      metaLine2: `Tgl: ${formatDateShort(r.createdAt)}`,
    }));

    onOpenPrintModal({
      batchTitle: `Cetak QR Roll Kain — ${motif.motifName} (${items.length} Roll)`,
      defaultPreset: '58mm_roll_50x40',
      items,
    });
  };

  const handleSubmitWaste = (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(wasteKg);
    if (!wasteSeri.trim() || Number.isNaN(w) || w <= 0) return;
    onAddManualWaste(wasteSeri.trim().toUpperCase(), w, wasteNote.trim());
    setWasteKg('');
  };

  return (
    <div className="space-y-6">
      {/* Banner SOP Lapangan Gudang Kain */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F3D3E]">
            Modul 1 • Gudang Bahan Baku Kain & Kontrol Waste
          </span>
          <h2 className="mt-0.5 text-lg font-bold text-[#16181A]">
            Penerimaan Kain per Roll (QR Thermal 58mm) & Scan Out SPK
          </h2>
          <p className="mt-1 text-xs text-[#5A6065]">
            Tanpa inspeksi cacat di awal (cacat pabrik dicek saat gelar di meja cutting). Setiap roll memiliki panjang yard spesifik dan selalu dihabiskan 1 roll penuh saat Scan Out ke cutting.
          </p>
        </div>

        {canWrite ? (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenScanner('KAIN_IN')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D3E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#145254] cursor-pointer"
            >
              <ScanLine className="h-4 w-4" />
              <span>Scan In Roll ke Rak</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenScanner('KAIN_OUT')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#16181A] bg-[#16181A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              <ArrowUpRight className="h-4 w-4" />
              <span>Scan Out Roll ke Cutting</span>
            </button>
          </div>
        ) : null}
      </div>

      {/* Form Input Kain Masuk & Generate QR per Roll (Khusus Admin Gudang / Owner) */}
      {canWrite ? (
        <form
          onSubmit={handleSubmitInbound}
          className="rounded-xl border border-[#DEDAD0] bg-white p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE7DF] pb-3.5">
            <div>
              <h3 className="text-sm font-bold text-[#16181A]">
                Registrasi Kain Datang & Generate QR Unik per Roll
              </h3>
              <p className="text-xs text-[#5A6065]">
                Input jenis bahan (bisa tambah custom), foto motif, panjang yard masing-masing roll, dan harga beli per yard.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Jenis Bahan + Custom */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-[#16181A]">Jenis Bahan</label>
                <button
                  type="button"
                  onClick={() => setIsCustomType((p) => !p)}
                  className="text-[11px] font-semibold text-[#0F3D3E] hover:underline cursor-pointer"
                >
                  {isCustomType ? 'Pilih Daftar' : '+ Bahan Baru'}
                </button>
              </div>
              {isCustomType ? (
                <input
                  type="text"
                  value={customTypeInput}
                  onChange={(e) => setCustomTypeInput(e.target.value)}
                  placeholder="Ketik bahan custom (mis. Linen)..."
                  className="w-full rounded-lg border border-[#0F3D3E] bg-white px-3 py-2 text-xs font-semibold"
                  required
                />
              ) : (
                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
                >
                  {fabricTypes.map((ft) => (
                    <option key={ft} value={ft}>
                      {ft}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Motif / Warna */}
            <div>
              <label className="block text-xs font-semibold text-[#16181A] mb-1">
                Nama Motif / Warna (Jika Polos)
              </label>
              <input
                type="text"
                value={motifName}
                onChange={(e) => setMotifName(e.target.value)}
                placeholder="Contoh: Bunga Daisy Sage / Hitam Polos"
                className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs"
                required
              />
            </div>

            {/* Harga Beli per Yard (Input Satuan Saja) */}
            <div>
              <label className="block text-xs font-semibold text-[#16181A] mb-1">
                Harga Beli per Yard (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={100}
                value={pricePerYard}
                onChange={(e) => setPricePerYard(e.target.value)}
                className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono font-semibold tabular-nums"
                required
              />
            </div>

            {/* Lokasi Rak & Supplier */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">Rak</label>
                <input
                  type="text"
                  value={rackLocation}
                  onChange={(e) => setRackLocation(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-2.5 py-2 text-xs font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">Supplier</label>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="Nama pabrik"
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-2.5 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Upload Foto Motif + Rincian Yard per Roll */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
            <div className="lg:col-span-5 rounded-lg border border-[#E3E0D7] bg-[#FAF9F6] p-3.5 flex items-center gap-3.5">
              {photoPreviewUrl ? (
                <img
                  src={photoPreviewUrl}
                  alt="Preview Motif"
                  className="h-16 w-20 rounded border border-[#CFCBC0] object-cover shrink-0"
                />
              ) : (
                <div className="h-16 w-20 rounded border border-dashed border-[#B9B4A6] bg-white flex items-center justify-center text-[10px] font-semibold text-[#6C7278] shrink-0 text-center px-1">
                  Foto Motif
                </div>
              )}
              <div className="min-w-0 flex-1">
                <label className="inline-flex items-center gap-1.5 rounded-md border border-[#0F3D3E] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F3D3E] hover:bg-[#EEF5F4] cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingPhoto ? 'Mengompresi...' : 'Upload Foto Kain'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </label>
                <div className="mt-1.5 text-[11px] text-[#5A6065] truncate">{photoInfoText}</div>
                <input
                  type="text"
                  value={colorNote}
                  onChange={(e) => setColorNote(e.target.value)}
                  placeholder="Catatan seri warna / lot pabrik (opsional)"
                  className="mt-1.5 w-full rounded border border-[#DCD8CC] bg-white px-2 py-1 text-[11px]"
                />
              </div>
            </div>

            <div className="lg:col-span-7 rounded-lg border border-[#E3E0D7] bg-[#FAF9F6] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="text-xs font-bold text-[#16181A]">
                  Rincian Panjang Yard Spesifik per Roll ({rollYardsInput.length} Roll)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleChangeRollCount(-1)}
                    className="rounded border border-[#CFCBC0] bg-white px-2.5 py-0.5 text-xs font-bold cursor-pointer"
                  >
                    - Roll
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeRollCount(1)}
                    className="rounded border border-[#0F3D3E] bg-white px-2.5 py-0.5 text-xs font-bold text-[#0F3D3E] cursor-pointer"
                  >
                    + Tambah Roll
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                {rollYardsInput.map((yd, idx) => (
                  <div key={idx} className="rounded border border-[#DCD8CC] bg-white p-1.5">
                    <div className="text-[10px] font-bold text-[#5A6065]">Roll #{idx + 1}</div>
                    <div className="mt-0.5 flex items-center gap-1">
                      <input
                        type="number"
                        min={1}
                        step="0.5"
                        value={yd}
                        onChange={(e) =>
                          setRollYardsInput((prev) =>
                            prev.map((val, i) => (i === idx ? e.target.value : val))
                          )
                        }
                        className="w-full text-xs font-mono font-bold text-[#16181A] focus:outline-none tabular-nums"
                      />
                      <span className="text-[10px] text-[#6C7278]">Yd</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#EAE7DF] pt-4">
            <span className="text-xs text-[#5A6065] tabular-nums">
              Total Yard akan digenerate:{' '}
              <strong className="text-[#16181A]">
                {formatNum(
                  rollYardsInput.reduce((sum, v) => sum + (parseFloat(v) || 0), 0)
                )}{' '}
                Yard
              </strong>{' '}
              ({rollYardsInput.length} Label QR Unik)
            </span>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D3E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#145254] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Simpan Kain & Buka Cetak QR Roll</span>
            </button>
          </div>
        </form>
      ) : null}

      {/* Katalog Stok Kain per Motif & Roll */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-[#5A6065]">
          Katalog Motif & Rincian Roll di Gudang Kain ({motifs.length} Motif)
        </h3>

        <div className="grid grid-cols-1 gap-4">
          {motifSummaryList.map((entry) => {
            const { motif, rolls: mRolls, inStockRolls, inStockYards, pendingRolls, totalValueRp } =
              entry;
            return (
              <div
                key={motif.id}
                className="rounded-xl border border-[#DEDAD0] bg-white overflow-hidden"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#EAE7DF] bg-[#FAF9F6] p-4">
                  <div className="flex items-center gap-4">
                    <img
                      src={motif.photoUrl}
                      alt={motif.motifName}
                      loading="lazy"
                      className="h-16 w-24 rounded-lg border border-[#D4D0C5] object-cover shrink-0 bg-stone-100"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#14171A] px-2 py-0.5 text-[10px] font-bold text-white">
                          {motif.fabricType}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-[#5A6065]">
                          {motif.code}
                        </span>
                      </div>
                      <h4 className="mt-1 text-base font-bold text-[#16181A]">
                        {motif.motifName}
                      </h4>
                      <p className="text-xs text-[#5A6065]">
                        {motif.colorNote} • Supplier: {motif.supplierName}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-right tabular-nums">
                      <div className="text-[11px] font-semibold text-[#5A6065]">
                        Stok Aktif di Rak
                      </div>
                      <div className="text-base font-extrabold text-[#0F3D3E]">
                        {inStockRolls} Roll • {formatNum(inStockYards)} Yard
                      </div>
                      {pendingRolls > 0 ? (
                        <div className="text-[11px] font-semibold text-amber-800">
                          {pendingRolls} roll menunggu Scan In rak
                        </div>
                      ) : null}
                      {canViewFinancials ? (
                        <div className="mt-0.5 text-xs font-bold text-emerald-800">
                          Valuasi: {formatRp(totalValueRp)} ({formatRp(motif.pricePerYard)}/yd)
                        </div>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePrintMotifRolls(motif, mRolls)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFCBC0] bg-white px-3 py-2 text-xs font-semibold text-[#16181A] hover:border-[#0F3D3E] cursor-pointer"
                    >
                      <QrCode className="h-3.5 w-3.5 text-[#0F3D3E]" />
                      <span>Cetak QR ({mRolls.length})</span>
                    </button>
                  </div>
                </div>

                {/* Baris Roll Individual */}
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {mRolls.map((r) => {
                    const isStock = r.status === 'in_stock';
                    const isPending = r.status === 'pending_scan_in';
                    return (
                      <div
                        key={r.id}
                        className={`rounded-lg border p-3 text-xs tabular-nums ${
                          isStock
                            ? 'border-emerald-200 bg-emerald-50/40'
                            : isPending
                              ? 'border-amber-300 bg-amber-50/60'
                              : 'border-[#E5E2D9] bg-[#F7F6F2] opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-[#16181A]">{r.qrCode}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              isStock
                                ? 'bg-emerald-700 text-white'
                                : isPending
                                  ? 'bg-amber-700 text-white'
                                  : 'bg-slate-600 text-white'
                            }`}
                          >
                            {isStock
                              ? 'Di Rak'
                              : isPending
                                ? 'Belum Scan In'
                                : `Habis • ${r.issuedSpkSeri || 'Cutting'}`}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[#4A5056]">
                          <span>
                            Roll #{r.rollNumber} • <strong>{formatNum(r.yardLength)} Yard</strong>
                          </span>
                          <span className="font-mono text-[11px]">{r.rackLocation}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Seksi Kontrol Waste / Majun (Kg) untuk Penjualan Hari Sabtu */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE7DF] pb-3">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-[#0F3D3E]" />
            <div>
              <h3 className="text-sm font-bold text-[#16181A]">
                Kontrol Timbangan Waste / Kain Perca Majun (Kg)
              </h3>
              <p className="text-xs text-[#5A6065]">
                Digabung semua jenis kain dalam satuan kilogram sebagai data pembanding saat diambil pengepul tiap hari Sabtu.
              </p>
            </div>
          </div>
          <div className="text-right tabular-nums">
            <span className="text-xs text-[#5A6065]">Stok Karung Belum Dijual: </span>
            <strong className="text-sm font-extrabold text-[#16181A]">
              {formatNum(
                wasteLogs
                  .filter((w) => w.status === 'in_sack')
                  .reduce((s, w) => s + w.weightKg, 0)
              )}{' '}
              Kg
            </strong>
          </div>
        </div>

        {canWrite ? (
          <form onSubmit={handleSubmitWaste} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={wasteSeri}
              onChange={(e) => setWasteSeri(e.target.value)}
              placeholder="Kode Seri (mis. SR-62)"
              className="rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono uppercase"
            />
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={wasteKg}
              onChange={(e) => setWasteKg(e.target.value)}
              placeholder="Berat Timbangan (Kg)"
              className="rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono tabular-nums"
            />
            <input
              type="text"
              value={wasteNote}
              onChange={(e) => setWasteNote(e.target.value)}
              placeholder="Catatan karung"
              className="rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#14171A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              + Catat Karung Majun (Kg)
            </button>
          </form>
        ) : null}

        <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
              <tr>
                <th className="px-3.5 py-2.5">Seri SPK</th>
                <th className="px-3.5 py-2.5">Berat (Kg)</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5">Keterangan / Pembeli Sabtu</th>
                {canViewFinancials ? <th className="px-3.5 py-2.5">Hasil Jual (Rp)</th> : null}
                {canWrite ? <th className="px-3.5 py-2.5">Aksi</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE7DF]">
              {wasteLogs.map((w) => (
                <tr key={w.id}>
                  <td className="px-3.5 py-2.5 font-mono font-bold">{w.seriCode}</td>
                  <td className="px-3.5 py-2.5 font-bold">{formatNum(w.weightKg)} Kg</td>
                  <td className="px-3.5 py-2.5">
                    {w.status === 'sold' ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        Terjual Sabtu
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        <PackageCheck className="h-3 w-3" />
                        Di Karung Gudang
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-[#4A5056]">{w.buyerNote}</td>
                  {canViewFinancials ? (
                    <td className="px-3.5 py-2.5 font-semibold">
                      {w.status === 'sold' ? formatRp(w.soldAmountRp) : '-'}
                    </td>
                  ) : null}
                  {canWrite ? (
                    <td className="px-3.5 py-2.5">
                      {w.status === 'in_sack' ? (
                        sellTargetId === w.id ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="text"
                              value={sellBuyer}
                              onChange={(e) => setSellBuyer(e.target.value)}
                              className="w-32 rounded border border-[#CFCBC0] px-2 py-1 text-[11px]"
                            />
                            <input
                              type="number"
                              value={sellAmount}
                              onChange={(e) => setSellAmount(e.target.value)}
                              placeholder="Rp"
                              className="w-24 rounded border border-[#CFCBC0] px-2 py-1 text-[11px] font-mono"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onMarkWasteSold(
                                  w.id,
                                  sellBuyer.trim() || 'Pengepul Sabtu',
                                  parseFloat(sellAmount) || 0
                                );
                                setSellTargetId(null);
                              }}
                              className="rounded bg-[#0F3D3E] px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              Simpan
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSellTargetId(w.id)}
                            className="rounded border border-[#CFCBC0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#16181A] hover:border-[#0F3D3E] cursor-pointer"
                          >
                            Catat Terjual
                          </button>
                        )
                      ) : (
                        <span className="text-[11px] text-[#6C7278]">Selesai</span>
                      )}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
