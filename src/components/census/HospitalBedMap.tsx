import { useState, useMemo } from 'react';
import type { Patient, Theme } from '../../types';
import type { HospitalBed, ClinicalAreaId, BedMaintenanceStatus } from '../../types/beds';
import { useBedContext } from '../../contexts/BedContext';
import { prioridadStyles } from '../../theme/hospitalTheme';
import { ageLabel } from '../../utils/patientAge';
import {
  Bed,
  Plus,
  Search,
  Clock,
  Pencil,
  Trash2,
  ArrowRight,
  User,
  AlertTriangle,
  X,
} from '../../constants/icons';
import { Wrench, Pin } from 'lucide-react';
import {
  BedFormModal,
  DeleteBedModal,
  AssignPatientModal,
  TransferBedModal,
  BedStatusModal,
} from './BedModals';

interface Props {
  patients: Patient[];
  theme: Theme;
  canDelete?: boolean;
  onSelectPatient: (id: string) => void;
}

function computeHoursOfStay(assignedAt?: string | null, fechaIngreso?: string, horaRecepcion?: string): number {
  const now = new Date();

  // If assignedAt is available on the bed, calculate exact occupancy time
  if (assignedAt) {
    const assignedDate = new Date(assignedAt);
    if (!isNaN(assignedDate.getTime())) {
      const diffMs = now.getTime() - assignedDate.getTime();
      return Math.max(0, Math.round(diffMs / (1000 * 60 * 60)));
    }
  }

  // Fallback to patient admission timestamp
  if (!fechaIngreso) return 0;
  let entryDate: Date | null = null;
  const directDate = new Date(fechaIngreso);
  if (!isNaN(directDate.getTime())) {
    entryDate = directDate;
  } else {
    const parts = fechaIngreso.includes('/') ? fechaIngreso.split('/') : fechaIngreso.split('-');
    if (parts.length === 3) {
      if (fechaIngreso.includes('/')) {
        entryDate = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
      } else {
        entryDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      }
    }
  }
  if (!entryDate || isNaN(entryDate.getTime())) {
    entryDate = new Date();
  }
  if (horaRecepcion && !fechaIngreso.includes('T')) {
    const [hh, mm] = horaRecepcion.split(':').map(Number);
    if (!isNaN(hh)) entryDate.setHours(hh, mm || 0, 0, 0);
  }
  const diffMs = now.getTime() - entryDate.getTime();
  if (isNaN(diffMs)) return 0;
  return Math.max(0, Math.round(diffMs / (1000 * 60 * 60)));
}

export function HospitalBedMap({ patients, theme, canDelete = false, onSelectPatient }: Props) {
  const {
    beds,
    areas,
    censusStats,
    addBed,
    updateBed,
    deleteBed,
    deleteBedsBulk,
    setBedStatus,
    setBedsStatusBulk,
    assignPatientToBed,
    transferPatientBed,
    unassignPatientFromBed,
    unassignPatientsFromBedsBulk,
  } = useBedContext();

  const [selectedArea, setSelectedArea] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedBedIds, setSelectedBedIds] = useState<Set<string>>(new Set());

  // Modals state
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingBed, setEditingBed] = useState<HospitalBed | null>(null);
  const [defaultAreaForNewBed, setDefaultAreaForNewBed] = useState<ClinicalAreaId>('urgencias');
  const [deletingBed, setDeletingBed] = useState<HospitalBed | null>(null);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [assigningBed, setAssigningBed] = useState<HospitalBed | null>(null);
  const [transferringFromBed, setTransferringFromBed] = useState<HospitalBed | null>(null);
  const [statusBed, setStatusBed] = useState<HospitalBed | null>(null);

  // Map patient data onto beds
  const enrichedBeds = useMemo(() => {
    return beds.map((bed) => {
      const patient = bed.patientId ? patients.find((p) => p.id === bed.patientId) : null;
      return {
        ...bed,
        patient: patient || (bed.patientId ? {
          id: bed.patientId,
          nombre: bed.patientNombre || 'Paciente Registrado',
          prioridad: bed.patientPrioridad || 'Verde',
          estado: bed.patientEstado || 'En atención',
          aseguradora: 'Particular',
          edad: 0,
          fechaIngreso: bed.assignedAt || new Date().toISOString(),
        } as unknown as Patient : null),
      };
    });
  }, [beds, patients]);

  // Filtering
  const filteredBeds = useMemo(() => {
    return enrichedBeds.filter((bed) => {
      if (selectedArea !== 'all' && bed.areaId !== selectedArea) return false;
      if (selectedStatus !== 'all' && bed.status !== selectedStatus) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const codeMatch = bed.code.toLowerCase().includes(q);
        const labelMatch = bed.label.toLowerCase().includes(q);
        const roomMatch = bed.room.toLowerCase().includes(q);
        const patNameMatch = bed.patientNombre?.toLowerCase().includes(q) || false;
        const patIdMatch = bed.patientId?.toLowerCase().includes(q) || false;

        if (!codeMatch && !labelMatch && !roomMatch && !patNameMatch && !patIdMatch) {
          return false;
        }
      }

      return true;
    });
  }, [enrichedBeds, selectedArea, selectedStatus, searchQuery]);

  // Multiselección
  const allFilteredSelected =
    filteredBeds.length > 0 &&
    filteredBeds.every((b) => selectedBedIds.has(b.id));

  const handleToggleSelectAll = () => {
    if (allFilteredSelected) {
      const next = new Set(selectedBedIds);
      filteredBeds.forEach((b) => next.delete(b.id));
      setSelectedBedIds(next);
    } else {
      const next = new Set(selectedBedIds);
      filteredBeds.forEach((b) => next.add(b.id));
      setSelectedBedIds(next);
    }
  };

  const handleToggleBed = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const next = new Set(selectedBedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedBedIds(next);
  };

  const handleBulkStatusChange = async (status: BedMaintenanceStatus) => {
    if (selectedBedIds.size === 0) return;
    const ids = Array.from(selectedBedIds);
    await setBedsStatusBulk(ids, status);
  };

  const handleBulkUnassign = async () => {
    if (selectedBedIds.size === 0) return;
    const ids = Array.from(selectedBedIds);
    await unassignPatientsFromBedsBulk(ids, 'limpieza');
  };

  const handleConfirmBulkDeleteBeds = async () => {
    if (selectedBedIds.size === 0) return;
    setIsBulkDeleting(true);
    try {
      const ids = Array.from(selectedBedIds);
      await deleteBedsBulk(ids);
      setSelectedBedIds(new Set());
      setShowBulkDeleteModal(false);
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const selectedBedsList = useMemo(() => {
    return beds.filter((b) => selectedBedIds.has(b.id));
  }, [beds, selectedBedIds]);

  // Group filtered beds by clinical area
  const groupedByArea = useMemo(() => {
    return areas.map((area) => {
      const areaBeds = filteredBeds.filter((b) => b.areaId === area.id);
      const totalAreaBeds = beds.filter((b) => b.areaId === area.id).length;
      const occupiedAreaBeds = beds.filter((b) => b.areaId === area.id && b.status === 'ocupada').length;

      return {
        ...area,
        beds: areaBeds,
        totalCount: totalAreaBeds,
        occupiedCount: occupiedAreaBeds,
      };
    });
  }, [areas, filteredBeds, beds]);

  const handleOpenAddBed = (areaId: ClinicalAreaId = 'urgencias') => {
    setEditingBed(null);
    setDefaultAreaForNewBed(areaId);
    setFormModalOpen(true);
  };

  const handleOpenEditBed = (bed: HospitalBed) => {
    setEditingBed(bed);
    setFormModalOpen(true);
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* CENSO SUMMARY HEADER */}
      <div className={`rounded-2xl border p-4 sm:p-5 shadow-sm ${theme.panel} ${theme.border} ${theme.text}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30">
                <Bed className="w-5 h-5" />
              </span>
              <div>
                <h2 className={`text-base sm:text-lg font-bold tracking-tight flex items-center gap-2 ${theme.text}`}>
                  <span>Gestión del Censo Hospitalario y Camas</span>
                </h2>
                <p className={`text-xs ${theme.muted}`}>
                  Monitoreo en tiempo real de ocupación, estancias y disponibilidad clínica
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className={`text-xs block font-semibold uppercase tracking-wider ${theme.muted}`}>Ocupación Global</span>
              <span className="text-xl sm:text-2xl font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                {censusStats.occupancyRate}%
              </span>
            </div>
            <div className="w-16 sm:w-24 bg-slate-200 dark:bg-slate-700 h-2.5 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  censusStats.occupancyRate > 90
                    ? 'bg-rose-500'
                    : censusStats.occupancyRate > 70
                    ? 'bg-amber-500'
                    : 'bg-teal-500'
                }`}
                style={{ width: `${censusStats.occupancyRate}%` }}
              />
            </div>
            <button
              type="button"
              onClick={() => handleOpenAddBed('urgencias')}
              className="his-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Cama</span>
            </button>
          </div>
        </div>

        {/* Status Count Pills */}
        <div className={`grid grid-cols-2 sm:grid-cols-5 gap-2 mt-4 pt-3 border-t text-xs ${theme.border}`}>
          <div className="bg-emerald-50 dark:bg-slate-800/60 p-2 rounded-lg border border-emerald-200 dark:border-slate-700/50 flex items-center justify-between">
            <span className="text-emerald-800 dark:text-slate-300 text-[11px] flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              Libres / Disponibles
            </span>
            <span className="font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">{censusStats.availableBeds}</span>
          </div>
          <div className="bg-rose-50 dark:bg-slate-800/60 p-2 rounded-lg border border-rose-200 dark:border-slate-700/50 flex items-center justify-between">
            <span className="text-rose-800 dark:text-slate-300 text-[11px] flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
              Ocupadas
            </span>
            <span className="font-bold text-rose-700 dark:text-rose-300 tabular-nums">{censusStats.occupiedBeds}</span>
          </div>
          <div className="bg-amber-50 dark:bg-slate-800/60 p-2 rounded-lg border border-amber-200 dark:border-slate-700/50 flex items-center justify-between">
            <span className="text-amber-800 dark:text-slate-300 text-[11px] flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
              En Limpieza
            </span>
            <span className="font-bold text-amber-700 dark:text-amber-300 tabular-nums">{censusStats.cleaningBeds}</span>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/60 p-2 rounded-lg border border-slate-200 dark:border-slate-700/50 flex items-center justify-between">
            <span className="text-slate-700 dark:text-slate-300 text-[11px] font-medium">Mantenimiento</span>
            <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">{censusStats.maintenanceBeds}</span>
          </div>
          <div className="bg-purple-50 dark:bg-slate-800/60 p-2 rounded-lg border border-purple-200 dark:border-slate-700/50 flex items-center justify-between">
            <span className="text-purple-800 dark:text-slate-300 text-[11px] font-medium">Reservadas</span>
            <span className="font-bold text-purple-700 dark:text-purple-300 tabular-nums">{censusStats.reservedBeds}</span>
          </div>
        </div>
      </div>

      {/* FILTER CONTROLS & SEARCH */}
      <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar cama, habitación o paciente..."
              aria-label="Buscar cama, habitación o paciente"
              className={`w-full pl-9 pr-4 py-2 text-xs rounded-xl border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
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
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className={`text-xs font-bold rounded-xl px-3 py-2 border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
            >
              <option value="all">Todos los Estados ({beds.length})</option>
              <option value="disponible">Solo Disponibles</option>
              <option value="ocupada">Solo Ocupadas</option>
              <option value="limpieza">Solo en Limpieza</option>
              <option value="mantenimiento">Solo en Mantenimiento</option>
              <option value="reservada">Solo Reservadas</option>
            </select>

            {filteredBeds.length > 0 && (
              <button
                type="button"
                onClick={handleToggleSelectAll}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  allFilteredSelected
                    ? 'bg-blue-500/15 text-mdc-blue border-blue-500/40 dark:text-teal-400 dark:border-teal-500/40'
                    : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title={allFilteredSelected ? 'Deseleccionar todas las camas' : 'Seleccionar todas las camas visibles'}
              >
                <input
                  type="checkbox"
                  checked={allFilteredSelected}
                  onChange={() => {}}
                  className="w-3.5 h-3.5 rounded text-mdc-blue pointer-events-none"
                />
                <span>{allFilteredSelected ? 'Deseleccionar' : 'Seleccionar Camas'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Clinical Area Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedArea('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
              selectedArea === 'all'
                ? 'bg-mdc-blue text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Todas las Áreas ({beds.length})
          </button>
          {areas.map((a) => {
            const count = beds.filter((b) => b.areaId === a.id).length;
            const isSelected = selectedArea === a.id;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelectedArea(a.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-mdc-blue text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span>{a.shortName}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* BARRA FLOTANTE DE ACCIONES MASIVAS PARA CAMAS */}
      {selectedBedIds.size > 0 && (
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-teal-600/15 via-blue-500/10 to-purple-500/15 border border-teal-500/40 flex flex-wrap items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-teal-600 text-white font-black text-xs flex items-center justify-center min-w-[26px]">
              {selectedBedIds.size}
            </span>
            <div>
              <h4 className="text-xs font-black text-slate-900 dark:text-white">
                {selectedBedIds.size} cama(s) seleccionada(s)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Acciones en bloque para gestión de estado y disponibilidad
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleBulkStatusChange('disponible')}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-200 transition"
              title="Marcar seleccionadas como disponibles"
            >
              Disponibles
            </button>
            <button
              type="button"
              onClick={() => handleBulkStatusChange('limpieza')}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 hover:bg-amber-200 transition"
              title="Marcar seleccionadas en limpieza"
            >
              Limpieza
            </button>
            <button
              type="button"
              onClick={() => handleBulkStatusChange('mantenimiento')}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-200 transition inline-flex items-center gap-1.5"
              title="Marcar seleccionadas en mantenimiento"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Mantenimiento</span>
            </button>
            <button
              type="button"
              onClick={() => handleBulkStatusChange('reservada')}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-800 hover:bg-purple-200 transition inline-flex items-center gap-1.5"
              title="Marcar seleccionadas como reservadas"
            >
              <Pin className="w-3.5 h-3.5" />
              <span>Reservadas</span>
            </button>
            <button
              type="button"
              onClick={handleBulkUnassign}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-800 hover:bg-blue-200 transition"
              title="Desocupar camas y enviarlas a limpieza"
            >
              Liberar Ocupadas
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={() => setShowBulkDeleteModal(true)}
                className="px-3 py-1.5 rounded-xl text-xs font-black bg-red-600 hover:bg-red-700 active:bg-red-800 text-white shadow transition flex items-center gap-1"
                title="Eliminar camas seleccionadas (Solo Administrador)"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar ({selectedBedIds.size})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedBedIds(new Set())}
              aria-label="Deseleccionar todas"
              className="px-2 py-1.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 transition inline-flex items-center justify-center"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* BED GRIDS ORGANIZED BY AREA */}
      <div className="space-y-6">
        {groupedByArea
          .filter((area) => selectedArea === 'all' || selectedArea === area.id)
          .map((area) => {
            if (area.beds.length === 0 && selectedArea !== 'all') {
              return (
                <div key={area.id} className={`p-8 text-center rounded-2xl border ${theme.panel} ${theme.border}`}>
                  <p className={`text-xs ${theme.muted}`}>No hay camas que coincidan con los filtros en {area.name}.</p>
                  <button
                    type="button"
                    onClick={() => handleOpenAddBed(area.id)}
                    className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-mdc-teal text-white text-xs font-bold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar Cama en {area.shortName}</span>
                  </button>
                </div>
              );
            }

            if (area.beds.length === 0) return null;

            return (
              <div key={area.id} className={`p-4 sm:p-5 rounded-2xl border ${theme.panel} ${theme.border} space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                      {area.name}
                    </h3>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${area.badgeClass}`}>
                      {area.occupiedCount} / {area.totalCount} ocupadas
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <p className={`text-xs hidden md:block ${theme.muted}`}>{area.description}</p>
                    <button
                      type="button"
                      onClick={() => handleOpenAddBed(area.id)}
                      className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agregar Cama</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
                  {area.beds.map((bed) => {
                    const pat = bed.patient;
                    const isOccupied = bed.status === 'ocupada' && pat;
                    const isSelected = selectedBedIds.has(bed.id);
                    const hours = isOccupied
                      ? computeHoursOfStay(bed.assignedAt, pat.fechaIngreso, pat.horaRecepcion)
                      : 0;

                    const stayBadge =
                      hours > 12
                        ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30 animate-pulse'
                        : hours >= 4
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                        : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';

                    return (
                      <div
                        key={bed.id}
                        className={`p-3.5 rounded-2xl border transition relative flex flex-col justify-between ${
                          isSelected
                            ? 'ring-2 ring-teal-500 bg-teal-50/20 dark:bg-teal-950/30 border-teal-500'
                            : isOccupied
                            ? 'hover:border-mdc-teal hover:shadow-lg ' + (theme.panelAlt || 'bg-slate-50 dark:bg-slate-800/70')
                            : bed.status === 'limpieza'
                            ? 'border-amber-400/50 bg-amber-50/20 dark:bg-amber-950/20'
                            : bed.status === 'mantenimiento'
                            ? 'border-red-400/50 bg-red-50/20 dark:bg-red-950/20 opacity-75'
                            : bed.status === 'reservada'
                            ? 'border-purple-400/50 bg-purple-50/20 dark:bg-purple-950/20'
                            : 'border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-900/30'
                        }`}
                      >
                        {/* Header of Bed Card */}
                        <div>
                          <div className="flex items-start justify-between gap-1 mb-2">
                            <div className="flex items-start gap-2">
                              <div
                                onClick={(e) => handleToggleBed(bed.id, e)}
                                className="pt-0.5 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => {}}
                                  className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                                />
                              </div>
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-xs font-black text-slate-800 dark:text-slate-200">
                                    {bed.code}
                                  </span>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                    ({bed.type})
                                  </span>
                                </div>
                                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate max-w-[140px]">
                                  {bed.label}
                                </h4>
                                <p className={`text-[10px] ${theme.muted}`}>{bed.room}</p>
                              </div>
                            </div>

                            {/* Status or Stay Timer Badge */}
                            {isOccupied ? (
                              <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md border shrink-0 ${stayBadge}`}>
                                <Clock className="w-2.5 h-2.5 inline mr-0.5" />
                                {hours}h estancia
                              </span>
                            ) : bed.status === 'limpieza' ? (
                              <span
                                onClick={() => setStatusBed(bed)}
                                className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 cursor-pointer hover:underline shrink-0 inline-flex items-center gap-1"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                Limpieza
                              </span>
                            ) : bed.status === 'mantenimiento' ? (
                              <span
                                onClick={() => setStatusBed(bed)}
                                className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30 cursor-pointer hover:underline shrink-0 inline-flex items-center gap-1"
                              >
                                <Wrench className="w-2.5 h-2.5" />
                                Mantenimiento
                              </span>
                            ) : bed.status === 'reservada' ? (
                              <span
                                onClick={() => setStatusBed(bed)}
                                className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30 cursor-pointer hover:underline shrink-0 inline-flex items-center gap-1"
                              >
                                <Pin className="w-2.5 h-2.5" />
                                Reservada
                              </span>
                            ) : (
                              <span
                                onClick={() => setStatusBed(bed)}
                                className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 cursor-pointer hover:underline shrink-0 inline-flex items-center gap-1"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                Libre
                              </span>
                            )}
                          </div>

                          {/* Body: Patient info if occupied, or empty state */}
                          {isOccupied ? (
                            <div
                              onClick={() => onSelectPatient(pat.id)}
                              className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/60 cursor-pointer hover:border-mdc-blue transition space-y-1.5 mt-2"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-black ${prioridadStyles[pat.prioridad]}`}>
                                  {pat.prioridad}
                                </span>
                                <span className="font-mono text-[10px] text-mdc-blue dark:text-teal-400 font-bold">
                                  {pat.id}
                                </span>
                              </div>
                              <h5 className="text-xs font-black text-slate-900 dark:text-white truncate">
                                {pat.nombre}
                              </h5>
                              <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                                <span>{ageLabel(pat)}</span>
                                <span className="truncate max-w-[90px]">{pat.aseguradora || 'Particular'}</span>
                              </div>
                            </div>
                          ) : (
                            <div className="py-2.5 px-2 rounded-xl bg-slate-100/60 dark:bg-slate-800/40 text-center text-xs space-y-1 text-slate-500 dark:text-slate-400 mt-2">
                              <span className="text-[11px] block italic">
                                {bed.status === 'limpieza'
                                  ? 'En proceso de sanitización'
                                  : bed.status === 'mantenimiento'
                                  ? 'Fuera de servicio por revisión'
                                  : bed.status === 'reservada'
                                  ? 'Reservada para ingreso programado'
                                  : 'Cama lista para admisión'}
                              </span>
                            </div>
                          )}

                          {/* Equipment Tags */}
                          <div className="flex flex-wrap gap-1 mt-2.5">
                            {bed.equipment.oxigeno && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20" title="Oxígeno disponible">
                                O₂
                              </span>
                            )}
                            {bed.equipment.monitor && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20" title="Monitor de signos">
                                MON
                              </span>
                            )}
                            {bed.equipment.ventilador && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20" title="Ventilador mecánico">
                                VENT
                              </span>
                            )}
                            {bed.equipment.bombaInfusion && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20" title="Bomba de infusión">
                                BOMBA
                              </span>
                            )}
                            {bed.equipment.aspirador && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20" title="Aspirador / Vacío">
                                ASP
                              </span>
                            )}
                            {bed.equipment.desfibrilador && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20" title="Carro rojo / Desfibrilador">
                                DESFIB
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Bed Card Action Bar */}
                        <div className="flex items-center justify-between gap-1 mt-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                          {isOccupied ? (
                            <div className="flex items-center gap-1.5 flex-1 flex-wrap">
                              <button
                                type="button"
                                onClick={() => setTransferringFromBed(bed)}
                                className="px-2 py-1 rounded-lg bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 hover:bg-purple-200 border border-purple-200 dark:border-purple-800 text-[11px] font-bold inline-flex items-center gap-1 transition"
                                title="Trasladar paciente a otra cama"
                              >
                                <ArrowRight className="w-3 h-3" />
                                <span>Trasladar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => unassignPatientFromBed(bed.id, 'limpieza')}
                                className="px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 hover:bg-amber-200 border border-amber-200 dark:border-amber-800 text-[11px] font-bold transition"
                                title="Liberar cama y enviar a limpieza"
                              >
                                Desasignar
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 flex-1">
                              <button
                                type="button"
                                onClick={() => setAssigningBed(bed)}
                                className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold text-[11px] transition inline-flex items-center gap-1"
                              >
                                <User className="w-3 h-3" />
                                <span>Asignar Paciente</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setStatusBed(bed)}
                                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 border border-slate-200 dark:border-slate-700 text-[11px] font-bold transition"
                                title="Modificar estado de disponibilidad o mantenimiento"
                              >
                                Estado
                              </button>
                            </div>
                          )}

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEditBed(bed)}
                              className="p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                              title="Editar configuración de cama"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setDeletingBed(bed)}
                                className="p-1 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/50 transition"
                                title="Eliminar cama del censo (Solo Administrador)"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
      </div>

      {/* MODALS */}
      {formModalOpen && (
        <BedFormModal
          bed={editingBed}
          defaultAreaId={defaultAreaForNewBed}
          theme={theme}
          onSave={async (bedData) => {
            if (editingBed) {
              await updateBed(editingBed.id, bedData);
            } else {
              await addBed(bedData);
            }
          }}
          onClose={() => {
            setFormModalOpen(false);
            setEditingBed(null);
          }}
        />
      )}

      {deletingBed && (
        <DeleteBedModal
          bed={deletingBed}
          theme={theme}
          onConfirm={async () => {
            await deleteBed(deletingBed.id);
          }}
          onClose={() => setDeletingBed(null)}
        />
      )}

      {/* MODAL: BULK DELETE BEDS */}
      {showBulkDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-delete-beds-title"
        >
          <div className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden p-6 space-y-4 max-h-[90vh] flex flex-col ${theme.panel}`}>
            <div className="flex items-start justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-600">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 id="bulk-delete-beds-title" className="text-base font-black text-slate-900 dark:text-white">
                    ¿Eliminar {selectedBedIds.size} camas seleccionadas?
                  </h3>
                  <p className={`text-xs ${theme.muted}`}>
                    Eliminación permanente del censo hospitalario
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
                Las camas seleccionadas se eliminarán de Firestore y del mapa visual. Si alguna cama tiene un paciente asignado, se desvinculará automáticamente.
              </p>

              <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pt-1">
                Lista de camas a eliminar ({selectedBedsList.length}):
              </h5>
            </div>

            <div className="flex-1 overflow-y-auto max-h-56 space-y-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
              {selectedBedsList.map((b) => (
                <div key={b.id} className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/50">
                  <div className="min-w-0 flex-1 pr-2">
                    <span className="font-bold text-slate-900 dark:text-white block truncate">{b.label}</span>
                    <span className="font-mono text-[10px] text-mdc-blue dark:text-teal-400 font-bold">{b.code} · {b.room}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                      {b.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={isBulkDeleting}
                onClick={() => setShowBulkDeleteModal(false)}
                className="his-btn-secondary text-xs px-4 py-2"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isBulkDeleting}
                onClick={handleConfirmBulkDeleteBeds}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-black text-xs shadow-lg transition flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isBulkDeleting ? 'Eliminando en masa…' : `Sí, eliminar ${selectedBedIds.size} camas`}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {assigningBed && (
        <AssignPatientModal
          bed={assigningBed}
          patients={patients}
          theme={theme}
          onAssign={async (patient) => {
            await assignPatientToBed(assigningBed.id, patient);
          }}
          onClose={() => setAssigningBed(null)}
        />
      )}

      {transferringFromBed && (
        <TransferBedModal
          fromBed={transferringFromBed}
          availableBeds={beds}
          patients={patients}
          theme={theme}
          onTransfer={async (toBedId, reason) => {
            const pat = patients.find((p) => p.id === transferringFromBed.patientId) || {
              id: transferringFromBed.patientId || '',
              nombre: transferringFromBed.patientNombre || 'Paciente',
              prioridad: transferringFromBed.patientPrioridad || 'Verde',
              estado: transferringFromBed.patientEstado || 'En atención',
            } as Patient;
            await transferPatientBed(transferringFromBed.id, toBedId, pat, undefined, reason);
          }}
          onClose={() => setTransferringFromBed(null)}
        />
      )}

      {statusBed && (
        <BedStatusModal
          bed={statusBed}
          theme={theme}
          onUpdateStatus={async (status, notes) => {
            await setBedStatus(statusBed.id, status, notes);
          }}
          onClose={() => setStatusBed(null)}
        />
      )}
    </div>
  );
}
