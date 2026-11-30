import React from 'react';
import {
  LogOut,
  Users,
  Lock,
  ShieldCheck,
  RotateCcw,
  QrCode,
} from 'lucide-react';
import type { TabId, UserAccount } from '../types/inventory';
import { ROLE_CONFIG, TAB_META, formatDateTime } from '../utils/formatters';

interface TopNavHeaderProps {
  currentUser: UserAccount;
  activeTab: TabId;
  lastUpdated: string;
  onSelectTab: (tab: TabId) => void;
  onOpenGlobalScanner?: () => void;
  onOpenUserManagement: () => void;
  onResetSandbox: () => void;
  onLogout: () => void;
}

export const TopNavHeader: React.FC<TopNavHeaderProps> = ({
  currentUser,
  activeTab,
  lastUpdated,
  onSelectTab,
  onOpenGlobalScanner,
  onOpenUserManagement,
  onResetSandbox,
  onLogout,
}) => {
  const roleMeta = ROLE_CONFIG[currentUser.role];
  const visibleTabs = TAB_META.filter((t) => roleMeta.allowedTabs.includes(t.id));
  const canUseQrScanner =
    currentUser.role === 'admin_gudang' || currentUser.role === 'owner';

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#DEDAD0] bg-white">
      {/* Bar Utama Industrial Charcoal */}
      <div className="bg-[#14171A] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F3D3E] border border-[#256668] font-display text-sm font-extrabold tracking-tight text-white">
              PC
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold tracking-tight text-white">
                  Pamungkas Collection — SIM Inventory
                </h1>
                <span className="rounded border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#9BD3CE]">
                  v2.0
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Terakhir disinkronkan: {formatDateTime(lastUpdated)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canUseQrScanner && onOpenGlobalScanner ? (
              <button
                type="button"
                onClick={onOpenGlobalScanner}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D3E] border border-[#256D70] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#16585A] cursor-pointer"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Scan QR Cepat</span>
              </button>
            ) : null}

            {/* Tombol Manajemen User — Eksklusif HANYA untuk Owner */}
            {roleMeta.canManageUsers ? (
              <button
                type="button"
                onClick={onOpenUserManagement}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:bg-slate-700 cursor-pointer"
              >
                <Users className="h-3.5 w-3.5 text-[#8FD3CE]" />
                <span>Kelola User & Role</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={onResetSandbox}
              title="Kembalikan data contoh awal untuk simulasi ulang"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:bg-slate-700 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">Reset Simulasi</span>
            </button>

            <div className="h-5 w-px bg-slate-700 hidden sm:block" />

            <div className="flex items-center gap-2.5 pl-1">
              <div className="text-right hidden md:block">
                <div className="text-xs font-semibold text-white leading-none">
                  {currentUser.fullName}
                </div>
                <div className="mt-1 text-[11px] text-slate-400 leading-none">
                  {roleMeta.label}
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-900/60 bg-red-950/60 px-2.5 py-1.5 text-xs font-semibold text-red-200 transition hover:bg-red-900/70 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Strip Konteks Role & Privasi Harga */}
      <div className="border-b border-[#EAE7DF] bg-[#FAF9F5]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded px-2 py-0.5 text-[11px] font-semibold ${roleMeta.badgeClass}`}>
              {roleMeta.label}
            </span>
            <span className="text-[#4A5056] font-medium">{roleMeta.jobdeskSummary}</span>
          </div>

          <div>
            {roleMeta.canViewFinancials ? (
              <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                <ShieldCheck className="h-3 w-3 text-emerald-700" />
                Akses Valuasi Aset (Rp) & HPP Aktif
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                <Lock className="h-3 w-3 text-amber-700" />
                Valuasi Total Aset & HPP Disembunyikan
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Navigasi Modul Sesuai Hak Akses Role */}
      <nav className="mx-auto max-w-7xl px-4 sm:px-6" aria-label="Modul Navigasi">
        <div className="flex items-center gap-1.5 overflow-x-auto py-2">
          {visibleTabs.map((tab) => {
            const isActive = tab.id === activeTab;
            const isSeparateInv = tab.moduleGroup === 'inventory_acc';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                  isActive
                    ? 'bg-[#0F3D3E] text-white'
                    : isSeparateInv
                      ? 'border border-[#D5D0C3] bg-[#F4F1EA] text-[#2C3034] hover:border-[#0F3D3E]'
                      : 'border border-transparent text-[#4A5056] hover:bg-[#F2F0EA] hover:text-[#16181A]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
};
