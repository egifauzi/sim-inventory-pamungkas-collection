import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { createInitialSeedStateV2 } from './data/seedData';
import type {
  FabricMotif,
  FabricRoll,
  FinishedGoodsBatch,
  FinishedGoodsUnit,
  GarmentSize,
  InventoryV2State,
  OutboundChannel,
  ProductionSpk,
  SewingAssignment,
  SpkStage,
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
    if (!parsed || parsed.schemaVersion !== 3 || !Array.isArray(parsed.rolls)) {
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

function sizeToQrTag(sizeLabel?: GarmentSize | string): string {
  if (!sizeLabel || sizeLabel === 'All Size') return 'AS';
  return sizeLabel.replace(/[^A-Z0-9]/gi, '').toUpperCase() || 'AS';
}

function buildUniqueUnitQrCode(
  existingCodes: Set<string>,
  prefix: string,
  startSeq: number
): string {
  let seq = Math.max(1, startSeq);
  let candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
  while (existingCodes.has(candidate)) {
    seq += 1;
    candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
  }
  existingCodes.add(candidate);
  return candidate;
}

function resolveMotifMeta(
  motifs: FabricMotif[],
  spk: ProductionSpk | undefined,
  motifName: string
): { motifPhotoUrl?: string; fabricType?: string } {
  const byId = spk ? motifs.find((m) => m.id === spk.motifId) : undefined;
  const byName =
    byId ??
    motifs.find((m) => m.motifName.toLowerCase() === motifName.trim().toLowerCase());
  return {
    motifPhotoUrl: byName?.photoUrl,
    fabricType: spk?.fabricType || byName?.fabricType,
  };
}

function calcSpkUnitHpp(spk: ProductionSpk | undefined, fallbackRp: number): number {
  if (!spk || spk.cutPcsActual <= 0) return fallbackRp;
  const raw = (spk.fabricCostTotalRp + spk.accessoriesCostAllocatedRp) / spk.cutPcsActual;
  return Math.round(raw * 100) / 100;
}

/**
 * Recomputes SPK stage dynamically from production FinishedGoodsBatches & SewingAssignments.
 * - 'completed' ONLY when cutPcsActual > 0 && scannedInTotal >= cutPcsActual && totalRework === 0
 * - 'partial_warehouse' when scannedInTotal > 0 or any production batch handed over while incomplete
 */
function recomputeSpkStage(
  spk: ProductionSpk,
  fgBatches: FinishedGoodsBatch[],
  sewingAssignments: SewingAssignment[]
): SpkStage {
  const prodBatches = fgBatches.filter(
    (b) =>
      b.sourceType !== 'return_restock' &&
      (b.spkId === spk.id || (!b.spkId && b.seriCode === spk.seriCode))
  );
  const scannedInTotal = prodBatches.reduce((sum, b) => sum + b.scannedInQty, 0);
  const hasHandedOverBatch = prodBatches.length > 0;
  const totalRework = sewingAssignments
    .filter((a) => a.spkId === spk.id)
    .reduce((sum, a) => sum + a.reworkPcs, 0);

  if (spk.cutPcsActual > 0 && scannedInTotal >= spk.cutPcsActual && totalRework === 0) {
    return 'completed';
  }
  if (scannedInTotal > 0 || hasHandedOverBatch) {
    return 'partial_warehouse';
  }
  return spk.stage;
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
    notify('Data simulasi SIM Inventory v3.0 dikembalikan ke kondisi awal.');
  };

  // Daftar kode QR siap uji per mode untuk Scanner Modal (termasuk Grade B pending scan-in)
  const quickScanSuggestions = useMemo(() => {
    const kainIn: { mode: ScanOperationMode; code: string; label: string }[] = [];
    const kainOut: { mode: ScanOperationMode; code: string; label: string }[] = [];
    const fgIn: { mode: ScanOperationMode; code: string; label: string }[] = [];
    const fgOut: { mode: ScanOperationMode; code: string; label: string }[] = [];

    for (let i = 0; i < state.rolls.length; i += 1) {
      const r = state.rolls[i];
      if (r.status === 'pending_scan_in' && kainIn.length < 5) {
        kainIn.push({
          mode: 'KAIN_IN',
          code: r.qrCode,
          label: `Belum Scan In (${r.yardLength} Yd)`,
        });
      } else if (r.status === 'in_stock') {
        if (kainOut.length < 5) {
          kainOut.push({
            mode: 'KAIN_OUT',
            code: r.qrCode,
            label: `Ready di Rak (${r.yardLength} Yd)`,
          });
        }
        if (kainIn.filter((s) => s.label.includes('Anti-Double')).length < 1) {
          kainIn.push({
            mode: 'KAIN_IN',
            code: r.qrCode,
            label: 'Uji Anti-Double Scan In',
          });
        }
      } else if (kainOut.filter((s) => s.label.includes('Anti-Double')).length < 1) {
        kainOut.push({
          mode: 'KAIN_OUT',
          code: r.qrCode,
          label: 'Uji Anti-Double Scan Out',
        });
      }
    }

    for (let i = 0; i < state.fgUnits.length; i += 1) {
      const u = state.fgUnits[i];
      const gradeTag = u.grade === 'grade_b' ? ' • Grade B' : '';
      const sizeTag = u.sizeLabel || 'All Size';

      if (u.status === 'pending_scan_in' && fgIn.length < 5) {
        fgIn.push({
          mode: 'FG_IN',
          code: u.qrCode,
          label: `${u.seriCode} ${u.modelName} [${sizeTag}${gradeTag}] (Pending)`,
        });
      } else if (u.status === 'in_warehouse') {
        if (fgOut.length < 5) {
          fgOut.push({
            mode: 'FG_OUT',
            code: u.qrCode,
            label: `${u.seriCode} ${u.modelName} [${sizeTag}${gradeTag}] (Ready)`,
          });
        }
        if (fgIn.filter((s) => s.label.includes('Anti-Double')).length < 1) {
          fgIn.push({
            mode: 'FG_IN',
            code: u.qrCode,
            label: 'Uji Anti-Double Scan In',
          });
        }
      } else if (
        u.status === 'shipped' &&
        fgOut.filter((s) => s.label.includes('Anti-Double')).length < 1
      ) {
        fgOut.push({
          mode: 'FG_OUT',
          code: u.qrCode,
          label: 'Uji Anti-Double Scan Kirim',
        });
      }
    }

    return [...kainIn, ...kainOut, ...fgIn, ...fgOut];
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
  // HANDLER 2: TERMINAL SCAN QR & ANTI-DOUBLE SCAN (ADMIN GUDANG ONLY)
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
    if (currentUser.role !== 'admin_gudang') {
      return {
        ok: false,
        code: qrCode,
        title: 'Akses Ditolak — Khusus Admin Gudang',
        detail: 'Role Anda bersifat read-only pada operasional Scan QR gudang harian.',
      };
    }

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
          detail: 'Pastikan barang jadi sudah diserahkan dari Tempat Uap / QC.',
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

      setState((prev) => {
        const nextFgBatches = prev.fgBatches.map((b) =>
          b.id === unit.batchId
            ? { ...b, scannedInQty: b.scannedInQty + 1, remainingQty: b.remainingQty + 1 }
            : b
        );
        const targetBatch = nextFgBatches.find((b) => b.id === unit.batchId);
        const nextSpks = prev.spks.map((s) => {
          if (
            targetBatch &&
            (s.id === targetBatch.spkId ||
              (!targetBatch.spkId && s.seriCode === targetBatch.seriCode))
          ) {
            return {
              ...s,
              stage: recomputeSpkStage(s, nextFgBatches, prev.sewingAssignments),
              updatedAt: now,
            };
          }
          return s;
        });

        return {
          ...prev,
          spks: nextSpks,
          fgUnits: prev.fgUnits.map((u) =>
            u.id === unit.id ? { ...u, status: 'in_warehouse', scannedInAt: now } : u
          ),
          fgBatches: nextFgBatches,
          scannedRegistry: [...prev.scannedRegistry, registryKey],
          auditLogs: [
            createAuditEntry(prev.auditLogs, {
              actorName: currentUser.fullName,
              actorRole: currentUser.role,
              actionCode: 'SCAN_IN_FG',
              refCode: qrCode,
              summary: `Scan In Barang Jadi ${unit.seriCode} ${unit.modelName} (${
                unit.grade === 'grade_a' ? 'Grade A' : 'Grade B'
              } • ${unit.sizeLabel || 'All Size'}) masuk ke Warehouse.`,
            }),
            ...prev.auditLogs,
          ],
          lastUpdated: now,
        };
      });

      return {
        ok: true,
        code: qrCode,
        title: 'Scan In Barang Jadi Berhasil',
        detail: `${unit.seriCode} ${unit.modelName} (${unit.motifName} • ${
          unit.sizeLabel || 'All Size'
        }) masuk stok siap kirim di Warehouse.`,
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
  // HANDLER 3: GUDANG BAHAN BAKU KAIN (ADMIN GUDANG ONLY)
  // ===========================================================================
  const handleReceiveFabricRolls = (payload: InboundFabricRollPayload) => {
    if (currentUser.role !== 'admin_gudang') return;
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

  // ===========================================================================
  // HANDLER 4: PRODUKSI WIP & PIC WASTE/MAJUN (ADMIN PRODUKSI ONLY)
  // ===========================================================================
  const handleAddManualWaste = (seriCode: string, weightKg: number, note: string) => {
    if (currentUser.role !== 'admin_produksi') return;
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
    if (currentUser.role !== 'admin_produksi') return;
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      wasteLogs: prev.wasteLogs.map((w) =>
        w.id === wasteId
          ? { ...w, status: 'sold', buyerNote, soldAmountRp, soldAt: now }
          : w
      ),
      auditLogs: [
        createAuditEntry(prev.auditLogs, {
          actorName: currentUser.fullName,
          actorRole: currentUser.role,
          actionCode: 'JUAL_WASTE',
          refCode: wasteId,
          summary: `Konfirmasi penjualan karung majun Sabtu ke ${buyerNote}.`,
        }),
        ...prev.auditLogs,
      ],
      lastUpdated: now,
    }));
    notify('Penjualan karung majun hari Sabtu berhasil dikonfirmasi.');
  };

  const handleSubmitCutting = (payload: SubmitCuttingRealizationPayload) => {
    if (currentUser.role !== 'admin_produksi') return;
    const now = new Date().toISOString();
    setState((prev) => {
      const targetSpk = prev.spks.find((s) => s.id === payload.spkId);
      if (!targetSpk) return prev;

      // UPSERT wasteLogs untuk spkId ini bila ada log unsold ('in_sack') agar tidak duplikat
      let nextWasteLogs = prev.wasteLogs;
      if (payload.wasteMajunKg > 0) {
        const existingUnsoldIdx = prev.wasteLogs.findIndex(
          (w) => w.spkId === targetSpk.id && w.status === 'in_sack'
        );
        if (existingUnsoldIdx >= 0) {
          nextWasteLogs = prev.wasteLogs.map((w, idx) =>
            idx === existingUnsoldIdx
              ? {
                  ...w,
                  weightKg: payload.wasteMajunKg,
                  buyerNote: `Sisa cutting ${targetSpk.seriCode} ${targetSpk.modelName}`,
                  recordedAt: now,
                }
              : w
          );
        } else {
          nextWasteLogs = [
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
          ];
        }
      }

      const updatedBaseSpk: ProductionSpk = {
        ...targetSpk,
        cutPcsActual: payload.cutPcsActual,
        sizeBreakdown: payload.sizeBreakdown ?? targetSpk.sizeBreakdown,
        productPhotoUrl: payload.productPhotoUrl ?? targetSpk.productPhotoUrl,
        wasteMajunKg: payload.wasteMajunKg,
        fabricDefectNote: payload.fabricDefectNote,
        remnantLargeNote: payload.remnantLargeNote,
        stage: targetSpk.stage === 'cutting' ? 'sewing' : targetSpk.stage,
        updatedAt: now,
      };
      const resolvedStage = recomputeSpkStage(
        updatedBaseSpk,
        prev.fgBatches,
        prev.sewingAssignments
      );
      const finalSpk: ProductionSpk = { ...updatedBaseSpk, stage: resolvedStage };
      const recalculatedHpp = calcSpkUnitHpp(finalSpk, 55000);

      return {
        ...prev,
        spks: prev.spks.map((s) => (s.id === targetSpk.id ? finalSpk : s)),
        fgBatches: prev.fgBatches.map((b) =>
          b.spkId === targetSpk.id
            ? {
                ...b,
                hppPerPcsRp: recalculatedHpp,
                productPhotoUrl: finalSpk.productPhotoUrl ?? b.productPhotoUrl,
              }
            : b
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
    if (currentUser.role !== 'admin_produksi') return;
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
    if (currentUser.role !== 'admin_produksi') return;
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
    if (currentUser.role !== 'admin_produksi') return;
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
            sizeLabel: payload.sizeLabel,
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
            summary: `Distribusi ${payload.assignedPcs} Pcs (${payload.workVariant} • ${payload.sizeLabel}) ke ${tailor.name}.`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify('Pembagian garapan penjahit berhasil dicatat.');
  };

  /**
   * Membuat batch & unit Grade B dalam status 'pending_scan_in' (scannedInQty: 0, remainingQty: 0)
   * tanpa pre-insert FG_IN di scannedRegistry agar wajib melalui Hybrid QR Scan-In Admin Gudang.
   */
  const appendGradeBToWarehouse = (
    prev: InventoryV2State,
    spk: ProductionSpk | undefined,
    seriCode: string,
    modelName: string,
    motifName: string,
    gradeBQty: number,
    now: string,
    sizeLabel: GarmentSize = 'All Size',
    sourceType: 'production' | 'return_restock' = 'production'
  ): { fgBatches: FinishedGoodsBatch[]; fgUnits: FinishedGoodsUnit[] } => {
    if (gradeBQty <= 0) {
      return {
        fgBatches: prev.fgBatches,
        fgUnits: prev.fgUnits,
      };
    }

    const existingBatchMatch = prev.fgBatches.find((b) => b.seriCode === seriCode);
    const hpp = calcSpkUnitHpp(spk, existingBatchMatch?.hppPerPcsRp ?? 48000);
    const { motifPhotoUrl, fabricType } = resolveMotifMeta(prev.motifs, spk, motifName);
    const cleanSeri = seriCode.replace(/[^A-Z0-9]/g, '');
    const modelCode = modelName.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X');
    const sizeTag = sizeToQrTag(sizeLabel);

    const batchId = `fgb-grdb-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newBatch: FinishedGoodsBatch = {
      id: batchId,
      spkId: spk?.id,
      batchCode: `BATCH-${cleanSeri}-${modelCode}-${sizeTag}-GRDB-${prev.fgBatches.length + 1}`,
      seriCode,
      modelName,
      motifName,
      sizeLabel,
      productPhotoUrl: spk?.productPhotoUrl ?? existingBatchMatch?.productPhotoUrl,
      motifPhotoUrl: motifPhotoUrl ?? existingBatchMatch?.motifPhotoUrl,
      fabricType: fabricType ?? existingBatchMatch?.fabricType,
      sourceType,
      grade: 'grade_b',
      initialQty: gradeBQty,
      scannedInQty: 0,
      remainingQty: 0,
      hppPerPcsRp: hpp,
      rackLocation: 'WH-OBRAL-B1',
      createdAt: now,
    };

    const existingCodes = new Set(prev.fgUnits.map((u) => u.qrCode));
    const qrPrefix =
      sourceType === 'return_restock'
        ? `FG-${cleanSeri}-${modelCode}-RETGB-${sizeTag}`
        : `FG-${cleanSeri}-${modelCode}-GB-${sizeTag}`;

    const newUnits: FinishedGoodsUnit[] = [];
    for (let i = 1; i <= gradeBQty; i += 1) {
      const code = buildUniqueUnitQrCode(existingCodes, qrPrefix, i);
      newUnits.push({
        id: `${batchId}-u-${String(i).padStart(3, '0')}`,
        batchId,
        qrCode: code,
        unitSeq: i,
        seriCode,
        modelName,
        motifName,
        sizeLabel,
        grade: 'grade_b',
        status: 'pending_scan_in',
      });
    }

    return {
      fgBatches: [newBatch, ...prev.fgBatches],
      fgUnits: [...newUnits, ...prev.fgUnits],
    };
  };

  const handleSubmitFinalQc = (payload: SubmitFinalQcPayload) => {
    if (currentUser.role !== 'admin_produksi') return;
    const now = new Date().toISOString();
    setState((prev) => {
      const asg = prev.sewingAssignments.find((a) => a.id === payload.assignmentId);
      if (!asg) return prev;
      const spk = prev.spks.find((s) => s.id === asg.spkId);
      const effectiveSize: GarmentSize = payload.sizeLabel || asg.sizeLabel || 'All Size';

      const gbResult = appendGradeBToWarehouse(
        prev,
        spk,
        asg.seriCode,
        asg.modelName,
        spk?.motifName || asg.workVariant,
        payload.gradeBQty,
        now,
        effectiveSize,
        'production'
      );

      const nextSewingAssignments = prev.sewingAssignments.map((a) =>
        a.id === asg.id
          ? {
              ...a,
              passedQcPcs: a.passedQcPcs + payload.passedQty,
              reworkPcs: a.reworkPcs + payload.reworkQty,
              gradeBPcs: a.gradeBPcs + payload.gradeBQty,
              status:
                a.reworkPcs + payload.reworkQty > 0
                  ? ('rework_pending' as const)
                  : ('qc_completed' as const),
              updatedAt: now,
            }
          : a
      );

      const nextSpks = prev.spks.map((s) => {
        if (s.id !== asg.spkId) return s;
        const baseStage: SpkStage = s.stage === 'sewing' ? 'qc' : s.stage;
        return {
          ...s,
          stage: recomputeSpkStage(
            { ...s, stage: baseStage },
            gbResult.fgBatches,
            nextSewingAssignments
          ),
          updatedAt: now,
        };
      });

      return {
        ...prev,
        spks: nextSpks,
        sewingAssignments: nextSewingAssignments,
        fgBatches: gbResult.fgBatches,
        fgUnits: gbResult.fgUnits,
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: 'FINAL_QC',
            refCode: asg.seriCode,
            summary: `Hasil QC ${asg.tailorName}: Lolos ${payload.passedQty} Pcs, Permak ${payload.reworkQty} Pcs, Grade B ${payload.gradeBQty} Pcs (${effectiveSize} — menunggu Scan-In gudang).`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify('Hasil pemeriksaan Final QC tersimpan.');
  };

  const handleResolveRework = (payload: ResolveReworkPayload) => {
    if (currentUser.role !== 'admin_produksi') return;
    const now = new Date().toISOString();
    setState((prev) => {
      const asg = prev.sewingAssignments.find((a) => a.id === payload.assignmentId);
      if (!asg) return prev;
      const spk = prev.spks.find((s) => s.id === asg.spkId);
      const effectiveSize: GarmentSize = asg.sizeLabel || 'All Size';

      const gbResult = appendGradeBToWarehouse(
        prev,
        spk,
        asg.seriCode,
        asg.modelName,
        spk?.motifName || asg.workVariant,
        payload.gradeBQty,
        now,
        effectiveSize,
        'production'
      );

      const nextSewingAssignments = prev.sewingAssignments.map((a) =>
        a.id === asg.id
          ? {
              ...a,
              passedQcPcs: a.passedQcPcs + payload.passedQty,
              gradeBPcs: a.gradeBPcs + payload.gradeBQty,
              reworkPcs: 0,
              status: 'qc_completed' as const,
              updatedAt: now,
            }
          : a
      );

      const nextSpks = prev.spks.map((s) =>
        s.id === asg.spkId
          ? {
              ...s,
              stage: recomputeSpkStage(s, gbResult.fgBatches, nextSewingAssignments),
              updatedAt: now,
            }
          : s
      );

      return {
        ...prev,
        spks: nextSpks,
        sewingAssignments: nextSewingAssignments,
        fgBatches: gbResult.fgBatches,
        fgUnits: gbResult.fgUnits,
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: 'SELESAI_PERMAK',
            refCode: asg.seriCode,
            summary: `Penyelesaian permak ${asg.tailorName}: Lolos ${payload.passedQty} Pcs, dialihkan ke Grade B ${payload.gradeBQty} Pcs (${effectiveSize}).`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify('Status barang permak berhasil diselesaikan.');
  };

  const handleSubmitSteamEntry = (payload: SubmitSteamPayload) => {
    if (currentUser.role !== 'admin_produksi') return;
    const now = new Date().toISOString();
    setState((prev) => {
      const spk = prev.spks.find((s) => s.id === payload.spkId);
      return {
        ...prev,
        spks: prev.spks.map((s) =>
          s.id === payload.spkId &&
          s.stage !== 'partial_warehouse' &&
          s.stage !== 'completed'
            ? { ...s, stage: 'steam', updatedAt: now }
            : s
        ),
        steamEntries: [
          {
            id: `stm-${Date.now()}`,
            spkId: payload.spkId,
            seriCode: payload.seriCode,
            modelName: payload.modelName,
            motifName: payload.motifName,
            sizeLabel: payload.sizeLabel,
            productPhotoUrl: spk?.productPhotoUrl,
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
            summary: `Input Tempat Uap: ${payload.qtyPcs} Pcs ${payload.seriCode} ${payload.modelName} (${payload.motifName} • ${payload.sizeLabel}).`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify(`${payload.qtyPcs} Pcs (${payload.sizeLabel}) tercatat masuk Tempat Uap.`);
  };

  const handleHandoverSteamToWarehouse = (steamId: string) => {
    if (currentUser.role !== 'admin_produksi') return;
    const now = new Date().toISOString();
    setState((prev) => {
      const st = prev.steamEntries.find((item) => item.id === steamId);
      if (!st || st.packedAndHandedOver) return prev;
      const spk = prev.spks.find((s) => s.id === st.spkId);
      const { motifPhotoUrl, fabricType } = resolveMotifMeta(prev.motifs, spk, st.motifName);

      const hpp = calcSpkUnitHpp(spk, 55000);
      const sizeLabel: GarmentSize = st.sizeLabel || 'All Size';
      const sizeTag = sizeToQrTag(sizeLabel);

      const batchId = `fgb-${Date.now()}`;
      const cleanSeri = st.seriCode.replace(/[^A-Z0-9]/g, '');
      const modelCode = st.modelName
        .replace(/[^A-Za-z0-9]/g, '')
        .slice(0, 3)
        .toUpperCase()
        .padEnd(3, 'X');

      const newBatch: FinishedGoodsBatch = {
        id: batchId,
        spkId: st.spkId,
        batchCode: `BATCH-${cleanSeri}-${modelCode}-${sizeTag}-${prev.fgBatches.length + 1}`,
        seriCode: st.seriCode,
        modelName: st.modelName,
        motifName: st.motifName,
        sizeLabel,
        productPhotoUrl: st.productPhotoUrl ?? spk?.productPhotoUrl,
        motifPhotoUrl,
        fabricType,
        sourceType: 'production',
        grade: 'grade_a',
        initialQty: st.qtyPcs,
        scannedInQty: 0,
        remainingQty: 0, // Bertambah saat Admin Gudang melakukan Scan In!
        hppPerPcsRp: hpp,
        rackLocation: 'WH-JADI-A2',
        createdAt: now,
      };

      const existingCodes = new Set(prev.fgUnits.map((u) => u.qrCode));
      const qrPrefix = `FG-${cleanSeri}-${modelCode}-${sizeTag}`;
      const newUnits: FinishedGoodsUnit[] = [];
      for (let i = 1; i <= st.qtyPcs; i += 1) {
        const code = buildUniqueUnitQrCode(existingCodes, qrPrefix, i);
        newUnits.push({
          id: `${batchId}-u-${String(i).padStart(3, '0')}`,
          batchId,
          qrCode: code,
          unitSeq: i,
          seriCode: st.seriCode,
          modelName: st.modelName,
          motifName: st.motifName,
          sizeLabel,
          grade: 'grade_a',
          status: 'pending_scan_in',
        });
      }

      const nextFgBatches = [newBatch, ...prev.fgBatches];
      const nextSpks = prev.spks.map((s) =>
        s.id === st.spkId
          ? {
              ...s,
              stage: recomputeSpkStage(s, nextFgBatches, prev.sewingAssignments),
              updatedAt: now,
            }
          : s
      );

      return {
        ...prev,
        spks: nextSpks,
        steamEntries: prev.steamEntries.map((item) =>
          item.id === steamId ? { ...item, packedAndHandedOver: true } : item
        ),
        fgBatches: nextFgBatches,
        fgUnits: [...newUnits, ...prev.fgUnits],
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: 'SERAH_TERIMA_FG',
            refCode: st.seriCode,
            summary: `Selesai Uap & Packing: ${st.qtyPcs} Pcs ${st.seriCode} ${st.modelName} (${sizeLabel}) diserahkan ke Gudang Jadi (antrean Scan In).`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify('Barang selesai packing berhasil diserahkan ke antrean Scan In Gudang Jadi.');
  };

  // ===========================================================================
  // HANDLER 5: GUDANG BARANG JADI HYBRID (ADMIN GUDANG ONLY) & QC RETUR (PRODUKSI)
  // ===========================================================================
  const handleBatchScanInAllPending = (batchId: string) => {
    if (currentUser.role !== 'admin_gudang') return;
    const now = new Date().toISOString();
    setState((prev) => {
      const pendingUnits = prev.fgUnits.filter(
        (u) => u.batchId === batchId && u.status === 'pending_scan_in'
      );
      if (pendingUnits.length === 0) return prev;

      const addedCount = pendingUnits.length;
      const newRegKeys = pendingUnits.map((u) => `FG_IN:${u.qrCode}`);
      const batch = prev.fgBatches.find((b) => b.id === batchId);

      const nextFgBatches = prev.fgBatches.map((b) =>
        b.id === batchId
          ? {
              ...b,
              scannedInQty: b.scannedInQty + addedCount,
              remainingQty: b.remainingQty + addedCount,
            }
          : b
      );

      const nextSpks = prev.spks.map((s) => {
        if (
          batch &&
          (s.id === batch.spkId || (!batch.spkId && s.seriCode === batch.seriCode))
        ) {
          return {
            ...s,
            stage: recomputeSpkStage(s, nextFgBatches, prev.sewingAssignments),
            updatedAt: now,
          };
        }
        return s;
      });

      return {
        ...prev,
        spks: nextSpks,
        fgUnits: prev.fgUnits.map((u) =>
          u.batchId === batchId && u.status === 'pending_scan_in'
            ? { ...u, status: 'in_warehouse', scannedInAt: now }
            : u
        ),
        fgBatches: nextFgBatches,
        scannedRegistry: [...prev.scannedRegistry, ...newRegKeys],
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: 'BATCH_SCAN_IN_FG',
            refCode: batch?.seriCode || batchId,
            summary: `Scan In Hybrid sekaligus ${addedCount} Pcs ${batch?.modelName || ''} (${
              batch?.grade === 'grade_b' ? 'Grade B' : 'Grade A'
            } • ${batch?.sizeLabel || 'All Size'}) masuk ke Warehouse.`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify('Seluruh unit pending dalam batch resmi masuk stok ready Warehouse.');
  };

  const handleBatchOutbound = (payload: BatchOutboundPayload) => {
    if (currentUser.role !== 'admin_gudang') return;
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
      if (availableUnits.length < payload.qty) return prev;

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
            summary: `Pengeluaran Batch Hybrid ${payload.qty} Pcs ${targetBatch.seriCode} ${targetBatch.modelName} (${
              targetBatch.grade === 'grade_b' ? 'Grade B' : 'Grade A'
            } • ${targetBatch.sizeLabel || 'All Size'}) ke ${payload.channel} (${payload.destination}).`,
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
    if (currentUser.role !== 'admin_gudang') return;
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
      auditLogs: [
        createAuditEntry(prev.auditLogs, {
          actorName: currentUser.fullName,
          actorRole: currentUser.role,
          actionCode: 'REGISTRASI_RETUR',
          refCode: refOrder,
          summary: `Registrasi paket retur ${refOrder} (${qty} Pcs ${seriCode} ${modelName}) ke antrean QC ulang.`,
        }),
        ...prev.auditLogs,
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
    if (currentUser.role !== 'admin_produksi') return;
    const now = new Date().toISOString();
    setState((prev) => {
      const ret = prev.customerReturns.find((r) => r.id === returnId);
      if (!ret || ret.status === 'selesai_qc') return prev;

      const matchedSpk = prev.spks.find((s) => s.seriCode === ret.seriCode);
      const matchedBatch = prev.fgBatches.find((b) => b.seriCode === ret.seriCode);
      const { motifPhotoUrl, fabricType } = resolveMotifMeta(
        prev.motifs,
        matchedSpk,
        ret.motifName
      );
      const sizeLabel: GarmentSize = 'All Size';
      const sizeTag = sizeToQrTag(sizeLabel);

      let nextBatches = [...prev.fgBatches];
      let nextUnits = [...prev.fgUnits];

      if (passedGradeA > 0) {
        const cleanSeri = ret.seriCode.replace(/[^A-Z0-9]/g, '');
        const modelCode = ret.modelName
          .replace(/[^A-Za-z0-9]/g, '')
          .slice(0, 3)
          .toUpperCase()
          .padEnd(3, 'X');
        const batchId = `fgb-ret-a-${Date.now()}`;
        const hpp = calcSpkUnitHpp(matchedSpk, matchedBatch?.hppPerPcsRp ?? 55000);

        const retGradeABatch: FinishedGoodsBatch = {
          id: batchId,
          spkId: matchedSpk?.id,
          batchCode: `BATCH-${cleanSeri}-${modelCode}-RETA-${nextBatches.length + 1}`,
          seriCode: ret.seriCode,
          modelName: ret.modelName,
          motifName: ret.motifName,
          sizeLabel,
          productPhotoUrl: matchedSpk?.productPhotoUrl ?? matchedBatch?.productPhotoUrl,
          motifPhotoUrl: motifPhotoUrl ?? matchedBatch?.motifPhotoUrl,
          fabricType: fabricType ?? matchedBatch?.fabricType,
          sourceType: 'return_restock',
          grade: 'grade_a',
          initialQty: passedGradeA,
          scannedInQty: 0,
          remainingQty: 0,
          hppPerPcsRp: hpp,
          rackLocation: 'WH-JADI-RET',
          createdAt: now,
        };

        const existingCodes = new Set(nextUnits.map((u) => u.qrCode));
        const qrPrefix = `FG-${cleanSeri}-${modelCode}-RET-${sizeTag}`;
        const retUnits: FinishedGoodsUnit[] = [];
        for (let i = 1; i <= passedGradeA; i += 1) {
          const code = buildUniqueUnitQrCode(existingCodes, qrPrefix, i);
          retUnits.push({
            id: `${batchId}-u-${String(i).padStart(3, '0')}`,
            batchId,
            qrCode: code,
            unitSeq: i,
            seriCode: ret.seriCode,
            modelName: ret.modelName,
            motifName: ret.motifName,
            sizeLabel,
            grade: 'grade_a',
            status: 'pending_scan_in',
          });
        }

        nextBatches = [retGradeABatch, ...nextBatches];
        nextUnits = [...retUnits, ...nextUnits];
      }

      const gbRes = appendGradeBToWarehouse(
        { ...prev, fgBatches: nextBatches, fgUnits: nextUnits },
        matchedSpk,
        ret.seriCode,
        ret.modelName,
        ret.motifName,
        toGradeB,
        now,
        sizeLabel,
        'return_restock'
      );

      const resolutionNote =
        passedGradeA > 0 && toGradeB > 0
          ? `${passedGradeA} Grade A & ${toGradeB} Grade B (Antrean Scan-In Gudang)`
          : passedGradeA > 0
            ? `${passedGradeA} Pcs Layak Grade A (Antrean Scan-In Gudang)`
            : `${toGradeB} Pcs Dialihkan ke Grade B (Antrean Scan-In Gudang)`;

      return {
        ...prev,
        customerReturns: prev.customerReturns.map((r) =>
          r.id === returnId ? { ...r, status: 'selesai_qc', resolutionNote } : r
        ),
        fgBatches: gbRes.fgBatches,
        fgUnits: gbRes.fgUnits,
        auditLogs: [
          createAuditEntry(prev.auditLogs, {
            actorName: currentUser.fullName,
            actorRole: currentUser.role,
            actionCode: 'QC_RETUR_SELESAI',
            refCode: ret.refOrder,
            summary: `QC ulang retur ${ret.refOrder}: ${resolutionNote}.`,
          }),
          ...prev.auditLogs,
        ],
        lastUpdated: now,
      };
    });
    notify('QC ulang paket retur selesai — unit masuk antrean Scan-In Gudang Jadi.');
  };

  // ===========================================================================
  // HANDLER 6: INVENTORY AKSESORIS & SPAREPART (ADMIN INVENTORY ONLY)
  // ===========================================================================
  const handleRecordInventoryTx = (payload: ManualInventoryTxPayload) => {
    if (currentUser.role !== 'admin_inventory') return;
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

      const allocatedExpense = payload.txType === 'out' ? payload.qty * nextPrice : 0;

      const nextSpks =
        payload.txType === 'out' && payload.referenceSpkSeri
          ? prev.spks.map((s) =>
              s.seriCode === payload.referenceSpkSeri
                ? {
                    ...s,
                    accessoriesCostAllocatedRp:
                      s.accessoriesCostAllocatedRp + allocatedExpense,
                    updatedAt: now,
                  }
                : s
            )
          : prev.spks;

      // Sinkronkan hppPerPcsRp pada fgBatches terkait SPK agar valuasi unit tetap presisi
      let nextFgBatches = prev.fgBatches;
      if (payload.txType === 'out' && payload.referenceSpkSeri) {
        const updatedSpk = nextSpks.find((s) => s.seriCode === payload.referenceSpkSeri);
        if (updatedSpk && updatedSpk.cutPcsActual > 0) {
          const syncedUnitHpp = calcSpkUnitHpp(updatedSpk, 0);
          nextFgBatches = prev.fgBatches.map((b) =>
            b.spkId === updatedSpk.id || (!b.spkId && b.seriCode === updatedSpk.seriCode)
              ? { ...b, hppPerPcsRp: syncedUnitHpp }
              : b
          );
        }
      }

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
        spks: nextSpks,
        fgBatches: nextFgBatches,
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
    if (currentUser.role !== 'admin_inventory') return;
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
    <div className="min-h-screen bg-[#F6F5F1] text-[#14171A] flex flex-col">
      <TopNavHeader
        currentUser={currentUser}
        activeTab={safeActiveTab}
        lastUpdated={state.lastUpdated}
        onSelectTab={setActiveTab}
        onOpenGlobalScanner={() => {
          if (currentUser.role !== 'admin_gudang') return;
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
              onReceiveFabricRolls={handleReceiveFabricRolls}
              onOpenPrintModal={setLabelModal}
              onOpenScanner={(m) => {
                if (currentUser.role !== 'admin_gudang') return;
                setScannerMode(m);
                setScannerOpen(true);
              }}
            />
          ) : null}

          {safeActiveTab === 'produksi' ? (
            <TabProduksi
              role={currentUser.role}
              spks={state.spks}
              tailors={state.tailors}
              sewingAssignments={state.sewingAssignments}
              wasteLogs={state.wasteLogs}
              onSubmitCutting={handleSubmitCutting}
              onAddTailor={handleAddTailor}
              onRemoveTailor={handleRemoveTailor}
              onAddSewingAssignment={handleAddSewingAssignment}
              onAddManualWaste={handleAddManualWaste}
              onMarkWasteSold={handleMarkWasteSold}
            />
          ) : null}

          {safeActiveTab === 'qc_uap' ? (
            <TabQC
              role={currentUser.role}
              spks={state.spks}
              sewingAssignments={state.sewingAssignments}
              steamEntries={state.steamEntries}
              fgBatches={state.fgBatches}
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
                if (currentUser.role !== 'admin_gudang') return;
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
