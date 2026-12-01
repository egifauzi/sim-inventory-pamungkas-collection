import React, { useState } from 'react';
import {
  Scissors,
  UserPlus,
  Trash2,
  Users,
  Scale,
  CheckCircle2,
  PackageCheck,
  Upload,
  Ruler,
} from 'lucide-react';
import {
  GARMENT_SIZES,
  type GarmentSize,
  type ProductionSpk,
  type RoleId,
  type SewingAssignment,
  type SpkStage,
  type Tailor,
  type TailorType,
  type WasteLog,
} from '../types/inventory';
import { ROLE_CONFIG, formatNum, formatRp } from '../utils/formatters';
import { compressMotifImage } from '../utils/imageCompressor';
import { uploadFabricMotifPhoto } from '../lib/supabase';

const SIZED_KEYS: Exclude<GarmentSize, 'All Size'>[] = ['S', 'M', 'L', 'XL'];

const STAGE_BADGE: Record<SpkStage, { label: string; cls: string }> = {
  cutting: { label: 'Cutting', cls: 'bg-stone-100 text-stone-800 border-stone-300' },
  sewing: { label: 'Jahit WIP', cls: 'bg-sky-50 text-sky-900 border-sky-200' },
  qc: { label: 'Final QC', cls: 'bg-amber-50 text-amber-900 border-amber-200' },
  steam: { label: 'Tempat Uap', cls: 'bg-orange-50 text-orange-900 border-orange-200' },
  partial_warehouse: {
    label: 'Parsial Gudang',
    cls: 'bg-[#EEF5F4] text-[#0F3D3E] border-[#B5895A]/45',
  },
  completed: { label: 'Selesai 100%', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
};

export interface SubmitCuttingRealizationPayload {
  spkId: string;
  cutPcsActual: number;
  sizeBreakdown?: Partial<Record<GarmentSize, number>>;
  productPhotoUrl?: string;
  wasteMajunKg: number;
  fabricDefectNote: string;
  remnantLargeNote: string;
}

export interface AddSewingAssignmentPayload {
  spkId: string;
  tailorId: string;
  workVariant: string;
  sizeLabel: GarmentSize;
  assignedPcs: number;
  inProcessQcNote: string;
}

interface TabProduksiProps {
  role: RoleId;
  spks: ProductionSpk[];
  tailors: Tailor[];
  sewingAssignments: SewingAssignment[];
  wasteLogs: WasteLog[];
  onSubmitCutting: (payload: SubmitCuttingRealizationPayload) => void;
  onAddTailor: (name: string, type: TailorType, specialtyNote: string) => void;
  onRemoveTailor: (tailorId: string) => void;
  onAddSewingAssignment: (payload: AddSewingAssignmentPayload) => void;
  onAddManualWaste: (seriCode: string, weightKg: number, note: string) => void;
  onMarkWasteSold: (wasteId: string, buyerNote: string, soldAmountRp: number) => void;
}

export const TabProduksi: React.FC<TabProduksiProps> = ({
  role,
  spks,
  tailors,
  sewingAssignments,
  wasteLogs,
  onSubmitCutting,
  onAddTailor,
  onRemoveTailor,
  onAddSewingAssignment,
  onAddManualWaste,
  onMarkWasteSold,
}) => {
  const canWrite = role === 'admin_produksi';
  const canViewFinancials = ROLE_CONFIG[role].canViewFinancials;
  const activeTailors = tailors.filter((t) => t.isActive);

  // State Input Hasil Cutting Akurat + Opsi Size + Foto Produk
  const [selectedSpkId, setSelectedSpkId] = useState(spks[0]?.id || '');
  const [cutPcs, setCutPcs] = useState(String(spks[0]?.cutPcsActual || 63));
  const [useSizeSplit, setUseSizeSplit] = useState(false);
  const [sizeQty, setSizeQty] = useState<Record<Exclude<GarmentSize, 'All Size'>, string>>({
    S: '0',
    M: '20',
    L: '24',
    XL: '16',
  });
  const [productPhotoPreview, setProductPhotoPreview] = useState<string>('');
  const [productPhotoInfo, setProductPhotoInfo] = useState<string>('Opsional — foto sample produk');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [wasteKg, setWasteKg] = useState('4.0');
  const [defectNote, setDefectNote] = useState('');
  const [remnantNote, setRemnantNote] = useState('Disimpan >1m untuk cadangan permak');

  // State Master Penjahit Dinamis
  const [tailorName, setTailorName] = useState('');
  const [tailorType, setTailorType] = useState<TailorType>('internal');
  const [tailorSpecialty, setTailorSpecialty] = useState('');

  // State Distribusi Pembagian Garapan Penjahit
  const [asgSpkId, setAsgSpkId] = useState(spks[0]?.id || '');
  const [asgTailorId, setAsgTailorId] = useState(activeTailors[0]?.id || '');
  const effectiveAsgTailorId = activeTailors.some((t) => t.id === asgTailorId)
    ? asgTailorId
    : activeTailors[0]?.id || '';
  const [asgSize, setAsgSize] = useState<GarmentSize>('All Size');
  const [workVariant, setWorkVariant] = useState('');
  const [assignedPcs, setAssignedPcs] = useState('30');
  const [inProcessNote, setInProcessNote] = useState('Sampling QC In-Process awal');

  // State Kontrol Waste / Majun (PIC Tunggal Admin Produksi)
  const [wasteSeri, setWasteSeri] = useState(spks[0]?.seriCode || 'SR-62');
  const [manualWasteKg, setManualWasteKg] = useState('3.5');
  const [wasteNote, setWasteNote] = useState('Karung Sisa Perca Cutting');
  const [sellTargetId, setSellTargetId] = useState<string | null>(null);
  const [sellBuyer, setSellBuyer] = useState('Amang Pengepul Sabtu');
  const [sellAmount, setSellAmount] = useState('20000');

  const selectedSpk = spks.find((s) => s.id === selectedSpkId);

  const splitSum = SIZED_KEYS.reduce(
    (sum, sz) => sum + Math.max(0, parseInt(sizeQty[sz], 10) || 0),
    0
  );
  const effectiveCutPcs = useSizeSplit ? splitSum : Math.max(0, parseInt(cutPcs, 10) || 0);

  const handleSelectCuttingSpk = (id: string) => {
    setSelectedSpkId(id);
    const spk = spks.find((s) => s.id === id);
    if (!spk) return;
    setCutPcs(spk.cutPcsActual > 0 ? String(spk.cutPcsActual) : '60');
    setWasteKg(spk.wasteMajunKg > 0 ? String(spk.wasteMajunKg) : '3.5');
    setProductPhotoPreview('');
    setProductPhotoInfo(
      spk.productPhotoUrl ? 'Foto SPK tersimpan (upload baru untuk ganti)' : 'Opsional — foto sample produk'
    );

    const hasSplit =
      spk.sizeBreakdown &&
      SIZED_KEYS.some((k) => (spk.sizeBreakdown?.[k] ?? 0) > 0);
    if (hasSplit && spk.sizeBreakdown) {
      setUseSizeSplit(true);
      setSizeQty({
        S: String(spk.sizeBreakdown.S ?? 0),
        M: String(spk.sizeBreakdown.M ?? 0),
        L: String(spk.sizeBreakdown.L ?? 0),
        XL: String(spk.sizeBreakdown.XL ?? 0),
      });
    } else {
      setUseSizeSplit(false);
    }
  };

  const handleProductPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const compressed = await compressMotifImage(file, 900, 0.78);
      const uploadedUrl = await uploadFabricMotifPhoto(
        compressed.blob,
        compressed.dataUrl,
        `produk-${selectedSpk?.modelName || 'sample'}`
      );
      setProductPhotoPreview(uploadedUrl);
      setProductPhotoInfo(
        `WebP ${compressed.width}×${compressed.height}px (${Math.round(
          compressed.sizeBytes / 1024
        )} KB)`
      );
    } catch {
      setProductPhotoInfo('Gagal memproses foto, coba gambar lain.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCuttingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pcs = effectiveCutPcs;
    const kg = parseFloat(wasteKg) || 0;
    if (!selectedSpkId || pcs <= 0) return;

    let sizeBreakdown: Partial<Record<GarmentSize, number>>;
    if (useSizeSplit) {
      sizeBreakdown = {};
      for (let i = 0; i < SIZED_KEYS.length; i += 1) {
        const k = SIZED_KEYS[i];
        const v = Math.max(0, parseInt(sizeQty[k], 10) || 0);
        if (v > 0) sizeBreakdown[k] = v;
      }
    } else {
      sizeBreakdown = { 'All Size': pcs };
    }

    onSubmitCutting({
      spkId: selectedSpkId,
      cutPcsActual: pcs,
      sizeBreakdown,
      productPhotoUrl: productPhotoPreview || undefined,
      wasteMajunKg: Math.max(0, kg),
      fabricDefectNote: defectNote.trim() || 'Tidak ada cacat kain saat gelar',
      remnantLargeNote: remnantNote.trim() || '-',
    });
    setDefectNote('');
    setProductPhotoPreview('');
    setProductPhotoInfo('Foto & realisasi tersimpan');
  };

  const handleCreateTailor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tailorName.trim()) return;
    onAddTailor(tailorName.trim(), tailorType, tailorSpecialty.trim() || 'Penjahit Borongan');
    setTailorName('');
    setTailorSpecialty('');
  };

  const handleAssignmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pcs = parseInt(assignedPcs, 10);
    if (!asgSpkId || !effectiveAsgTailorId || !workVariant.trim() || Number.isNaN(pcs) || pcs <= 0) {
      return;
    }

    onAddSewingAssignment({
      spkId: asgSpkId,
      tailorId: effectiveAsgTailorId,
      workVariant: workVariant.trim(),
      sizeLabel: asgSize,
      assignedPcs: pcs,
      inProcessQcNote: inProcessNote.trim(),
    });
    setWorkVariant('');
  };

  const handleSubmitManualWaste = (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(manualWasteKg);
    if (!wasteSeri.trim() || Number.isNaN(w) || w <= 0) return;
    onAddManualWaste(wasteSeri.trim().toUpperCase(), w, wasteNote.trim());
    setManualWasteKg('');
  };

  const activePhotoDisplay = productPhotoPreview || selectedSpk?.productPhotoUrl || '';
  const unsoldWasteKg = wasteLogs
    .filter((w) => w.status === 'in_sack')
    .reduce((s, w) => s + w.weightKg, 0);

  return (
    <div className="space-y-6">
      {/* Header Modul 2 */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F3D3E]">
          Modul 2 • Lantai Produksi WIP & PIC Waste/Majun
        </span>
        <h2 className="mt-0.5 text-lg font-bold text-[#14171A]">
          Realisasi Cutting (+Size & Foto Produk), Penjahit & Kontrol Waste (Kg)
        </h2>
        <p className="mt-0.5 text-xs text-[#5A6065]">
          Hitung potongan fisik akurat, pecah ukuran opsional (All Size / S–XL), kelola karung majun, dan bagi garapan penjahit.
        </p>
      </div>

      {canWrite ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Form 1: Input Hasil Cutting Akurat */}
          <form
            onSubmit={handleCuttingSubmit}
            className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE7DF] pb-3">
              <div className="flex items-center gap-2">
                <Scissors className="h-4 w-4 text-[#0F3D3E]" />
                <h3 className="text-sm font-bold text-[#14171A]">
                  1. Input Hasil Cutting & Foto Produk
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUseSizeSplit((p) => !p)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  useSizeSplit
                    ? 'bg-[#0F3D3E] text-white'
                    : 'border border-[#CFCBC0] bg-[#FAF9F6] text-[#14171A] hover:border-[#0F3D3E]'
                }`}
              >
                <Ruler className="h-3 w-3" />
                <span>Pecah Ukuran (S/M/L/XL)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Seri SPK (Hasil Scan Out Gudang Kain)
                </label>
                <select
                  value={selectedSpkId}
                  onChange={(e) => handleSelectCuttingSpk(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
                >
                  {spks.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.seriCode} — {s.modelName} ({s.motifName} • {formatNum(s.totalYardsIssued)} Yd)
                    </option>
                  ))}
                </select>
              </div>

              {useSizeSplit ? (
                <div className="sm:col-span-2 rounded-lg border border-[#0F3D3E]/25 bg-[#F6F5F1] p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#0F3D3E]">
                      Rincian Potongan per Ukuran (S / M / L / XL)
                    </span>
                    <span className="font-mono font-extrabold text-[#14171A] tabular-nums">
                      Total: {splitSum} Pcs
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {SIZED_KEYS.map((sz) => (
                      <div key={sz} className="rounded border border-[#DCD8CC] bg-white p-1.5">
                        <label className="block text-[10px] font-bold text-[#5A6065]">
                          Size {sz}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={sizeQty[sz]}
                          onChange={(e) =>
                            setSizeQty((prev) => ({ ...prev, [sz]: e.target.value }))
                          }
                          className="mt-0.5 w-full text-xs font-mono font-bold text-[#14171A] focus:outline-none tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-[#14171A] mb-1">
                    Hasil Potong — All Size (Pcs)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={cutPcs}
                    onChange={(e) => setCutPcs(e.target.value)}
                    className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono font-bold tabular-nums"
                    required
                  />
                </div>
              )}

              <div className={useSizeSplit ? 'sm:col-span-2' : ''}>
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Waste Perca / Majun (Kg)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={wasteKg}
                  onChange={(e) => setWasteKg(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono font-bold tabular-nums"
                />
              </div>

              {/* Upload Foto Produk / Sample Model (Opsional) */}
              <div className="sm:col-span-2 rounded-lg border border-[#E3E0D7] bg-[#FAF9F6] p-3 flex items-center gap-3">
                {activePhotoDisplay ? (
                  <img
                    src={activePhotoDisplay}
                    alt="Preview Produk"
                    className="h-14 w-16 rounded border border-[#CFCBC0] object-cover shrink-0 bg-white"
                  />
                ) : (
                  <div className="h-14 w-16 rounded border border-dashed border-[#B9B4A6] bg-white flex items-center justify-center text-[10px] font-semibold text-[#6C7278] text-center px-1 shrink-0">
                    Foto Produk
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-md border border-[#0F3D3E] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F3D3E] hover:bg-[#EEF5F4] cursor-pointer">
                      <Upload className="h-3 w-3" />
                      <span>
                        {uploadingPhoto ? 'Mengompresi...' : 'Upload Foto Produk / Sample'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProductPhotoChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <div className="mt-1 text-[11px] text-[#5A6065] truncate">{productPhotoInfo}</div>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Catatan Cacat Kain Meja Gelar (Belang / Bolong / Misprint)
                </label>
                <input
                  type="text"
                  value={defectNote}
                  onChange={(e) => setDefectNote(e.target.value)}
                  placeholder="Kosongkan jika kain mulus..."
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Sisa Kain Besar (&gt;1m) Cadangan Permak
                </label>
                <input
                  type="text"
                  value={remnantNote}
                  onChange={(e) => setRemnantNote(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={effectiveCutPcs <= 0}
              className="w-full rounded-lg bg-[#0F3D3E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#145254] disabled:opacity-50 cursor-pointer"
            >
              Simpan Realisasi Cutting ({effectiveCutPcs} Pcs) & Waste SPK
            </button>
          </form>

          {/* Form 2: Input Pembagian Garapan ke Penjahit */}
          <form
            onSubmit={handleAssignmentSubmit}
            className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#EAE7DF] pb-3">
              <Users className="h-4 w-4 text-[#0F3D3E]" />
              <h3 className="text-sm font-bold text-[#14171A]">
                2. Distribusi Garapan Penjahit (Internal / CMT)
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#14171A] mb-1">Seri SPK</label>
                <select
                  value={asgSpkId}
                  onChange={(e) => setAsgSpkId(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
                >
                  {spks.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.seriCode} — {s.modelName} ({s.cutPcsActual} Pcs)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Nama Penjahit
                </label>
                <select
                  value={effectiveAsgTailorId}
                  onChange={(e) => setAsgTailorId(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
                >
                  {activeTailors.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} [{t.type === 'internal' ? 'Internal' : 'CMT Luar'}]
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Motif / Varian Garapan
                </label>
                <input
                  type="text"
                  value={workVariant}
                  onChange={(e) => setWorkVariant(e.target.value)}
                  placeholder="Contoh: Polkadot Krem Batch 1"
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#14171A] mb-1">Ukuran</label>
                  <select
                    value={asgSize}
                    onChange={(e) => setAsgSize(e.target.value as GarmentSize)}
                    className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-2.5 py-2 text-xs font-semibold"
                  >
                    {GARMENT_SIZES.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14171A] mb-1">
                    Jumlah (Pcs)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={assignedPcs}
                    onChange={(e) => setAssignedPcs(e.target.value)}
                    className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-2.5 py-2 text-xs font-mono font-bold tabular-nums"
                    required
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Catatan Sampling QC In-Process
                </label>
                <input
                  type="text"
                  value={inProcessNote}
                  onChange={(e) => setInProcessNote(e.target.value)}
                  placeholder="Catatan pengecekan awal di lapangan..."
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-[#14171A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Catat Pembagian Garapan Penjahit
            </button>
          </form>
        </div>
      ) : null}

      {/* Tabel Rekap Rasio Roll -> Pcs SPK Cutting */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5">
        <h3 className="text-sm font-bold text-[#14171A] mb-3">
          Daftar SPK & Rasio Cutting ({spks.length} Seri)
        </h3>
        <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
              <tr>
                <th className="px-3.5 py-2.5">Seri & Model</th>
                <th className="px-3.5 py-2.5">Motif Bahan</th>
                <th className="px-3.5 py-2.5">Roll & Yard</th>
                <th className="px-3.5 py-2.5">Potong & Ukuran</th>
                <th className="px-3.5 py-2.5">Rasio / Pcs</th>
                <th className="px-3.5 py-2.5">Waste</th>
                <th className="px-3.5 py-2.5">Status & Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE7DF]">
              {spks.map((s) => {
                const ratio = s.cutPcsActual > 0 ? s.totalYardsIssued / s.cutPcsActual : 0;
                const stBadge = STAGE_BADGE[s.stage] ?? STAGE_BADGE.cutting;
                const sizeEntries = s.sizeBreakdown
                  ? (Object.entries(s.sizeBreakdown) as [GarmentSize, number][]).filter(
                      ([, v]) => (v ?? 0) > 0
                    )
                  : [];

                return (
                  <tr key={s.id}>
                    <td className="px-3.5 py-3">
                      <div className="flex items-center gap-2.5">
                        {s.productPhotoUrl ? (
                          <img
                            src={s.productPhotoUrl}
                            alt={s.modelName}
                            loading="lazy"
                            className="h-10 w-10 rounded-md border border-[#DCD8CC] object-cover shrink-0 bg-[#FAF9F6]"
                          />
                        ) : null}
                        <div>
                          <div className="font-mono font-bold text-[#14171A]">{s.seriCode}</div>
                          <div className="font-semibold text-[#0F3D3E]">{s.modelName}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="font-semibold">{s.motifName}</div>
                      <div className="text-[11px] text-[#5A6065]">{s.fabricType}</div>
                    </td>
                    <td className="px-3.5 py-3 font-semibold">
                      {s.rollsCount} Roll • {formatNum(s.totalYardsIssued)} Yd
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="font-extrabold text-[#14171A]">
                        {s.cutPcsActual > 0 ? `${s.cutPcsActual} Pcs` : 'Belum diinput'}
                      </div>
                      {sizeEntries.length > 0 ? (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {sizeEntries.map(([sz, qty]) => (
                            <span
                              key={sz}
                              className="rounded border border-[#DCD8CC] bg-[#FAF9F6] px-1.5 py-0.5 text-[10px] font-semibold text-[#4A5056]"
                            >
                              {sz}: {qty}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3.5 py-3 text-[#4A5056]">
                      {ratio > 0 ? `${formatNum(ratio, 2)} Yd/pcs` : '-'}
                    </td>
                    <td className="px-3.5 py-3 font-semibold">{formatNum(s.wasteMajunKg)} Kg</td>
                    <td className="px-3.5 py-3 text-[11px] text-[#4A5056] max-w-xs">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold mb-1 ${stBadge.cls}`}
                      >
                        {stBadge.label}
                      </span>
                      <div>Cacat: {s.fabricDefectNote || '-'}</div>
                      <div className="text-[#0F3D3E]">Permak: {s.remnantLargeNote || '-'}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabel Pembagian Garapan & Master Penjahit Dinamis */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-[#DEDAD0] bg-white p-5">
          <h3 className="text-sm font-bold text-[#14171A] mb-3">
            Monitoring Garapan Penjahit ({sewingAssignments.length} Batch)
          </h3>
          <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
                <tr>
                  <th className="px-3 py-2.5">Seri / Model</th>
                  <th className="px-3 py-2.5">Penjahit</th>
                  <th className="px-3 py-2.5">Varian, Size & Pcs</th>
                  <th className="px-3 py-2.5">Progres QC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE7DF]">
                {sewingAssignments.map((a) => (
                  <tr key={a.id}>
                    <td className="px-3 py-2.5">
                      <span className="font-mono font-bold">{a.seriCode}</span>
                      <div className="text-[11px] text-[#5A6065]">{a.modelName}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#14171A]">{a.tailorName}</div>
                      <span className="text-[10px] uppercase font-bold text-[#5A6065]">
                        {a.tailorType === 'internal' ? 'Internal' : 'CMT Borongan'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold">{a.workVariant}</div>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="font-bold text-[#0F3D3E]">{a.assignedPcs} Pcs</span>
                        <span className="rounded border border-[#D4CFC2] bg-[#FAF9F6] px-1.5 py-0.5 text-[10px] font-bold text-[#4A5056]">
                          {a.sizeLabel || 'All Size'}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px]">
                      <div className="text-emerald-800 font-semibold">
                        Lolos: {a.passedQcPcs} Pcs
                      </div>
                      {a.reworkPcs > 0 ? (
                        <div className="text-amber-800 font-semibold">
                          Permak: {a.reworkPcs} Pcs
                        </div>
                      ) : null}
                      {a.gradeBPcs > 0 ? (
                        <div className="text-slate-600">Grade B: {a.gradeBPcs} Pcs</div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Master Data Penjahit Dinamis */}
        <div className="lg:col-span-5 rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#14171A]">
              Master Daftar Penjahit ({activeTailors.length} Aktif)
            </h3>
          </div>

          {canWrite ? (
            <form
              onSubmit={handleCreateTailor}
              className="space-y-2.5 rounded-lg border border-[#E3E0D7] bg-[#FAF9F6] p-3"
            >
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={tailorName}
                  onChange={(e) => setTailorName(e.target.value)}
                  placeholder="Nama penjahit / CMT..."
                  className="rounded border border-[#CFCBC0] bg-white px-2.5 py-1.5 text-xs"
                  required
                />
                <select
                  value={tailorType}
                  onChange={(e) => setTailorType(e.target.value as TailorType)}
                  className="rounded border border-[#CFCBC0] bg-white px-2 py-1.5 text-xs font-semibold"
                >
                  <option value="internal">Penjahit Internal</option>
                  <option value="eksternal_cmt">Eksternal / CMT</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tailorSpecialty}
                  onChange={(e) => setTailorSpecialty(e.target.value)}
                  placeholder="Spesialisasi (mis. Daster / Oneset)"
                  className="flex-1 rounded border border-[#CFCBC0] bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded bg-[#0F3D3E] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Tambah</span>
                </button>
              </div>
            </form>
          ) : null}

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {activeTailors.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-lg border border-[#E3E0D7] px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-bold text-[#14171A]">{t.name}</div>
                  <div className="text-[11px] text-[#5A6065]">
                    {t.type === 'internal' ? 'Internal' : 'CMT Luar'} • {t.specialtyNote}
                  </div>
                </div>
                {canWrite ? (
                  <button
                    type="button"
                    onClick={() => onRemoveTailor(t.id)}
                    title="Nonaktifkan penjahit keluar"
                    className="rounded p-1.5 text-[#6C7278] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Seksi PIC Tunggal: Kontrol Timbangan Karung Waste / Majun (Kg) & Penjualan Sabtu */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE7DF] pb-3">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-[#0F3D3E]" />
            <div>
              <h3 className="text-sm font-bold text-[#14171A]">
                Kontrol Timbangan Karung Waste / Majun (Kg) & Penjualan Sabtu
              </h3>
              <p className="text-xs text-[#5A6065]">
                PIC tunggal Admin Produksi — akumulasi karung perca (Kg) & konfirmasi penjualan pengepul tiap Sabtu.
              </p>
            </div>
          </div>
          <div className="text-right tabular-nums">
            <span className="text-xs text-[#5A6065]">Stok Karung Belum Dijual: </span>
            <strong className="text-sm font-extrabold text-[#14171A]">
              {formatNum(unsoldWasteKg)} Kg
            </strong>
          </div>
        </div>

        {canWrite ? (
          <form onSubmit={handleSubmitManualWaste} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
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
              value={manualWasteKg}
              onChange={(e) => setManualWasteKg(e.target.value)}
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
                        Di Karung Produksi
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
                            className="rounded border border-[#CFCBC0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#14171A] hover:border-[#0F3D3E] cursor-pointer"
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
