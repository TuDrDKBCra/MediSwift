import { useState, useMemo, useEffect, useRef, type FormEvent } from 'react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import type { Theme } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { SessionIdentity } from '../../types/comms';
import type { StaffMember, StaffRole } from '../../types/staff';
import {
  STAFF_ROLE_LABELS,
  STAFF_TURNO_LABELS,
  CLINICAL_AREAS,
} from '../../types/staff';
import {
  Settings,
  X,
  User,
  ShieldCheck,
  Search,
  Plus,
  Edit2,
  Trash2,
  CheckCircle,
  XCircle,
  Zap,
  Clock,
  Award,
  AlertTriangle,
  KeyRound,
  RotateCcw,
} from '../../constants/icons';
import { canPerform, ROLE_LABELS } from '../../constants/permissions';
import { StaffEditModal, StaffDeleteModal } from './StaffAdminModals';

export type SettingsTab = 'perfil' | 'personal' | 'seguridad';

export interface AccountSettingsModalProps {
  theme: Theme;
  profile: UserProfile;
  identity: SessionIdentity | null;
  staff: StaffMember[];
  onClose: () => void;
  onSaveProfile: (patch: {
    nombre?: string;
    telefono?: string;
    area?: string;
    cedulaProfesional?: string;
    especialidad?: string;
  }) => Promise<void>;
  onAddStaff?: (data: Omit<StaffMember, 'id' | 'createdAt' | 'updatedAt'>) => Promise<any>;
  onUpdateStaff?: (id: string, patch: Partial<StaffMember>) => Promise<any>;
  onToggleActiveStaff?: (id: string) => Promise<any>;
  onDeleteStaff?: (id: string) => Promise<any>;
  onChangeIdentity: () => void;
  onClearIdentity?: () => void;
  onSelectIdentity?: (
    staffId: string,
    staffNombre: string,
    area?: string,
    cedulaProfesional?: string,
    especialidad?: string,
  ) => void;
  onChangePassword?: () => void;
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
  onUpdateStaff,
  onToggleActiveStaff,
  onDeleteStaff,
  onChangeIdentity,
  onClearIdentity,
  onSelectIdentity,
  onChangePassword,
  onScheduleSuspension,
  onCancelSuspension,
  systemMessage,
}: AccountSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('perfil');
  const [profileError, setProfileError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(true, dialogRef, { onEscape: onClose });

  const [nombre, setNombre] = useState(profile.nombre);
  const [telefono, setTelefono] = useState(profile.telefono ?? '');
  const [area, setArea] = useState(profile.area ?? '');
  const [cedulaProfesional, setCedulaProfesional] = useState(profile.cedulaProfesional ?? '');
  const [especialidad, setEspecialidad] = useState(profile.especialidad ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState<string>('all');
  const [filterTurno, setFilterTurno] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingStaff, setDeletingStaff] = useState<StaffMember | null>(null);

  const [suspendMsg, setSuspendMsg] = useState('');

  const canManageStaff = canPerform(profile.role, 'manageStaff') || profile.role === 'administradora';
  const canSystem = canPerform(profile.role, 'manageSystemControl');

  useEffect(() => {
    setNombre(profile.nombre);
    setTelefono(profile.telefono ?? '');
    setArea(profile.area ?? '');
    setCedulaProfesional(profile.cedulaProfesional ?? '');
    setEspecialidad(profile.especialidad ?? '');
  }, [profile.nombre, profile.telefono, profile.area, profile.cedulaProfesional, profile.especialidad]);

  useEffect(() => {
    if (!canManageStaff && activeTab === 'personal') setActiveTab('perfil');
  }, [canManageStaff, activeTab]);

  const filteredStaff = useMemo(() => {
    return staff.filter((member) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = member.nombre.toLowerCase().includes(q);
        const matchesCedula = member.cedulaProfesional?.toLowerCase().includes(q);
        const matchesSpecialty = member.especialidad?.toLowerCase().includes(q);
        const matchesRole = (STAFF_ROLE_LABELS[member.rol] || '').toLowerCase().includes(q);
        const matchesArea = (member.area || '').toLowerCase().includes(q);
        if (!matchesName && !matchesCedula && !matchesSpecialty && !matchesRole && !matchesArea) {
          return false;
        }
      }

      if (filterRole !== 'all') {
        const aliases: Record<string, string[]> = {
          recepcion: ['recepcion', 'recepcionista'],
          coordinacion: ['coordinacion', 'coordinadora_seguros'],
          direccion: ['direccion', 'director', 'administradora'],
        };
        const allowed = aliases[filterRole] ?? [filterRole];
        if (!allowed.includes(member.rol) && member.role !== filterRole) {
          return false;
        }
      }

      if (filterTurno !== 'all') {
        if (member.turno !== filterTurno) {
          return false;
        }
      }

      if (filterStatus === 'active' && !member.activo) return false;
      if (filterStatus === 'inactive' && member.activo) return false;

      return true;
    });
  }, [staff, searchQuery, filterRole, filterTurno, filterStatus]);

  const stats = useMemo(() => {
    const total = staff.length;
    const active = staff.filter((s) => s.activo).length;
    const medicos = staff.filter((s) => s.rol === 'medico' || s.rol === 'cirujano' || s.rol === 'especialista').length;
    const enfermeria = staff.filter((s) => s.rol === 'enfermeria').length;
    const quickSwitch = staff.filter((s) => s.activo && s.isQuickSwitch).length;
    return { total, active, medicos, enfermeria, quickSwitch };
  }, [staff]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setSavingProfile(true);
    try {
      await onSaveProfile({
        nombre,
        telefono,
        area,
        cedulaProfesional,
        especialidad,
      });
      onClose();
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'No se pudo guardar el perfil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleOpenAddStaff = () => {
    setEditingStaff(null);
    setIsEditModalOpen(true);
  };

  const handleOpenEditStaff = (member: StaffMember) => {
    setEditingStaff(member);
    setIsEditModalOpen(true);
  };

  const handleOpenDeleteStaff = (member: StaffMember) => {
    setDeletingStaff(member);
    setIsDeleteModalOpen(true);
  };

  const handleSaveStaffMember = async (
    data: Omit<StaffMember, 'id' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (editingStaff) {
      if (onUpdateStaff) {
        await onUpdateStaff(editingStaff.id, data);
      }
    } else {
      if (onAddStaff) {
        await onAddStaff(data);
      }
    }
  };

  const handleToggleActive = async (member: StaffMember) => {
    if (onToggleActiveStaff) {
      await onToggleActiveStaff(member.id);
    } else if (onUpdateStaff) {
      await onUpdateStaff(member.id, { activo: !member.activo });
    }
  };

  const handleConfirmDelete = async () => {
    if (deletingStaff && onDeleteStaff) {
      await onDeleteStaff(deletingStaff.id);
    }
  };

  const getRoleBadgeColor = (rol: StaffRole) => {
    switch (rol) {
      case 'medico':
      case 'cirujano':
      case 'especialista':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'enfermeria':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'recepcion':
      case 'recepcionista':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'coordinacion':
      case 'coordinadora_seguros':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800';
      case 'direccion':
      case 'director':
        return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
      case 'farmacia':
        return 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800';
      default:
        return 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-settings-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          ref={dialogRef}
          className={`w-full max-w-4xl rounded-2xl border shadow-2xl max-h-[92vh] flex flex-col overflow-hidden ${theme.panel}`}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-mdc-blue/10 text-mdc-blue dark:bg-sky-900/30 dark:text-sky-400">
                <Settings className="w-6 h-6" strokeWidth={1.75} />
              </div>
              <div>
                <h2 id="account-settings-title" className={`text-lg font-bold ${theme.text}`}>
                  Configuración de cuenta
                </h2>
                <p className={`text-xs ${theme.muted}`}>
                  Gestione sus credenciales de firma digital, subcuentas clínicas y roles
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Cerrar configuración de cuenta"
            >
              <X className="w-5 h-5" aria-hidden />
            </button>
          </div>

          {/* Tab Navigation */}
          <div
            className="flex items-center gap-2 px-6 pt-3 border-b bg-slate-50/50 dark:bg-slate-900/40 shrink-0 overflow-x-auto"
            role="tablist"
            aria-label="Apartados de configuración de cuenta"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'perfil'}
              onClick={() => setActiveTab('perfil')}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all min-h-[44px] ${
                activeTab === 'perfil'
                  ? 'border-mdc-blue text-mdc-blue dark:border-sky-400 dark:text-sky-400'
                  : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <Award className="w-4 h-4" aria-hidden />
              <span>Mi perfil</span>
            </button>

            {canManageStaff && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'personal'}
                onClick={() => setActiveTab('personal')}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all min-h-[44px] ${
                  activeTab === 'personal'
                    ? 'border-mdc-blue text-mdc-blue dark:border-sky-400 dark:text-sky-400'
                    : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                <User className="w-4 h-4" aria-hidden />
                <span>Personal ({stats.total})</span>
              </button>
            )}

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'seguridad'}
              onClick={() => setActiveTab('seguridad')}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all min-h-[44px] ${
                activeTab === 'seguridad'
                  ? 'border-mdc-blue text-mdc-blue dark:border-sky-400 dark:text-sky-400'
                  : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <ShieldCheck className="w-4 h-4" aria-hidden />
              <span>Seguridad</span>
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6">
            {/* TAB 1: GESTIÓN DE PERSONAL Y SUBCUENTAS */}
            {activeTab === 'personal' && (
              <div className="space-y-5">
                {/* Stats Glance Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl border bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700">
                    <span className={`block text-[11px] font-semibold ${theme.muted}`}>Plantilla Total</span>
                    <span className={`text-lg font-bold ${theme.text}`}>{stats.total} personal</span>
                  </div>
                  <div className="p-3 rounded-xl border bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/40">
                    <span className="block text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">Activos en Servicio</span>
                    <span className="text-lg font-bold text-emerald-800 dark:text-emerald-300">{stats.active} disponibles</span>
                  </div>
                  <div className="p-3 rounded-xl border bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/40">
                    <span className="block text-[11px] font-semibold text-blue-700 dark:text-blue-400">Cuerpo Médico</span>
                    <span className="text-lg font-bold text-blue-800 dark:text-blue-300">{stats.medicos} médicos</span>
                  </div>
                  <div className="p-3 rounded-xl border bg-purple-50 dark:bg-purple-950/20 border-purple-200 dark:border-purple-900/40">
                    <span className="block text-[11px] font-semibold text-purple-700 dark:text-purple-400">Cambio Rápido</span>
                    <span className="text-lg font-bold text-purple-800 dark:text-purple-300">{stats.quickSwitch} en cabecera</span>
                  </div>
                </div>

                {/* Action Bar & Filters */}
                <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar por nombre, especialidad, cédula o área..."
                      className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs ${theme.input}`}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={filterRole}
                      onChange={(e) => setFilterRole(e.target.value)}
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold ${theme.input}`}
                    >
                      <option value="all">Todos los roles</option>
                      <option value="medico">Médicos</option>
                      <option value="cirujano">Cirujanos</option>
                      <option value="especialista">Especialistas</option>
                      <option value="enfermeria">Enfermería</option>
                      <option value="recepcion">Recepción</option>
                      <option value="coordinacion">Aseguradoras</option>
                      <option value="direccion">Dirección</option>
                      <option value="farmacia">Farmacia</option>
                    </select>

                    <select
                      value={filterTurno}
                      onChange={(e) => setFilterTurno(e.target.value)}
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold ${theme.input}`}
                    >
                      <option value="all">Todos los turnos</option>
                      <option value="matutino">Matutino</option>
                      <option value="vespertino">Vespertino</option>
                      <option value="nocturno_a">Nocturno A</option>
                      <option value="nocturno_b">Nocturno B</option>
                      <option value="jornada_acumulada">Jornada Acumulada</option>
                      <option value="rotatorio">Rotatorio</option>
                    </select>

                    <select
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value as any)}
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold ${theme.input}`}
                    >
                      <option value="all">Todos los estados</option>
                      <option value="active">Solo Activos</option>
                      <option value="inactive">Solo Inactivos</option>
                    </select>

                    {canManageStaff && (
                      <button
                        type="button"
                        onClick={handleOpenAddStaff}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-mdc-blue hover:bg-mdc-blue/90 text-white text-xs font-bold shadow-sm transition-all"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Alta de Personal</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Staff Roster Table */}
                <div className="rounded-xl border overflow-hidden border-slate-200 dark:border-slate-700">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100/70 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 uppercase font-bold text-[10px] tracking-wider">
                          <th className="py-3 px-4">Personal / Especialidad</th>
                          <th className="py-3 px-3">Rol & Turno</th>
                          <th className="py-3 px-3">Cédula Profesional</th>
                          <th className="py-3 px-3">Áreas Asignadas</th>
                          <th className="py-3 px-3 text-center">Estado</th>
                          <th className="py-3 px-4 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {filteredStaff.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-slate-500">
                              No se encontraron registros de personal con los filtros seleccionados.
                            </td>
                          </tr>
                        ) : (
                          filteredStaff.map((member) => (
                            <tr
                              key={member.id}
                              className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                            >
                              {/* Nombre & Especialidad */}
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 shrink-0 text-xs">
                                    {member.nombre.replace(/^(Dr\.|Dra\.|Enf\.|Lic\.|Q\.F\.B\.)\s*/i, '').charAt(0)}
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <span className={`font-bold text-sm ${theme.text}`}>
                                        {member.nombre}
                                      </span>
                                      {member.isQuickSwitch && (
                                        <span
                                          title="Habilitado para cambio rápido en sesión"
                                          className="p-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                                        >
                                          <Zap className="w-3 h-3" />
                                        </span>
                                      )}
                                    </div>
                                    {member.especialidad ? (
                                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {member.especialidad}
                                      </span>
                                    ) : (
                                      <span className="text-[11px] text-slate-400 dark:text-slate-500 italic">
                                        Sin especialidad registrada
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* Rol & Turno */}
                              <td className="py-3 px-3">
                                <div className="space-y-1">
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border ${getRoleBadgeColor(
                                      member.rol,
                                    )}`}
                                  >
                                    {STAFF_ROLE_LABELS[member.rol] || member.rolLabel || member.rol}
                                  </span>
                                  {member.turno && (
                                    <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                                      <Clock className="w-3 h-3 shrink-0" />
                                      <span>{STAFF_TURNO_LABELS[member.turno]?.split('(')[0] || member.turno}</span>
                                    </div>
                                  )}
                                </div>
                              </td>

                              {/* Cédula Profesional */}
                              <td className="py-3 px-3">
                                {member.cedulaProfesional ? (
                                  <span className="font-mono text-xs font-semibold px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                                    {member.cedulaProfesional}
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-slate-400 italic">No requerida</span>
                                )}
                              </td>

                              {/* Áreas Asignadas */}
                              <td className="py-3 px-3">
                                <div className="flex flex-wrap gap-1 max-w-[200px]">
                                  {(member.areasAsignadas && member.areasAsignadas.length > 0
                                    ? member.areasAsignadas
                                    : member.area
                                    ? [member.area]
                                    : []
                                  ).map((areaId) => {
                                    const areaObj = CLINICAL_AREAS.find((a) => a.id === areaId);
                                    return (
                                      <span
                                        key={areaId}
                                        className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium"
                                      >
                                        {areaObj?.label || areaId}
                                      </span>
                                    );
                                  })}
                                </div>
                              </td>

                              {/* Estado Toggle */}
                              <td className="py-3 px-3 text-center">
                                <button
                                  type="button"
                                  disabled={!canManageStaff}
                                  onClick={() => handleToggleActive(member)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all ${
                                    member.activo
                                      ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300'
                                      : 'bg-slate-200 text-slate-600 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-400'
                                  } ${!canManageStaff ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'}`}
                                >
                                  {member.activo ? (
                                    <>
                                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                      <span>Activo</span>
                                    </>
                                  ) : (
                                    <>
                                      <XCircle className="w-3.5 h-3.5 text-slate-400" />
                                      <span>Inactivo</span>
                                    </>
                                  )}
                                </button>
                              </td>

                              {/* Acciones */}
                              <td className="py-3 px-4 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  {canManageStaff && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEditStaff(member)}
                                        title="Editar datos del personal"
                                        className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                                      >
                                        <Edit2 className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenDeleteStaff(member)}
                                        title="Eliminar personal"
                                        className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 transition-colors"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: MI PERFIL Y CREDENCIALES */}
            {activeTab === 'perfil' && (
              <form onSubmit={handleSaveProfile} className="space-y-4 max-w-xl">
                <div className="p-4 rounded-xl border bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-700 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-mdc-blue text-white flex items-center justify-center font-bold text-lg">
                    {profile.nombre.charAt(0)}
                  </div>
                  <div>
                    <h3 className={`font-bold text-base ${theme.text}`}>{profile.nombre}</h3>
                    <p className={`text-xs ${theme.muted}`}>
                      {ROLE_LABELS[profile.role]} · {profile.email}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                      Nombre de la Cuenta
                    </label>
                    <input
                      type="text"
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      placeholder="Nombre completo del profesional o usuario"
                      className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                        Cédula Profesional
                      </label>
                      <input
                        type="text"
                        value={cedulaProfesional}
                        onChange={(e) => setCedulaProfesional(e.target.value)}
                        placeholder="Número oficial de cédula profesional"
                        className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                      />
                    </div>

                    <div>
                      <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                        Especialidad Médica
                      </label>
                      <input
                        type="text"
                        value={especialidad}
                        onChange={(e) => setEspecialidad(e.target.value)}
                        placeholder="Especialidad o área clínica"
                        className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                        Teléfono
                      </label>
                      <input
                        type="text"
                        value={telefono}
                        onChange={(e) => setTelefono(e.target.value)}
                        placeholder="Teléfono a 10 dígitos"
                        className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                      />
                    </div>

                    <div>
                      <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                        Área Hospitalaria
                      </label>
                      <input
                        type="text"
                        value={area}
                        onChange={(e) => setArea(e.target.value)}
                        placeholder="Servicio o departamento asignado"
                        className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                      />
                    </div>
                  </div>
                </div>

                {profileError && (
                  <p className="text-sm text-rose-600 dark:text-rose-400" role="alert">
                    {profileError}
                  </p>
                )}
                <div className="flex items-center justify-end gap-3 pt-4 border-t">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2.5 rounded-xl bg-mdc-blue hover:bg-mdc-blue/90 text-white text-sm font-bold shadow-md transition-all disabled:opacity-50"
                  >
                    {savingProfile ? 'Guardando…' : 'Guardar Perfil'}
                  </button>
                </div>
              </form>
            )}

            {/* TAB 3: SEGURIDAD Y TURNOS */}
            {activeTab === 'seguridad' && (
              <div className="space-y-5 max-w-xl">
                {/* Tarjeta 1: Identidad de Turno y Cambio Rápido */}
                <div className={`p-4 rounded-xl border space-y-3 ${theme.panelAlt}`}>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className={`text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                      Identidad de Turno
                    </h4>
                    {identity ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold">
                        Subcuenta en Turno
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 text-[10px] font-bold">
                        Cuenta Titular Activa
                      </span>
                    )}
                  </div>

                  {identity ? (
                    <div className="space-y-1">
                      <p className={`text-base font-bold ${theme.text}`}>{identity.staffNombre}</p>
                      <p className={`text-xs ${theme.muted}`}>
                        {[identity.especialidad, identity.area, identity.cedulaProfesional ? `Céd: ${identity.cedulaProfesional}` : '']
                          .filter(Boolean)
                          .join(' · ') || `Operando bajo la cuenta de ${profile.nombre}`}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p className={`text-sm font-semibold ${theme.text}`}>{profile.nombre}</p>
                      <p className={`text-xs ${theme.muted}`}>
                        Puede mantener su cuenta titular o conmutar a una subcuenta de personal registrada para registrar su firma digital y notas de turno.
                      </p>
                    </div>
                  )}

                  {/* Cambio rápido en 1 clic si hay subcuentas habilitadas */}
                  {onSelectIdentity && staff.filter((s) => s.activo && s.isQuickSwitch).length > 0 && (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-1.5">
                      <span className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${theme.muted}`}>
                        <Zap className="w-3 h-3 text-amber-500" />
                        Cambio Rápido de Turno
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {staff
                          .filter((s) => s.activo && s.isQuickSwitch)
                          .map((member) => {
                            const isCurrent = identity?.staffId === member.id;
                            return (
                              <button
                                key={member.id}
                                type="button"
                                onClick={() => {
                                  const memberArea =
                                    member.area ||
                                    (member.areasAsignadas && member.areasAsignadas[0]) ||
                                    undefined;
                                  onSelectIdentity(
                                    member.id,
                                    member.nombre,
                                    memberArea,
                                    member.cedulaProfesional,
                                    member.especialidad,
                                  );
                                }}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                                  isCurrent
                                    ? 'bg-mdc-blue text-white border-mdc-blue shadow-xs'
                                    : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:border-mdc-blue'
                                }`}
                              >
                                <User className="w-3 h-3 shrink-0" />
                                <span>{member.nombre}</span>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onChangeIdentity}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-mdc-blue hover:bg-mdc-blue/90 text-white text-xs font-bold shadow-xs transition cursor-pointer min-h-[40px]"
                    >
                      <User className="w-3.5 h-3.5" />
                      <span>Seleccionar / Cambiar Identidad de Turno</span>
                    </button>
                    {identity && onClearIdentity && (
                      <button
                        type="button"
                        onClick={onClearIdentity}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer min-h-[40px]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Volver a cuenta titular ({profile.nombre})</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Tarjeta 2: Seguridad de la Cuenta */}
                {!profile.isDemoAccount && onChangePassword && (
                  <div className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${theme.panelAlt}`}>
                    <div>
                      <h4 className={`text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                        Seguridad de la Cuenta
                      </h4>
                      <p className={`text-xs mt-0.5 ${theme.text}`}>
                        Actualice la contraseña de inicio de sesión de su cuenta institucional.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onChangePassword}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 transition cursor-pointer min-h-[40px]"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-sky-500" />
                      <span>Cambiar contraseña</span>
                    </button>
                  </div>
                )}

                {/* Tarjeta 3: Control del Sistema */}
                {canSystem && onScheduleSuspension && (
                  <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 space-y-3">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                      <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                        Control del Sistema (Desarrollador / Administrador)
                      </h4>
                    </div>
                    {systemMessage && (
                      <p className="text-xs text-amber-800 dark:text-amber-300 p-2.5 rounded-lg bg-amber-100/60 dark:bg-amber-900/40 font-semibold">
                        Aviso activo: {systemMessage}
                      </p>
                    )}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="sys-suspend-msg"
                        className="block text-xs font-bold text-amber-900 dark:text-amber-200"
                      >
                        Mensaje de aviso o mantenimiento programado
                      </label>
                      <textarea
                        id="sys-suspend-msg"
                        value={suspendMsg}
                        onChange={(e) => setSuspendMsg(e.target.value)}
                        placeholder="Escriba el motivo del mantenimiento o aviso para los usuarios..."
                        className={`w-full px-3 py-2 rounded-lg border text-xs ${theme.input}`}
                        rows={2}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={!suspendMsg.trim()}
                        onClick={() => suspendMsg.trim() && onScheduleSuspension(suspendMsg)}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        Programar Suspensión
                      </button>
                      {Boolean(systemMessage) && onCancelSuspension && (
                        <button
                          type="button"
                          onClick={onCancelSuspension}
                          className="px-3 py-1.5 rounded-lg border border-emerald-600 text-emerald-700 dark:text-emerald-400 text-xs font-bold hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                        >
                          Cancelar Suspensión
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Staff Add/Edit Modal */}
      <StaffEditModal
        theme={theme}
        isOpen={isEditModalOpen}
        initialData={editingStaff}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditingStaff(null);
        }}
        onSave={handleSaveStaffMember}
      />

      {/* Staff Delete Modal */}
      <StaffDeleteModal
        theme={theme}
        isOpen={isDeleteModalOpen}
        staff={deletingStaff}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeletingStaff(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
