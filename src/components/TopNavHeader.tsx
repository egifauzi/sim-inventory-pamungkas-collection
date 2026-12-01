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

export interface TopNavHeaderProps {
  currentUser: UserAccount;
  activeTab: TabId;
  lastUpdated: string;
  onSelectTab: (tab: TabId) => void;
  onOpenGlobalScanner?: () => void;
  onOpenUserManagement: () => void;
  onResetSandbox: () => void;
  onLogout: () => void;
}

const NavAtelierCrest: React.FC<{ className?: string }> = ({ className = 'h-9 w-9' }) => (
  <svg
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="pcCrestNavBg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#165456" />
        <stop offset="100%" stopColor="#0A2B2C" />
      </linearGradient>
      <linearGradient id="pcCrestNavGold" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E4C697" />
        <stop offset="50%" stopColor="#B5895A" />
        <stop offset="100%" stopColor="#D4AF7A" />
      </linearGradient>
    </defs>
    <rect x="1.5" y="1.5" width="45" height="45" rx="9" fill="url(#pcCrestNavBg)" />
    <path
      d="M12 1.5L1.5 12M28 1.5L1.5 28M46.5 1.5L1.5 46.5M46.5 18L18 46.5M46.5 34L34 46.5"
      stroke="#D4AF7A"
      strokeOpacity="0.11"
      strokeWidth="0.7"
    />
    <rect
      x="5"
      y="5"
      width="38"
      height="38"
      rx="6"
      stroke="url(#pcCrestNavGold)"
      strokeWidth="1.15"
    />
    <polygon points="24,3.5 25.6,5 24,6.5 22.4,5" fill="#D4AF7A" />
    <polygon points="24,41.5 25.6,43 24,44.5 22.4,43" fill="#D4AF7A" />
    <text
      x="24"
      y="29.5"
      textAnchor="middle"
      fill="#FAF9F5"
      fontFamily="'Cormorant Garamond', Georgia, serif"
      fontWeight="700"
      fontSize="19.5"
      letterSpacing="-0.6"
    >
      PC
    </text>
  </svg>
);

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
  // Strict RBAC: hanya Admin Gudang yang mengoperasikan Scan QR harian (Owner read-only operasional)
  const canUseQrScanner = currentUser.role === 'admin_gudang';

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#DED9CD] bg-[#FAF9F5]/95 backdrop-blur-xs">
      {/* Bar Utama Obsidian Atelier */}
      <div className="bg-[#14171A] text-white border-b border-[#B5895A]/25">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <NavAtelierCrest className="h-9 w-9 shrink-0" />
            <div className="min-w-0">
              <h1 className="font-editorial text-lg sm:text-[21px] font-bold leading-none text-[#FAF9F5] truncate">
                Pamungkas Collection
              </h1>
              <div className="mt-1 flex items-center gap-2 text-[10px]">
                <span className="font-semibold uppercase tracking-[0.18em] text-[#D4AF7A]">
                  Inventory Management System
                </span>
                <span className="hidden md:inline text-white/20">•</span>
                <span
                  className="hidden md:inline text-slate-400 tabular-nums"
                  title="Terakhir disinkronkan"
                >
                  {formatDateTime(lastUpdated)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canUseQrScanner && onOpenGlobalScanner ? (
              <button
                type="button"
                onClick={onOpenGlobalScanner}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D3E] border border-[#B5895A]/45 px-3 py-1.5 text-xs font-semibold text-[#FAF9F5] transition hover:bg-[#145254] cursor-pointer"
              >
                <QrCode className="h-3.5 w-3.5 text-[#D4AF7A]" />
                <span>Scan QR Cepat</span>
              </button>
            ) : null}

            {/* Manajemen User & Role — Eksklusif Owner */}
            {roleMeta.canManageUsers ? (
              <button
                type="button"
                onClick={onOpenUserManagement}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#B5895A]/35 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#FAF9F5] transition hover:bg-white/10 cursor-pointer"
              >
                <Users className="h-3.5 w-3.5 text-[#D4AF7A]" />
                <span>Kelola User & Role</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={onResetSandbox}
              title="Kembalikan data simulasi awal"
              className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">Reset Simulasi</span>
            </button>

            <div className="h-5 w-px bg-white/15 hidden sm:block" />

            <div className="flex items-center gap-2.5 pl-0.5">
              <div className="text-right hidden md:block">
                <div className="text-xs font-semibold text-[#FAF9F5] leading-none">
                  {currentUser.fullName}
                </div>
                <div className="mt-1 text-[10px] text-[#C4BDB0] leading-none">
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

      {/* Bar Navigasi Terpadu + Indikator Role & Privasi Ringkas */}
      <div className="mx-auto flex max-w-7xl flex-wrap lg:flex-nowrap items-center justify-between gap-2 px-4 py-1.5 sm:px-6">
        <nav
          className="min-w-0 flex-1 flex items-center gap-1 overflow-x-auto py-0.5"
          aria-label="Modul Navigasi"
        >
          {visibleTabs.map((tab) => {
            const isActive = tab.id === activeTab;
            const isSeparateInv = tab.moduleGroup === 'inventory_acc';
            return (
              <button
                key={tab.id}
                type="button"
                title={tab.label}
                onClick={() => onSelectTab(tab.id)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  isActive
                    ? 'bg-[#0F3D3E] text-[#FAF9F5] shadow-2xs'
                    : isSeparateInv
                      ? 'border border-[#D8D1C2] bg-[#F3EFE6] text-[#2A2E32] hover:border-[#0F3D3E]'
                      : 'border border-transparent text-[#4A5056] hover:bg-[#EEEAE0] hover:text-[#14171A]'
                }`}
              >
                {tab.shortLabel}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 flex items-center gap-1.5">
          <span
            title={roleMeta.label}
            className={`inline-flex items-center rounded-md px-2 py-1 text-[11px] font-semibold leading-none ${roleMeta.badgeClass}`}
          >
            {roleMeta.shortLabel}
          </span>
          {roleMeta.canViewFinancials ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold leading-none text-emerald-900">
              <ShieldCheck className="h-3 w-3 text-emerald-700" />
              <span>Akses Finansial</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-md border border-[#DFCBB0] bg-[#F7F1E6] px-2 py-1 text-[11px] font-semibold leading-none text-[#78532B]">
              <Lock className="h-3 w-3 text-[#9B6E3C]" />
              <span>Mode Operasional</span>
            </span>
          )}
        </div>
      </div>
    </header>
  );
};
