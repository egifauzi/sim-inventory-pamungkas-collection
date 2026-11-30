import React, { useState } from 'react';
import { CheckCircle2, RefreshCw, Flame, ArrowRight, RotateCcw } from 'lucide-react';
import type {
  CustomerReturnItem,
  ProductionSpk,
  RoleId,
  SewingAssignment,
  SteamEntry,
} from '../types/inventory';
import { formatDateTime } from '../utils/formatters';

export interface SubmitFinalQcPayload {
  assignmentId: string;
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
  qtyPcs: number;
}

interface TabQCProps {
  role: RoleId;
  spks: ProductionSpk[];
  sewingAssignments: SewingAssignment[];
  steamEntries: SteamEntry[];
  customerReturns: CustomerReturnItem[];
  onSubmitFinalQc: (payload: SubmitFinalQcPayload) => void;
  onResolveRework: (payload: ResolveReworkPayload) => void;
  onSubmitSteamEntry: (payload: SubmitSteamPayload) => void;
  onHandoverSteamToWarehouse: (steamId: string) => void;
  onResolveCustomerReturn: (returnId: string, passedGradeA: number, toGradeB: number) => void;
}

export const TabQC: React.FC<TabQCProps> = ({
  role,
  spks,
  sewingAssignments,
  steamEntries,
  customerReturns,
  onSubmitFinalQc,
  onResolveRework,
  onSubmitSteamEntry,
  onHandoverSteamToWarehouse,
  onResolveCustomerReturn,
}) => {
  const canWrite = role === 'admin_produksi' || role === 'owner';

  // State Input Final QC
  const [selectedAsgId, setSelectedAsgId] = useState(sewingAssignments[0]?.id || '');
  const [passedQty, setPassedQty] = useState('30');
  const [reworkQty, setReworkQty] = useState('2');
  const [gradeBQty, setGradeBQty] = useState('0');

  // State Input Tempat Uap / Steam
  const [steamSpkId, setSteamSpkId] = useState(spks[0]?.id || '');
  const [steamSeri, setSteamSeri] = useState(spks[0]?.seriCode || 'SR-61');
  const [steamModel, setSteamModel] = useState(spks[0]?.modelName || 'Lala');
  const [steamMotif, setSteamMotif] = useState(spks[0]?.motifName || 'Polkadot Hitam');
  const [steamQty, setSteamQty] = useState('31');

  const activeReworks = sewingAssignments.filter((a) => a.reworkPcs > 0);
  const pendingReturns = customerReturns.filter((r) => r.status === 'menunggu_qc');

  const handleSelectSpkForSteam = (spkId: string) => {
    setSteamSpkId(spkId);
    const found = spks.find((s) => s.id === spkId);
    if (found) {
      setSteamSeri(found.seriCode);
      setSteamModel(found.modelName);
      setSteamMotif(found.motifName);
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
      qtyPcs: q,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header SOP QC & Tempat Uap */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F3D3E]">
          Modul 3 • Quality Control Double-Check & Tempat Uap (Steam)
        </span>
        <h2 className="mt-0.5 text-lg font-bold text-[#16181A]">
          Pemeriksaan Final QC, Tracking Rework/Permak, Grade B & Input Tempat Uap
        </h2>
        <p className="mt-1 text-xs text-[#5A6065]">
          Tanpa barang dibuang (Afkir dihapus) & tanpa birokrasi approval. Barang cacat otomatis dikembalikan ke penjahit asal untuk permak; bila kain cadangan habis baru dialihkan ke stok Obral Grade B. Barang lolos diinput per Seri, Model, dan Motif ke Tempat Uap.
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
              <h3 className="text-sm font-bold text-[#16181A]">
                1. Input Hasil Pemeriksaan Final QC
              </h3>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#16181A] mb-1">
                Pilih Garapan Penjahit
              </label>
              <select
                value={selectedAsgId}
                onChange={(e) => setSelectedAsgId(e.target.value)}
                className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
              >
                {sewingAssignments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.seriCode} ({a.modelName}) — {a.tailorName} • Target {a.assignedPcs} Pcs
                  </option>
                ))}
              </select>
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
              Simpan Hasil Final QC (Langsung Masuk Sistem)
            </button>
          </form>

          {/* Form 2: Input ke Tempat Uap (Steam) */}
          <form
            onSubmit={handleSteamSubmit}
            className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#EAE7DF] pb-3">
              <Flame className="h-4 w-4 text-[#0F3D3E]" />
              <h3 className="text-sm font-bold text-[#16181A]">
                2. Input Barang Lolos QC ke Tempat Uap (Steam)
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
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
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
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
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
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
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Motif (Dipisah Tidak Dicampur)
                </label>
                <input
                  type="text"
                  value={steamMotif}
                  onChange={(e) => setSteamMotif(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-white px-3 py-2 text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Jumlah Masuk Uap (Pcs)
                </label>
                <input
                  type="number"
                  min={1}
                  value={steamQty}
                  onChange={(e) => setSteamQty(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-white px-3 py-2 text-xs font-mono font-bold tabular-nums"
                  required
                />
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
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-amber-700" />
            <h3 className="text-sm font-bold text-[#16181A]">
              Antrean Barang Sedang Permak / Rework di Penjahit ({activeReworks.length} Batch)
            </h3>
          </div>
          <span className="text-xs text-[#5A6065]">
            Menjamin selisih jumlah antara Cutting dan Uap terlacak 100%
          </span>
        </div>

        {activeReworks.length === 0 ? (
          <p className="text-xs text-[#5A6065] py-2">
             seluruh garapan saat ini bersih dari antrean permak.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeReworks.map((rw) => (
              <div
                key={rw.id}
                className="rounded-lg border border-amber-300 bg-amber-50/50 p-4 flex flex-col justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#16181A]">
                      {rw.seriCode} — {rw.modelName}
                    </span>
                    <span className="rounded bg-amber-800 px-2 py-0.5 text-[10px] font-bold text-white">
                      {rw.reworkPcs} Pcs Sedang Permak
                    </span>
                  </div>
                  <div className="mt-1 font-semibold text-[#16181A]">
                    Penjahit Asal: {rw.tailorName} ({rw.workVariant})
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
                      Selesai Permak → Lolos Semua ({rw.reworkPcs} Pcs)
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
                      className="rounded border border-[#B9B4A6] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#16181A] cursor-pointer"
                    >
                      Kain Cadangan Habis → Masuk Grade B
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
        <h3 className="text-sm font-bold text-[#16181A]">
          Daftar Antrean Tempat Uap (Steam) & Serah Terima ke Gudang Barang Jadi
        </h3>
        <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
              <tr>
                <th className="px-3.5 py-2.5">Seri (SR)</th>
                <th className="px-3.5 py-2.5">Model</th>
                <th className="px-3.5 py-2.5">Motif</th>
                <th className="px-3.5 py-2.5">Jumlah Pcs</th>
                <th className="px-3.5 py-2.5">Waktu Masuk Uap</th>
                <th className="px-3.5 py-2.5">Status Packing & Gudang Jadi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE7DF]">
              {steamEntries.map((st) => (
                <tr key={st.id}>
                  <td className="px-3.5 py-2.5 font-mono font-bold text-[#16181A]">
                    {st.seriCode}
                  </td>
                  <td className="px-3.5 py-2.5 font-semibold text-[#0F3D3E]">{st.modelName}</td>
                  <td className="px-3.5 py-2.5">{st.motifName}</td>
                  <td className="px-3.5 py-2.5 font-extrabold">{st.qtyPcs} Pcs</td>
                  <td className="px-3.5 py-2.5 text-[#5A6065]">
                    {formatDateTime(st.enteredAt)}
                  </td>
                  <td className="px-3.5 py-2.5">
                    {st.packedAndHandedOver ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        Sudah Diserahkan ke Gudang Jadi
                      </span>
                    ) : canWrite ? (
                      <button
                        type="button"
                        onClick={() => onHandoverSteamToWarehouse(st.id)}
                        className="inline-flex items-center gap-1 rounded bg-[#0F3D3E] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#145254] cursor-pointer"
                      >
                        <span>Selesai Packing → Kirim ke Gudang Jadi</span>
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

      {/* Pemeriksaan Ulang Paket Retur / COD Gagal */}
      {pendingReturns.length > 0 ? (
        <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-3">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-[#0F3D3E]" />
            <h3 className="text-sm font-bold text-[#16181A]">
              Pemeriksaan QC Ulang Paket Retur / COD Gagal ({pendingReturns.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingReturns.map((ret) => (
              <div
                key={ret.id}
                className="rounded-lg border border-[#E3E0D7] bg-[#FAF9F6] p-3.5 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-mono font-bold text-[#16181A]">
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
                      Layak Jual (Grade A)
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
