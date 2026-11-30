import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Printer, X, QrCode, CheckCircle2 } from 'lucide-react';
import type { ThermalLabelPreset, ThermalQrItem } from '../types/inventory';

export interface LabelModalPayload {
  batchTitle: string;
  defaultPreset: ThermalLabelPreset;
  items: ThermalQrItem[];
}

interface BarcodeQrModalProps {
  payload: LabelModalPayload | null;
  onClose: () => void;
}

const PRESET_CONFIG: Record<
  ThermalLabelPreset,
  { label: string; widthMm: number; heightMm: number; qrSizePx: number; note: string }
> = {
  '58mm_roll_50x40': {
    label: 'Thermal 58mm — Roll Kain (50×40 mm)',
    widthMm: 50,
    heightMm: 40,
    qrSizePx: 84,
    note: 'Kertas struk thermal 58mm + lakban bening (ECC Level H tahan pantulan cahaya)',
  },
  '58mm_fg_50x30': {
    label: 'Thermal 58mm — Barang Jadi (50×30 mm)',
    widthMm: 50,
    heightMm: 30,
    qrSizePx: 68,
    note: 'Ukuran ringkas untuk kemasan plastik PP pakaian jadi per pcs',
  },
  sticker_40x30: {
    label: 'Stiker Thermal — Self-Adhesive (40×30 mm)',
    widthMm: 40,
    heightMm: 30,
    qrSizePx: 62,
    note: 'Preset siap pakai bila upgrade ke stiker label thermal tempel langsung',
  },
};

export const BarcodeQrModal: React.FC<BarcodeQrModalProps> = ({ payload, onClose }) => {
  const [preset, setPreset] = useState<ThermalLabelPreset>(
    payload?.defaultPreset ?? '58mm_roll_50x40'
  );
  const [maxPrintCount, setMaxPrintCount] = useState<number>(12);

  if (!payload || payload.items.length === 0) return null;

  const activePreset = PRESET_CONFIG[preset];
  const displayedItems = payload.items.slice(0, maxPrintCount);

  const handleThermalPrint = () => {
    document.body.classList.add('print-thermal-mode');
    const cleanup = () => {
      document.body.classList.remove('print-thermal-mode');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-[#D8D4C8] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="no-print sticky top-0 z-10 flex items-center justify-between border-b border-[#E5E2D9] bg-[#14171A] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <QrCode className="h-5 w-5 text-[#8FD3CE]" />
            <div>
              <h3 className="text-sm sm:text-base font-bold">{payload.batchTitle}</h3>
              <p className="text-[11px] text-slate-400">
                QR Code Standar ISO/IEC 18004 • Error Correction Tinggi (Level H — 30% Recovery)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Kontrol Preset Ukuran Thermal */}
        <div className="no-print border-b border-[#EAE7DF] bg-[#FAF9F6] px-5 py-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(Object.keys(PRESET_CONFIG) as ThermalLabelPreset[]).map((key) => {
              const cfg = PRESET_CONFIG[key];
              const isSelected = preset === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPreset(key)}
                  className={`rounded-lg border px-3 py-2 text-left text-xs transition cursor-pointer ${
                    isSelected
                      ? 'border-[#0F3D3E] bg-[#EEF5F4] font-bold text-[#0F3D3E]'
                      : 'border-[#DCD8CC] bg-white text-[#4A5056] hover:border-[#ABA698]'
                  }`}
                >
                  <div>{cfg.label}</div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#5A6065]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
              {activePreset.note}
            </span>

            {payload.items.length > 1 ? (
              <div className="flex items-center gap-2">
                <label className="font-semibold text-[#16181A]">Jumlah label dicetak:</label>
                <select
                  value={maxPrintCount}
                  onChange={(e) => setMaxPrintCount(Number(e.target.value))}
                  className="rounded border border-[#CFCBC0] bg-white px-2 py-1 text-xs font-semibold"
                >
                  <option value={1}>1 Label (Sampel)</option>
                  <option value={12}>Maks 12 Label</option>
                  <option value={30}>Maks 30 Label</option>
                  <option value={payload.items.length}>
                    Semua ({payload.items.length} Label)
                  </option>
                </select>
              </div>
            ) : null}
          </div>
        </div>

        {/* Area Pratinjau & Target Cetak Thermal (#thermal-print-area) */}
        <div className="p-6 bg-[#F6F5F1]">
          <div
            id="thermal-print-area"
            className="mx-auto grid grid-cols-1 sm:grid-cols-2 gap-3 justify-items-center"
          >
            {displayedItems.map((item) => (
              <div
                key={item.qrCode}
                style={{
                  width: `${activePreset.widthMm}mm`,
                  minHeight: `${activePreset.heightMm}mm`,
                }}
                className="rounded border border-black bg-white p-2.5 text-black flex items-center gap-2.5 shadow-2xs"
              >
                <div className="shrink-0 bg-white p-0.5">
                  <QRCodeSVG
                    value={item.qrCode}
                    size={activePreset.qrSizePx}
                    level="H"
                    includeMargin={false}
                  />
                </div>
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="text-[8px] font-extrabold uppercase tracking-wider border-b border-black pb-0.5">
                    {item.headerTag}
                  </div>
                  <div className="mt-1 text-[10px] font-bold truncate">{item.title}</div>
                  <div className="text-[9px] font-medium truncate">{item.subtitle}</div>
                  <div className="mt-1 font-mono text-[9px] font-bold break-all">
                    {item.qrCode}
                  </div>
                  <div className="mt-0.5 text-[8px] text-neutral-700">{item.metaLine1}</div>
                  <div className="text-[8px] font-semibold">{item.metaLine2}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Tombol Cetak */}
        <div className="no-print flex items-center justify-between border-t border-[#E5E2D9] bg-white px-5 py-3.5">
          <span className="text-xs text-[#5A6065]">
            Menampilkan <strong>{displayedItems.length}</strong> dari{' '}
            <strong>{payload.items.length}</strong> label QR siap cetak.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D4D0C5] bg-white px-4 py-2 text-xs font-semibold text-[#16181A] hover:bg-[#F6F5F1] cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleThermalPrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D3E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#145254] cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak ke Printer Thermal</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
