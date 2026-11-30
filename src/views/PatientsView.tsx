import { useState, useEffect, useMemo, useCallback, useLayoutEffect, useRef } from 'react';
import { OverlayPortal } from '../components/ui/OverlayPortal';
import { useExclusiveOverlay } from '../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../hooks/useFocusTrap';
import type { Patient, Theme } from '../types';
import { HisPanel } from '../components/ui/HisPanel';
import { formatBirthDate, formatReceptionDateTime } from '../utils/datetime';
import { DateValue } from '../components/ui/DateValue';
import { ageLabel } from '../utils/patientAge';
import { prioridadStyles } from '../theme/hospitalTheme';
import { STATUS_CONFIG } from '../constants/patientStatus';
import { Users, Trash2, AlertTriangle, X, Bed, Download, RotateCcw, Eye, ArrowRight, MoreHorizontal } from '../constants/icons';
import { insurerDisplayName } from '../utils/insurerDisplay';
import { HospitalBedMap } from '../components/census/HospitalBedMap';
import { PatientSearchFilters } from '../components/patients/PatientSearchFilters';
import {
  applyPatientFilters,
  uniqueInsurers,
  financeSnapshot,
  formatMoneyMx,
  EMPTY_PATIENT_FILTERS,
  type PatientFilterState,
} from '../utils/patientSearch';
import { displayFolio } from '../utils/patientFolio';
import { useAuth } from '../hooks/useAuth';

const EN_CURSO = new Set([
  'Registrado',
  'Pendiente de autorización',
  'En toma de signos vitales',
  'En consulta',
  'En espera de medicamentos',
  'En sala de espera',
  'Hospitalizado',
  'Ambulatorio',
]);

function esDeHoy(patient: Patient): boolean {
  const raw = patient.fechaIngreso || '';
  const parsed = new Date(raw);
  const hoy = new Date();
  if (!Number.isNaN(parsed.getTime()) && raw.length > 8) {
    return parsed.getFullYear() === hoy.getFullYear()
      && parsed.getMonth() === hoy.getMonth()
      && parsed.getDate() === hoy.getDate();
  }
  const dia = String(hoy.getDate()).padStart(2, '0');
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  return raw.includes(`${dia}/${mes}/${hoy.getFullYear()}`) || raw.includes(`${hoy.getFullYear()}-${mes}-${dia}`);
}

interface Props {
  patients: Patient[];
  theme: Theme;
  canDelete?: boolean;
  onSelect: (id: string) => void;
  onDeletePatient?: (patientId: string) => Promise<void>;
  onDeletePatientsBulk?: (patientIds: string[]) => Promise<void>;
  onRestorePatient?: (patientId: string) => Promise<void>;
  onPurgePatient?: (patientId: string) => Promise<void>;
  onImportAcheSwift?: () => Promise<{ imported: number; updated: number; total: number }>;
}

export function PatientsView({
  patients,
  theme,
  canDelete = false,
  onSelect,
  onDeletePatient,
  onDeletePatientsBulk,
  onRestorePatient,
  onPurgePatient,
  onImportAcheSwift,
}: Props) {
  const [deletingPatient, setDeletingPatient] = useState<Patient | null>(null);
  const [purgingPatient, setPurgingPatient] = useState<Patient | null>(null);
  const [importingAche, setImportingAche] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isPurging, setIsPurging] = useState(false);
  const [viewMode, setViewMode] = useState<'camas' | 'directorio' | 'papelera'>('directorio');

  useEffect(() => {
    const handleOpenBedCensus = () => {
      setViewMode('camas');
    };
    window.addEventListener('mediswift:open-bed-census', handleOpenBedCensus);
    return () => {
      window.removeEventListener('mediswift:open-bed-census', handleOpenBedCensus);
    };
  }, []);
  const [filters, setFilters] = useState<PatientFilterState>(EMPTY_PATIENT_FILTERS);
  const { profile } = useAuth();
  const [filterScope, setFilterScope] = useState<'hoy' | 'mis_pacientes' | 'todos'>('todos');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeMenuPatientId, setActiveMenuPatientId] = useState<string | null>(null);
  const [menuCoords, setMenuCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);
  const closePatientMenu = useCallback(() => setActiveMenuPatientId(null), []);
  const menuOpen = activeMenuPatientId != null;
  useExclusiveOverlay('patient-row-menu', menuOpen, closePatientMenu);
  useFocusTrap(menuOpen, menuPanelRef, { onEscape: closePatientMenu });

  const openPatientMenu = useCallback((patientId: string, btn: HTMLButtonElement | null) => {
    if (activeMenuPatientId === patientId) {
      setActiveMenuPatientId(null);
      return;
    }
    menuBtnRef.current = btn;
    setActiveMenuPatientId(patientId);
  }, [activeMenuPatientId]);

  useLayoutEffect(() => {
    if (!menuOpen) return;
    const el = menuBtnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const panelW = 208;
    const panelH = 120;
    let left = r.right - panelW;
    if (left < 8) left = 8;
    if (left + panelW > window.innerWidth - 8) left = Math.max(8, window.innerWidth - panelW - 8);
    const preferBelow = r.bottom + panelH + 8 < window.innerHeight;
    const top = preferBelow
      ? Math.min(r.bottom + 4, window.innerHeight - 8)
      : Math.max(8, r.top - panelH - 4);
    setMenuCoords({ top, left });
  }, [menuOpen, activeMenuPatientId]);

  const insurers = useMemo(() => uniqueInsurers(patients), [patients]);

  const filteredPatients = useMemo(() => {
    const nonPurged = patients.filter((p) => !p.purgado);
    if (viewMode === 'papelera') {
      return applyPatientFilters(
        nonPurged.filter((p) => p.anulado || p.papelera || p.deleted),
        { ...filters, estado: 'all' },
        { includeAnulados: true },
      );
    }
    const list = applyPatientFilters(nonPurged, filters);
    if (filterScope === 'hoy') {
      return list.filter((p) => EN_CURSO.has(p.estado) && esDeHoy(p));
    }
    if (filterScope === 'mis_pacientes') {
      const myName = (profile?.nombre || '').toLowerCase().trim();
      return list.filter((p) => {
        const docName = (p.medicoAtencion || '').toLowerCase();
        const enfName = (p.enfermeraAtencion || '').toLowerCase();
        return (myName && (docName.includes(myName) || enfName.includes(myName))) || (!p.medicoAtencion && EN_CURSO.has(p.estado));
      });
    }
    return list;
  }, [patients, filters, viewMode, filterScope, profile]);

  // Manejo de multiselección
  const allFilteredSelected =
    filteredPatients.length > 0 &&
    filteredPatients.every((p) => selectedIds.has(p.id));

  const handleToggleSelectAll = () => {
    if (allFilteredSelected) {
      // Deseleccionar los filtrados
      const next = new Set(selectedIds);
      filteredPatients.forEach((p) => next.delete(p.id));
      setSelectedIds(next);
    } else {
      // Seleccionar todos los filtrados
      const next = new Set(selectedIds);
      filteredPatients.forEach((p) => next.add(p.id));
      setSelectedIds(next);
    }
  };

  const handleToggleSelectPatient = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const handleConfirmSingleDelete = async () => {
    if (!deletingPatient || !onDeletePatient) return;
    setIsDeleting(true);
    try {
      await onDeletePatient(deletingPatient.id);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deletingPatient.id);
        return next;
      });
      setDeletingPatient(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    setIsDeleting(true);
    try {
      const idsToDelete = Array.from(selectedIds);
      if (onDeletePatientsBulk) {
        await onDeletePatientsBulk(idsToDelete);
      } else if (onDeletePatient) {
        for (const id of idsToDelete) {
          await onDeletePatient(id);
        }
      }
      setSelectedIds(new Set());
      setShowBulkDeleteModal(false);
    } finally {
      setIsDeleting(false);
    }
  };

  const selectedPatientsList = useMemo(() => {
    return patients.filter((p) => selectedIds.has(p.id));
  }, [patients, selectedIds]);

  const openFromList = (id: string) => {
    if (viewMode === 'papelera') return;
    onSelect(id);
  };

  return (
    <div className="space-y-6">
      {/* Encabezado Superior con selector de vista */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Pacientes
          </h1>
          <p className={`text-xs ${theme.muted}`}>
            {viewMode === 'directorio' && filterScope === 'hoy'
              ? `${filteredPatients.length} en curso hoy`
              : `${patients.filter((p) => !p.anulado).length} expedientes`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
        {onImportAcheSwift && (
          <button
            type="button"
            disabled={importingAche}
            onClick={async () => {
              setImportingAche(true);
              try {
                await onImportAcheSwift();
              } finally {
                setImportingAche(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-mdc-teal/15 text-mdc-teal border border-mdc-teal/40 hover:bg-mdc-teal/25 disabled:opacity-60"
          >
            <Download className="w-4 h-4" strokeWidth={1.75} />
            {importingAche ? 'Importando…' : 'Importar historias clínicas'}
          </button>
        )}

        <div className="inline-flex rounded-xl bg-slate-200 dark:bg-slate-800 p-1 border border-slate-300 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setViewMode('directorio')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              viewMode === 'directorio'
                ? 'bg-mdc-blue text-white shadow'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Directorio e Historial</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('camas')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              viewMode === 'camas'
                ? 'bg-mdc-blue text-white shadow'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Bed className="w-4 h-4" />
            <span>Mapa de Camas</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('papelera')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              viewMode === 'papelera'
                ? 'bg-amber-700 text-white shadow'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Trash2 className="w-4 h-4" />
            <span>Papelera</span>
          </button>
        </div>
        </div>
      </div>

      {viewMode === 'camas' ? (
        <HospitalBedMap patients={patients.filter((p) => !p.anulado && !p.purgado)} theme={theme} canDelete={canDelete} onSelectPatient={onSelect} />
      ) : (
        <HisPanel
          title="Directorio e Historial de Pacientes"
          subtitle={
            filterScope === 'hoy'
              ? `${filteredPatients.length} pacientes de hoy, todavía en atención`
              : filterScope === 'mis_pacientes'
              ? `${filteredPatients.length} pacientes de tu guardia`
              : `${filteredPatients.length} registros en total`
          }
          actions={
            viewMode === 'directorio' ? (
              <div className="inline-flex rounded-xl bg-slate-200 dark:bg-slate-800 p-0.5 border border-slate-300 dark:border-slate-700 text-xs">
                <button
                  type="button"
                  onClick={() => setFilterScope('hoy')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition ${
                    filterScope === 'hoy'
                      ? 'bg-white dark:bg-slate-900 text-mdc-blue dark:text-cyan-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Hoy
                </button>
                <button
                  type="button"
                  onClick={() => setFilterScope('mis_pacientes')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition ${
                    filterScope === 'mis_pacientes'
                      ? 'bg-white dark:bg-slate-900 text-mdc-blue dark:text-cyan-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Mis Pacientes
                </button>
                <button
                  type="button"
                  onClick={() => setFilterScope('todos')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition ${
                    filterScope === 'todos'
                      ? 'bg-white dark:bg-slate-900 text-mdc-blue dark:text-cyan-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Todos
                </button>
              </div>
            ) : undefined
          }
        >
          <div className="mb-4 space-y-3">
            <PatientSearchFilters theme={theme} filters={filters} insurers={insurers} onChange={setFilters} />
            <div className="flex items-center gap-2">
              {canDelete && filteredPatients.length > 0 && (
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    allFilteredSelected
                      ? 'bg-blue-500/15 text-mdc-blue border-blue-500/40 dark:text-teal-400 dark:border-teal-500/40'
                      : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title={allFilteredSelected ? 'Deseleccionar todos' : 'Seleccionar todos los visibles'}
                >
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={() => {}}
                    className="w-3.5 h-3.5 rounded text-mdc-blue pointer-events-none"
                  />
                  <span>{allFilteredSelected ? 'Deseleccionar' : 'Seleccionar Todo'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Barra Flotante de Acciones en Lote (Multiselección) */}
          {canDelete && selectedIds.size > 0 && (
            <div className="mb-4 p-3.5 rounded-2xl bg-gradient-to-r from-red-600/15 via-red-500/10 to-amber-500/15 border border-red-500/40 flex flex-wrap items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-red-600 text-white font-bold text-xs flex items-center justify-center min-w-[24px]">
                  {selectedIds.size}
                </span>
                <div>
                  <h4 className="text-xs font-black text-slate-900 dark:text-white">
                    {selectedIds.size} paciente(s) seleccionado(s)
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Privilegio de Administrador: anulación simultánea (papelera, no se destruyen)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 transition"
                >
                  Cancelar Selección
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkDeleteModal(true)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-red-600 hover:bg-red-700 active:bg-red-800 text-white shadow-md transition flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Anular seleccionados ({selectedIds.size})</span>
                </button>
              </div>
            </div>
          )}

          {/* Vista de Tarjetas Táctiles para Móvil */}
          <div className="block md:hidden space-y-3">
            {filteredPatients.map((p) => {
              const { hora, fecha } = formatReceptionDateTime(p.fechaIngreso, p.horaRecepcion);
              const isSelected = selectedIds.has(p.id);

              return (
                <div
                  key={p.id}
                  onClick={() => openFromList(p.id)}
                  className={`p-3.5 rounded-2xl border ${theme.border} ${theme.panelAlt} shadow-xs hover:border-mdc-teal transition cursor-pointer space-y-2 relative ${
                    isSelected ? 'ring-2 ring-red-500 bg-red-50/20 dark:bg-red-950/20' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      {canDelete && (
                        <div
                          onClick={(e) => handleToggleSelectPatient(p.id, e)}
                          className="pt-0.5 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="w-4 h-4 rounded text-red-600 focus:ring-red-500 cursor-pointer"
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-[11px] font-bold text-mdc-blue dark:text-teal-400 bg-blue-500/10 dark:bg-teal-500/10 px-1.5 py-0.5 rounded">
                            {p.id}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${prioridadStyles[p.prioridad]}`}>
                            {p.prioridad}
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${STATUS_CONFIG[p.estado]?.badgeClass || 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                            {p.estado}
                          </span>
                          {p.camaLabel && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30 flex items-center gap-1">
                              <Bed className="w-3 h-3" />
                              <span>{p.camaLabel}</span>
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white mt-1 leading-snug">
                          {p.nombre}
                        </h4>
                      </div>
                    </div>

                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-1 border-t border-slate-200 dark:border-slate-800">
                    <div>
                      <span className={`block text-[9px] uppercase font-bold ${theme.muted}`}>Edad</span>
                      <span className="font-semibold">{ageLabel(p)}</span>
                    </div>
                    <div>
                      <span className={`block text-[9px] uppercase font-bold ${theme.muted}`}>Recepción</span>
                      <span className="font-bold text-mdc-gold"><DateValue value={hora} /></span>
                      <span className={`block text-[9px] ${theme.muted}`}><DateValue value={fecha} /></span>
                    </div>
                    <div>
                      <span className={`block text-[9px] uppercase font-bold ${theme.muted}`}>Aseguradora</span>
                      <span className="font-semibold truncate block">{insurerDisplayName(p.aseguradora)}</span>
                    </div>
                    <div>
                      <span className={`block text-[9px] uppercase font-bold ${theme.muted}`}>Cobro</span>
                      {(() => {
                        const snap = financeSnapshot(p);
                        if (!snap.hasAccount) return <span className={theme.muted}>Sin cuenta</span>;
                        if (snap.pending) {
                          return <span className="font-bold text-amber-700">Pendiente {formatMoneyMx(snap.saldoPorPagar)}</span>;
                        }
                        return <span className="font-semibold text-emerald-700">Al corriente</span>;
                      })()}
                    </div>
                  </div>

                  {/* Acción principal clara en móvil */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                    {viewMode !== 'papelera' ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openFromList(p.id);
                        }}
                        className="flex-1 py-2 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Abrir Expediente</span>
                        <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
                      </button>
                    ) : (
                      <div className="flex-1 flex items-center gap-2">
                        {onRestorePatient && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void onRestorePatient(p.id);
                            }}
                            className="flex-1 py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restaurar</span>
                          </button>
                        )}
                        {onPurgePatient && canDelete && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPurgingPatient(p);
                            }}
                            className="py-2 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar definitivo</span>
                          </button>
                        )}
                      </div>
                    )}
                    {viewMode !== 'papelera' && canDelete && (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openPatientMenu(p.id, e.currentTarget);
                          }}
                          className="p-2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition"
                          title="Más opciones"
                          aria-label="Más opciones"
                          aria-haspopup="menu"
                          aria-expanded={activeMenuPatientId === p.id}
                        >
                          <MoreHorizontal className="w-4 h-4" aria-hidden />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Vista de Tabla Completa para Escritorio y Tablets */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className={`text-left text-[10px] uppercase ${theme.muted} border-b ${theme.border}`}>
                  {canDelete && (
                    <th className="py-2.5 pr-2 w-8 text-center">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={handleToggleSelectAll}
                        className="w-4 h-4 rounded text-red-600 focus:ring-red-500 cursor-pointer"
                        title="Seleccionar / Deseleccionar todos"
                      />
                    </th>
                  )}
                  <th className="py-2.5 pr-3">Folio</th>
                  <th className="py-2.5 pr-3">Nombre</th>
                  <th className="py-2.5 pr-3">Edad</th>
                  <th className="py-2.5 pr-3 hidden xl:table-cell">Nacimiento</th>
                  <th className="py-2.5 pr-3">Hora recepción</th>
                  <th className="py-2.5 pr-3">Triage</th>
                  <th className="py-2.5 pr-3 hidden lg:table-cell">Cama</th>
                  <th className="py-2.5 pr-3">Estado</th>
                  <th className="py-2.5 pr-3">Aseguradora</th>
                  <th className="py-2.5 pr-3">Cobro</th>
                  <th className="py-2.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredPatients.map((p) => {
                  const { hora, fecha } = formatReceptionDateTime(p.fechaIngreso, p.horaRecepcion);
                  const isSelected = selectedIds.has(p.id);

                  return (
                    <tr
                      key={p.id}
                      className={`border-b ${theme.border} hover:bg-blue-50/50 dark:hover:bg-slate-800/50 transition ${
                        isSelected ? 'bg-red-50/30 dark:bg-red-950/20' : ''
                      }`}
                    >
                      {canDelete && (
                        <td className="py-2.5 pr-2 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => handleToggleSelectPatient(p.id, e as unknown as React.MouseEvent)}
                            className="w-4 h-4 rounded text-red-600 focus:ring-red-500 cursor-pointer"
                          />
                        </td>
                      )}
                      <td
                        onClick={() => openFromList(p.id)}
                        className="py-2.5 pr-3 font-mono text-mdc-blue dark:text-teal-400 font-bold text-xs cursor-pointer"
                      >
                        {displayFolio(p)}
                      </td>
                      <td
                        onClick={() => openFromList(p.id)}
                        className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white cursor-pointer"
                      >
                        {p.nombre}
                      </td>
                      <td onClick={() => openFromList(p.id)} className="py-2.5 pr-3 cursor-pointer">
                        {ageLabel(p)}
                      </td>
                      <td onClick={() => openFromList(p.id)} className="py-2.5 pr-3 text-xs cursor-pointer hidden xl:table-cell">
                        <DateValue value={formatBirthDate(p.fechaNacimiento)} />
                      </td>
                      <td onClick={() => openFromList(p.id)} className="py-2.5 pr-3 cursor-pointer">
                        <span className="font-bold text-mdc-gold"><DateValue value={hora} /></span>
                        <span className={`text-xs block ${theme.muted}`}><DateValue value={fecha} /></span>
                      </td>
                      <td onClick={() => openFromList(p.id)} className="py-2.5 pr-3 cursor-pointer">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-black shadow-sm ${prioridadStyles[p.prioridad]}`}>
                          {p.prioridad}
                        </span>
                      </td>
                      <td onClick={() => openFromList(p.id)} className="py-2.5 pr-3 cursor-pointer text-xs hidden lg:table-cell">
                        {p.camaLabel ? (
                          <span className="font-bold text-teal-600 dark:text-teal-400 flex items-center gap-1">
                            <Bed className="w-3.5 h-3.5" />
                            <span>{p.camaLabel}</span>
                            {p.habitacion && <span className={`text-[10px] ${theme.muted}`}>({p.habitacion})</span>}
                          </span>
                        ) : (
                          <span className={`text-[11px] italic ${theme.muted}`}>Sin cama</span>
                        )}
                      </td>
                      <td onClick={() => openFromList(p.id)} className="py-2.5 pr-3 cursor-pointer">
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-lg border ${STATUS_CONFIG[p.estado]?.badgeClass || 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                          {p.estado}
                        </span>
                      </td>
                      <td onClick={() => openFromList(p.id)} className={`py-2.5 pr-3 text-xs font-medium cursor-pointer ${theme.muted}`}>
                        {insurerDisplayName(p.aseguradora)}
                      </td>
                      <td onClick={() => openFromList(p.id)} className="py-2.5 pr-3 cursor-pointer text-xs">
                        {(() => {
                          const snap = financeSnapshot(p);
                          if (!snap.hasAccount) return <span className={theme.muted}>Sin cuenta</span>;
                          if (snap.pending) {
                            return (
                              <span className="font-bold text-amber-700 dark:text-amber-300">
                                Pendiente {formatMoneyMx(snap.saldoPorPagar)}
                              </span>
                            );
                          }
                          return <span className="font-semibold text-emerald-700 dark:text-emerald-400">Al corriente</span>;
                        })()}
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {viewMode !== 'papelera' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openFromList(p.id);
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 shadow-xs transition cursor-pointer whitespace-nowrap min-h-[40px]"
                              title={`Abrir expediente clínico de ${p.nombre}`}
                            >
                              <Eye className="w-4 h-4" strokeWidth={2} />
                              <span>Abrir Expediente</span>
                            </button>
                          )}
                          {viewMode === 'papelera' ? (
                            <div className="inline-flex items-center gap-1.5">
                              {onRestorePatient && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void onRestorePatient(p.id);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 shadow-xs transition cursor-pointer"
                                  title={`Restaurar expediente de ${p.nombre}`}
                                >
                                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
                                  <span>Restaurar</span>
                                </button>
                              )}
                              {onPurgePatient && canDelete && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPurgingPatient(p);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 shadow-xs transition cursor-pointer"
                                  title={`Eliminar definitivamente el expediente de ${p.nombre}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" strokeWidth={2} />
                                  <span>Eliminar definitivo</span>
                                </button>
                              )}
                            </div>
                          ) : (
                            canDelete && (
                              <div className="relative inline-block text-left">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openPatientMenu(p.id, e.currentTarget);
                                  }}
                                  className="p-2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                                  title="Opciones del paciente"
                                  aria-label="Opciones del paciente"
                                  aria-haspopup="menu"
                                  aria-expanded={activeMenuPatientId === p.id}
                                >
                                  <MoreHorizontal className="w-4 h-4" aria-hidden />
                                </button>
                              </div>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filteredPatients.length === 0 && (
            <p className={`text-center py-8 ${theme.muted}`}>
              <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
              No se encontraron pacientes que coincidan con la búsqueda o filtro.
            </p>
          )}

          <OverlayPortal open={menuOpen}>
            <button
              type="button"
              className="fixed inset-0 z-[70] bg-transparent"
              aria-label="Cerrar opciones del paciente"
              onClick={closePatientMenu}
            />
            <div
              ref={menuPanelRef}
              tabIndex={-1}
              role="menu"
              aria-label="Opciones del paciente"
              className="fixed z-[80] w-52 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-1 animate-in fade-in"
              style={{ top: menuCoords.top, left: menuCoords.left }}
            >
              {activeMenuPatientId && viewMode !== 'papelera' && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    e.stopPropagation();
                    const id = activeMenuPatientId;
                    closePatientMenu();
                    onSelect(id);
                  }}
                  className="w-full px-3 py-2.5 min-h-[44px] text-left text-xs font-bold text-slate-700 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden />
                  <span>Abrir expediente</span>
                </button>
              )}
              {activeMenuPatientId && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    e.stopPropagation();
                    const id = activeMenuPatientId;
                    const patient = filteredPatients.find((x) => x.id === id) || patients.find((x) => x.id === id);
                    closePatientMenu();
                    if (patient) setDeletingPatient(patient);
                  }}
                  className="w-full px-3 py-2.5 min-h-[44px] text-left text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-2"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden />
                  <span>Anular expediente</span>
                </button>
              )}
            </div>
          </OverlayPortal>

          {/* Modal de Confirmación de Eliminación Individual */}
          {deletingPatient && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-patient-title"
            >
              <div className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden p-6 space-y-4 ${theme.panel}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="p-3 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-600">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeletingPatient(null)}
                    className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-1">
                  <h3 id="delete-patient-title" className="text-base font-black text-slate-900 dark:text-white">
                    ¿Anular este expediente?
                  </h3>
                  <p className={`text-xs ${theme.muted}`}>
                    No se destruye. Pasa a papelera con fecha, quién lo anuló y el resto de la bitácora de auditoría. Se puede restaurar después.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
                  <div>
                    <strong>Paciente:</strong> {deletingPatient.nombre}
                  </div>
                  <div>
                    <strong>Folio:</strong> <span className="font-mono text-mdc-blue dark:text-teal-400 font-bold">{deletingPatient.id}</span>
                  </div>
                  <div>
                    <strong>Triage / Estado:</strong> {deletingPatient.prioridad} · {deletingPatient.estado}
                  </div>
                  <div>
                    <strong>Aseguradora:</strong> {deletingPatient.aseguradora || 'Particular'}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setDeletingPatient(null)}
                    className="his-btn-secondary text-xs px-4 py-2"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={handleConfirmSingleDelete}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-xs shadow transition flex items-center gap-1.5"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{isDeleting ? 'Anulando…' : 'Sí, anular expediente'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal de Confirmación de Eliminación Definitiva desde Papelera */}
          {purgingPatient && onPurgePatient && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
              role="dialog"
              aria-modal="true"
              aria-labelledby="purge-patient-title"
            >
              <div className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden p-6 space-y-4 ${theme.panel}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="p-3 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-600">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <button
                    type="button"
                    disabled={isPurging}
                    onClick={() => setPurgingPatient(null)}
                    className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-1">
                  <h3 id="purge-patient-title" className="text-base font-black text-slate-900 dark:text-white">
                    ¿Eliminar definitivamente este expediente?
                  </h3>
                  <p className={`text-xs ${theme.muted}`}>
                    Desaparecerá de la lista y papelera en MediSwift y Ache-Swift, y no volverá a aparecer al recargar la página.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
                  <div>
                    <strong>Paciente:</strong> {purgingPatient.nombre}
                  </div>
                  <div>
                    <strong>Folio:</strong> <span className="font-mono text-mdc-blue dark:text-teal-400 font-bold">{purgingPatient.id}</span>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={isPurging}
                    onClick={() => setPurgingPatient(null)}
                    className="his-btn-secondary text-xs px-4 py-2"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isPurging}
                    onClick={async () => {
                      if (!purgingPatient || !onPurgePatient) return;
                      setIsPurging(true);
                      try {
                        await onPurgePatient(purgingPatient.id);
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          next.delete(purgingPatient.id);
                          return next;
                        });
                        setPurgingPatient(null);
                      } finally {
                        setIsPurging(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-xs shadow transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{isPurging ? 'Eliminando…' : 'Sí, eliminar definitivo'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal de Confirmación de Eliminación Masiva */}
          {showBulkDeleteModal && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
              role="dialog"
              aria-modal="true"
              aria-labelledby="bulk-delete-title"
            >
              <div className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden p-6 space-y-4 max-h-[90vh] flex flex-col ${theme.panel}`}>
                <div className="flex items-start justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2.5 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-600">
                      <AlertTriangle className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 id="bulk-delete-title" className="text-base font-black text-slate-900 dark:text-white">
                        ¿Anular {selectedIds.size} expedientes?
                      </h3>
                      <p className={`text-xs ${theme.muted}`}>
                        Van a papelera con rastro de auditoría. No se destruyen.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBulkDeleteModal(false)}
                    className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 p-3 rounded-xl border border-amber-500/20 font-medium">
                    Los expedientes se anulan y quedan en papelera (quién, cuándo). Se pueden restaurar. No se borra el historial clínico.
                  </p>

                  <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pt-1">
                    Lista de expedientes a anular ({selectedPatientsList.length}):
                  </h5>
                </div>

                <div className="flex-1 overflow-y-auto max-h-56 space-y-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                  {selectedPatientsList.map((p) => (
                    <div key={p.id} className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/50">
                      <div className="min-w-0 flex-1 pr-2">
                        <span className="font-bold text-slate-900 dark:text-white block truncate">{p.nombre}</span>
                        <span className="font-mono text-[10px] text-mdc-blue dark:text-teal-400 font-bold">{p.id}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${prioridadStyles[p.prioridad]}`}>
                          {p.prioridad}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                          {p.estado}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setShowBulkDeleteModal(false)}
                    className="his-btn-secondary text-xs px-4 py-2"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={handleConfirmBulkDelete}
                    className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-black text-xs shadow-lg transition flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{isDeleting ? 'Anulando…' : `Sí, anular ${selectedIds.size}`}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </HisPanel>
      )}
    </div>
  );
}