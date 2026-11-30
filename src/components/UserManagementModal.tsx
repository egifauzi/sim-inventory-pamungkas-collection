import React, { useState } from 'react';
import { X, UserPlus, KeyRound, CheckCircle2, Ban } from 'lucide-react';
import type { RoleId, UserAccount } from '../types/inventory';
import { ROLE_CONFIG } from '../utils/formatters';

interface UserManagementModalProps {
  isOpen: boolean;
  currentUser: UserAccount;
  users: UserAccount[];
  onClose: () => void;
  onAddUser: (payload: Omit<UserAccount, 'id' | 'createdAt'>) => void;
  onUpdateUser: (userId: string, patch: Partial<Pick<UserAccount, 'role' | 'password' | 'isActive' | 'fullName' | 'jobTitle'>>) => void;
}

const ALL_ROLES: RoleId[] = [
  'owner',
  'admin_finance',
  'koordinator_produksi',
  'admin_gudang',
  'admin_produksi',
  'admin_inventory',
];

export const UserManagementModal: React.FC<UserManagementModalProps> = ({
  isOpen,
  currentUser,
  users,
  onClose,
  onAddUser,
  onUpdateUser,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('pamungkas2026');
  const [role, setRole] = useState<RoleId>('admin_produksi');
  const [jobTitle, setJobTitle] = useState('');
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [newPassValue, setNewPassValue] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  if (!isOpen || currentUser.role !== 'owner') return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanEmail = email.trim().toLowerCase();

    if (!fullName.trim() || !cleanEmail || !password.trim()) {
      setFormError('Nama lengkap, email, dan kata sandi awal wajib diisi.');
      return;
    }

    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      setFormError('Alamat email tersebut sudah terdaftar pada akun lain.');
      return;
    }

    onAddUser({
      fullName: fullName.trim(),
      email: cleanEmail,
      password: password.trim(),
      role,
      jobTitle: jobTitle.trim() || ROLE_CONFIG[role].label,
      isActive: true,
    });

    setFullName('');
    setEmail('');
    setPassword('pamungkas2026');
    setJobTitle('');
  };

  const handleConfirmResetPassword = (userId: string) => {
    if (!newPassValue.trim()) return;
    onUpdateUser(userId, { password: newPassValue.trim() });
    setResetTargetId(null);
    setNewPassValue('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-[#D8D4C8] bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E5E2D9] bg-[#14171A] px-6 py-4 text-white">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#8FD3CE]">
              Otoritas Eksklusif Owner
            </span>
            <h2 className="text-lg font-bold">Manajemen Akun User, Role & Kata Sandi</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Form Tambah User Baru */}
          <form
            onSubmit={handleCreate}
            className="rounded-xl border border-[#E3E0D7] bg-[#FAF9F6] p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#16181A]">
              <UserPlus className="h-4 w-4 text-[#0F3D3E]" />
              <span>Tambah Akun Admin / Staf Baru</span>
            </div>

            {formError ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                {formError}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Nama Lengkap Staf
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Rina (Admin Gudang)"
                  className="w-full rounded-lg border border-[#CFCBC0] bg-white px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Email Login
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="rina.gudang@pamungkas.co.id"
                  className="w-full rounded-lg border border-[#CFCBC0] bg-white px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Kata Sandi Awal
                </label>
                <input
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-white px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Role Hak Akses (RBAC)
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as RoleId)}
                  className="w-full rounded-lg border border-[#CFCBC0] bg-white px-3 py-2 text-xs font-semibold"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_CONFIG[r].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16181A] mb-1">
                  Keterangan Jabatan
                </label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Opsional (otomatis terisi jika kosong)"
                  className="w-full rounded-lg border border-[#CFCBC0] bg-white px-3 py-2 text-xs"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#0F3D3E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#145254] cursor-pointer"
                >
                  Simpan Akun Baru
                </button>
              </div>
            </div>
          </form>

          {/* Tabel Daftar Seluruh Akun */}
          <div>
            <h3 className="text-sm font-bold text-[#16181A] mb-3">
              Daftar Pengguna Terdaftar ({users.length} Akun)
            </h3>
            <div className="overflow-x-auto rounded-xl border border-[#E3E0D7]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F6F5F1] text-[#5A6065] uppercase text-[11px] border-b border-[#E3E0D7]">
                  <tr>
                    <th className="px-4 py-3">Nama & Email</th>
                    <th className="px-4 py-3">Role / Hak Akses</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Kata Sandi / Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE7DF] bg-white">
                  {users.map((u) => {
                    const isSelf = u.id === currentUser.id;
                    return (
                      <tr key={u.id} className={!u.isActive ? 'bg-slate-50 opacity-65' : ''}>
                        <td className="px-4 py-3">
                          <div className="font-bold text-[#16181A]">{u.fullName}</div>
                          <div className="font-mono text-[11px] text-[#5A6065]">{u.email}</div>
                          <div className="text-[11px] text-[#6C7278]">{u.jobTitle}</div>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={u.role}
                            disabled={isSelf}
                            onChange={(e) =>
                              onUpdateUser(u.id, { role: e.target.value as RoleId })
                            }
                            className="rounded-md border border-[#D4D0C5] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                          >
                            {ALL_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_CONFIG[r].label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          {u.isActive ? (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Aktif
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded bg-red-50 border border-red-200 px-2 py-0.5 text-[11px] font-semibold text-red-800">
                              <Ban className="h-3 w-3" />
                              Nonaktif
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {resetTargetId === u.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={newPassValue}
                                onChange={(e) => setNewPassValue(e.target.value)}
                                placeholder="Sandi baru..."
                                className="w-28 rounded border border-[#CFCBC0] px-2 py-1 text-xs font-mono"
                              />
                              <button
                                type="button"
                                onClick={() => handleConfirmResetPassword(u.id)}
                                className="rounded bg-[#0F3D3E] px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                              >
                                Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => setResetTargetId(null)}
                                className="rounded border border-slate-300 px-2 py-1 text-[11px] cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setResetTargetId(u.id);
                                  setNewPassValue(u.password);
                                }}
                                className="inline-flex items-center gap-1 rounded border border-[#D4D0C5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#16181A] hover:bg-[#F6F5F1] cursor-pointer"
                              >
                                <KeyRound className="h-3 w-3" />
                                Reset Sandi
                              </button>
                              {!isSelf ? (
                                <button
                                  type="button"
                                  onClick={() => onUpdateUser(u.id, { isActive: !u.isActive })}
                                  className="rounded border border-[#D4D0C5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5A6065] hover:text-red-700 cursor-pointer"
                                >
                                  {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                                </button>
                              ) : null}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
