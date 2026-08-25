import { useState, useMemo } from 'react';
import type { Patient, Theme } from '../../types';
import type { HospitalBed, ClinicalAreaId } from '../../types/beds';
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
  RotateCcw,
} from '../../constants/icons';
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
  let entryDate = new Date();
  const parts = fechaIngreso.includes('/') ? fechaIngreso.split('/') : fechaIngreso.split('-');
  if (parts.length === 3) {
    if (fechaIngreso.includes('/')) {
      entryDate = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
    } else {
      entryDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
  }
  if (horaRecepcion) {
    const [hh, mm] = horaRecepcion.split(':').map(Number);
    if (!isNaN(hh)) entryDate.setHours(hh, mm || 0, 0, 0);
  }
  const diffMs = now.getTime() - entryDate.getTime();
  return Math.max(0, Math.round(diffMs / (1000 * 60 * 60)));
}

export function HospitalBedMap({ patients, theme, onSelectPatient }: Props) {
  const {
    beds,
    areas,
    censusStats,
    addBed,
    updateBed,
    deleteBed,
    setBedStatus,
    assignPatientToBed,
    transferPatientBed,
    unassignPatientFromBed,
    resetToDefaultBeds,
  } = useBedContext();

  const [selectedArea, setSelectedArea] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals state
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingBed, setEditingBed] = useState<HospitalBed | null>(null);
  const [defaultAreaForNewBed, setDefaultAreaForNewBed] = useState<ClinicalAreaId>('urgencias');
  const [deletingBed, setDeletingBed] = useState<HospitalBed | null>(null);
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
    <div className="space-y-6">
      {/* CENSUS EXECUTIVE HEADER & TELEMETRY */}
      <div className="p-4 sm:p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-[#0a192f] to-slate-900 text-white border border-slate-700/80 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-2xl bg-teal-500/20 text-teal-300 border border-teal-500/40 shadow-inner">
              <Bed className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black tracking-tight">Censo Hospitalario y Mapa de Camas</h2>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
                  En Vivo
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Gestión dinámica multi-área, asignación de pacientes, traslados y telemetría de estancia
              </p>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-slate-800/90 px-4 py-2.5 rounded-xl border border-slate-700 flex items-center gap-4">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Ocupación General</span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-xl font-black text-white">{censusStats.occupiedBeds}</span>
                  <span className="text-xs text-slate-400">/ {censusStats.totalBeds} camas</span>
                </div>
              </div>
              <div className="w-24 sm:w-28 bg-slate-700 rounded-full h-2.5 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    censusStats.occupancyRate > 85
                      ? 'bg-red-500'
                      : censusStats.occupancyRate > 60
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${censusStats.occupancyRate}%` }}
                />
              </div>
              <span className="text-sm font-black text-teal-400">{censusStats.occupancyRate}%</span>
            </div>

            <button
              type="button"
              onClick={() => handleOpenAddBed('urgencias')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-mdc-teal hover:bg-teal-600 active:bg-teal-700 text-white font-bold text-xs shadow-md transition"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Cama</span>
            </button>
          </div>
        </div>

        {/* Status Count Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-4 pt-3 border-t border-slate-700/60 text-xs">
          <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-700/50 flex items-center justify-between">
            <span className="text-slate-400 text-[11px]">🟢 Libres / Disponibles</span>
            <span className="font-black text-emerald-400">{censusStats.availableBeds}</span>
          </div>
          <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-700/50 flex items-center justify-between">
            <span className="text-slate-400 text-[11px]">👤 Ocupadas</span>
            <span className="font-black text-rose-400">{censusStats.occupiedBeds}</span>
          </div>
          <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-700/50 flex items-center justify-between">
            <span className="text-slate-400 text-[11px]">🧹 En Limpieza</span>
            <span className="font-black text-amber-400">{censusStats.cleaningBeds}</span>
          </div>
          <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-700/50 flex items-center justify-between">
            <span className="text-slate-400 text-[11px]">🔧 Mantenimiento</span>
            <span className="font-black text-slate-300">{censusStats.maintenanceBeds}</span>
          </div>
          <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-700/50 flex items-center justify-between">
            <span className="text-slate-400 text-[11px]">📌 Reservadas</span>
            <span className="font-black text-purple-400">{censusStats.reservedBeds}</span>
          </div>
        </div>
      </div>

      {/* FILTER CONTROLS & SEARCH */}
      <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar cama por código, nombre, cubículo o paciente asignado…"
              className={`w-full pl-9 pr-4 py-2 text-xs rounded-xl border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className={`text-xs font-bold rounded-xl px-3 py-2 border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
            >
              <option value="all">Todos los Estados</option>
              <option value="disponible">🟢 Solo Disponibles</option>
              <option value="ocupada">👤 Solo Ocupadas</option>
              <option value="limpieza">🧹 Solo en Limpieza</option>
              <option value="mantenimiento">🔧 Solo en Mantenimiento</option>
              <option value="reservada">📌 Solo Reservadas</option>
            </select>

            <button
              type="button"
              onClick={resetToDefaultBeds}
              title="Restaurar camas a la distribución hospitalaria predeterminada"
              className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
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
                          isOccupied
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
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-xs font-black text-slate-800 dark:text-slate-200">
                                  {bed.code}
                                </span>
                                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                  ({bed.type})
                                </span>
                              </div>
                              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate max-w-[150px]">
                                {bed.label}
                              </h4>
                              <p className={`text-[10px] ${theme.muted}`}>{bed.room}</p>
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
                                className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 cursor-pointer hover:underline"
                              >
                                🧹 En Limpieza
                              </span>
                            ) : bed.status === 'mantenimiento' ? (
                              <span
                                onClick={() => setStatusBed(bed)}
                                className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30 cursor-pointer hover:underline"
                              >
                                🔧 Mantenimiento
                              </span>
                            ) : bed.status === 'reservada' ? (
                              <span
                                onClick={() => setStatusBed(bed)}
                                className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30 cursor-pointer hover:underline"
                              >
                                📌 Reservada
                              </span>
                            ) : (
                              <span
                                onClick={() => setStatusBed(bed)}
                                className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 cursor-pointer hover:underline"
                              >
                                🟢 Libre
                              </span>
                            )}
                          </div>

                          {/* Patient Details (if occupied) */}
                          {isOccupied ? (
                            <div
                              onClick={() => onSelectPatient(pat.id)}
                              className="space-y-1.5 p-2.5 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-mdc-teal transition"
                            >
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${prioridadStyles[pat.prioridad || 'Verde']}`}>
                                  {pat.prioridad || 'Triage'}
                                </span>
                                <span className="text-[10px] font-mono font-bold text-teal-600 dark:text-teal-400">
                                  {pat.id}
                                </span>
                                <span className="text-[9px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-[90px]">
                                  {pat.estado}
                                </span>
                              </div>
                              <p className="text-xs font-black truncate text-slate-900 dark:text-white leading-snug">
                                {pat.nombre}
                              </p>
                              <p className={`text-[11px] truncate ${theme.muted}`}>
                                {pat.historiaClinicaNom004?.diagnostico || String((pat as Record<string, unknown>).diagnostico || 'Sin diagnóstico registrado')}
                              </p>
                              <div className="flex items-center justify-between text-[10px] pt-1 border-t border-slate-100 dark:border-slate-800">
                                <span className={theme.muted}>{ageLabel(pat)}</span>
                                <span className="font-semibold text-mdc-gold truncate max-w-[90px]">
                                  {pat.aseguradora || 'Particular'}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="py-3 text-center">
                              <p className="text-[11px] text-slate-400 italic">
                                {bed.status === 'disponible'
                                  ? 'Cama desocupada y disponible'
                                  : bed.notes || 'Unidad no disponible para ingreso'}
                              </p>
                            </div>
                          )}

                          {/* Equipment Badges */}
                          <div className="flex flex-wrap items-center gap-1 mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                            {bed.equipment.oxigeno && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20" title="Oxígeno disponible">
                                O2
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
                            <button
                              type="button"
                              onClick={() => setDeletingBed(bed)}
                              className="p-1 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/50 transition"
                              title="Eliminar cama del censo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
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
