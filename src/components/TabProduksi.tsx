import React, { useState } from 'react';
import { Scissors, UserPlus, Trash2, Users } from 'lucide-react';
import type {
  ProductionSpk,
  RoleId,
  SewingAssignment,
  Tailor,
  TailorType,
} from '../types/inventory';
import { formatNum } from '../utils/formatters';

export interface SubmitCuttingRealizationPayload {
  spkId: string;
  cutPcsActual: number;
  wasteMajunKg: number;
  fabricDefectNote: string;
  remnantLargeNote: string;
}

export interface AddSewingAssignmentPayload {
  spkId: string;
  tailorId: string;
  workVariant: string;
  assignedPcs: number;
  inProcessQcNote: string;
}

interface TabProduksiProps {
  role: RoleId;
  spks: ProductionSpk[];
  tailors: Tailor[];
  sewingAssignments: SewingAssignment[];
  onSubmitCutting: (payload: SubmitCuttingRealizationPayload) => void;
  onAddTailor: (name: string, type: TailorType, specialtyNote: string) => void;
  onRemoveTailor: (tailorId: string) => void;
  onAddSewingAssignment: (payload: AddSewingAssignmentPayload) => void;
}

export const TabProduksi: React.FC<TabProduksiProps> = ({
  role,
  spks,
  tailors,
  sewingAssignments,
  onSubmitCutting,
  onAddTailor,
  onRemoveTailor,
  onAddSewingAssignment,
}) => {
  const canWrite = role === 'admin_produksi' || role === 'owner';
  const activeTailors = tailors.filter((t) => t.isActive);

  // State Input Hasil Cutting Akurat
  const [selectedSpkId, setSelectedSpkId] = useState(spks[0]?.id || '');
  const [cutPcs, setCutPcs] = useState('63');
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
  const [workVariant, setWorkVariant] = useState('');
  const [assignedPcs, setAssignedPcs] = useState('30');
  const [inProcessNote, setInProcessNote] = useState('Sampling QC In-Process awal');

  const handleCuttingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pcs = parseInt(cutPcs, 10);
    const kg = parseFloat(wasteKg) || 0;
    if (!selectedSpkId || Number.isNaN(pcs) || pcs <= 0) return;

    onSubmitCutting({
      spkId: selectedSpkId,
      cutPcsActual: pcs,
      wasteMajunKg: Math.max(0, kg),
      fabricDefectNote: defectNote.trim() || 'Tidak ada cacat kain saat gelar',
      remnantLargeNote: remnantNote.trim() || '-',
    });
    setDefectNote('');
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
    if (!asgSpkId || !asgTailorId || !workVariant.trim() || Number.isNaN(pcs) || pcs <= 0) {
      return;
    }

    onAddSewingAssignment({
      spkId: asgSpkId,
      tailorId: asgTailorId,
      workVariant: workVariant.trim(),
      assignedPcs: pcs,
      inProcessQcNote: inProcessNote.trim(),
    });
    setWorkVariant('');
  };

  return (
    <div className="space-y-6">
      {/* Header Modul 2 */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F3D3E]">
          Modul 2 • Lantai Produksi WIP (Admin Produksi)
        </span>
        <h2 className="mt-0.5 text-lg font-bold text-[#16181A]">
          Realisasi Cutting Akurat (Alat Hitung) & Pembagian Garapan Penjahit
        </h2>
        <p className="mt-1 text-xs text-[#5A6065]">
          Potongan dihitung memakai alat hitung fisik sebelum diinput agar bebas selisih 1–2 pcs. Mendukung penjahit Internal maupun Eksternal/CMT secara dinamis.
        </p>
      </div>

      {canWrite ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Form 1: Input Hasil Cutting Akurat */}
          <form
            onSubmit={handleCuttingSubmit}
            className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#EAE7DF] pb-3">
              <Scissors className="h-4 w-4 text-[#0F3D3E]" />
              <h3 className="text-sm font-bold text-[#16181A]">
                1. Input Hasil Cutting & Temuan Meja Gelar
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Pilih Seri SPK (Hasil Scan Out Gudang Kain)
                </label>
                <select
                  value={selectedSpkId}
                  onChange={(e) => setSelectedSpkId(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
                >
                  {spks.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.seriCode} — {s.modelName} ({s.motifName} • {formatNum(s.totalYardsIssued)} Yd)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Hasil Potong Akurat (Pcs)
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

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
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

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Catatan Cacat Kain Pabrik Saat Digelar (Belang / Bolong / Misprint)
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
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Sisa Kain Besar (&gt; 1 Meter) Cadangan Permak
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
              className="w-full rounded-lg bg-[#0F3D3E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#145254] cursor-pointer"
            >
              Simpan Realisasi Cutting & Waste SPK
            </button>
          </form>

          {/* Form 2: Input Pembagian Garapan ke Penjahit */}
          <form
            onSubmit={handleAssignmentSubmit}
            className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#EAE7DF] pb-3">
              <Users className="h-4 w-4 text-[#0F3D3E]" />
              <h3 className="text-sm font-bold text-[#16181A]">
                2. Input Distribusi Pembagian Garapan Penjahit
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Seri SPK
                </label>
                <select
                  value={asgSpkId}
                  onChange={(e) => setAsgSpkId(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
                >
                  {spks.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.seriCode} — {s.modelName} (Potong: {s.cutPcsActual} Pcs)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Nama Penjahit (Internal / CMT)
                </label>
                <select
                  value={asgTailorId}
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
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Motif / Varian Garapan
                </label>
                <input
                  type="text"
                  value={workVariant}
                  onChange={(e) => setWorkVariant(e.target.value)}
                  placeholder="Contoh: Polkadot Krem"
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Jumlah Dibagikan (Pcs)
                </label>
                <input
                  type="number"
                  min={1}
                  value={assignedPcs}
                  onChange={(e) => setAssignedPcs(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono font-bold tabular-nums"
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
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
        <h3 className="text-sm font-bold text-[#16181A] mb-3">
          Daftar SPK & Rasio Hasil Cutting (Roll Kain ke Pcs Potongan)
        </h3>
        <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
              <tr>
                <th className="px-3.5 py-2.5">Seri & Model</th>
                <th className="px-3.5 py-2.5">Motif Bahan</th>
                <th className="px-3.5 py-2.5">Roll & Yard Keluar</th>
                <th className="px-3.5 py-2.5">Hasil Potong (Pcs)</th>
                <th className="px-3.5 py-2.5">Pemakaian / Pcs</th>
                <th className="px-3.5 py-2.5">Waste (Kg)</th>
                <th className="px-3.5 py-2.5">Catatan Gelar & Cadangan Permak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE7DF]">
              {spks.map((s) => {
                const ratio =
                  s.cutPcsActual > 0 ? s.totalYardsIssued / s.cutPcsActual : 0;
                return (
                  <tr key={s.id}>
                    <td className="px-3.5 py-3">
                      <div className="font-mono font-bold text-[#16181A]">{s.seriCode}</div>
                      <div className="font-semibold text-[#0F3D3E]">{s.modelName}</div>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="font-semibold">{s.motifName}</div>
                      <div className="text-[11px] text-[#5A6065]">{s.fabricType}</div>
                    </td>
                    <td className="px-3.5 py-3 font-semibold">
                      {s.rollsCount} Roll • {formatNum(s.totalYardsIssued)} Yd
                    </td>
                    <td className="px-3.5 py-3 font-extrabold text-[#16181A]">
                      {s.cutPcsActual > 0 ? `${s.cutPcsActual} Pcs` : 'Belum diinput'}
                    </td>
                    <td className="px-3.5 py-3 text-[#4A5056]">
                      {ratio > 0 ? `${formatNum(ratio, 2)} Yd/pcs` : '-'}
                    </td>
                    <td className="px-3.5 py-3 font-semibold">{formatNum(s.wasteMajunKg)} Kg</td>
                    <td className="px-3.5 py-3 text-[11px] text-[#4A5056] max-w-xs">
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
          <h3 className="text-sm font-bold text-[#16181A] mb-3">
            Monitoring Pembagian Garapan Penjahit ({sewingAssignments.length} Garapan)
          </h3>
          <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
                <tr>
                  <th className="px-3 py-2.5">Seri / Model</th>
                  <th className="px-3 py-2.5">Penjahit</th>
                  <th className="px-3 py-2.5">Varian & Pcs</th>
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
                      <div className="font-semibold text-[#16181A]">{a.tailorName}</div>
                      <span className="text-[10px] uppercase font-bold text-[#5A6065]">
                        {a.tailorType === 'internal' ? 'Internal' : 'CMT Borongan'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold">{a.workVariant}</div>
                      <div className="font-bold text-[#0F3D3E]">{a.assignedPcs} Pcs</div>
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
            <h3 className="text-sm font-bold text-[#16181A]">
              Master Daftar Penjahit ({activeTailors.length} Aktif)
            </h3>
          </div>

          {canWrite ? (
            <form onSubmit={handleCreateTailor} className="space-y-2.5 rounded-lg border border-[#E3E0D7] bg-[#FAF9F6] p-3">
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
                  <div className="font-bold text-[#16181A]">{t.name}</div>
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
    </div>
  );
};
