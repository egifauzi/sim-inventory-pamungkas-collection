import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { createInitialSeedStateV2 } from './data/seedData';
import type {
  FabricMotif,
  FabricRoll,
  FinishedGoodsBatch,
  FinishedGoodsUnit,
  InventoryV2State,
  OutboundChannel,
  ProductionSpk,
  TabId,
  TailorType,
  ThermalQrItem,
  UserAccount,
} from './types/inventory';
import {
  ROLE_CONFIG,
  SESSION_KEY_V2,
  STORAGE_KEY_V2,
  createAuditEntry,
  formatDateShort,
  formatNum,
} from './utils/formatters';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { LoginScreen } from './components/LoginScreen';
import { TopNavHeader } from './components/TopNavHeader';
import type { LabelModalPayload } from './components/BarcodeQrModal';
import type { ScanAttemptResult, ScanOperationMode } from './components/QrScannerModal';
import type { InboundFabricRollPayload } from './components/TabGudangKain';
import type {
  AddSewingAssignmentPayload,
  SubmitCuttingRealizationPayload,
} from './components/TabProduksi';
import type {
  ResolveReworkPayload,
  SubmitFinalQcPayload,
  SubmitSteamPayload,
} from './components/TabQC';
import type { BatchOutboundPayload } from './components/TabGudangJadi';
import type {
  AddCustomInventoryItemPayload,
  ManualInventoryTxPayload,
} from './components/TabInventoryAksesoris';

// Lazy-loaded modul & modal untuk performa muat awal tinggi (Code-Splitting)
const TabDashboard = lazy(() =>
  import('./components/TabDashboard').then((m) => ({ default: m.TabDashboard }))
);
const TabGudangKain = lazy(() =>
  import('./components/TabGudangKain').then((m) => ({ default: m.TabGudangKain }))
);
const TabProduksi = lazy(() =>
  import('./components/TabProduksi').then((m) => ({ default: m.TabProduksi }))
);
const TabQC = lazy(() =>
  import('./components/TabQC').then((m) => ({ default: m.TabQC }))
);
const TabGudangJadi = lazy(() =>
  import('./components/TabGudangJadi').then((m) => ({ default: m.TabGudangJadi }))
);
const TabInventoryAksesoris = lazy(() =>
  import('./components/TabInventoryAksesoris').then((m) => ({
    default: m.TabInventoryAksesoris,
  }))
);
const TabLaporan = lazy(() =>
  import('./components/TabLaporan').then((m) => ({ default: m.TabLaporan }))
);
const BarcodeQrModal = lazy(() =>
  import('./components/BarcodeQrModal').then((m) => ({ default: m.BarcodeQrModal }))
);
const QrScannerModal = lazy(() =>
  import('./components/QrScannerModal').then((m) => ({ default: m.QrScannerModal }))
);
const UserManagementModal = lazy(() =>
  import('./components/UserManagementModal').then((m) => ({
    default: m.UserManagementModal,
  }))
);

function loadStateV2(): InventoryV2State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_V2);
    if (!raw) return createInitialSeedStateV2();
    const parsed = JSON.parse(raw) as InventoryV2State;
    if (!parsed || parsed.schemaVersion !== 2 || !Array.isArray(parsed.rolls)) {
      return createInitialSeedStateV2();
    }
    return parsed;
  } catch {
    return createInitialSeedStateV2();
  }
}

function loadSavedSession(users: UserAccount[]): UserAccount | null {
  try {
    const savedId = sessionStorage.getItem(SESSION_KEY_V2);
    if (!savedId) return null;
    const found = users.find((u) => u.id === savedId && u.isActive);
    return found ?? null;
  } catch {
    return null;
  }
}

export function App() {
  const [state, setState] = useState<InventoryV2State>(() => loadStateV2());
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() =>
    loadSavedSession(state.users)
  );
  const [activeTab, setActiveTab] = useState<TabId>(() =>
    currentUser ? ROLE_CONFIG[currentUser.role].primaryTab : 'dashboard'
  );

  const [labelModal, setLabelModal] = useState<LabelModalPayload | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState<ScanOperationMode>('KAIN_IN');
  const [userMgmtOpen, setUserMgmtOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(state));
    } catch {
      // Abaikan jika storage penuh
    }
  }, [state]);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  const handleAuthenticated = (user: UserAccount) => {
    setCurrentUser(user);
    const primary = ROLE_CONFIG[user.role].primaryTab;
    setActiveTab(primary);
    try {
      sessionStorage.setItem(SESSION_KEY_V2, user.id);
    } catch {
      // Abaikan
    }
    notify(`Selamat datang, ${user.fullName} (${ROLE_CONFIG[user.role].label}).`);
  };

  const handleLogout = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    setCurrentUser(null);
    setUserMgmtOpen(false);
    try {
      sessionStorage.removeItem(SESSION_KEY_V2);
    } catch {
      // Abaikan
    }
  };

  const handleResetSandbox = () => {
    const fresh = createInitialSeedStateV2();
    setState(fresh);
    localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(fresh));
    notify('Data simulasi SIM Inventory v2.0 dikembalikan ke kondisi awal.');
  };

  // Daftar kode QR siap uji untuk Scanner Modal
  const quickScanSuggestions = useMemo(() => {
    const list: { mode: ScanOperationMode; code: string; label: string }[] = [];

    for (let i = 0; i < state.rolls.length; i += 1) {
      const r = state.rolls[i];
      if (r.status === 'pending_scan_in') {
        list.push({
          mode: 'KAIN_IN',
          code: r.qrCode,
          label: `Belum Scan In (${r.yardLength} Yd)`,
        });
      } else if (r.status === 'in_stock') {
        list.push({
          mode: 'KAIN_IN',
          code: r.qrCode,
          label: `Uji Anti-Double Scan In`,
        });
        list.push({
          mode: 'KAIN_OUT',
          code: r.qrCode,
          label: `Ready di Rak (${r.yardLength} Yd)`,
        });
      } else {
        list.push({
          mode: 'KAIN_OUT',
          code: r.qrCode,
          label: `Uji Anti-Double Scan Out`,
        });
      }
    }

    for (let i = 0; i < state.fgUnits.length && list.length < 24; i += 1) {
      const u = state.fgUnits[i];
      if (u.status === 'pending_scan_in') {
        list.push({
          mode: 'FG_IN',
          code: u.qrCode,
          label: `${u.seriCode} ${u.modelName} (Belum Scan In)`,
        });
      } else if (u.status === 'in_warehouse') {
        list.push({
          mode: 'FG_OUT',
          code: u.qrCode,
          label: `${u.seriCode} ${u.modelName} (Ready)`,
        });
      } else if (u.status === 'shipped') {
        list.push({
          mode: 'FG_OUT',
          code: u.qrCode,
          label: `Uji Anti-Double Scan Kirim`,
        });
      }
    }

    return list;
  }, [state.rolls, state.fgUnits]);

  if (!currentUser) {
    return <LoginScreen users={state.users} onAuthenticated={handleAuthenticated} />;
  }

  const roleMeta = ROLE_CONFIG[currentUser.role];
  const safeActiveTab: TabId = roleMeta.allowedTabs.includes(activeTab)
    ? activeTab
    : roleMeta.primaryTab;

  // ===========================================================================
  // HANDLER 1: MANAJEMEN USER & ROLE (OWNER ONLY)
  // ===========================================================================
  const handleAddUser = (payload: Omit<UserAccount, 'id' | 'createdAt'>) => {
    if (currentUser.role !== 'owner') return;
    const now = new Date().toISOString();
    const newUser: UserAccount = {
      ...payload,
      id: `usr-${Date.now()}`,
      createdAt: now,
    };

    setState((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      auditLogs: [
        createAuditEntry(prev.auditLogs, {
          actorName: currentUser.fullName,
          actorRole: currentUser.role,
          actionCode: 'ADD_USER',
          refCode: newUser.email,
          summary: `Menambahkan akun baru ${newUser.fullName} dengan role ${ROLE_CONFIG[newUser.role].label}.`,
        }),
        ...prev.auditLogs,
      ],
      lastUpdated: now,
    }));
    notify(`Akun ${newUser.fullName} berhasil ditambahkan.`);
  };

  const handleUpdateUser = (
    userId: string,
    patch: Partial<Pick<UserAccount, 'role' | 'password' | 'isActive' | 'fullName' | 'jobTitle'>>
  ) => {
    if (currentUser.role !== 'owner') return;
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, ...patch } : u)),
      lastUpdated: now,
    }));
    notify('Pengaturan akun pengguna berhasil diperbarui.');
  };

  // ===========================================================================
  // HANDLER 2: TERMINAL SCAN QR & ANTI-DOUBLE SCAN (O(1) Set Check)
  // ===========================================================================
  const handleExecuteScan = (
    mode: ScanOperationMode,
    qrCode: string,
    extra: {
      seriCode?: string;
      modelName?: string;
      outboundChannel?: OutboundChannel;
      outboundDestination?: string;
    }
  ): ScanAttemptResult => {
    const registrySet = new Set(state.scannedRegistry);
    const registryKey = `${mode}:${qrCode}`;

    if (registrySet.has(registryKey)) {
      return {
        ok: false,
        isDuplicate: true,
        code: qrCode,
        title: 'DITOLAK — KODE QR SUDAH PERNAH DI-SCAN!',
        detail: `Proteksi Anti-Double Scan aktif: Kode ${qrCode} sudah tercatat sebelumnya pada operasi ${mode}. Stok tidak digandakan/dipotong ulang.`,
      };
    }

    const now = new Date().toISOString();

    if (mode === 'KAIN_IN') {
      const targetRoll = state.rolls.find((r) => r.qrCode === qrCode);
      if (!targetRoll) {
        return {
          ok: false,
          code: qrCode,
          title: 'Kode QR Roll Kain Tidak Ditemukan',
          detail: 'Pastikan label QR digenerate dari registrasi kain masuk Pamungkas.',
        };
      }
      if (targetRoll.status !== 'pending_scan_in') {
        return {
          ok: false,
          isDuplicate: true,
          code: qrCode,
          title: 'Roll Kain Sudah Diproses Sebelumnya',
          detail: `Status roll saat ini: ${targetRoll.status}.`,
        };
      }

      setState((prev) => ({
        ...prev,
        rolls: prev.rolls.map((r) =>
          r.id === targetRoll.id ? { ...r, status: 'in_stock', scannedInAt: now } : r
        ),
        scannedRegistry: [...prev.scannedRegistry, registryKey],
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: 'SCAN_IN_KAIN',
            refCode: qrCode,
            summary: `Scan In Roll #${targetRoll.rollNumber} (${targetRoll.yardLength} Yard) masuk ke ${targetRoll.rackLocation}.`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      }));

      return {
        ok: true,
        code: qrCode,
        title: 'Scan In Roll Kain Berhasil',
        detail: `Roll #${targetRoll.rollNumber} (${targetRoll.yardLength} Yard) resmi masuk stok aktif di ${targetRoll.rackLocation}.`,
      };
    }

    if (mode === 'KAIN_OUT') {
      const targetRoll = state.rolls.find((r) => r.qrCode === qrCode);
      if (!targetRoll) {
        return {
          ok: false,
          code: qrCode,
          title: 'Kode QR Roll Kain Tidak Dikenali',
          detail: 'Periksa kembali label pada gulungan kain.',
        };
      }
      if (targetRoll.status === 'pending_scan_in') {
        return {
          ok: false,
          code: qrCode,
          title: 'Roll Belum Di-Scan In ke Rak Gudang',
          detail: 'Lakukan Scan In terlebih dahulu sebelum mengeluarkan kain ke meja cutting.',
        };
      }
      if (targetRoll.status === 'issued_to_cutting') {
        return {
          ok: false,
          isDuplicate: true,
          code: qrCode,
          title: 'DITOLAK — Roll Sudah Habis Di-Scan Out!',
          detail: `Roll ini sudah dikeluarkan ke SPK ${targetRoll.issuedSpkSeri || 'Cutting'}.`,
        };
      }

      const motif = state.motifs.find((m) => m.id === targetRoll.motifId);
      const targetSeri = extra.seriCode || `SR-${60 + state.spks.length + 1}`;
      const targetModel = extra.modelName || 'Melissa';

      setState((prev) => {
        const existingSpk = prev.spks.find((s) => s.seriCode === targetSeri);
        const rollCost = targetRoll.yardLength * targetRoll.unitPricePerYard;

        let nextSpks: ProductionSpk[];
        if (existingSpk) {
          nextSpks = prev.spks.map((s) =>
            s.id === existingSpk.id
              ? {
                  ...s,
                  rollIds: [...s.rollIds, targetRoll.id],
                  rollsCount: s.rollsCount + 1,
                  totalYardsIssued: s.totalYardsIssued + targetRoll.yardLength,
                  fabricCostTotalRp: s.fabricCostTotalRp + rollCost,
                  updatedAt: now,
                }
              : s
          );
        } else {
          const newSpk: ProductionSpk = {
            id: `spk-${Date.now()}`,
            seriCode: targetSeri,
            modelName: targetModel,
            motifId: targetRoll.motifId,
            motifName: motif?.motifName || 'Motif Kain',
            fabricType: motif?.fabricType || 'Rayon Motif',
            rollIds: [targetRoll.id],
            rollsCount: 1,
            totalYardsIssued: targetRoll.yardLength,
            fabricCostTotalRp: rollCost,
            accessoriesCostAllocatedRp: 0,
            cutPcsActual: 0,
            fabricDefectNote: '',
            remnantLargeNote: '',
            wasteMajunKg: 0,
            stage: 'cutting',
            createdAt: now,
            updatedAt: now,
          };
          nextSpks = [newSpk, ...prev.spks];
        }

        return {
          ...prev,
          rolls: prev.rolls.map((r) =>
            r.id === targetRoll.id
              ? {
                  ...r,
                  status: 'issued_to_cutting',
                  scannedOutAt: now,
                  issuedSpkSeri: targetSeri,
                }
              : r
          ),
          spks: nextSpks,
          scannedRegistry: [...prev.scannedRegistry, registryKey],
          auditLogs: [
            createAuditEntry(prev.auditLogs, {
              actorName: currentUser.fullName,
              actorRole: currentUser.role,
              actionCode: 'SCAN_OUT_KAIN',
              refCode: targetSeri,
              summary: `Scan Out 1 Roll penuh (${qrCode} • ${targetRoll.yardLength} Yd) ke meja cutting untuk ${targetSeri} ${targetModel}.`,
            }),
            ...prev.auditLogs,
          ],
          lastUpdated: now,
        };
      });

      return {
        ok: true,
        code: qrCode,
        title: 'Scan Out Kain ke Cutting Berhasil (1 Roll Penuh)',
        detail: `${targetRoll.yardLength} Yard otomatis masuk ke SPK ${targetSeri} (${targetModel}) dan stok gudang langsung berkurang.`,
      };
    }

    if (mode === 'FG_IN') {
      const unit = state.fgUnits.find((u) => u.qrCode === qrCode);
      if (!unit) {
        return {
          ok: false,
          code: qrCode,
          title: 'Kode QR Barang Jadi Tidak Ditemukan',
          detail: 'Pastikan barang jadi sudah diserahkan dari Tempat Uap / Packing.',
        };
      }
      if (unit.status !== 'pending_scan_in') {
        return {
          ok: false,
          isDuplicate: true,
          code: qrCode,
          title: 'DITOLAK — Unit Barang Jadi Sudah Di-Scan In!',
          detail: `Status unit saat ini: ${unit.status}.`,
        };
      }

      setState((prev) => ({
        ...prev,
        fgUnits: prev.fgUnits.map((u) =>
          u.id === unit.id ? { ...u, status: 'in_warehouse', scannedInAt: now } : u
        ),
        fgBatches: prev.fgBatches.map((b) =>
          b.id === unit.batchId
            ? { ...b, scannedInQty: b.scannedInQty + 1, remainingQty: b.remainingQty + 1 }
            : b
        ),
        scannedRegistry: [...prev.scannedRegistry, registryKey],
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: 'SCAN_IN_FG',
            refCode: qrCode,
            summary: `Scan In Barang Jadi ${unit.seriCode} ${unit.modelName} masuk ke Warehouse.`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      }));

      return {
        ok: true,
        code: qrCode,
        title: 'Scan In Barang Jadi Berhasil',
        detail: `${unit.seriCode} ${unit.modelName} (${unit.motifName}) masuk stok siap kirim di Warehouse.`,
      };
    }

    // mode === 'FG_OUT'
    const unit = state.fgUnits.find((u) => u.qrCode === qrCode);
    if (!unit) {
      return {
        ok: false,
        code: qrCode,
        title: 'Kode QR Barang Jadi Tidak Dikenali',
        detail: 'Periksa label QR pada kemasan pakaian.',
      };
    }
    if (unit.status !== 'in_warehouse') {
      return {
        ok: false,
        isDuplicate: unit.status === 'shipped',
        code: qrCode,
        title:
          unit.status === 'shipped'
            ? 'DITOLAK — Pakaian Ini Sudah Terkirim Sebelumnya!'
            : 'Unit Belum Di-Scan In ke Gudang Jadi',
        detail: `Status unit saat ini: ${unit.status}.`,
      };
    }

    const ch = extra.outboundChannel || 'Cabang Toko (Sambung)';
    const dest = extra.outboundDestination || ch;
    const refNo = `SJ-${now.slice(2, 10).replace(/-/g, '')}-${state.outboundLogs.length + 1}`;

    setState((prev) => ({
      ...prev,
      fgUnits: prev.fgUnits.map((u) =>
        u.id === unit.id
          ? {
              ...u,
              status: 'shipped',
              outboundChannel: ch,
              outboundDestination: dest,
              scannedOutAt: now,
            }
          : u
      ),
      fgBatches: prev.fgBatches.map((b) =>
        b.id === unit.batchId
          ? { ...b, remainingQty: Math.max(0, b.remainingQty - 1) }
          : b
      ),
      outboundLogs: [
        {
          id: `out-${Date.now()}`,
          refNumber: refNo,
          batchId: unit.batchId,
          seriCode: unit.seriCode,
          modelName: unit.modelName,
          motifName: unit.motifName,
          grade: unit.grade,
          mode: 'single_qr',
          qty: 1,
          channel: ch,
          destination: dest,
          qrCodesSample: [qrCode],
          createdAt: now,
        },
        ...prev.outboundLogs,
      ],
      scannedRegistry: [...prev.scannedRegistry, registryKey],
      auditLogs: [
        createAuditEntry(prev.auditLogs, {
          actorName: currentUser.fullName,
          actorRole: currentUser.role,
          actionCode: 'SCAN_OUT_FG',
          refCode: refNo,
          summary: `Scan Out satuan ${qrCode} (${unit.seriCode} ${unit.modelName}) ke ${ch} (${dest}).`,
        }),
        ...prev.auditLogs,
      ],
      lastUpdated: now,
    }));

    return {
      ok: true,
      code: qrCode,
      title: 'Scan Out Barang Jadi Berhasil',
      detail: `1 Pcs ${unit.seriCode} ${unit.modelName} dikirim ke ${ch} (${dest}).`,
    };
  };

  // ===========================================================================
  // HANDLER 3: GUDANG BAHAN BAKU KAIN & WASTE MAJUN
  // ===========================================================================
  const handleReceiveFabricRolls = (payload: InboundFabricRollPayload) => {
    const now = new Date().toISOString();
    const motifSeq = state.motifs.length + 1;
    const motifId = `mtf-${Date.now()}`;
    const shortSlug = payload.motifName
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 3)
      .toUpperCase()
      .padEnd(3, 'X');

    const newMotif: FabricMotif = {
      id: motifId,
      code: `MTF-${shortSlug}-${String(motifSeq).padStart(3, '0')}`,
      fabricType: payload.fabricType,
      motifName: payload.motifName,
      colorNote: payload.colorNote,
      photoUrl: payload.photoUrl,
      supplierName: payload.supplierName,
      pricePerYard: payload.pricePerYard,
      createdAt: now,
    };

    const newRolls: FabricRoll[] = payload.rollYards.map((yd, idx) => ({
      id: `rol-${Date.now()}-${idx + 1}`,
      motifId,
      qrCode: `KAIN-${shortSlug}${motifSeq}-R${String(idx + 1).padStart(2, '0')}`,
      rollNumber: idx + 1,
      yardLength: yd,
      unitPricePerYard: payload.pricePerYard,
      rackLocation: payload.rackLocation,
      status: 'pending_scan_in',
      createdAt: now,
    }));

    setState((prev) => ({
      ...prev,
      fabricTypes:
        payload.newCustomType && !prev.fabricTypes.includes(payload.newCustomType)
          ? [...prev.fabricTypes, payload.newCustomType]
          : prev.fabricTypes,
      motifs: [newMotif, ...prev.motifs],
      rolls: [...newRolls, ...prev.rolls],
      auditLogs: [
        createAuditEntry(prev.auditLogs, {
          actorName: currentUser.fullName,
          actorRole: currentUser.role,
          actionCode: 'REGISTRASI_KAIN',
          refCode: newMotif.code,
          summary: `Input kain baru ${newMotif.fabricType} — ${newMotif.motifName} (${newRolls.length} Roll, ${formatNum(
            newRolls.reduce((s, r) => s + r.yardLength, 0)
          )} Yard). Siap cetak QR & Scan In.`,
        }),
        ...prev.auditLogs,
      ],
      lastUpdated: now,
    }));

    const qrItems: ThermalQrItem[] = newRolls.map((r) => ({
      qrCode: r.qrCode,
      headerTag: 'PAMUNGKAS • KAIN ROLL',
      title: `${newMotif.fabricType} — ${newMotif.motifName}`,
      subtitle: `Roll #${r.rollNumber} • ${formatNum(r.yardLength)} Yard`,
      metaLine1: `Rak: ${r.rackLocation}`,
      metaLine2: `Tgl: ${formatDateShort(now)}`,
    }));

    setLabelModal({
      batchTitle: `QR Baru Digenerate — ${newMotif.motifName} (${newRolls.length} Roll)`,
      defaultPreset: '58mm_roll_50x40',
      items: qrItems,
    });
    notify(`${newRolls.length} Label QR Roll unik berhasil dibuat. Silakan cetak & Scan In ke rak.`);
  };

  const handleAddManualWaste = (seriCode: string, weightKg: number, note: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      wasteLogs: [
        {
          id: `wst-${Date.now()}`,
          seriCode,
          weightKg,
          status: 'in_sack',
          buyerNote: note || 'Karung Majun Area Cutting',
          soldAmountRp: 0,
          recordedAt: now,
        },
        ...prev.wasteLogs,
      ],
      auditLogs: [
        createAuditEntry(prev.auditLogs, {
          actorName: currentUser.fullName,
          actorRole: currentUser.role,
          actionCode: 'TIMBANG_WASTE',
          refCode: seriCode,
          summary: `Catat timbangan karung waste/majun ${formatNum(weightKg)} Kg.`,
        }),
        ...prev.auditLogs,
      ],
      lastUpdated: now,
    }));
    notify(`Timbangan waste/majun ${formatNum(weightKg)} Kg tercatat.`);
  };

  const handleMarkWasteSold = (wasteId: string, buyerNote: string, soldAmountRp: number) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      wasteLogs: prev.wasteLogs.map((w) =>
        w.id === wasteId
          ? { ...w, status: 'sold', buyerNote, soldAmountRp, soldAt: now }
          : w
      ),
      lastUpdated: now,
    }));
    notify('Penjualan karung majun hari Sabtu berhasil dikonfirmasi.');
  };

  // ===========================================================================
  // HANDLER 4: PRODUKSI WIP (CUTTING, PENJAHIT DINAMIS, QC, REWORK & UAP)
  // ===========================================================================
  const handleSubmitCutting = (payload: SubmitCuttingRealizationPayload) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const targetSpk = prev.spks.find((s) => s.id === payload.spkId);
      if (!targetSpk) return prev;

      const nextWasteLogs =
        payload.wasteMajunKg > 0
          ? [
              {
                id: `wst-${Date.now()}`,
                spkId: targetSpk.id,
                seriCode: targetSpk.seriCode,
                weightKg: payload.wasteMajunKg,
                status: 'in_sack' as const,
                buyerNote: `Sisa cutting ${targetSpk.seriCode} ${targetSpk.modelName}`,
                soldAmountRp: 0,
                recordedAt: now,
              },
              ...prev.wasteLogs,
            ]
          : prev.wasteLogs;

      return {
        ...prev,
        spks: prev.spks.map((s) =>
          s.id === targetSpk.id
            ? {
                ...s,
                cutPcsActual: payload.cutPcsActual,
                wasteMajunKg: payload.wasteMajunKg,
                fabricDefectNote: payload.fabricDefectNote,
                remnantLargeNote: payload.remnantLargeNote,
                stage: 'sewing',
                updatedAt: now,
              }
            : s
        ),
        wasteLogs: nextWasteLogs,
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: 'INPUT_CUTTING',
            refCode: targetSpk.seriCode,
            summary: `Input hasil cutting akurat: ${payload.cutPcsActual} Pcs (${targetSpk.modelName}) + Waste ${formatNum(
              payload.wasteMajunKg
            )} Kg.`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify(`Realisasi cutting ${payload.cutPcsActual} Pcs tersimpan.`);
  };

  const handleAddTailor = (name: string, type: TailorType, specialtyNote: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tailors: [
        ...prev.tailors,
        {
          id: `tlr-${Date.now()}`,
          name,
          type,
          specialtyNote,
          isActive: true,
          createdAt: now,
        },
      ],
      lastUpdated: now,
    }));
    notify(`Penjahit ${name} ditambahkan ke daftar aktif.`);
  };

  const handleRemoveTailor = (tailorId: string) => {
    setState((prev) => ({
      ...prev,
      tailors: prev.tailors.map((t) =>
        t.id === tailorId ? { ...t, isActive: false } : t
      ),
      lastUpdated: new Date().toISOString(),
    }));
    notify('Penjahit dinonaktifkan dari daftar aktif.');
  };

  const handleAddSewingAssignment = (payload: AddSewingAssignmentPayload) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const spk = prev.spks.find((s) => s.id === payload.spkId);
      const tailor = prev.tailors.find((t) => t.id === payload.tailorId);
      if (!spk || !tailor) return prev;

      return {
        ...prev,
        sewingAssignments: [
          {
            id: `asg-${Date.now()}`,
            spkId: spk.id,
            seriCode: spk.seriCode,
            modelName: spk.modelName,
            tailorId: tailor.id,
            tailorName: tailor.name,
            tailorType: tailor.type,
            workVariant: payload.workVariant,
            assignedPcs: payload.assignedPcs,
            inProcessQcNote: payload.inProcessQcNote,
            passedQcPcs: 0,
            reworkPcs: 0,
            gradeBPcs: 0,
            status: 'sewing',
            updatedAt: now,
          },
          ...prev.sewingAssignments,
        ],
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: 'BAGI_GARAPAN',
            refCode: spk.seriCode,
            summary: `Distribusi ${payload.assignedPcs} Pcs (${payload.workVariant}) ke ${tailor.name}.`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify('Pembagian garapan penjahit berhasil dicatat.');
  };

  const appendGradeBToWarehouse = (
    prev: InventoryV2State,
    spk: ProductionSpk | undefined,
    seriCode: string,
    modelName: string,
    motifName: string,
    gradeBQty: number,
    now: string
  ): { fgBatches: FinishedGoodsBatch[]; fgUnits: FinishedGoodsUnit[]; scannedRegistry: string[] } => {
    if (gradeBQty <= 0) {
      return {
        fgBatches: prev.fgBatches,
        fgUnits: prev.fgUnits,
        scannedRegistry: prev.scannedRegistry,
      };
    }

    const hpp =
      spk && spk.cutPcsActual > 0
        ? Math.round((spk.fabricCostTotalRp + spk.accessoriesCostAllocatedRp) / spk.cutPcsActual)
        : 48000;

    const batchId = `fgb-grdb-${Date.now()}`;
    const newBatch: FinishedGoodsBatch = {
      id: batchId,
      spkId: spk?.id,
      batchCode: `BATCH-${seriCode}-GRDB-${prev.fgBatches.length + 1}`,
      seriCode,
      modelName,
      motifName,
      sizeLabel: 'All Size',
      grade: 'grade_b',
      initialQty: gradeBQty,
      scannedInQty: gradeBQty,
      remainingQty: gradeBQty,
      hppPerPcsRp: hpp,
      rackLocation: 'WH-OBRAL-B1',
      createdAt: now,
    };

    const newUnits: FinishedGoodsUnit[] = [];
    const extraReg: string[] = [];
    for (let i = 1; i <= gradeBQty; i += 1) {
      const code = `FG-${seriCode.replace(/[^A-Z0-9]/g, '')}-GB${Date.now().toString().slice(-3)}-${String(
        i
      ).padStart(2, '0')}`;
      newUnits.push({
        id: `${batchId}-u-${i}`,
        batchId,
        qrCode: code,
        unitSeq: i,
        seriCode,
        modelName,
        motifName,
        grade: 'grade_b',
        status: 'in_warehouse',
        scannedInAt: now,
      });
      extraReg.push(`FG_IN:${code}`);
    }

    return {
      fgBatches: [newBatch, ...prev.fgBatches],
      fgUnits: [...newUnits, ...prev.fgUnits],
      scannedRegistry: [...prev.scannedRegistry, ...extraReg],
    };
  };

  const handleSubmitFinalQc = (payload: SubmitFinalQcPayload) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const asg = prev.sewingAssignments.find((a) => a.id === payload.assignmentId);
      if (!asg) return prev;
      const spk = prev.spks.find((s) => s.id === asg.spkId);

      const gbResult = appendGradeBToWarehouse(
        prev,
        spk,
        asg.seriCode,
        asg.modelName,
        spk?.motifName || asg.workVariant,
        payload.gradeBQty,
        now
      );

      return {
        ...prev,
        sewingAssignments: prev.sewingAssignments.map((a) =>
          a.id === asg.id
            ? {
                ...a,
                passedQcPcs: a.passedQcPcs + payload.passedQty,
                reworkPcs: a.reworkPcs + payload.reworkQty,
                gradeBPcs: a.gradeBPcs + payload.gradeBQty,
                status:
                  a.reworkPcs + payload.reworkQty > 0 ? 'rework_pending' : 'qc_completed',
                updatedAt: now,
              }
            : a
        ),
        fgBatches: gbResult.fgBatches,
        fgUnits: gbResult.fgUnits,
        scannedRegistry: gbResult.scannedRegistry,
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: 'FINAL_QC',
            refCode: asg.seriCode,
            summary: `Hasil QC ${asg.tailorName}: Lolos ${payload.passedQty} Pcs, Permak ${payload.reworkQty} Pcs, Grade B ${payload.gradeBQty} Pcs.`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify('Hasil pemeriksaan Final QC tersimpan.');
  };

  const handleResolveRework = (payload: ResolveReworkPayload) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const asg = prev.sewingAssignments.find((a) => a.id === payload.assignmentId);
      if (!asg) return prev;
      const spk = prev.spks.find((s) => s.id === asg.spkId);

      const gbResult = appendGradeBToWarehouse(
        prev,
        spk,
        asg.seriCode,
        asg.modelName,
        spk?.motifName || asg.workVariant,
        payload.gradeBQty,
        now
      );

      return {
        ...prev,
        sewingAssignments: prev.sewingAssignments.map((a) =>
          a.id === asg.id
            ? {
                ...a,
                passedQcPcs: a.passedQcPcs + payload.passedQty,
                gradeBPcs: a.gradeBPcs + payload.gradeBQty,
                reworkPcs: 0,
                status: 'qc_completed',
                updatedAt: now,
              }
            : a
        ),
        fgBatches: gbResult.fgBatches,
        fgUnits: gbResult.fgUnits,
        scannedRegistry: gbResult.scannedRegistry,
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: 'SELESAI_PERMAK',
            refCode: asg.seriCode,
            summary: `Penyelesaian permak ${asg.tailorName}: Lolos ${payload.passedQty} Pcs, dialihkan ke Grade B ${payload.gradeBQty} Pcs.`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify('Status barang permak berhasil diselesaikan.');
  };

  const handleSubmitSteamEntry = (payload: SubmitSteamPayload) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      spks: prev.spks.map((s) =>
        s.id === payload.spkId ? { ...s, stage: 'steam', updatedAt: now } : s
      ),
      steamEntries: [
        {
          id: `stm-${Date.now()}`,
          spkId: payload.spkId,
          seriCode: payload.seriCode,
          modelName: payload.modelName,
          motifName: payload.motifName,
          qtyPcs: payload.qtyPcs,
          packedAndHandedOver: false,
          enteredAt: now,
        },
        ...prev.steamEntries,
      ],
      auditLogs: [
        createAuditEntry(prev.auditLogs, {
          actorName: currentUser.fullName,
          actorRole: currentUser.role,
          actionCode: 'MASUK_UAP',
          refCode: payload.seriCode,
          summary: `Input Tempat Uap: ${payload.qtyPcs} Pcs ${payload.seriCode} ${payload.modelName} (${payload.motifName}).`,
        }),
        ...prev.auditLogs,
      ],
      lastUpdated: now,
    }));
    notify(`${payload.qtyPcs} Pcs tercatat masuk Tempat Uap (Steam).`);
  };

  const handleHandoverSteamToWarehouse = (steamId: string) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const st = prev.steamEntries.find((item) => item.id === steamId);
      if (!st || st.packedAndHandedOver) return prev;
      const spk = prev.spks.find((s) => s.id === st.spkId);

      const hpp =
        spk && spk.cutPcsActual > 0
          ? Math.round(
              (spk.fabricCostTotalRp + spk.accessoriesCostAllocatedRp) / spk.cutPcsActual
            )
          : 55000;

      const batchId = `fgb-${Date.now()}`;
      const cleanSeri = st.seriCode.replace(/[^A-Z0-9]/g, '');
      const modelCode = st.modelName.slice(0, 3).toUpperCase();

      const newBatch: FinishedGoodsBatch = {
        id: batchId,
        spkId: st.spkId,
        batchCode: `BATCH-${cleanSeri}-${modelCode}-${prev.fgBatches.length + 1}`,
        seriCode: st.seriCode,
        modelName: st.modelName,
        motifName: st.motifName,
        sizeLabel: 'All Size',
        grade: 'grade_a',
        initialQty: st.qtyPcs,
        scannedInQty: 0,
        remainingQty: 0, // Bertambah saat Admin Gudang melakukan Scan In!
        hppPerPcsRp: hpp,
        rackLocation: 'WH-JADI-A2',
        createdAt: now,
      };

      const newUnits: FinishedGoodsUnit[] = [];
      for (let i = 1; i <= st.qtyPcs; i += 1) {
        newUnits.push({
          id: `${batchId}-u-${i}`,
          batchId,
          qrCode: `FG-${cleanSeri}-${modelCode}-${String(prev.fgUnits.length + i).padStart(3, '0')}`,
          unitSeq: i,
          seriCode: st.seriCode,
          modelName: st.modelName,
          motifName: st.motifName,
          grade: 'grade_a',
          status: 'pending_scan_in',
        });
      }

      return {
        ...prev,
        spks: prev.spks.map((s) =>
          s.id === st.spkId ? { ...s, stage: 'completed', updatedAt: now } : s
        ),
        steamEntries: prev.steamEntries.map((item) =>
          item.id === steamId ? { ...item, packedAndHandedOver: true } : item
        ),
        fgBatches: [newBatch, ...prev.fgBatches],
        fgUnits: [...newUnits, ...prev.fgUnits],
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: 'SERAH_TERIMA_FG',
            refCode: st.seriCode,
            summary: `Selesai Uap & Packing: ${st.qtyPcs} Pcs ${st.seriCode} ${st.modelName} diserahkan ke Gudang Jadi (siap cetak QR & Scan In).`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify('Barang selesai packing berhasil diserahkan ke antrean Scan In Gudang Jadi.');
  };

  // ===========================================================================
  // HANDLER 5: GUDANG BARANG JADI HYBRID (BATCH SCAN IN, BATCH OUTBOUND & RETUR)
  // ===========================================================================
  const handleBatchScanInAllPending = (batchId: string) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const pendingUnits = prev.fgUnits.filter(
        (u) => u.batchId === batchId && u.status === 'pending_scan_in'
      );
      if (pendingUnits.length === 0) return prev;

      const addedCount = pendingUnits.length;
      const newRegKeys = pendingUnits.map((u) => `FG_IN:${u.qrCode}`);
      const batch = prev.fgBatches.find((b) => b.id === batchId);

      return {
        ...prev,
        fgUnits: prev.fgUnits.map((u) =>
          u.batchId === batchId && u.status === 'pending_scan_in'
            ? { ...u, status: 'in_warehouse', scannedInAt: now }
            : u
        ),
        fgBatches: prev.fgBatches.map((b) =>
          b.id === batchId
            ? {
                ...b,
                scannedInQty: b.scannedInQty + addedCount,
                remainingQty: b.remainingQty + addedCount,
              }
            : b
        ),
        scannedRegistry: [...prev.scannedRegistry, ...newRegKeys],
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: 'BATCH_SCAN_IN_FG',
            refCode: batch?.seriCode || batchId,
            summary: `Scan In Hybrid sekaligus ${addedCount} Pcs ${batch?.modelName || ''} masuk ke Warehouse.`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify('Seluruh unit pending dalam batch resmi masuk stok ready Warehouse.');
  };

  const handleBatchOutbound = (payload: BatchOutboundPayload) => {
    const now = new Date().toISOString();
    const targetBatch = state.fgBatches.find((b) => b.id === payload.batchId);
    if (!targetBatch || payload.qty > targetBatch.remainingQty) {
      notify('Jumlah keluar melebihi stok ready pada batch tersebut.');
      return;
    }

    setState((prev) => {
      const availableUnits = prev.fgUnits
        .filter((u) => u.batchId === payload.batchId && u.status === 'in_warehouse')
        .slice(0, payload.qty);

      const pickedIds = new Set(availableUnits.map((u) => u.id));
      const pickedQrCodes = availableUnits.map((u) => u.qrCode);
      const outRegKeys = pickedQrCodes.map((code) => `FG_OUT:${code}`);
      const refNo = `SJ-${now.slice(2, 10).replace(/-/g, '')}-${prev.outboundLogs.length + 1}`;

      return {
        ...prev,
        fgUnits: prev.fgUnits.map((u) =>
          pickedIds.has(u.id)
            ? {
                ...u,
                status: 'shipped',
                outboundChannel: payload.channel,
                outboundDestination: payload.destination,
                scannedOutAt: now,
              }
            : u
        ),
        fgBatches: prev.fgBatches.map((b) =>
          b.id === payload.batchId
            ? { ...b, remainingQty: Math.max(0, b.remainingQty - payload.qty) }
            : b
        ),
        outboundLogs: [
          {
            id: `out-${Date.now()}`,
            refNumber: refNo,
            batchId: targetBatch.id,
            seriCode: targetBatch.seriCode,
            modelName: targetBatch.modelName,
            motifName: targetBatch.motifName,
            grade: targetBatch.grade,
            mode: 'batch_qty',
            qty: payload.qty,
            channel: payload.channel,
            destination: payload.destination,
            qrCodesSample: pickedQrCodes.slice(0, 4),
            createdAt: now,
          },
          ...prev.outboundLogs,
        ],
        scannedRegistry: [...prev.scannedRegistry, ...outRegKeys],
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: 'BATCH_OUT_FG',
            refCode: refNo,
            summary: `Pengeluaran Batch Hybrid ${payload.qty} Pcs ${targetBatch.seriCode} ${targetBatch.modelName} ke ${payload.channel} (${payload.destination}).`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify(`Pengiriman ${payload.qty} Pcs ke ${payload.destination} berhasil diproses.`);
  };

  const handleRegisterCustomerReturn = (
    refOrder: string,
    channel: OutboundChannel,
    seriCode: string,
    modelName: string,
    motifName: string,
    qty: number,
    reason: string
  ) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      customerReturns: [
        {
          id: `ret-${Date.now()}`,
          refOrder,
          channel,
          seriCode,
          modelName,
          motifName,
          qty,
          reason,
          status: 'menunggu_qc',
          createdAt: now,
        },
        ...prev.customerReturns,
      ],
      lastUpdated: now,
    }));
    notify(`Paket retur ${refOrder} masuk antrean pemeriksaan QC ulang.`);
  };

  const handleResolveCustomerReturn = (
    returnId: string,
    passedGradeA: number,
    toGradeB: number
  ) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const ret = prev.customerReturns.find((r) => r.id === returnId);
      if (!ret || ret.status === 'selesai_qc') return prev;

      let nextBatches = [...prev.fgBatches];
      if (passedGradeA > 0) {
        const matchIdx = nextBatches.findIndex(
          (b) => b.seriCode === ret.seriCode && b.grade === 'grade_a'
        );
        if (matchIdx >= 0) {
          nextBatches[matchIdx] = {
            ...nextBatches[matchIdx],
            remainingQty: nextBatches[matchIdx].remainingQty + passedGradeA,
          };
        }
      }

      const gbRes = appendGradeBToWarehouse(
        { ...prev, fgBatches: nextBatches },
        undefined,
        ret.seriCode,
        ret.modelName,
        ret.motifName,
        toGradeB,
        now
      );

      return {
        ...prev,
        customerReturns: prev.customerReturns.map((r) =>
          r.id === returnId ? { ...r, status: 'selesai_qc' } : r
        ),
        fgBatches: gbRes.fgBatches,
        fgUnits: gbRes.fgUnits,
        scannedRegistry: gbRes.scannedRegistry,
        lastUpdated: now,
      };
    });
    notify('QC ulang paket retur selesai & stok diperbarui.');
  };

  // ===========================================================================
  // HANDLER 6: INVENTORY AKSESORIS & SPAREPART (MANUAL)
  // ===========================================================================
  const handleRecordInventoryTx = (payload: ManualInventoryTxPayload) => {
    const now = new Date().toISOString();
    const targetItem = state.inventoryItems.find((i) => i.id === payload.itemId);
    if (!targetItem) return;

    if (payload.txType === 'out' && payload.qty > targetItem.currentStock) {
      notify('Stok aksesoris/sparepart tidak mencukupi untuk pengeluaran tersebut.');
      return;
    }

    setState((prev) => {
      const item = prev.inventoryItems.find((i) => i.id === payload.itemId);
      if (!item) return prev;

      const nextPrice =
        payload.txType === 'in' && payload.unitPriceRp !== undefined
          ? payload.unitPriceRp
          : item.lastBuyPriceRp;

      const nextStock =
        payload.txType === 'in'
          ? item.currentStock + payload.qty
          : payload.txType === 'out'
            ? Math.max(0, item.currentStock - payload.qty)
            : payload.qty;

      const allocatedExpense =
        payload.txType === 'out' ? payload.qty * nextPrice : 0;

      return {
        ...prev,
        inventoryItems: prev.inventoryItems.map((it) =>
          it.id === item.id
            ? {
                ...it,
                currentStock: nextStock,
                lastBuyPriceRp: nextPrice,
                updatedAt: now,
              }
            : it
        ),
        spks:
          payload.txType === 'out' && payload.referenceSpkSeri
            ? prev.spks.map((s) =>
                s.seriCode === payload.referenceSpkSeri
                  ? {
                      ...s,
                      accessoriesCostAllocatedRp:
                        s.accessoriesCostAllocatedRp + allocatedExpense,
                    }
                  : s
              )
            : prev.spks,
        inventoryTransactions: [
          {
            id: `itx-${Date.now()}`,
            itemId: item.id,
            itemName: item.name,
            category: item.category,
            txType: payload.txType,
            qty: payload.qty,
            unit: item.unit,
            stockAfter: nextStock,
            unitPriceRp: nextPrice,
            referenceSpkSeri: payload.referenceSpkSeri,
            note: payload.note,
            actorName: currentUser.fullName,
            createdAt: now,
          },
          ...prev.inventoryTransactions,
        ],
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: `INV_${payload.txType.toUpperCase()}`,
            refCode: payload.referenceSpkSeri || item.name,
            summary: `Mutasi manual ${item.name} (${payload.txType}): ${formatNum(
              payload.qty
            )} ${item.unit} -> Saldo ${formatNum(nextStock)} ${item.unit}.`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify(`Mutasi stok ${targetItem.name} berhasil disimpan.`);
  };

  const handleAddCustomInventoryItem = (payload: AddCustomInventoryItemPayload) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      inventoryItems: [
        {
          id: `inv-${Date.now()}`,
          category: payload.category,
          name: payload.name,
          specification: payload.specification,
          unit: payload.unit,
          currentStock: payload.initialStock,
          minStockAlert: payload.minStockAlert,
          lastBuyPriceRp: payload.buyPriceRp,
          isDefault: false,
          isActive: true,
          updatedAt: now,
        },
        ...prev.inventoryItems,
      ],
      lastUpdated: now,
    }));
    notify(`Komponen baru "${payload.name}" ditambahkan ke Inventory.`);
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-[#16181A] flex flex-col">
      <TopNavHeader
        currentUser={currentUser}
        activeTab={safeActiveTab}
        lastUpdated={state.lastUpdated}
        onSelectTab={setActiveTab}
        onOpenGlobalScanner={() => {
          setScannerMode('KAIN_IN');
          setScannerOpen(true);
        }}
        onOpenUserManagement={() => setUserMgmtOpen(true)}
        onResetSandbox={handleResetSandbox}
        onLogout={handleLogout}
      />

      {/* Notifikasi Toast Ringkas */}
      {toast ? (
        <div className="no-print fixed bottom-5 right-5 z-50 max-w-md rounded-xl border border-[#2B3036] bg-[#14171A] px-4 py-3 text-xs font-medium text-white shadow-lg flex items-center gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-[#8FD3CE] shrink-0" />
          <span className="flex-1">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <Suspense
          fallback={
            <div className="rounded-xl border border-[#DEDAD0] bg-white p-8 text-center text-xs font-semibold text-[#5A6065]">
              Memuat modul kerja...
            </div>
          }
        >
          {safeActiveTab === 'dashboard' ? (
            <TabDashboard
              role={currentUser.role}
              state={state}
              onNavigateTab={setActiveTab}
            />
          ) : null}

          {safeActiveTab === 'gudang_kain' ? (
            <TabGudangKain
              role={currentUser.role}
              fabricTypes={state.fabricTypes}
              motifs={state.motifs}
              rolls={state.rolls}
              wasteLogs={state.wasteLogs}
              onReceiveFabricRolls={handleReceiveFabricRolls}
              onOpenPrintModal={setLabelModal}
              onOpenScanner={(m) => {
                setScannerMode(m);
                setScannerOpen(true);
              }}
              onAddManualWaste={handleAddManualWaste}
              onMarkWasteSold={handleMarkWasteSold}
            />
          ) : null}

          {safeActiveTab === 'produksi' ? (
            <TabProduksi
              role={currentUser.role}
              spks={state.spks}
              tailors={state.tailors}
              sewingAssignments={state.sewingAssignments}
              onSubmitCutting={handleSubmitCutting}
              onAddTailor={handleAddTailor}
              onRemoveTailor={handleRemoveTailor}
              onAddSewingAssignment={handleAddSewingAssignment}
            />
          ) : null}

          {safeActiveTab === 'qc_uap' ? (
            <TabQC
              role={currentUser.role}
              spks={state.spks}
              sewingAssignments={state.sewingAssignments}
              steamEntries={state.steamEntries}
              customerReturns={state.customerReturns}
              onSubmitFinalQc={handleSubmitFinalQc}
              onResolveRework={handleResolveRework}
              onSubmitSteamEntry={handleSubmitSteamEntry}
              onHandoverSteamToWarehouse={handleHandoverSteamToWarehouse}
              onResolveCustomerReturn={handleResolveCustomerReturn}
            />
          ) : null}

          {safeActiveTab === 'gudang_jadi' ? (
            <TabGudangJadi
              role={currentUser.role}
              fgBatches={state.fgBatches}
              fgUnits={state.fgUnits}
              outboundLogs={state.outboundLogs}
              onOpenPrintModal={setLabelModal}
              onOpenScanner={(m) => {
                setScannerMode(m);
                setScannerOpen(true);
              }}
              onBatchScanInAllPending={handleBatchScanInAllPending}
              onBatchOutbound={handleBatchOutbound}
              onRegisterCustomerReturn={handleRegisterCustomerReturn}
            />
          ) : null}

          {safeActiveTab === 'inventory_acc' ? (
            <TabInventoryAksesoris
              role={currentUser.role}
              items={state.inventoryItems}
              transactions={state.inventoryTransactions}
              spks={state.spks}
              onRecordTransaction={handleRecordInventoryTx}
              onAddCustomItem={handleAddCustomInventoryItem}
            />
          ) : null}

          {safeActiveTab === 'valuasi_hpp' ? (
            <TabLaporan role={currentUser.role} state={state} />
          ) : null}
        </Suspense>
      </main>

      {/* Lazy Modals */}
      <Suspense fallback={null}>
        {labelModal ? (
          <BarcodeQrModal payload={labelModal} onClose={() => setLabelModal(null)} />
        ) : null}

        {scannerOpen ? (
          <QrScannerModal
            isOpen={scannerOpen}
            initialMode={scannerMode}
            quickSuggestions={quickScanSuggestions}
            onClose={() => setScannerOpen(false)}
            onExecuteScan={handleExecuteScan}
          />
        ) : null}

        {userMgmtOpen && currentUser.role === 'owner' ? (
          <UserManagementModal
            isOpen={userMgmtOpen}
            currentUser={currentUser}
            users={state.users}
            onClose={() => setUserMgmtOpen(false)}
            onAddUser={handleAddUser}
            onUpdateUser={handleUpdateUser}
          />
        ) : null}
      </Suspense>
    </div>
  );
}

export default App;
