import React, { useState } from 'react';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  Database,
  ArrowRight,
  AlertCircle,
  QrCode,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import type { UserAccount } from '../types/inventory';
import { ROLE_CONFIG } from '../utils/formatters';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export interface LoginScreenProps {
  users: UserAccount[];
  onAuthenticated: (user: UserAccount) => void;
}

const AtelierCrest: React.FC<{ className?: string }> = ({ className = 'h-14 w-14' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="pcCrestLoginBg" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#165456" />
        <stop offset="100%" stopColor="#0A2B2C" />
      </linearGradient>
      <linearGradient id="pcCrestLoginGold" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E4C697" />
        <stop offset="50%" stopColor="#B5895A" />
        <stop offset="100%" stopColor="#D4AF7A" />
      </linearGradient>
    </defs>
    {/* Outer Woven Tag Frame */}
    <rect x="2" y="2" width="60" height="60" rx="12" fill="url(#pcCrestLoginBg)" />
    {/* Fine Diagonal Warp & Weft Texture */}
    <path
      d="M12 2L2 12M28 2L2 28M44 2L2 44M62 2L2 62M62 18L18 62M62 34L34 62M62 50L50 62"
      stroke="#D4AF7A"
      strokeOpacity="0.1"
      strokeWidth="0.8"
    />
    <path
      d="M52 2L62 12M36 2L62 28M20 2L62 44M2 2L62 62M2 18L46 62M2 34L30 62M2 50L14 62"
      stroke="#D4AF7A"
      strokeOpacity="0.08"
      strokeWidth="0.8"
    />
    {/* Precision Inner Double-Stitch Border */}
    <rect
      x="6.5"
      y="6.5"
      width="51"
      height="51"
      rx="8.5"
      stroke="url(#pcCrestLoginGold)"
      strokeWidth="1.25"
    />
    <rect
      x="10"
      y="10"
      width="44"
      height="44"
      rx="5.5"
      stroke="#D4AF7A"
      strokeOpacity="0.32"
      strokeWidth="0.75"
      strokeDasharray="2.5 2.5"
    />
    {/* Heritage Tenun Diamond Nodes at Four Axes */}
    <polygon points="32,4.5 34.2,6.5 32,8.5 29.8,6.5" fill="#D4AF7A" />
    <polygon points="32,55.5 34.2,57.5 32,59.5 29.8,57.5" fill="#D4AF7A" />
    <polygon points="6.5,29.8 8.5,32 6.5,34.2 4.5,32" fill="#D4AF7A" />
    <polygon points="57.5,29.8 59.5,32 57.5,34.2 55.5,32" fill="#D4AF7A" />
    {/* Monogram PC */}
    <text
      x="32"
      y="38.5"
      textAnchor="middle"
      fill="#FAF9F5"
      fontFamily="'Cormorant Garamond', Georgia, serif"
      fontWeight="700"
      fontSize="25"
      letterSpacing="-0.8"
    >
      PC
    </text>
    {/* Delicate Thread Underline */}
    <line x1="21" y1="45" x2="29" y2="45" stroke="#B5895A" strokeWidth="0.9" />
    <polygon points="32,43.5 33.5,45 32,46.5 30.5,45" fill="#D4AF7A" />
    <line x1="35" y1="45" x2="43" y2="45" stroke="#B5895A" strokeWidth="0.9" />
  </svg>
);

export const LoginScreen: React.FC<LoginScreenProps> = ({ users, onAuthenticated }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showQuickAccounts, setShowQuickAccounts] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      setErrorMsg('Email dan kata sandi wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (!error && data.user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', data.user.id)
            .single();

          if (profile && profile.is_active) {
            onAuthenticated({
              id: profile.id,
              fullName: profile.full_name,
              email: profile.email,
              password: '',
              role: profile.role,
              jobTitle: ROLE_CONFIG[profile.role as UserAccount['role']]?.label || 'Staf',
              isActive: true,
              createdAt: profile.created_at,
            });
            return;
          }
        }
      }

      // Verifikasi akun terdaftar (Sandbox / Fallback Terproteksi)
      const matched = users.find(
        (u) => u.email.toLowerCase() === cleanEmail && u.password === password
      );

      if (!matched) {
        setErrorMsg('Email atau kata sandi tidak sesuai. Pastikan menggunakan akun pribadi Anda.');
        return;
      }

      if (!matched.isActive) {
        setErrorMsg('Akun ini sedang dinonaktifkan oleh Owner. Hubungi Pak Salas.');
        return;
      }

      onAuthenticated(matched);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (account: UserAccount) => {
    setEmail(account.email);
    setPassword(account.password);
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-[#DCD6C8] bg-white shadow-[0_20px_50px_-24px_rgba(20,23,26,0.18)] grid grid-cols-1 lg:grid-cols-12">
        {/* Panel Kiri: Atelier Brand & Woven Fabric Canvas */}
        <div className="relative overflow-hidden bg-[#14171A] text-white p-8 sm:p-10 lg:col-span-5 flex flex-col justify-between">
          {/* Subtle Forest-Teal & Warm Gold Atmospheric Glow */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 12% 10%, rgba(15, 61, 62, 0.58) 0%, transparent 58%), radial-gradient(circle at 92% 94%, rgba(181, 137, 90, 0.16) 0%, transparent 48%)',
            }}
          />

          {/* Subtle Geometric Fabric-Weave SVG Background Texture */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.075]"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id="atelierWeavePattern"
                width="36"
                height="36"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M0 18H36M18 0V36"
                  stroke="#D4AF7A"
                  strokeWidth="0.6"
                />
                <path
                  d="M18 4L32 18L18 32L4 18Z"
                  fill="none"
                  stroke="#D4AF7A"
                  strokeWidth="0.7"
                />
                <circle cx="18" cy="18" r="1.4" fill="#B5895A" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#atelierWeavePattern)" />
          </svg>

          {/* Subtle Woven Selvedge Edge Accent */}
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden lg:block w-px bg-gradient-to-b from-transparent via-[#B5895A]/45 to-transparent" />

          <div className="relative z-10">
            <div className="flex items-center gap-4">
              <AtelierCrest className="h-14 w-14 shrink-0 shadow-md" />
              <div>
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.24em] text-[#D4AF7A]">
                  Inventory Management System
                </p>
                <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#B5895A]" />
                  <span>Precision Atelier Ledger</span>
                </div>
              </div>
            </div>

            <h1 className="font-editorial mt-7 text-4xl sm:text-[42px] font-bold leading-[1.04] text-[#FAF9F5]">
              Pamungkas Collection
            </h1>

            {/* Fine Woven Gold Divider */}
            <div className="mt-6 flex items-center gap-2.5">
              <div className="h-px flex-1 bg-gradient-to-r from-[#B5895A]/70 to-transparent" />
              <span className="h-1.5 w-1.5 rotate-45 bg-[#D4AF7A]" />
              <div className="h-px w-10 bg-[#B5895A]/30" />
            </div>

            {/* 3 High-Signal Feature Bullets */}
            <ul className="mt-7 space-y-3.5 text-[13px] text-[#E6E2D8]">
              <li className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#B5895A]/30 bg-[#0F3D3E]/55 text-[#D4AF7A]">
                  <QrCode className="h-3.5 w-3.5" />
                </span>
                <span className="leading-snug">QR Thermal 58mm per roll kain & barang jadi</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#B5895A]/30 bg-[#0F3D3E]/55 text-[#D4AF7A]">
                  <Layers className="h-3.5 w-3.5" />
                </span>
                <span className="leading-snug">Kontrol WIP cutting, jahit, QC hingga uap</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#B5895A]/30 bg-[#0F3D3E]/55 text-[#D4AF7A]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                </span>
                <span className="leading-snug">Valuasi aset & HPP terproteksi peran RBAC</span>
              </li>
            </ul>
          </div>

          <div className="relative z-10 mt-10 pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-[#D4AF7A]" />
              {isSupabaseConfigured ? 'Supabase PostgreSQL' : 'Mode Sandbox Lokal'}
            </span>
            <span className="tracking-wide text-[#C9C3B6]">Tasikmalaya</span>
          </div>
        </div>

        {/* Panel Kanan: Form Login & Akses Cepat 6 Role */}
        <div className="p-8 sm:p-10 lg:col-span-7 flex flex-col justify-between bg-white">
          <div>
            <div className="border-b border-[#EAE6DC] pb-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#B5895A]">
                Akses Personal • RBAC
              </div>
              <h2 className="mt-1 text-xl font-bold text-[#14171A]">Masuk ke Workspace</h2>
            </div>

            {errorMsg ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900">
                <AlertCircle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#14171A] mb-1.5">
                  Email Kerja
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-[#70757B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@pamungkas.co.id"
                    className="w-full rounded-lg border border-[#D4CFC2] bg-[#FAF9F5] pl-10 pr-3.5 py-2.5 text-sm text-[#14171A] transition focus:border-[#0F3D3E] focus:bg-white focus:outline-none"
                    autoComplete="username"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#14171A] mb-1.5">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[#70757B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full rounded-lg border border-[#D4CFC2] bg-[#FAF9F5] pl-10 pr-10 py-2.5 text-sm text-[#14171A] transition focus:border-[#0F3D3E] focus:bg-white focus:outline-none"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#70757B] hover:text-[#14171A] cursor-pointer"
                    aria-label="Tampilkan kata sandi"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F3D3E] px-4 py-2.5 text-sm font-semibold text-[#FAF9F5] transition hover:bg-[#145254] disabled:opacity-60 cursor-pointer"
              >
                <span>{loading ? 'Memverifikasi...' : 'Masuk ke Workspace'}</span>
                <ArrowRight className="h-4 w-4 text-[#D4AF7A]" />
              </button>
            </form>

            {/* Panel Akses Cepat 6 Role */}
            <div className="mt-7 border-t border-[#EAE6DC] pt-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#5A6065]">
                  Akses Cepat • 6 Role
                </span>
                <button
                  type="button"
                  onClick={() => setShowQuickAccounts((p) => !p)}
                  className="text-xs font-semibold text-[#0F3D3E] hover:text-[#B5895A] transition cursor-pointer"
                >
                  {showQuickAccounts ? 'Sembunyikan' : 'Tampilkan'}
                </button>
              </div>

              {showQuickAccounts ? (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {users
                    .filter((u) => u.isActive)
                    .map((acc) => {
                      const rMeta = ROLE_CONFIG[acc.role];
                      const isSelected = email.toLowerCase() === acc.email.toLowerCase();
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => handleQuickFill(acc)}
                          className={`text-left rounded-lg border px-3 py-2 transition cursor-pointer ${
                            isSelected
                              ? 'border-[#0F3D3E] bg-[#EEF5F4] ring-1 ring-[#B5895A]/45'
                              : 'border-[#E3E0D7] bg-[#FAF9F5] hover:border-[#B5895A]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-bold text-[#14171A] truncate">
                              {acc.fullName}
                            </span>
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${rMeta.badgeClass}`}
                            >
                              {rMeta.shortLabel}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#5A6065] font-mono truncate">
                            {acc.email}
                          </div>
                        </button>
                      );
                    })}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
