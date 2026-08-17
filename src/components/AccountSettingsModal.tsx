import { useState, type FormEvent } from 'react';
import type { Theme } from '../types';
import type { UserProfile } from '../types/auth';
import type { SessionIdentity, StaffMember } from '../types/comms';
import { Settings, X } from '../constants/icons';
import { canPerform, ROLE_LABELS } from '../constants/permissions';
import type { UserRole } from '../types/auth';

interface Props {
  theme: Theme;
  profile: UserProfile;
  identity: SessionIdentity | null;
  staff: StaffMember[];
  onClose: () => void;
  onSaveProfile: (patch: { nombre?: string; telefono?: string; area?: string }) => Promise<void>;
  onAddStaff: (data: { nombre: string; role: UserProfile['role']; area?: string }) => Promise<void>;
  onChangeIdentity: () => void;
  onScheduleSuspension?: (message: string) => Promise<void>;
  onCancelSuspension?: () => Promise<void>;
  systemMessage?: string;
}

export function AccountSettingsModal({
  theme,
  profile,
  identity,
  staff,
  onClose,
  onSaveProfile,
  onAddStaff,
  onChangeIdentity,
  onScheduleSuspension,
  onCancelSuspension,
  systemMessage,
}: Props) {
  const [nombre, setNombre] = useState(profile.nombre);
  const [telefono, setTelefono] = useState(profile.telefono ?? '');
  const [area, setArea] = useState(profile.area ?? '');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<UserRole>('recepcionista');
  const [newStaffArea, setNewStaffArea] = useState('');
  const [suspendMsg, setSuspendMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const canManageStaff = canPerform(profile.role, 'manageStaff');
  const canSystem = canPerform(profile.role, 'manageSystemControl');

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile({ nombre, telefono, area });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <form onSubmit={handleSave} className={`w-full max-w-lg rounded-xl border p-5 shadow-xl max-h-[90vh] overflow-y-auto ${theme.panel}`}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-mdc-blue" strokeWidth={1.75} />
            <h2 className={`text-lg font-bold ${theme.text}`}>Configuración de cuenta</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:opacity-70"><X className="w-5 h-5" /></button>
        </div>

        {identity && (
          <div className={`mb-4 p-3 rounded-lg border ${theme.panelAlt} text-sm`}>
            <p className={theme.muted}>Identidad activa en esta sesión:</p>
            <p className={`font-bold ${theme.text}`}>{identity.staffNombre}</p>
            {identity.area && <p className={theme.muted}>{identity.area}</p>}
            <button type="button" onClick={onChangeIdentity} className="text-xs text-mdc-blue font-semibold mt-2 hover:underline">
              Cambiar empleado/a de turno
            </button>
          </div>
        )}

        <div className="space-y-3 mb-4">
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre de la cuenta" className={`w-full px-3 py-2 border rounded ${theme.input}`} />
          <input value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Teléfono" className={`w-full px-3 py-2 border rounded ${theme.input}`} />
          <input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Área / departamento" className={`w-full px-3 py-2 border rounded ${theme.input}`} />
        </div>

        {canManageStaff && (
          <div className={`mb-4 p-3 rounded-lg border ${theme.border}`}>
            <h3 className={`text-sm font-bold mb-2 ${theme.text}`}>Directorio de personal ({staff.length})</h3>
            <div className="flex flex-wrap gap-2 mb-2">
              <input value={newStaffName} onChange={(e) => setNewStaffName(e.target.value)} placeholder="Nombre del empleado" className={`flex-1 min-w-[120px] px-2 py-1.5 border rounded text-sm ${theme.input}`} />
              <select value={newStaffRole} onChange={(e) => setNewStaffRole(e.target.value as UserRole)} className={`px-2 py-1.5 border rounded text-sm ${theme.input}`}>
                {(Object.keys(ROLE_LABELS) as UserRole[]).filter((r) => r !== 'administradora').map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </select>
              <input value={newStaffArea} onChange={(e) => setNewStaffArea(e.target.value)} placeholder="Área" className={`w-24 px-2 py-1.5 border rounded text-sm ${theme.input}`} />
              <button
                type="button"
                className="his-btn-secondary text-xs"
                onClick={async () => {
                  if (!newStaffName.trim()) return;
                  await onAddStaff({ nombre: newStaffName, role: newStaffRole, area: newStaffArea || undefined });
                  setNewStaffName('');
                  setNewStaffArea('');
                }}
              >
                + Agregar
              </button>
            </div>
            <ul className={`max-h-32 overflow-y-auto text-xs space-y-1 mb-2 ${theme.muted}`}>
              {staff.map((s) => (
                <li key={s.id} className="flex justify-between gap-2">
                  <span className={theme.text}>{s.nombre}</span>
                  <span>{ROLE_LABELS[s.role]}{s.area ? ` · ${s.area}` : ''}</span>
                </li>
              ))}
            </ul>
            <p className={`text-[11px] ${theme.muted}`}>El personal se asigna por rol al iniciar sesión para rastrear cada movimiento.</p>
          </div>
        )}

        {canSystem && onScheduleSuspension && (
          <div className="mb-4 p-3 rounded-lg border border-amber-400/50 bg-amber-50 dark:bg-amber-950/30">
            <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200 mb-2">Control del sistema (desarrollador)</h3>
            {systemMessage && <p className="text-xs text-amber-800 dark:text-amber-300 mb-2">{systemMessage}</p>}
            <textarea value={suspendMsg} onChange={(e) => setSuspendMsg(e.target.value)} placeholder="Motivo del aviso de suspensión (1 semana de anticipación)" className={`w-full px-2 py-1.5 border rounded text-sm mb-2 ${theme.input}`} rows={2} />
            <div className="flex gap-2">
              <button type="button" className="his-btn-secondary text-xs" onClick={() => suspendMsg.trim() && onScheduleSuspension(suspendMsg)}>Programar suspensión</button>
              {onCancelSuspension && <button type="button" className="text-xs text-emerald-700 font-bold" onClick={onCancelSuspension}>Cancelar suspensión</button>}
            </div>
          </div>
        )}

        <div className="flex gap-2 justify-end">
          <button type="button" onClick={onClose} className="his-btn-secondary">Cancelar</button>
          <button type="submit" disabled={saving} className="his-btn-primary">{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </div>
  );
}