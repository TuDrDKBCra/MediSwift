import { useState, useMemo } from 'react';
import type { Patient, Theme } from '../types';
import { HisPanel } from '../components/ui/HisPanel';
import { formatBirthDate, formatReceptionDateTime } from '../utils/datetime';
import { ageLabel } from '../utils/patientAge';
import { prioridadStyles } from '../theme/hospitalTheme';
import { STATUS_CONFIG, ALL_PATIENT_ESTADOS } from '../constants/patientStatus';
import { Users, Trash2, AlertTriangle, X, Bed, Search, Download, RotateCcw } from '../constants/icons';
import { HospitalBedMap } from '../components/census/HospitalBedMap';

interface Props {
  patients: Patient[];
  theme: Theme;
  canDelete?: boolean;
  onSelect: (id: string) => void;
  onDeletePatient?: (patientId: string) => Promise<void>;
  onDeletePatientsBulk?: (patientIds: string[]) => Promise<void>;
  onRestorePatient?: (patientId: string) => Promise<void>;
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
  onImportAcheSwift,
}: Props) {
  const [deletingPatient, setDeletingPatient] = useState<Patient | null>(null);
  const [importingAche, setImportingAche] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewMode, setViewMode] = useState<'camas' | 'directorio' | 'papelera'>('directorio');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Filtrado de pacientes en tiempo real
  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return patients.filter((p) => {
      const diagStr = typeof p.diagnostico === 'string' ? p.diagnostico : '';
      const aseguradoraStr = typeof p.aseguradora === 'string' ? p.aseguradora : '';
      const matchesSearch =
        !q ||
        (p.nombre || '').toLowerCase().includes(q) ||
        (p.id || '').toLowerCase().includes(q) ||
        aseguradoraStr.toLowerCase().includes(q) ||
        diagStr.toLowerCase().includes(q);

      const matchesStatus = statusFilter === 'all' || p.estado === statusFilter;
      const inPapelera = Boolean(p.anulado);
      if (viewMode === 'papelera') return inPapelera && matchesSearch;
      if (inPapelera) return false;

      return matchesSearch && matchesStatus;
    });
  }, [patients, searchQuery, statusFilter, viewMode]);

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
            {patients.filter((p) => !p.anulado).length} expedientes activos
            {patients.some((p) => p.anulado) ? ` · ${patients.filter((p) => p.anulado).length} en papelera` : ''}
            {' · '}Historias de AcheSwift se muestran aquí (sin duplicar)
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
            {importingAche ? 'Importando…' : 'Traer historias de AcheSwift'}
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
        <HospitalBedMap patients={patients.filter((p) => !p.anulado)} theme={theme} canDelete={canDelete} onSelectPatient={onSelect} />
      ) : (
        <HisPanel
          title="Directorio e Historial de Pacientes"
          subtitle={`${filteredPatients.length} de ${patients.length} registros mostrados`}
        >
          {/* Barra de Filtros y Búsqueda */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 mb-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar por nombre, folio, aseguradora o diagnóstico…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full text-xs rounded-xl pl-9 pr-4 py-2.5 border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={`text-xs font-bold rounded-xl px-3 py-2.5 border ${theme.input}`}
              >
                <option value="all">Todos los estados ({patients.length})</option>
                {ALL_PATIENT_ESTADOS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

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

                    {viewMode === 'papelera' && onRestorePatient ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onRestorePatient(p.id);
                        }}
                        className="p-2 rounded-xl text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-teal-200 dark:border-teal-800 shrink-0"
                        title={`Restaurar expediente de ${p.nombre}`}
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    ) : (
                      canDelete && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeletingPatient(p);
                        }}
                        className="p-2 rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-800 shrink-0"
                        title={`Anular expediente de ${p.nombre}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      )
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] pt-1 border-t border-slate-200 dark:border-slate-800">
                    <div>
                      <span className={`block text-[9px] uppercase font-bold ${theme.muted}`}>Edad</span>
                      <span className="font-semibold">{ageLabel(p)}</span>
                    </div>
                    <div>
                      <span className={`block text-[9px] uppercase font-bold ${theme.muted}`}>Recepción</span>
                      <span className="font-bold text-mdc-gold">{hora}</span>
                      <span className={`block text-[9px] ${theme.muted}`}>{fecha}</span>
                    </div>
                    <div>
                      <span className={`block text-[9px] uppercase font-bold ${theme.muted}`}>Aseguradora</span>
                      <span className="font-semibold truncate block">{p.aseguradora || 'Particular'}</span>
                    </div>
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
                  <th className="py-2.5 pr-3">Nacimiento</th>
                  <th className="py-2.5 pr-3">Hora recepción</th>
                  <th className="py-2.5 pr-3">Triage</th>
                  <th className="py-2.5 pr-3">Cama / Ubicación</th>
                  <th className="py-2.5 pr-3">Estado</th>
                  <th className="py-2.5 pr-3">Aseguradora</th>
                  {canDelete && <th className="py-2.5 text-right">Acciones</th>}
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
                        {p.id}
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
                      <td onClick={() => openFromList(p.id)} className="py-2.5 pr-3 text-xs cursor-pointer">
                        {formatBirthDate(p.fechaNacimiento)}
                      </td>
                      <td onClick={() => openFromList(p.id)} className="py-2.5 pr-3 cursor-pointer">
                        <span className="font-bold text-mdc-gold">{hora}</span>
                        <span className={`text-xs block ${theme.muted}`}>{fecha}</span>
                      </td>
                      <td onClick={() => openFromList(p.id)} className="py-2.5 pr-3 cursor-pointer">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-black shadow-sm ${prioridadStyles[p.prioridad]}`}>
                          {p.prioridad}
                        </span>
                      </td>
                      <td onClick={() => openFromList(p.id)} className="py-2.5 pr-3 cursor-pointer text-xs">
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
                        {p.aseguradora || 'Particular'}
                      </td>
                      {(canDelete || viewMode === 'papelera') && (
                        <td className="py-2.5 text-right">
                          {viewMode === 'papelera' && onRestorePatient ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void onRestorePatient(p.id);
                              }}
                              className="p-1.5 rounded-lg text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-teal-200 dark:border-teal-800 transition cursor-pointer"
                              title={`Restaurar expediente de ${p.nombre}`}
                            >
                              <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
                            </button>
                          ) : (
                            canDelete && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeletingPatient(p);
                              }}
                              className="p-1.5 rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-800 transition cursor-pointer"
                              title={`Anular expediente de ${p.nombre} (Solo Administrador)`}
                            >
                              <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                            </button>
                            )
                          )}
                        </td>
                      )}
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
                    No se destruye. Pasa a papelera con fecha, quién lo anuló y el resto de la bitácora NOM-024. Se puede restaurar después.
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
                        Van a papelera con rastro NOM-024. No se destruyen.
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
                    ⚠️ Los expedientes se anulan y quedan en papelera (quién, cuándo). Se pueden restaurar. No se borra el historial clínico.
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