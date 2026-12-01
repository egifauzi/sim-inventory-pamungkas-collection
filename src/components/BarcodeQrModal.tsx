import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Printer, X, QrCode, CheckCircle2 } from 'lucide-react';
import type { ThermalLabelPreset, ThermalQrItem } from '../types/inventory';

export interface LabelModalPayload {
  batchTitle: string;
  defaultPreset: ThermalLabelPreset;
  items: ThermalQrItem[];
}

export interface BarcodeQrModalProps {
  payload: LabelModalPayload | null;
  onClose: () => void;
}

const PRESET_CONFIG: Record<
  ThermalLabelPreset,
  { label: string; sizeText: string; widthMm: number; heightMm: number; qrSizePx: number; note: string }
> = {
  '58mm_roll_50x40': {
    label: 'Thermal 58mm • Roll Kain',
    sizeText: '50×40 mm',
    widthMm: 50,
    heightMm: 40,
    qrSizePx: 84,
    note: 'Struk thermal 58mm + lakban bening • ECC Level H',
  },
  '58mm_fg_50x30': {
    label: 'Thermal 58mm • Barang Jadi',
    sizeText: '50×30 mm',
    widthMm: 50,
    heightMm: 30,
    qrSizePx: 68,
    note: 'Ringkas untuk kemasan plastik PP per pcs',
  },
  sticker_40x30: {
    label: 'Stiker Self-Adhesive',
    sizeText: '40×30 mm',
    widthMm: 40,
    heightMm: 30,
    qrSizePx: 62,
    note: 'Siap cetak untuk label stiker thermal tempel',
  },
};

function formatTagCategory(headerTag: string): string {
  const cleaned = headerTag.replace(/^PAMUNGKAS(?:\s+COLLECTION)?\s*[•·-]\s*/i, '').trim();
  return cleaned || headerTag;
}

export const BarcodeQrModal: React.FC<BarcodeQrModalProps> = ({ payload, onClose }) => {
  const [preset, setPreset] = useState<ThermalLabelPreset>(
    payload?.defaultPreset ?? '58mm_roll_50x40'
  );
  const [maxPrintCount, setMaxPrintCount] = useState<number>(12);

  useEffect(() => {
    if (payload?.defaultPreset) {
      setPreset(payload.defaultPreset);
    }
  }, [payload]);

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
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-[#D8D3C6] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="no-print sticky top-0 z-10 flex items-center justify-between border-b border-[#B5895A]/30 bg-[#14171A] px-5 py-3.5 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#B5895A]/45 bg-[#0F3D3E]">
              <QrCode className="h-4 w-4 text-[#D4AF7A]" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D4AF7A] truncate">
                Pamungkas Collection • Inventory Management System
              </div>
              <h3 className="text-sm sm:text-base font-bold text-[#FAF9F5] truncate">
                {payload.batchTitle}
              </h3>
              <p className="text-[11px] text-slate-400">
                ISO/IEC 18004 • Level H (30% Recovery)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal cetak label"
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Kontrol Preset Ukuran Thermal */}
        <div className="no-print border-b border-[#EAE6DC] bg-[#FAF9F5] px-5 py-3.5 space-y-3">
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
                      ? 'border-[#0F3D3E] bg-[#EEF5F4] text-[#0F3D3E] ring-1 ring-[#B5895A]/40'
                      : 'border-[#DCD7CA] bg-white text-[#4A5056] hover:border-[#B5895A]'
                  }`}
                >
                  <div className="font-bold">{cfg.label}</div>
                  <div className="mt-0.5 text-[11px] text-[#5A6065] font-mono">{cfg.sizeText}</div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#5A6065]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#0F3D3E]" />
              {activePreset.note}
            </span>

            {payload.items.length > 1 ? (
              <div className="flex items-center gap-2">
                <label className="font-semibold text-[#14171A]">Cetak:</label>
                <select
                  value={maxPrintCount}
                  onChange={(e) => setMaxPrintCount(Number(e.target.value))}
                  className="rounded-md border border-[#D4CFC2] bg-white px-2.5 py-1 text-xs font-semibold text-[#14171A] focus:border-[#0F3D3E] focus:outline-none"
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
                  <div className="border-b border-black pb-0.5">
                    <div className="text-[7px] font-extrabold uppercase tracking-[0.14em] truncate">
                      PAMUNGKAS COLLECTION
                    </div>
                    <div className="text-[7.5px] font-bold uppercase tracking-wider truncate">
                      {formatTagCategory(item.headerTag)}
                    </div>
                  </div>
                  <div className="mt-1 text-[10px] font-bold truncate">{item.title}</div>
                  <div className="text-[9px] font-medium truncate">{item.subtitle}</div>
                  <div className="mt-1 font-mono text-[9px] font-bold break-all">
                    {item.qrCode}
                  </div>
                  <div className="mt-0.5 text-[8px] text-neutral-700 truncate">{item.metaLine1}</div>
                  <div className="text-[8px] font-semibold truncate">{item.metaLine2}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Tombol Cetak */}
        <div className="no-print flex items-center justify-between border-t border-[#E5E1D7] bg-white px-5 py-3.5">
          <span className="text-xs text-[#5A6065] tabular-nums">
            <strong>{displayedItems.length}</strong> / <strong>{payload.items.length}</strong> label siap cetak
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D4CFC2] bg-white px-4 py-2 text-xs font-semibold text-[#14171A] transition hover:bg-[#FAF9F5] cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleThermalPrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D3E] px-4 py-2 text-xs font-semibold text-[#FAF9F5] transition hover:bg-[#145254] cursor-pointer"
            >
              <Printer className="h-4 w-4 text-[#D4AF7A]" />
              <span>Cetak Thermal</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
