import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Keyboard,
  X,
  AlertOctagon,
  CheckCircle2,
  QrCode,
} from 'lucide-react';
import type { OutboundChannel } from '../types/inventory';

export type ScanOperationMode = 'KAIN_IN' | 'KAIN_OUT' | 'FG_IN' | 'FG_OUT';

export interface ScanAttemptResult {
  ok: boolean;
  isDuplicate?: boolean;
  code: string;
  title: string;
  detail: string;
}

export interface QrScannerModalProps {
  isOpen: boolean;
  initialMode?: ScanOperationMode;
  quickSuggestions: { mode: ScanOperationMode; code: string; label: string }[];
  onClose: () => void;
  onExecuteScan: (
    mode: ScanOperationMode,
    qrCode: string,
    extra: {
      seriCode?: string;
      modelName?: string;
      outboundChannel?: OutboundChannel;
      outboundDestination?: string;
    }
  ) => ScanAttemptResult;
}

const MODE_LABELS: Record<ScanOperationMode, { title: string; subtitle: string }> = {
  KAIN_IN: {
    title: '1. Scan In Kain',
    subtitle: 'Roll baru ke rak gudang bahan baku',
  },
  KAIN_OUT: {
    title: '2. Scan Out ke Cutting',
    subtitle: '1 roll penuh ke meja potong (SR)',
  },
  FG_IN: {
    title: '3. Scan In Barang Jadi',
    subtitle: 'Terima packing ke gudang barang jadi',
  },
  FG_OUT: {
    title: '4. Scan Out Kirim',
    subtitle: 'Potong stok ke saluran penjualan',
  },
};

function playFeedbackTone(type: 'success' | 'error') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'success') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.11);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.28);
    }
  } catch {
    // Abaikan jika browser memblokir autoplay audio
  }
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  isOpen,
  initialMode = 'KAIN_IN',
  quickSuggestions,
  onClose,
  onExecuteScan,
}) => {
  const [mode, setMode] = useState<ScanOperationMode>(initialMode);
  const [useCamera, setUseCamera] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [seriCode, setSeriCode] = useState('SR-62');
  const [modelName, setModelName] = useState('Melissa');
  const [outboundChannel, setOutboundChannel] = useState<OutboundChannel>('Cabang Toko (Sambung)');
  const [outboundDestination, setOutboundDestination] = useState('Toko Sambung');
  const [lastResult, setLastResult] = useState<ScanAttemptResult | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const scannerInstanceRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setLastResult(null);
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (isOpen && !useCamera) {
      window.setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [isOpen, useCamera, mode]);

  // Dynamic import html5-qrcode HANYA saat mode kamera diaktifkan (Bundle Optimization)
  useEffect(() => {
    if (!isOpen || !useCamera) {
      if (scannerInstanceRef.current) {
        const inst = scannerInstanceRef.current;
        scannerInstanceRef.current = null;
        inst.stop().catch(() => undefined).finally(() => inst.clear());
      }
      return;
    }

    let cancelled = false;
    setCameraError(null);

    (async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (cancelled) return;
        const qr = new Html5Qrcode('pamungkas-qr-reader');
        scannerInstanceRef.current = qr;

        await qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            triggerScan(decodedText);
          },
          () => {
            // Frame kosong diabaikan
          }
        );
      } catch {
        if (!cancelled) {
          setCameraError(
            'Kamera tidak tersedia. Gunakan scanner USB/Bluetooth atau input kode.'
          );
          setUseCamera(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (scannerInstanceRef.current) {
        const inst = scannerInstanceRef.current;
        scannerInstanceRef.current = null;
        inst.stop().catch(() => undefined).finally(() => inst.clear());
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, useCamera, mode]);

  if (!isOpen) return null;

  const triggerScan = (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) return;

    const res = onExecuteScan(mode, clean, {
      seriCode: seriCode.trim().toUpperCase(),
      modelName: modelName.trim(),
      outboundChannel,
      outboundDestination: outboundDestination.trim(),
    });

    setLastResult(res);
    playFeedbackTone(res.ok ? 'success' : 'error');
    if (res.ok) {
      setManualCode('');
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerScan(manualCode);
  };

  const filteredSuggestions = quickSuggestions.filter((s) => s.mode === mode).slice(0, 6);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#D8D3C6] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#B5895A]/30 bg-[#14171A] px-5 py-3.5 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#B5895A]/45 bg-[#0F3D3E]">
              <QrCode className="h-4 w-4 text-[#D4AF7A]" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D4AF7A] truncate">
                Pamungkas Collection • Inventory Management System
              </div>
              <h3 className="text-sm sm:text-base font-bold text-[#FAF9F5] truncate">
                Terminal Scan QR Gudang
              </h3>
              <p className="text-[11px] text-slate-400">
                USB/Bluetooth Scanner (0ms) • Kamera • Anti-Double Scan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup terminal scan QR"
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Pilihan 4 Titik Scan Admin Gudang */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(Object.keys(MODE_LABELS) as ScanOperationMode[]).map((mKey) => {
              const info = MODE_LABELS[mKey];
              const active = mode === mKey;
              return (
                <button
                  key={mKey}
                  type="button"
                  onClick={() => {
                    setMode(mKey);
                    setLastResult(null);
                  }}
                  className={`rounded-lg border p-2.5 text-left transition cursor-pointer ${
                    active
                      ? 'border-[#0F3D3E] bg-[#EEF5F4] ring-1 ring-[#B5895A]/40'
                      : 'border-[#E3E0D7] bg-[#FAF9F5] hover:border-[#B5895A]'
                  }`}
                >
                  <div className="text-xs font-bold text-[#14171A]">{info.title}</div>
                  <div className="mt-0.5 text-[11px] text-[#5A6065]">{info.subtitle}</div>
                </button>
              );
            })}
          </div>

          {/* Parameter Kontekstual untuk Scan Out */}
          {mode === 'KAIN_OUT' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-[#E3E0D7] bg-[#FAF9F5] p-3.5">
              <div>
                <label className="block text-[11px] font-bold text-[#14171A] mb-1">
                  Kode Seri SPK (SR)
                </label>
                <input
                  type="text"
                  value={seriCode}
                  onChange={(e) => setSeriCode(e.target.value)}
                  placeholder="SR-62"
                  className="w-full rounded-md border border-[#D4CFC2] bg-white px-2.5 py-1.5 text-xs font-mono font-bold text-[#14171A] focus:border-[#0F3D3E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#14171A] mb-1">
                  Model Pakaian
                </label>
                <input
                  type="text"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  placeholder="Melissa / Lala / Bella"
                  className="w-full rounded-md border border-[#D4CFC2] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#14171A] focus:border-[#0F3D3E] focus:outline-none"
                />
              </div>
            </div>
          ) : null}

          {mode === 'FG_OUT' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-[#E3E0D7] bg-[#FAF9F5] p-3.5">
              <div>
                <label className="block text-[11px] font-bold text-[#14171A] mb-1">
                  Saluran Keluar
                </label>
                <select
                  value={outboundChannel}
                  onChange={(e) => setOutboundChannel(e.target.value as OutboundChannel)}
                  className="w-full rounded-md border border-[#D4CFC2] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#14171A] focus:border-[#0F3D3E] focus:outline-none"
                >
                  <option value="Cabang Toko (Sambung)">Cabang Toko (Sambung)</option>
                  <option value="Shopee">Shopee</option>
                  <option value="TikTok Shop">TikTok Shop</option>
                  <option value="Tokopedia">Tokopedia</option>
                  <option value="Agen / Grosir / WA">Agen / Grosir / WA</option>
                  <option value="Host Live / KOL">Host Live / KOL</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#14171A] mb-1">
                  Tujuan / No. Resi
                </label>
                <input
                  type="text"
                  value={outboundDestination}
                  onChange={(e) => setOutboundDestination(e.target.value)}
                  placeholder="Toko Sambung / Resi..."
                  className="w-full rounded-md border border-[#D4CFC2] bg-white px-2.5 py-1.5 text-xs text-[#14171A] focus:border-[#0F3D3E] focus:outline-none"
                />
              </div>
            </div>
          ) : null}

          {/* Toggle Metode Scan: Scanner Gun USB vs Kamera */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setUseCamera(false)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                !useCamera
                  ? 'bg-[#14171A] text-[#FAF9F5]'
                  : 'border border-[#D4CFC2] bg-white text-[#4A5056] hover:border-[#B5895A]'
              }`}
            >
              <Keyboard className="h-3.5 w-3.5" />
              <span>USB / Bluetooth Scanner</span>
            </button>
            <button
              type="button"
              onClick={() => setUseCamera(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                useCamera
                  ? 'bg-[#0F3D3E] text-[#FAF9F5]'
                  : 'border border-[#D4CFC2] bg-white text-[#4A5056] hover:border-[#B5895A]'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Kamera Perangkat</span>
            </button>
          </div>

          {cameraError ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              {cameraError}
            </div>
          ) : null}

          {useCamera ? (
            <div className="overflow-hidden rounded-xl border border-[#D4CFC2] bg-black p-2">
              <div id="pamungkas-qr-reader" className="mx-auto max-w-sm" />
            </div>
          ) : (
            <form onSubmit={handleManualSubmit} className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Scan atau ketik kode QR (mis. KAIN-TWL-R02)..."
                className="flex-1 rounded-lg border-2 border-[#0F3D3E] bg-white px-3.5 py-2.5 font-mono text-sm font-bold uppercase text-[#14171A] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#0F3D3E] px-5 py-2.5 text-xs font-bold text-[#FAF9F5] transition hover:bg-[#145254] cursor-pointer"
              >
                Proses
              </button>
            </form>
          )}

          {/* Banner Feedback Hasil Scan & Proteksi Anti-Double Scan */}
          {lastResult ? (
            <div
              className={`rounded-xl border-2 p-4 ${
                lastResult.ok
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                  : 'border-red-600 bg-red-50 text-red-950'
              }`}
            >
              <div className="flex items-start gap-3">
                {lastResult.ok ? (
                  <CheckCircle2 className="h-6 w-6 text-emerald-700 shrink-0 mt-0.5" />
                ) : (
                  <AlertOctagon className="h-6 w-6 text-red-700 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold">{lastResult.title}</span>
                    <span className="rounded bg-black/10 px-2 py-0.5 font-mono text-xs font-bold">
                      {lastResult.code}
                    </span>
                    {lastResult.isDuplicate ? (
                      <span className="rounded bg-red-700 px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">
                        ANTI-DOUBLE SCAN REJECTED
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs font-medium">{lastResult.detail}</p>
                </div>
              </div>
            </div>
          ) : null}

          {/* Daftar Pintas Kode Siap Uji */}
          {filteredSuggestions.length > 0 ? (
            <div className="border-t border-[#EAE6DC] pt-3.5">
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5A6065] mb-2">
                Kode QR Cepat (Uji Scan / Anti-Double Scan)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {filteredSuggestions.map((sug) => (
                  <button
                    key={`${sug.mode}-${sug.code}`}
                    type="button"
                    onClick={() => triggerScan(sug.code)}
                    className="rounded-md border border-[#D4CFC2] bg-[#FAF9F5] px-2.5 py-1 text-left text-[11px] transition hover:border-[#0F3D3E] hover:bg-[#EEF5F4] cursor-pointer"
                  >
                    <span className="font-mono font-bold text-[#14171A]">{sug.code}</span>{' '}
                    <span className="text-[#5A6065]">• {sug.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
