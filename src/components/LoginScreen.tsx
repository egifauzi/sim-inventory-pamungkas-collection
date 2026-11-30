import React, { useState } from 'react';
import { Lock, Mail, Eye, EyeOff, ShieldCheck, Database, ArrowRight, AlertCircle } from 'lucide-react';
import type { UserAccount } from '../types/inventory';
import { ROLE_CONFIG } from '../utils/formatters';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface LoginScreenProps {
  users: UserAccount[];
  onAuthenticated: (user: UserAccount) => void;
}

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
    <div className="min-h-screen bg-[#F6F5F1] flex flex-col justify-center px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl overflow-hidden rounded-xl border border-[#DCD8CC] bg-white shadow-sm grid grid-cols-1 lg:grid-cols-12">
        {/* Panel Kiri: Identitas Sistem Operasional Pabrik */}
        <div className="bg-[#14171A] text-white p-8 sm:p-10 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#9BD3CE]">
              <span>Pamungkas Collection • v2.0</span>
            </div>

            <h1 className="mt-6 text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
              Sistem Informasi Manajemen Inventori & Produksi
            </h1>

            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Kendali terpadu bahan baku kain per roll berbasis QR Thermal 58mm, tracking WIP lantai produksi, gudang barang jadi hybrid, serta modul aksesoris & valuasi HPP.
            </p>

            <div className="mt-8 space-y-3.5 border-t border-white/10 pt-6 text-xs text-slate-300">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 text-[#7AC7C0] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Akuntabilitas Penuh (Zero Account Sharing):</strong>{' '}
                  Setiap jabatan login dengan akun pribadi untuk menjaga jejak audit input.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <Lock className="h-4 w-4 text-[#7AC7C0] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Privasi Valuasi & HPP:</strong> Nilai total aset Rupiah dan HPP dikunci khusus untuk Owner dan Admin Finance.
                </span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-emerald-400" />
              {isSupabaseConfigured ? 'Supabase PostgreSQL Aktif' : 'Mode Sandbox Lokal Siap Uji'}
            </span>
            <span>Tasikmalaya</span>
          </div>
        </div>

        {/* Panel Kanan: Form Login & Daftar Akun Pengujian */}
        <div className="p-8 sm:p-10 lg:col-span-7 flex flex-col justify-between bg-white">
          <div>
            <div className="border-b border-[#E8E5DC] pb-4">
              <h2 className="text-xl font-bold text-[#16181A]">Masuk ke Sistem</h2>
              <p className="mt-1 text-xs text-[#5A6065]">
                Gunakan kredensial sesuai divisi kerja Anda di Pamungkas Collection.
              </p>
            </div>

            {errorMsg ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-900">
                <AlertCircle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1.5">
                  Alamat Email Kerja
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-[#6C7278] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@pamungkas.co.id"
                    className="w-full rounded-lg border border-[#CFCBC0] bg-[#FCFBF9] pl-10 pr-3.5 py-2.5 text-sm text-[#16181A] focus:border-[#0F3D3E] focus:bg-white focus:outline-none"
                    autoComplete="username"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1.5">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[#6C7278] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full rounded-lg border border-[#CFCBC0] bg-[#FCFBF9] pl-10 pr-10 py-2.5 text-sm text-[#16181A] focus:border-[#0F3D3E] focus:bg-white focus:outline-none"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6C7278] hover:text-[#16181A]"
                    aria-label="Tampilkan kata sandi"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F3D3E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#145254] disabled:opacity-60 cursor-pointer"
              >
                <span>{loading ? 'Memverifikasi Akses...' : 'Masuk ke Workspace'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Panel Akses Cepat 6 Role untuk Pengujian Sistem */}
            <div className="mt-7 border-t border-[#E8E5DC] pt-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#5A6065]">
                  6 Akun Resmi Sesuai Struktur RBAC Meeting
                </span>
                <button
                  type="button"
                  onClick={() => setShowQuickAccounts((p) => !p)}
                  className="text-xs font-semibold text-[#0F3D3E] hover:underline cursor-pointer"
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
                              ? 'border-[#0F3D3E] bg-[#EEF5F4]'
                              : 'border-[#E3E0D7] bg-[#FAF9F6] hover:border-[#B9B4A6]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-[#16181A] truncate">
                              {acc.fullName}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${rMeta.badgeClass}`}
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
              <p className="mt-2 text-[11px] text-[#6C7278]">
                Klik salah satu kartu jabatan di atas untuk mengisi kredensial uji secara instan, lalu klik <strong>Masuk ke Workspace</strong>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
