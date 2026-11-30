import React, { useMemo, useState } from 'react';
import { Wrench, Plus, ArrowDownUp, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type {
  InventoryCategory,
  InventoryItem,
  InventoryTransaction,
  ProductionSpk,
  RoleId,
} from '../types/inventory';
import { ROLE_CONFIG, formatDateTime, formatNum, formatRp } from '../utils/formatters';

export interface ManualInventoryTxPayload {
  itemId: string;
  txType: 'in' | 'out' | 'opname';
  qty: number;
  unitPriceRp?: number;
  referenceSpkSeri?: string;
  note: string;
}

export interface AddCustomInventoryItemPayload {
  category: InventoryCategory;
  name: string;
  specification: string;
  unit: string;
  initialStock: number;
  minStockAlert: number;
  buyPriceRp: number;
}

interface TabInventoryAksesorisProps {
  role: RoleId;
  items: InventoryItem[];
  transactions: InventoryTransaction[];
  spks: ProductionSpk[];
  onRecordTransaction: (payload: ManualInventoryTxPayload) => void;
  onAddCustomItem: (payload: AddCustomInventoryItemPayload) => void;
}

export const TabInventoryAksesoris: React.FC<TabInventoryAksesorisProps> = ({
  role,
  items,
  transactions,
  spks,
  onRecordTransaction,
  onAddCustomItem,
}) => {
  const canWrite = role === 'admin_inventory' || role === 'owner';
  const canViewFinancials = ROLE_CONFIG[role].canViewFinancials;

  const [filterCat, setFilterCat] = useState<'all' | 'aksesoris' | 'sparepart' | 'low'>('all');

  // State Form Transaksi Masuk / Keluar / Opname Manual
  const [txItemId, setTxItemId] = useState(items[0]?.id || '');
  const [txType, setTxType] = useState<'in' | 'out' | 'opname'>('out');
  const [txQty, setTxQty] = useState('100');
  const [txBuyPrice, setTxBuyPrice] = useState('180');
  const [txSpkSeri, setTxSpkSeri] = useState('');
  const [txNote, setTxNote] = useState('');

  // State Tambah Item Custom
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCat, setNewCat] = useState<InventoryCategory>('aksesoris');
  const [newName, setNewName] = useState('');
  const [newSpec, setNewSpec] = useState('');
  const [newUnit, setNewUnit] = useState('Pcs');
  const [newInitStock, setNewInitStock] = useState('0');
  const [newMinAlert, setNewMinAlert] = useState('20');
  const [newPrice, setNewPrice] = useState('500');

  const activeItems = useMemo(() => items.filter((i) => i.isActive), [items]);

  const lowStockCount = useMemo(
    () => activeItems.filter((i) => i.currentStock <= i.minStockAlert).length,
    [activeItems]
  );

  const filteredItems = useMemo(() => {
    return activeItems.filter((item) => {
      if (filterCat === 'aksesoris') return item.category === 'aksesoris';
      if (filterCat === 'sparepart') return item.category === 'sparepart';
      if (filterCat === 'low') return item.currentStock <= item.minStockAlert;
      return true;
    });
  }, [activeItems, filterCat]);

  const handleSelectItemForTx = (id: string) => {
    setTxItemId(id);
    const found = activeItems.find((i) => i.id === id);
    if (found) {
      setTxBuyPrice(String(found.lastBuyPriceRp));
    }
  };

  const handleTxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = parseFloat(txQty);
    if (!txItemId || Number.isNaN(q) || q < 0) return;
    if (txType !== 'opname' && q <= 0) return;

    onRecordTransaction({
      itemId: txItemId,
      txType,
      qty: q,
      unitPriceRp: txType === 'in' ? Math.max(0, parseFloat(txBuyPrice) || 0) : undefined,
      referenceSpkSeri: txType === 'out' && txSpkSeri ? txSpkSeri : undefined,
      note:
        txNote.trim() ||
        (txType === 'in'
          ? 'Pembelian stok masuk'
          : txType === 'out'
            ? 'Pengeluaran ke produksi'
            : 'Penyesuaian Stock Opname fisik'),
    });
    setTxNote('');
  };

  const handleAddItemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddCustomItem({
      category: newCat,
      name: newName.trim(),
      specification: newSpec.trim() || 'Item Custom',
      unit: newUnit.trim() || 'Pcs',
      initialStock: Math.max(0, parseFloat(newInitStock) || 0),
      minStockAlert: Math.max(0, parseFloat(newMinAlert) || 0),
      buyPriceRp: Math.max(0, parseFloat(newPrice) || 0),
    });
    setNewName('');
    setNewSpec('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Dashboard Inventory Aksesoris & Sparepart */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F3D3E]">
            Workspace Khusus • Admin Inventory (Tanpa Barcode — Input Manual)
          </span>
          <h2 className="mt-0.5 text-lg font-bold text-[#16181A]">
            Inventory Aksesoris Produksi (Fast-Moving) & Sparepart Mesin (Slow-Moving)
          </h2>
          <p className="mt-1 text-xs text-[#5A6065]">
            Mencakup 9 aksesoris utama (benang jahit, benang obras, kancing pcs, resleting, plastik, hangtag, label, size label, karet) & sparepart mesin (minyak/grease, jarum). ATK kantor dipisahkan ke petty cash Finance.
          </p>
        </div>

        {canWrite ? (
          <button
            type="button"
            onClick={() => setShowAddForm((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D3E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#145254] shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{showAddForm ? 'Tutup Form Item Baru' : 'Tambah Item Custom'}</span>
          </button>
        ) : null}
      </div>

      {/* Form Tambah Item Custom (Special Order / Komponen Baru) */}
      {canWrite && showAddForm ? (
        <form
          onSubmit={handleAddItemSubmit}
          className="rounded-xl border border-[#0F3D3E] bg-white p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-[#16181A]">
            Registrasi Komponen Aksesoris / Sparepart Baru (Custom)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#16181A] mb-1">Kategori</label>
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as InventoryCategory)}
                className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
              >
                <option value="aksesoris">Aksesoris (Fast-Moving)</option>
                <option value="sparepart">Sparepart Mesin (Slow-Moving)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#16181A] mb-1">
                Nama Barang
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Mis: Renda Bordir / Sekoci"
                className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#16181A] mb-1">
                Spesifikasi / Ukuran
              </label>
              <input
                type="text"
                value={newSpec}
                onChange={(e) => setNewSpec(e.target.value)}
                placeholder="Ukuran / tipe..."
                className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#16181A] mb-1">
                Satuan Hitung
              </label>
              <input
                type="text"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                placeholder="Pcs / Roll / Cones / Bungkus"
                className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#16181A] mb-1">Stok Awal</label>
              <input
                type="number"
                min={0}
                value={newInitStock}
                onChange={(e) => setNewInitStock(e.target.value)}
                className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#16181A] mb-1">
                Batas Alert Minimum
              </label>
              <input
                type="number"
                min={0}
                value={newMinAlert}
                onChange={(e) => setNewMinAlert(e.target.value)}
                className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#16181A] mb-1">
                Harga Beli Satuan (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full rounded-lg bg-[#0F3D3E] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Simpan Item Baru
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* Form Input Masuk / Form Pengeluaran Manual / Stock Opname */}
      {canWrite ? (
        <form
          onSubmit={handleTxSubmit}
          className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-[#EAE7DF] pb-3">
            <ArrowDownUp className="h-4 w-4 text-[#0F3D3E]" />
            <h3 className="text-sm font-bold text-[#16181A]">
              Form Mutasi Manual (Stok Masuk Nota Beli / Form Pengeluaran Produksi / Opname)
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-[#16181A] mb-1">
                Pilih Item Aksesoris / Sparepart
              </label>
              <select
                value={txItemId}
                onChange={(e) => handleSelectItemForTx(e.target.value)}
                className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
              >
                {activeItems.map((it) => (
                  <option key={it.id} value={it.id}>
                    [{it.category === 'aksesoris' ? 'Aksesoris' : 'Sparepart'}] {it.name} — Stok:{' '}
                    {formatNum(it.currentStock)} {it.unit}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#16181A] mb-1">
                Jenis Transaksi
              </label>
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value as 'in' | 'out' | 'opname')}
                className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
              >
                <option value="out">Pengeluaran Produksi (-)</option>
                <option value="in">Stok Masuk Pembelian (+)</option>
                <option value="opname">Stock Opname Fisik (=)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#16181A] mb-1">
                {txType === 'opname' ? 'Stok Fisik Aktual' : 'Jumlah Qty'}
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={txQty}
                onChange={(e) => setTxQty(e.target.value)}
                className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono font-bold tabular-nums"
                required
              />
            </div>

            {txType === 'in' ? (
              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Harga Beli / Satuan (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={txBuyPrice}
                  onChange={(e) => setTxBuyPrice(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono font-bold tabular-nums"
                  required
                />
              </div>
            ) : txType === 'out' ? (
              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Alokasi Seri SPK (Opsional)
                </label>
                <select
                  value={txSpkSeri}
                  onChange={(e) => setTxSpkSeri(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold"
                >
                  <option value="">Umum / Lantai Jahit</option>
                  {spks.map((s) => (
                    <option key={s.id} value={s.seriCode}>
                      {s.seriCode} — {s.modelName}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="hidden lg:block" />
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
              placeholder="Catatan nomor nota beli / permintaan bagian jahit..."
              className="flex-1 rounded-lg border border-[#CFCBC0] bg-[#FAF9F6] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#0F3D3E] px-5 py-2 text-xs font-semibold text-white hover:bg-[#145254] cursor-pointer"
            >
              Simpan Transaksi Inventory
            </button>
          </div>
        </form>
      ) : null}

      {/* Filter & Tabel Persediaan Aksesoris & Sparepart */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Semua (${activeItems.length})` },
                {
                  id: 'aksesoris',
                  label: `Aksesoris (${activeItems.filter((i) => i.category === 'aksesoris').length})`,
                },
                {
                  id: 'sparepart',
                  label: `Sparepart Mesin (${activeItems.filter((i) => i.category === 'sparepart').length})`,
                },
                { id: 'low', label: `Stok Menipis (${lowStockCount})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterCat(f.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  filterCat === f.id
                    ? 'bg-[#14171A] text-white'
                    : 'border border-[#DCD8CC] bg-[#FAF9F6] text-[#4A5056]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {role === 'koordinator_produksi' ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D3E]">
              <Wrench className="h-3.5 w-3.5" />
              Mode Supervisi Koordinator: Pantau item menipis untuk pengajuan PO supplier
            </span>
          ) : null}
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
              <tr>
                <th className="px-3.5 py-2.5">Nama Item & Spesifikasi</th>
                <th className="px-3.5 py-2.5">Kategori</th>
                <th className="px-3.5 py-2.5">Stok Saat Ini</th>
                <th className="px-3.5 py-2.5">Batas Minimum</th>
                <th className="px-3.5 py-2.5">Status</th>
                {canViewFinancials ? (
                  <>
                    <th className="px-3.5 py-2.5">Harga Beli / Unit</th>
                    <th className="px-3.5 py-2.5">Valuasi Aset (Rp)</th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE7DF]">
              {filteredItems.map((item) => {
                const isLow = item.currentStock <= item.minStockAlert;
                return (
                  <tr key={item.id} className={isLow ? 'bg-amber-50/40' : ''}>
                    <td className="px-3.5 py-2.5">
                      <div className="font-bold text-[#16181A]">{item.name}</div>
                      <div className="text-[11px] text-[#5A6065]">{item.specification}</div>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span className="rounded border border-[#D4D0C5] bg-[#FAF9F6] px-2 py-0.5 text-[10px] font-bold uppercase text-[#4A5056]">
                        {item.category}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 font-extrabold text-[#16181A]">
                      {formatNum(item.currentStock)} {item.unit}
                    </td>
                    <td className="px-3.5 py-2.5 text-[#5A6065]">
                      {formatNum(item.minStockAlert)} {item.unit}
                    </td>
                    <td className="px-3.5 py-2.5">
                      {isLow ? (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                          <AlertTriangle className="h-3 w-3" />
                          Perlu Restock Supplier
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          Aman
                        </span>
                      )}
                    </td>
                    {canViewFinancials ? (
                      <>
                        <td className="px-3.5 py-2.5 font-mono">
                          {formatRp(item.lastBuyPriceRp)}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono font-bold text-emerald-900">
                          {formatRp(item.currentStock * item.lastBuyPriceRp)}
                        </td>
                      </>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Riwayat Transaksi Masuk / Keluar Manual */}
      <div className="rounded-xl border border-[#DEDAD0] bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#16181A]">
          Riwayat Mutasi Masuk & Pengeluaran Aksesoris / Sparepart
        </h3>
        <div className="overflow-x-auto rounded-lg border border-[#E3E0D7]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#F6F5F1] text-[11px] uppercase text-[#5A6065]">
              <tr>
                <th className="px-3.5 py-2.5">Waktu</th>
                <th className="px-3.5 py-2.5">Item</th>
                <th className="px-3.5 py-2.5">Tipe & Qty</th>
                <th className="px-3.5 py-2.5">Saldo Akhir</th>
                <th className="px-3.5 py-2.5">SPK / Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE7DF]">
              {transactions.slice(0, 15).map((tx) => (
                <tr key={tx.id}>
                  <td className="px-3.5 py-2 text-[11px] text-[#5A6065]">
                    {formatDateTime(tx.createdAt)}
                  </td>
                  <td className="px-3.5 py-2 font-semibold text-[#16181A]">{tx.itemName}</td>
                  <td className="px-3.5 py-2 font-bold">
                    {tx.txType === 'in' ? (
                      <span className="text-emerald-800">
                        +{formatNum(tx.qty)} {tx.unit}
                      </span>
                    ) : tx.txType === 'out' ? (
                      <span className="text-amber-800">
                        -{formatNum(tx.qty)} {tx.unit}
                      </span>
                    ) : (
                      <span className="text-[#0F3D3E]">
                        Opname = {formatNum(tx.qty)} {tx.unit}
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-2 font-mono">
                    {formatNum(tx.stockAfter)} {tx.unit}
                  </td>
                  <td className="px-3.5 py-2 text-[#4A5056]">
                    {tx.referenceSpkSeri ? (
                      <span className="mr-1.5 rounded bg-[#EEF5F4] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0F3D3E]">
                        {tx.referenceSpkSeri}
                      </span>
                    ) : null}
                    {tx.note}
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
