import { useState } from 'react';
import type { Theme } from '../types';
import type { UserProfile, UserRole } from '../types/auth';
import { ROLE_LABELS } from '../constants/permissions';
import { Eye, X } from '../constants/icons';

export interface RolePreviewState {
  role: UserRole;
  displayName: string;
  sourceUserId?: string;
}

interface Props {
  theme: Theme;
  users: UserProfile[];
  current: RolePreviewState | null;
  onApply: (preview: RolePreviewState | null) => void;
  onClose: () => void;
}

export function AdminRolePreviewModal({ theme, users, current, onApply, onClose }: Props) {
  const [role, setRole] = useState<UserRole>(current?.role ?? 'recepcionista');
  const [userId, setUserId] = useState(current?.sourceUserId ?? '');

  const usersForRole = users.filter((u) => u.activo && u.role === role);

  const handleApply = () => {
    const selected = usersForRole.find((u) => u.uid === userId);
    onApply({
      role,
      displayName: selected?.nombre ?? ROLE_LABELS[role],
      sourceUserId: selected?.uid,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
      <div className={`w-full max-w-md rounded-xl border p-5 shadow-2xl ${theme.panel}`}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-mdc-teal" strokeWidth={1.75} />
            <h2 className={`text-lg font-bold ${theme.text}`}>Vista previa de interfaz</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:opacity-70"><X className="w-5 h-5" /></button>
        </div>

        <p className={`text-sm mb-4 ${theme.muted}`}>
          Simule la interfaz de otro rol o usuario sin cerrar sesión. Su cuenta sigue siendo administradora.
        </p>

        <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>Tipo de usuario</label>
        <select
          value={role}
          onChange={(e) => { setRole(e.target.value as UserRole); setUserId(''); }}
          className={`w-full px-3 py-2.5 border rounded-lg mb-4 ${theme.input}`}
        >
          {(Object.keys(ROLE_LABELS) as UserRole[]).filter((r) => r !== 'administradora').map((r) => (
            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
          ))}
        </select>

        <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>Usuario existente (opcional)</label>
        <select
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          className={`w-full px-3 py-2.5 border rounded-lg mb-4 ${theme.input}`}
        >
          <option value="">— Solo rol, sin nombre específico —</option>
          {usersForRole.map((u) => (
            <option key={u.uid} value={u.uid}>{u.nombre} ({u.email})</option>
          ))}
        </select>

        <div className="flex flex-wrap gap-2 justify-end">
          {current && (
            <button type="button" onClick={() => { onApply(null); onClose(); }} className="his-btn-secondary text-sm">
              Salir de vista previa
            </button>
          )}
          <button type="button" onClick={onClose} className="his-btn-secondary text-sm">Cancelar</button>
          <button type="button" onClick={handleApply} className="his-btn-primary text-sm">Aplicar vista</button>
        </div>
      </div>
    </div>
  );
}