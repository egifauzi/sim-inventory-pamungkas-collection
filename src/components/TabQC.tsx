import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  RefreshCw,
  Flame,
  ArrowRight,
  RotateCcw,
  ClipboardCheck,
  Clock,
} from 'lucide-react';
import {
  GARMENT_SIZES,
  type CustomerReturnItem,
  type FinishedGoodsBatch,
  type GarmentSize,
  type ProductionSpk,
  type RoleId,
  type SewingAssignment,
  type SteamEntry,
} from '../types/inventory';
import { formatDateTime, formatNum } from '../utils/formatters';

export interface SubmitFinalQcPayload {
  assignmentId: string;
  sizeLabel: GarmentSize;
  passedQty: number;
  reworkQty: number;
  gradeBQty: number;
}

export interface ResolveReworkPayload {
  assignmentId: string;
  passedQty: number;
  gradeBQty: number;
}

export interface SubmitSteamPayload {
  spkId: string;
  seriCode: string;
  modelName: string;
  motifName: string;
  sizeLabel: GarmentSize;
  qtyPcs: number;
}

interface TabQCProps {
  role: RoleId;
  spks: ProductionSpk[];
  sewingAssignments: SewingAssignment[];
  steamEntries: SteamEntry[];
  fgBatches: FinishedGoodsBatch[];
  customerReturns: CustomerReturnItem[];
  onSubmitFinalQc: (payload: SubmitFinalQcPayload) => void;
  onResolveRework: (payload: ResolveReworkPayload) => void;
  onSubmitSteamEntry: (payload: SubmitSteamPayload) => void;
  onHandoverSteamToWarehouse: (steamId: string) => void;
  onResolveCustomerReturn: (returnId: string, passedGradeA: number, toGradeB: number) => void;
}

function resolveDefaultSpkSize(
  spk: ProductionSpk | undefined,
  assignments: SewingAssignment[]
): GarmentSize {
  if (!spk) return 'All Size';
  const asgMatch = assignments.find((a) => a.spkId === spk.id && a.sizeLabel);
  if (asgMatch?.sizeLabel && GARMENT_SIZES.includes(asgMatch.sizeLabel)) {
    return asgMatch.sizeLabel;
  }
  if (spk.sizeBreakdown) {
    if ((spk.sizeBreakdown['All Size'] ?? 0) > 0) return 'All Size';
    const firstKey = GARMENT_SIZES.find((sz) => (spk.sizeBreakdown?.[sz] ?? 0) > 0);
    if (firstKey) return firstKey;
  }
  return 'All Size';
}

export const TabQC: React.FC<TabQCProps> = ({
  role,
  spks,
  sewingAssignments,
  steamEntries,
  fgBatches,
  customerReturns,
  onSubmitFinalQc,
  onResolveRework,
  onSubmitSteamEntry,
  onHandoverSteamToWarehouse,
  onResolveCustomerReturn,
}) => {
  const canWrite = role === 'admin_produksi';

  // State Input Final QC
  const [selectedAsgId, setSelectedAsgId] = useState(sewingAssignments[0]?.id || '');
  const [qcSizeLabel, setQcSizeLabel] = useState<GarmentSize>(
    sewingAssignments[0]?.sizeLabel || 'All Size'
  );
  const [passedQty, setPassedQty] = useState('30');
  const [reworkQty, setReworkQty] = useState('2');
  const [gradeBQty, setGradeBQty] = useState('0');

  // State Input Tempat Uap / Steam
  const [steamSpkId, setSteamSpkId] = useState(spks[0]?.id || '');
  const [steamSeri, setSteamSeri] = useState(spks[0]?.seriCode || 'SR-61');
  const [steamModel, setSteamModel] = useState(spks[0]?.modelName || 'Lala Dress');
  const [steamMotif, setSteamMotif] = useState(spks[0]?.motifName || 'Polkadot Hitam');
  const [steamSizeLabel, setSteamSizeLabel] = useState<GarmentSize>(() =>
    resolveDefaultSpkSize(spks[0], sewingAssignments)
  );
  const [steamQty, setSteamQty] = useState('31');

  const activeReworks = sewingAssignments.filter((a) => a.reworkPcs > 0);
  const pendingReturns = customerReturns.filter((r) => r.status === 'menunggu_qc');

  // Ringkasan Evaluasi Kualitas per Penjahit
  const tailorQualityRows = useMemo(() => {
    const map = new Map<
      string,
      {
        tailorId: string;
        tailorName: string;
        tailorType: string;
        assignedPcs: number;
        passedPcs: number;
        reworkPcs: number;
        gradeBPcs: number;
      }
    >();

    for (let i = 0; i < sewingAssignments.length; i += 1) {
      const a = sewingAssignments[i];
      const curr = map.get(a.tailorId) ?? {
        tailorId: a.tailorId,
        tailorName: a.tailorName,
        tailorType: a.tailorType,
        assignedPcs: 0,
        passedPcs: 0,
        reworkPcs: 0,
        gradeBPcs: 0,
      };
      curr.assignedPcs += a.assignedPcs;
      curr.passedPcs += a.passedQcPcs;
      curr.reworkPcs += a.reworkPcs;
      curr.gradeBPcs += a.gradeBPcs;
      map.set(a.tailorId, curr);
    }

    return Array.from(map.values()).map((row) => {
      const inspected = row.passedPcs + row.reworkPcs + row.gradeBPcs;
      const issuePcs = row.reworkPcs + row.gradeBPcs;
      const issueRatePct = inspected > 0 ? (issuePcs / inspected) * 100 : 0;
      return { ...row, inspected, issuePcs, issueRatePct };
    });
  }, [sewingAssignments]);

  const warehouseScanSummary = useMemo(() => {
    let pendingBatchesCount = 0;
    let pendingUnitsTotal = 0;
    let gradeBPendingUnits = 0;
    for (let i = 0; i < fgBatches.length; i += 1) {
      const b = fgBatches[i];
      const pending = Math.max(0, b.initialQty - b.scannedInQty);
      if (pending > 0) {
        pendingBatchesCount += 1;
        pendingUnitsTotal += pending;
        if (b.grade === 'grade_b') gradeBPendingUnits += pending;
      }
    }
    return { pendingBatchesCount, pendingUnitsTotal, gradeBPendingUnits };
  }, [fgBatches]);

  const handleSelectAssignmentForQc = (asgId: string) => {
    setSelectedAsgId(asgId);
    const found = sewingAssignments.find((a) => a.id === asgId);
    if (found) {
      setQcSizeLabel(found.sizeLabel || 'All Size');
    }
  };

  const handleSelectSpkForSteam = (spkId: string) => {
    setSteamSpkId(spkId);
    const found = spks.find((s) => s.id === spkId);
    if (found) {
      setSteamSeri(found.seriCode);
      setSteamModel(found.modelName);
      setSteamMotif(found.motifName);
      setSteamSizeLabel(resolveDefaultSpkSize(found, sewingAssignments));
    }
  };

  const handleQcSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsgId) return;
    const p = Math.max(0, parseInt(passedQty, 10) || 0);
    const rw = Math.max(0, parseInt(reworkQty, 10) || 0);
    const gb = Math.max(0, parseInt(gradeBQty, 10) || 0);
    if (p + rw + gb <= 0) return;

    onSubmitFinalQc({
      assignmentId: selectedAsgId,
      sizeLabel: qcSizeLabel,
      passedQty: p,
      reworkQty: rw,
      gradeBQty: gb,
    });
  };

  const handleSteamSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = parseInt(steamQty, 10);
    if (!steamSpkId || !steamSeri.trim() || !steamModel.trim() || Number.isNaN(q) || q <= 0) {
      return;
    }

    onSubmitSteamEntry({
      spkId: steamSpkId,
      seriCode: steamSeri.trim().toUpperCase(),
      modelName: steamModel.trim(),
      motifName: steamMotif.trim(),
      sizeLabel: steamSizeLabel,
      qtyPcs: q,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header QC & Tempat Uap */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F3D3E]">
          Modul 3 • Quality Control & Tempat Uap (Steam)
        </span>
        <h2 className="mt-0.5 text-lg font-bold text-[#14171A]">
          Final QC, Antrean Rework, Grade B & Serah Terima Packing
        </h2>
        <p className="mt-0.5 text-xs text-[#5A6065]">
          Zero afkir — cacat kembali ke penjahit asal untuk permak; jika kain cadangan habis dialihkan ke Grade B (wajib Scan In gudang).
        </p>
      </div>

      {canWrite ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Form 1: Pemeriksaan Final QC */}
          <form
            onSubmit={handleQcSubmit}
            className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#EAE7DF] pb-3">
              <CheckCircle2 className="h-4 w-4 text-[#0F3D3E]" />
              <h3 className="text-sm font-bold text-[#14171A]">1. Input Hasil Final QC</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Garapan Penjahit
                </label>
                <select
                  value={selectedAsgId}
                  onChange={(e) => handleSelectAssignmentForQc(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
                >
                  {sewingAssignments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.seriCode} ({a.modelName}) — {a.tailorName} • {a.sizeLabel || 'All Size'} ({a.assignedPcs} Pcs)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Ukuran (Grade B)
                </label>
                <select
                  value={qcSizeLabel}
                  onChange={(e) => setQcSizeLabel(e.target.value as GarmentSize)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-2.5 py-2 text-xs font-semibold"
                >
                  {GARMENT_SIZES.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Lolos QC (Pcs)
                </label>
                <input
                  type="number"
                  min={0}
                  value={passedQty}
                  onChange={(e) => setPassedQty(e.target.value)}
                  className="w-full rounded-lg border border-emerald-300 bg-emerald-50/40 px-3 py-2 text-xs font-mono font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-900 mb-1">
                  Rework / Permak
                </label>
                <input
                  type="number"
                  min={0}
                  value={reworkQty}
                  onChange={(e) => setReworkQty(e.target.value)}
                  className="w-full rounded-lg border border-amber-300 bg-amber-50/40 px-3 py-2 text-xs font-mono font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A5056] mb-1">
                  Langsung Grade B
                </label>
                <input
                  type="number"
                  min={0}
                  value={gradeBQty}
                  onChange={(e) => setGradeBQty(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono font-bold tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-[#0F3D3E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#145254] cursor-pointer"
            >
              Simpan Hasil Final QC
            </button>
          </form>

          {/* Form 2: Input ke Tempat Uap (Steam) */}
          <form
            onSubmit={handleSteamSubmit}
            className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#EAE7DF] pb-3">
              <Flame className="h-4 w-4 text-[#0F3D3E]" />
              <h3 className="text-sm font-bold text-[#14171A]">
                2. Input Barang Lolos QC ke Tempat Uap (Steam)
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Referensi SPK Produksi
                </label>
                <select
                  value={steamSpkId}
                  onChange={(e) => handleSelectSpkForSteam(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
                >
                  {spks.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.seriCode} — {s.modelName} ({s.motifName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Kode Seri (SR)
                </label>
                <input
                  type="text"
                  value={steamSeri}
                  onChange={(e) => setSteamSeri(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-white px-3 py-2 text-xs font-mono font-bold uppercase"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Model Pakaian
                </label>
                <input
                  type="text"
                  value={steamModel}
                  onChange={(e) => setSteamModel(e.target.value)}
                  placeholder="Melissa / Lala / Bella"
                  className="w-full rounded-lg border border-[#CFCBC0] bg-white px-3 py-2 text-xs font-semibold"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#14171A] mb-1">
                  Motif (Dipisah per Varian)
                </label>
                <input
                  type="text"
                  value={steamMotif}
                  onChange={(e) => setSteamMotif(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-white px-3 py-2 text-xs"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#14171A] mb-1">Ukuran</label>
                  <select
                    value={steamSizeLabel}
                    onChange={(e) => setSteamSizeLabel(e.target.value as GarmentSize)}
                    className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-2 py-2 text-xs font-semibold"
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
                    Qty (Pcs)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={steamQty}
                    onChange={(e) => setSteamQty(e.target.value)}
                    className="w-full rounded-lg border border-[#CFCBC0] bg-white px-2.5 py-2 text-xs font-mono font-bold tabular-nums"
                    required
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-[#14171A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Catat Masuk Tempat Uap (Steam)
            </button>
          </form>
        </div>
      ) : null}

      {/* Panel Antrean Rework / Permak Aktif */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-amber-700" />
            <h3 className="text-sm font-bold text-[#14171A]">
              Antrean Permak / Rework di Penjahit ({activeReworks.length} Batch)
            </h3>
          </div>
          <span className="text-xs text-[#5A6065]">
            Selisih unit antara Cutting dan Uap terlacak 100%
          </span>
        </div>

        {activeReworks.length === 0 ? (
          <p className="text-xs text-[#5A6065] py-1">
            Seluruh garapan saat ini bersih dari antrean permak.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeReworks.map((rw) => (
              <div
                key={rw.id}
                className="rounded-lg border border-amber-300 bg-amber-50/50 p-4 flex flex-col justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#14171A]">
                      {rw.seriCode} — {rw.modelName}{' '}
                      <span className="ml-1 rounded border border-amber-300 bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#4A5056]">
                        {rw.sizeLabel || 'All Size'}
                      </span>
                    </span>
                    <span className="rounded bg-amber-800 px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                      {rw.reworkPcs} Pcs Permak
                    </span>
                  </div>
                  <div className="mt-1 font-semibold text-[#14171A]">
                    Penjahit: {rw.tailorName} ({rw.workVariant})
                  </div>
                </div>

                {canWrite ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-amber-200/80">
                    <button
                      type="button"
                      onClick={() =>
                        onResolveRework({
                          assignmentId: rw.id,
                          passedQty: rw.reworkPcs,
                          gradeBQty: 0,
                        })
                      }
                      className="rounded bg-[#0F3D3E] px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Selesai Permak → Lolos ({rw.reworkPcs} Pcs)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onResolveRework({
                          assignmentId: rw.id,
                          passedQty: 0,
                          gradeBQty: rw.reworkPcs,
                        })
                      }
                      className="rounded border border-[#B9B4A6] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#14171A] cursor-pointer"
                    >
                      Kain Habis → Grade B (Antrean Scan-In)
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Daftar Antrean Tempat Uap (Steam) -> Packing -> Serah Terima Gudang Jadi */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#14171A]">
          Antrean Tempat Uap (Steam) & Serah Terima Gudang Jadi
        </h3>
        <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
              <tr>
                <th className="px-3.5 py-2.5">Seri (SR)</th>
                <th className="px-3.5 py-2.5">Model & Size</th>
                <th className="px-3.5 py-2.5">Motif</th>
                <th className="px-3.5 py-2.5">Qty</th>
                <th className="px-3.5 py-2.5">Waktu Masuk Uap</th>
                <th className="px-3.5 py-2.5">Status Packing & Serah Terima</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE7DF]">
              {steamEntries.map((st) => (
                <tr key={st.id}>
                  <td className="px-3.5 py-2.5 font-mono font-bold text-[#14171A]">
                    {st.seriCode}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span className="font-semibold text-[#0F3D3E]">{st.modelName}</span>
                    <span className="ml-1.5 rounded border border-[#D4CFC2] bg-[#FAF9F6] px-1.5 py-0.5 text-[10px] font-bold text-[#4A5056]">
                      {st.sizeLabel || 'All Size'}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5">{st.motifName}</td>
                  <td className="px-3.5 py-2.5 font-extrabold">{st.qtyPcs} Pcs</td>
                  <td className="px-3.5 py-2.5 text-[#5A6065]">
                    {formatDateTime(st.enteredAt)}
                  </td>
                  <td className="px-3.5 py-2.5">
                    {st.packedAndHandedOver ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        Diserahkan ke Gudang Jadi
                      </span>
                    ) : canWrite ? (
                      <button
                        type="button"
                        onClick={() => onHandoverSteamToWarehouse(st.id)}
                        className="inline-flex items-center gap-1 rounded bg-[#0F3D3E] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#145254] cursor-pointer"
                      >
                        <span>Selesai Packing → Serahkan ke Gudang</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    ) : (
                      <span className="text-amber-800 font-semibold">Sedang Uap & Packing</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Evaluasi Kualitas, Rework & Status Scan-In Gudang (Grade A & Grade B) */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE7DF] pb-3">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-[#0F3D3E]" />
            <div>
              <h3 className="text-sm font-bold text-[#14171A]">
                Evaluasi Kualitas, Rework & Status Scan-In Gudang (Grade A & Grade B)
              </h3>
              <p className="text-xs text-[#5A6065]">
                Rasio cacat/rework per penjahit serta verifikasi batch Grade A & Grade B yang sudah masuk rak vs menunggu Scan-In.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold tabular-nums">
            <span className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-amber-900">
              Pending Scan-In: {warehouseScanSummary.pendingUnitsTotal} Pcs ({warehouseScanSummary.pendingBatchesCount} Batch)
            </span>
            {warehouseScanSummary.gradeBPendingUnits > 0 ? (
              <span className="rounded-md border border-[#B5895A]/45 bg-[#FAF5EC] px-2.5 py-1 text-[#78532B]">
                Grade B Pending: {warehouseScanSummary.gradeBPendingUnits} Pcs
              </span>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Performa Kualitas per Penjahit */}
          <div className="lg:col-span-5 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6065]">
              Rasio Rework & Grade B per Penjahit
            </h4>
            <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="bg-[#F6F5F1] text-[10px] uppercase text-[#5A6065]">
                  <tr>
                    <th className="px-3 py-2">Penjahit</th>
                    <th className="px-3 py-2 text-right">Lolos</th>
                    <th className="px-3 py-2 text-right">Rework</th>
                    <th className="px-3 py-2 text-right">Grd B</th>
                    <th className="px-3 py-2 text-right">Rate Cacat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE7DF]">
                  {tailorQualityRows.map((row) => (
                    <tr key={row.tailorId}>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-[#14171A]">{row.tailorName}</div>
                        <div className="text-[10px] text-[#5A6065]">
                          {row.tailorType === 'internal' ? 'Internal' : 'CMT'} • {row.assignedPcs} pcs
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-emerald-800">
                        {row.passedPcs}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-amber-800">
                        {row.reworkPcs}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-700">
                        {row.gradeBPcs}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {row.inspected > 0 ? (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              row.issueRatePct > 5
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            {formatNum(row.issueRatePct, 1)}%
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#6C7278]">WIP</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Status Scan-In Gudang untuk Batch Grade A & Grade B */}
          <div className="lg:col-span-7 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6065]">
              Status Scan-In Gudang Jadi (Grade A & Grade B)
            </h4>
            <div className="overflow-x-auto rounded-lg border border-[#E3E0D7] max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="bg-[#F6F5F1] text-[10px] uppercase text-[#5A6065] sticky top-0">
                  <tr>
                    <th className="px-3 py-2">Seri & Model</th>
                    <th className="px-3 py-2">Grade & Size</th>
                    <th className="px-3 py-2 text-right">Masuk / Total</th>
                    <th className="px-3 py-2">Status Gudang</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE7DF]">
                  {fgBatches.map((b) => {
                    const pending = Math.max(0, b.initialQty - b.scannedInQty);
                    return (
                      <tr key={b.id} className={pending > 0 ? 'bg-amber-50/40' : ''}>
                        <td className="px-3 py-2">
                          <div className="font-mono font-bold text-[#14171A]">
                            {b.seriCode}{' '}
                            <span className="font-sans font-semibold text-[#0F3D3E]">
                              {b.modelName}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#5A6065]">
                            {b.motifName}
                            {b.sourceType === 'return_restock' ? ' • Retur Restock' : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap items-center gap-1">
                            {b.grade === 'grade_a' ? (
                              <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                Grade A
                              </span>
                            ) : (
                              <span className="rounded bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                                Grade B
                              </span>
                            )}
                            <span className="rounded border border-[#D4CFC2] bg-[#FAF9F6] px-1.5 py-0.5 text-[10px] font-bold text-[#4A5056]">
                              {b.sizeLabel || 'All Size'}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-[#14171A]">
                          {b.scannedInQty} / {b.initialQty} Pcs
                        </td>
                        <td className="px-3 py-2">
                          {pending > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                              <Clock className="h-3 w-3" />
                              Pending Scan-In ({pending})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Sudah Masuk Gudang
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Pemeriksaan Ulang Paket Retur / COD Gagal */}
      {pendingReturns.length > 0 ? (
        <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-3">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-[#0F3D3E]" />
            <h3 className="text-sm font-bold text-[#14171A]">
              QC Ulang Paket Retur / COD Gagal ({pendingReturns.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingReturns.map((ret) => (
              <div
                key={ret.id}
                className="rounded-lg border border-[#E3E0D7] bg-[#FAF9F6] p-3.5 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-mono font-bold text-[#14171A]">
                    {ret.refOrder} • {ret.channel}
                  </div>
                  <div className="mt-0.5 text-[#4A5056]">
                    {ret.seriCode} {ret.modelName} ({ret.motifName}) —{' '}
                    <strong>{ret.qty} Pcs</strong> • {ret.reason}
                  </div>
                </div>
                {canWrite ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onResolveCustomerReturn(ret.id, ret.qty, 0)}
                      className="rounded bg-[#0F3D3E] px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Layak (Grade A)
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveCustomerReturn(ret.id, 0, ret.qty)}
                      className="rounded border border-[#CFCBC0] bg-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                    >
                      Masuk Grade B
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
};
