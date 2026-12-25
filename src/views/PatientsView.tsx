import { useState, useEffect, useMemo, useCallback, useLayoutEffect, useRef, useDeferredValue } from 'react';
import { OverlayPortal } from '../components/ui/OverlayPortal';
import { useExclusiveOverlay } from '../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../hooks/useFocusTrap';
import type { Patient, Theme } from '../types';
import { formatBirthDate, formatReceptionDateTime } from '../utils/datetime';
import { DateValue } from '../components/ui/DateValue';
import { ageLabel } from '../utils/patientAge';
import {
  Users,
  Trash2,
  AlertTriangle,
  X,
  Bed,
  Download,
  RotateCcw,
  Eye,
  ArrowRight,
  MoreHorizontal,
} from '../constants/icons';
import { ArrowDown, ArrowUp, ArrowUpDown, CheckSquare, RefreshCw, Square } from 'lucide-react';
import { insurerDisplayName, insurerBadgeCssVars } from '../utils/insurerDisplay';
import { HospitalBedMap } from '../components/census/HospitalBedMap';
import { PatientSearchFilters } from '../components/patients/PatientSearchFilters';
import {
  applyPatientFilters,
  extractPositivePatientAllergy,
  getPatientInitialLetter,
  uniqueInsurers,
  financeSnapshot,
  formatMoneyMx,
  EMPTY_PATIENT_FILTERS,
  type PatientFilterState,
} from '../utils/patientSearch';
import { displayFolio } from '../utils/patientFolio';
import { useAuth } from '../hooks/useAuth';
import { useDeviceProfile } from '../hooks/useDeviceProfile';

const PATIENTS_PAGE_SIZE = 60;
const ALPHABET_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

type DirectoryScope =
  | 'todos'
  | 'hoy'
  | 'recientes_7d'
  | 'mis_pacientes'
  | 'con_seguro'
  | 'hospitalizados'
  | 'con_alergias';

function parsePatientIngresoMs(patient: Patient): number {
  const rawVal = patient.fechaIngreso || patient.lastModifiedAt;
  const raw = typeof rawVal === 'string' ? rawVal.trim() : '';
  if (!raw) return 0;
  const direct = new Date(raw).getTime();
  if (!Number.isNaN(direct)) return direct;
  const dmy = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return new Date(Number(y), Number(m) - 1, Number(d)).getTime();
  }
  return 0;
}

function esReciente7Dias(patient: Patient, nowMs: number): boolean {
  const ts = parsePatientIngresoMs(patient);
  if (!ts) return esDeHoy(patient);
  const diff = nowMs - ts;
  return diff >= -86_400_000 && diff <= 7 * 86_400_000;
}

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

const TRIAGE_BADGE: Record<Patient['prioridad'], { chip: string; dot: string }> = {
  Rojo: {
    chip: 'bg-rose-500/15 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
    dot: 'bg-rose-500',
  },
  Naranja: {
    chip: 'bg-orange-500/15 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300',
    dot: 'bg-orange-500',
  },
  Amarillo: {
    chip: 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  Verde: {
    chip: 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
  Azul: {
    chip: 'bg-sky-500/15 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
    dot: 'bg-sky-500',
  },
};

function getTriageBadge(prioridad?: Patient['prioridad'] | string | null): {
  chip: string;
  dot: string;
  label: string;
} {
  if (prioridad && Object.prototype.hasOwnProperty.call(TRIAGE_BADGE, prioridad)) {
    const key = prioridad as Patient['prioridad'];
    return { ...TRIAGE_BADGE[key], label: key };
  }
  const cleanLabel = typeof prioridad === 'string' ? prioridad.trim() : '';
  return {
    ...TRIAGE_BADGE.Verde,
    label: cleanLabel || 'Sin triage',
  };
}

function statusBadgeClass(estado: Patient['estado']): string {
  if (estado === 'Alta') {
    return 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 border-emerald-500/20';
  }
  if (estado === 'En consulta' || estado === 'En Consulta') {
    return 'bg-sky-500/15 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 border-sky-500/20';
  }
  if (estado === 'Pendiente de autorización' || estado === 'Espera Aseguradora') {
    return 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 border-amber-500/20';
  }
  if (estado === 'Hospitalizado') {
    return 'bg-rose-500/15 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 border-rose-500/20';
  }
  return 'bg-[var(--ms-surface-alt)] text-[var(--ms-text)] border-[var(--ms-border)]';
}

function esDeHoy(patient: Patient): boolean {
  const raw = patient.fechaIngreso || '';
  const parsed = new Date(raw);
  const hoy = new Date();
  if (!Number.isNaN(parsed.getTime()) && raw.length > 8) {
    return (
      parsed.getFullYear() === hoy.getFullYear() &&
      parsed.getMonth() === hoy.getMonth() &&
      parsed.getDate() === hoy.getDate()
    );
  }
  const dia = String(hoy.getDate()).padStart(2, '0');
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  return raw.includes(`${dia}/${mes}/${hoy.getFullYear()}`) || raw.includes(`${hoy.getFullYear()}-${mes}-${dia}`);
}

interface Props {
  patients: Patient[];
  loading?: boolean;
  syncError?: string | null;
  hasMorePatients?: boolean;
  onLoadMorePatients?: () => void;
  onRetry?: () => void;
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
  loading = false,
  syncError = null,
  hasMorePatients = false,
  onLoadMorePatients,
  onRetry,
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
  const deferredQuery = useDeferredValue(filters.query);
  const effectiveFilters = useMemo(
    () => (deferredQuery === filters.query ? filters : { ...filters, query: deferredQuery }),
    [filters, deferredQuery],
  );
  const { profile } = useAuth();
  const device = useDeviceProfile();
  const isDesktopTable = device.viewportWidth >= 768;
  const [visibleCount, setVisibleCount] = useState(PATIENTS_PAGE_SIZE);
  const [filterScope, setFilterScope] = useState<DirectoryScope>('todos');
  const [initialLetter, setInitialLetter] = useState<string>('all');
  const [sortKey, setSortKey] = useState<'fecha' | 'folio' | 'nombre' | 'aseguradora'>('fecha');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [quickPeekPatient, setQuickPeekPatient] = useState<Patient | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const toggleSort = useCallback((key: 'fecha' | 'folio' | 'nombre' | 'aseguradora') => {
    setSortKey((prev) => {
      if (prev === key) {
        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
        return prev;
      }
      setSortDir(key === 'fecha' ? 'desc' : 'asc');
      return key;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && quickPeekPatient) {
        setQuickPeekPatient(null);
        return;
      }
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      if (viewMode === 'directorio' && searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current.focus();
        searchInputRef.current.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickPeekPatient, viewMode]);
  const [activeMenuPatientId, setActiveMenuPatientId] = useState<string | null>(null);
  const [menuCoords, setMenuCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);
  const closePatientMenu = useCallback(() => setActiveMenuPatientId(null), []);
  const menuOpen = activeMenuPatientId != null;
  useExclusiveOverlay('patient-row-menu', menuOpen, closePatientMenu);
  useFocusTrap(menuOpen, menuPanelRef, { onEscape: closePatientMenu });

  const openPatientMenu = useCallback(
    (patientId: string, btn: HTMLButtonElement | null) => {
      if (activeMenuPatientId === patientId) {
        setActiveMenuPatientId(null);
        return;
      }
      menuBtnRef.current = btn;
      setActiveMenuPatientId(patientId);
    },
    [activeMenuPatientId],
  );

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

  const matchScope = useCallback(
    (p: Patient, scope: DirectoryScope, myName: string, nowMs: number): boolean => {
      if (scope === 'todos') return true;
      if (scope === 'hoy') return EN_CURSO.has(p.estado) && esDeHoy(p);
      if (scope === 'recientes_7d') return esReciente7Dias(p, nowMs);
      if (scope === 'mis_pacientes') {
        const docName = (p.medicoAtencion || '').toLowerCase();
        const enfName = (p.enfermeraAtencion || '').toLowerCase();
        return Boolean(
          (myName && (docName.includes(myName) || enfName.includes(myName))) ||
            (!p.medicoAtencion && EN_CURSO.has(p.estado)),
        );
      }
      if (scope === 'con_seguro') {
        const label = insurerDisplayName(p.aseguradora || 'Particular').toLowerCase();
        return label !== 'particular' && label !== 'consulta privada';
      }
      if (scope === 'hospitalizados') {
        return p.hospitalizado === true || p.estado === 'Hospitalizado';
      }
      if (scope === 'con_alergias') {
        return Boolean(extractPositivePatientAllergy(p));
      }
      return true;
    },
    [],
  );

  const { filteredPatients, scopeCounts, letterCounts } = useMemo(() => {
    const nonPurged = patients.filter((p) => !p.purgado);
    const counts: Record<DirectoryScope, number> = {
      todos: 0,
      hoy: 0,
      recientes_7d: 0,
      mis_pacientes: 0,
      con_seguro: 0,
      hospitalizados: 0,
      con_alergias: 0,
    };
    const letters = new Map<string, number>();

    if (viewMode === 'papelera') {
      const trashList = applyPatientFilters(
        nonPurged.filter((p) => p.anulado || p.papelera || p.deleted),
        { ...effectiveFilters, estado: 'all' },
        { includeAnulados: true },
      );
      return { filteredPatients: trashList, scopeCounts: counts, letterCounts: letters };
    }

    const baseList = applyPatientFilters(nonPurged, effectiveFilters);
    const myName = (profile?.nombre || '').toLowerCase().trim();
    const nowMs = Date.now();
    const scoped: Patient[] = [];

    for (const p of baseList) {
      counts.todos += 1;
      if (matchScope(p, 'hoy', myName, nowMs)) counts.hoy += 1;
      if (matchScope(p, 'recientes_7d', myName, nowMs)) counts.recientes_7d += 1;
      if (matchScope(p, 'mis_pacientes', myName, nowMs)) counts.mis_pacientes += 1;
      if (matchScope(p, 'con_seguro', myName, nowMs)) counts.con_seguro += 1;
      if (matchScope(p, 'hospitalizados', myName, nowMs)) counts.hospitalizados += 1;
      if (matchScope(p, 'con_alergias', myName, nowMs)) counts.con_alergias += 1;

      if (matchScope(p, filterScope, myName, nowMs)) {
        const init = getPatientInitialLetter(p);
        letters.set(init, (letters.get(init) || 0) + 1);
        if (initialLetter === 'all' || init === initialLetter) {
          scoped.push(p);
        }
      }
    }

    const dir = sortDir === 'asc' ? 1 : -1;
    const sorted = [...scoped].sort((a, b) => {
      if (sortKey === 'nombre') {
        const cmp = a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
        if (cmp !== 0) return cmp * dir;
      } else if (sortKey === 'folio') {
        const fa = displayFolio(a);
        const fb = displayFolio(b);
        if (fa === '—' && fb !== '—') return 1;
        if (fb === '—' && fa !== '—') return -1;
        const cmp = fa.localeCompare(fb, 'es', { numeric: true, sensitivity: 'base' });
        if (cmp !== 0) return cmp * dir;
      } else if (sortKey === 'aseguradora') {
        const cmp = insurerDisplayName(a.aseguradora).localeCompare(insurerDisplayName(b.aseguradora), 'es', {
          sensitivity: 'base',
        });
        if (cmp !== 0) return cmp * dir;
      }
      const ta = String(a.fechaIngreso || '') + ' ' + String(a.horaRecepcion || '');
      const tb = String(b.fechaIngreso || '') + ' ' + String(b.horaRecepcion || '');
      return ta.localeCompare(tb) * dir;
    });

    return { filteredPatients: sorted, scopeCounts: counts, letterCounts: letters };
  }, [patients, effectiveFilters, viewMode, filterScope, initialLetter, profile, sortKey, sortDir, matchScope]);

  useEffect(() => {
    setVisibleCount(PATIENTS_PAGE_SIZE);
  }, [effectiveFilters, viewMode, filterScope, initialLetter, sortKey, sortDir]);

  useEffect(() => {
    if (viewMode !== 'directorio' && initialLetter !== 'all') {
      setInitialLetter('all');
    }
  }, [viewMode, initialLetter]);

  const visiblePatients = useMemo(
    () => filteredPatients.slice(0, visibleCount),
    [filteredPatients, visibleCount],
  );

  const allFilteredSelected =
    filteredPatients.length > 0 && filteredPatients.every((p) => selectedIds.has(p.id));

  const handleToggleSelectAll = () => {
    const next = new Set(selectedIds);
    if (allFilteredSelected) {
      filteredPatients.forEach((p) => next.delete(p.id));
    } else {
      filteredPatients.forEach((p) => next.add(p.id));
    }
    setSelectedIds(next);
  };

  const handleToggleSelectPatient = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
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

  const selectedPatientsList = useMemo(
    () => patients.filter((p) => selectedIds.has(p.id)),
    [patients, selectedIds],
  );

  const openFromList = (id: string) => {
    if (viewMode === 'papelera') return;
    onSelect(id);
  };

  const isInitialLoading = loading && patients.length === 0;

  const sortHumanLabel =
    sortKey === 'nombre'
      ? 'nombre'
      : sortKey === 'folio'
        ? 'folio'
        : sortKey === 'aseguradora'
          ? 'aseguradora'
          : 'fecha de recepción';

  const scopeCountLabel = isInitialLoading
    ? 'Sincronizando catálogo clínico…'
    : viewMode === 'papelera'
      ? `${filteredPatients.length} en papelera`
      : filterScope === 'hoy'
        ? `${filteredPatients.length} pacientes de hoy, en atención`
        : filterScope === 'recientes_7d'
          ? `${filteredPatients.length} expedientes de los últimos 7 días`
          : filterScope === 'mis_pacientes'
            ? `${filteredPatients.length} pacientes de tu guardia`
            : filterScope === 'con_seguro'
              ? `${filteredPatients.length} con aseguradora`
              : filterScope === 'hospitalizados'
                ? `${filteredPatients.length} hospitalizados`
                : filterScope === 'con_alergias'
                  ? `${filteredPatients.length} con alergia registrada`
                  : `${filteredPatients.length} expedientes en catálogo${initialLetter !== 'all' ? ` · Inicial ${initialLetter}` : ''}`;

  const renderSortIcon = (col: 'fecha' | 'folio' | 'nombre' | 'aseguradora') => {
    if (sortKey !== col) {
      return <ArrowUpDown className="w-3 h-3 opacity-55 shrink-0" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[var(--ms-text)] shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[var(--ms-text)] shrink-0" aria-hidden="true" />
    );
  };

  const getAriaSort = (col: 'fecha' | 'folio' | 'nombre' | 'aseguradora'): 'ascending' | 'descending' | 'none' => {
    if (sortKey !== col) return 'none';
    return sortDir === 'asc' ? 'ascending' : 'descending';
  };

  return (
    <div className="space-y-4">
      {/* Encabezado limpio con selector segmentado de vista */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ms-text)]">
            Pacientes y Expedientes
          </h1>
          <p className="text-xs text-[var(--ms-muted)] tabular-nums mt-0.5">
            {viewMode === 'directorio' && filterScope === 'hoy'
              ? `${filteredPatients.length} en curso hoy`
              : `${patients.filter((p) => !p.anulado && !p.purgado).length} expedientes activos`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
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
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] lg:min-h-[38px] rounded-xl text-xs font-medium border border-[var(--ms-border)] bg-[var(--ms-surface)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] disabled:opacity-60 transition cursor-pointer"
            >
              <Download className="w-4 h-4 text-[var(--ms-muted)]" strokeWidth={1.75} aria-hidden />
              <span>{importingAche ? 'Importando…' : 'Importar historias clínicas'}</span>
            </button>
          )}

          <div
            className="inline-flex rounded-full bg-[var(--ms-surface)] p-1 border border-[var(--ms-border)]"
            role="tablist"
            aria-label="Modo de vista de pacientes"
          >
            {(
              [
                { id: 'directorio', label: 'Directorio', icon: Users },
                { id: 'camas', label: 'Mapa de Camas', icon: Bed },
                { id: 'papelera', label: 'Papelera', icon: Trash2 },
              ] as const
            ).map((mode) => {
              const Icon = mode.icon;
              const active = viewMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewMode(mode.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] lg:min-h-[34px] rounded-full text-xs font-medium transition cursor-pointer ${
                    active
                      ? mode.id === 'papelera'
                        ? 'bg-amber-700 text-white font-semibold'
                        : 'bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200 font-semibold'
                      : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <p role="status" aria-live="polite" className="sr-only">
        {isInitialLoading
          ? 'Cargando catálogo de pacientes de la clínica.'
          : `${scopeCountLabel}. Ordenado por ${sortHumanLabel} (${sortDir === 'asc' ? 'ascendente' : 'descendente'}).`}
      </p>

      {syncError && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" aria-hidden="true" />
            <span className="text-[var(--ms-text)] font-medium">{syncError}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-semibold border border-[var(--ms-border)] bg-[var(--ms-surface)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] transition cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reintentar carga</span>
            </button>
          )}
        </div>
      )}

      {viewMode === 'camas' ? (
        <HospitalBedMap
          patients={patients.filter((p) => !p.anulado && !p.purgado)}
          theme={theme}
          canDelete={canDelete}
          onSelectPatient={onSelect}
        />
      ) : (
        <div className="space-y-4">
          {/* Tarjeta única de búsqueda y filtros (sin contenedores dobles) */}
          <section
            className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] p-3.5 sm:p-4 space-y-3"
            aria-label="Filtros de directorio"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-xs font-medium text-[var(--ms-muted)] tabular-nums">
                {scopeCountLabel}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                {viewMode === 'directorio' && (
                  <div
                    className="inline-flex flex-wrap rounded-2xl bg-[var(--ms-bg-canvas)] p-0.5 border border-[var(--ms-border)] text-xs"
                    role="group"
                    aria-label="Alcance del directorio"
                  >
                    {(
                      [
                        { id: 'todos', label: 'Todos', count: scopeCounts.todos },
                        { id: 'hoy', label: 'Hoy', count: scopeCounts.hoy },
                        { id: 'recientes_7d', label: 'Recientes 7d', count: scopeCounts.recientes_7d },
                        { id: 'mis_pacientes', label: 'Mis Pacientes', count: scopeCounts.mis_pacientes },
                        { id: 'con_seguro', label: 'Con seguro', count: scopeCounts.con_seguro },
                        { id: 'hospitalizados', label: 'Hospitalizados', count: scopeCounts.hospitalizados },
                        { id: 'con_alergias', label: 'Con alergias', count: scopeCounts.con_alergias },
                      ] as const
                    ).map((sc) => {
                      const active = filterScope === sc.id;
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => setFilterScope(sc.id)}
                          aria-pressed={active}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[40px] lg:min-h-[30px] rounded-full text-xs font-medium transition cursor-pointer ${
                            active
                              ? 'bg-[var(--ms-surface)] text-[var(--ms-text)] border border-[var(--ms-border)] font-semibold'
                              : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
                          }`}
                        >
                          <span>{sc.label}</span>
                          <span
                            className={`text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded-full ${
                              active
                                ? 'bg-[var(--ms-brand-soft)] text-[var(--ms-primary-ink)]'
                                : 'bg-[var(--ms-surface-alt)] text-[var(--ms-muted)]'
                            }`}
                          >
                            {sc.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {canDelete && filteredPatients.length > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleSelectAll}
                    aria-pressed={allFilteredSelected}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 min-h-[34px] lg:min-h-[28px] rounded-[2px] text-xs font-medium border transition cursor-pointer ${
                      allFilteredSelected
                        ? 'bg-[var(--ms-brand-soft)] text-[var(--ms-primary-ink)] border-[var(--ms-primary)]'
                        : 'border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]'
                    }`}
                    title={allFilteredSelected ? 'Deseleccionar todos' : 'Seleccionar todos los visibles'}
                  >
                    {allFilteredSelected ? (
                      <CheckSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Square className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{allFilteredSelected ? 'Deseleccionar' : 'Seleccionar todo'}</span>
                  </button>
                )}
              </div>
            </div>

            <PatientSearchFilters
              theme={theme}
              filters={filters}
              insurers={insurers}
              onChange={setFilters}
              searchInputRef={searchInputRef}
            />

            {viewMode === 'directorio' && !isInitialLoading && patients.length > 12 && (
              <div
                className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-1 border-t border-[var(--ms-border)]"
                role="toolbar"
                aria-label="Índice alfabético del catálogo de pacientes"
              >
                <button
                  type="button"
                  onClick={() => setInitialLetter('all')}
                  aria-pressed={initialLetter === 'all'}
                  className={`px-2.5 py-1 min-h-[30px] lg:min-h-[26px] rounded-md text-[11px] font-semibold shrink-0 transition cursor-pointer ${
                    initialLetter === 'all'
                      ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary,#ffffff)] dark:bg-[var(--ms-primary-dark,#38BDF8)] dark:text-[var(--ms-on-primary-dark,#082F49)]'
                      : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]'
                  }`}
                >
                  Todas
                </button>
                {ALPHABET_LETTERS.map((letter) => {
                  const count = letterCounts.get(letter) || 0;
                  const active = initialLetter === letter;
                  const disabled = count === 0 && !active;
                  return (
                    <button
                      key={letter}
                      type="button"
                      disabled={disabled}
                      onClick={() => setInitialLetter((prev) => (prev === letter ? 'all' : letter))}
                      aria-pressed={active}
                      title={count > 0 ? `${count} expediente(s) con inicial ${letter}` : `Sin expedientes con ${letter}`}
                      className={`min-w-[26px] px-1.5 py-1 min-h-[30px] lg:min-h-[26px] rounded-md text-[11px] font-semibold tabular-nums shrink-0 transition ${
                        active
                          ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary,#ffffff)] dark:bg-[var(--ms-primary-dark,#38BDF8)] dark:text-[var(--ms-on-primary-dark,#082F49)] cursor-pointer'
                          : disabled
                            ? 'text-[var(--ms-muted)] opacity-30 cursor-not-allowed'
                            : 'text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] cursor-pointer'
                      }`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Barra de Acciones en Lote (Multiselección) */}
          {canDelete && selectedIds.size > 0 && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/35 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="px-2 py-1 rounded-lg bg-rose-600 text-white font-semibold tabular-nums text-xs">
                  {selectedIds.size}
                </span>
                <div>
                  <h4 className="text-xs font-semibold text-[var(--ms-text)]">
                    {selectedIds.size} paciente(s) seleccionado(s)
                  </h4>
                  <p className="text-xs text-[var(--ms-muted)]">
                    Anulación simultánea hacia papelera con rastro de auditoría.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-xl text-xs font-medium border border-[var(--ms-border)] bg-[var(--ms-surface)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] transition cursor-pointer"
                >
                  Cancelar selección
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkDeleteModal(true)}
                  className="px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden />
                  <span>Anular seleccionados ({selectedIds.size})</span>
                </button>
              </div>
            </div>
          )}

          {/* Estado inicial de carga semántico (evita falso "No se encontraron pacientes") */}
          {isInitialLoading ? (
            <div
              role="status"
              aria-busy="true"
              aria-label="Cargando catálogo de pacientes"
              className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] p-4 space-y-2.5"
            >
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-xl bg-[var(--ms-bg-canvas)] border border-[var(--ms-border)] animate-pulse"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="h-3.5 w-16 rounded bg-[var(--ms-surface-alt)] shrink-0" />
                    <div className="h-3.5 w-48 max-w-[55%] rounded bg-[var(--ms-surface-alt)]" />
                  </div>
                  <div className="hidden sm:flex items-center gap-2 shrink-0">
                    <div className="h-5 w-20 rounded-full bg-[var(--ms-surface-alt)]" />
                    <div className="h-5 w-24 rounded-full bg-[var(--ms-surface-alt)]" />
                  </div>
                </div>
              ))}
            </div>
          ) : !isDesktopTable ? (
          <div className="space-y-2.5">
            {visiblePatients.map((p) => {
                  const { hora, fecha } = formatReceptionDateTime(p.fechaIngreso, p.horaRecepcion);
                  const isSelected = selectedIds.has(p.id);
                  const triage = getTriageBadge(p.prioridad);
                  const snap = financeSnapshot(p);
                  const allergyText = extractPositivePatientAllergy(p);

              return (
                <article
                  key={p.id}
                  onClick={() => openFromList(p.id)}
                  className={`ms-catalog-card p-4 rounded-2xl border bg-[var(--ms-surface)] transition cursor-pointer space-y-3 ${
                    isSelected
                      ? 'border-rose-500 ring-1 ring-rose-500/40'
                      : 'border-[var(--ms-border)] hover:border-[var(--ms-border-strong)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      {canDelete && (
                        <label
                          onClick={(e) => e.stopPropagation()}
                          className="min-h-[44px] min-w-[44px] -ml-2 -mt-2 flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) =>
                              handleToggleSelectPatient(p.id, e as unknown as React.MouseEvent)
                            }
                            aria-label={`Seleccionar a ${p.nombre}`}
                            className="w-4 h-4 rounded cursor-pointer"
                          />
                        </label>
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-xs tabular-nums text-[var(--ms-muted)]">
                            {displayFolio(p)}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${triage.chip}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${triage.dot}`} aria-hidden />
                            <span>{triage.label}</span>
                          </span>
                          <span
                            className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${statusBadgeClass(p.estado)}`}
                          >
                            {p.estado}
                          </span>
                          {p.camaLabel && (
                            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-[var(--ms-surface-alt)] text-[var(--ms-text)] border border-[var(--ms-border)] inline-flex items-center gap-1">
                              <Bed className="w-3 h-3 text-[var(--ms-muted)]" aria-hidden />
                              <span>{p.camaLabel}</span>
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-semibold text-[var(--ms-text)] leading-snug flex items-center gap-1.5 flex-wrap">
                          <span>{p.nombre}</span>
                          {allergyText && (
                            <span
                              className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30"
                              title={`Alergias: ${allergyText}`}
                            >
                              Alergia
                            </span>
                          )}
                        </h4>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs pt-2.5 border-t border-[var(--ms-border)]">
                    <div>
                      <span className="block text-[11px] font-medium text-[var(--ms-muted)]">Edad</span>
                      <span className="font-medium text-[var(--ms-text)] tabular-nums">{ageLabel(p)}</span>
                    </div>
                    <div>
                      <span className="block text-[11px] font-medium text-[var(--ms-muted)]">Recepción</span>
                      <span className="font-medium text-[var(--ms-text)] tabular-nums">
                        <DateValue value={hora} />
                      </span>
                      <span className="block text-[11px] text-[var(--ms-muted)] tabular-nums">
                        <DateValue value={fecha} />
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] font-medium text-[var(--ms-muted)] mb-0.5">Aseguradora</span>
                      <span
                        className="ms-aseg-badge max-w-full"
                        style={insurerBadgeCssVars(p.aseguradora)}
                      >
                        <span className="ms-aseg-dot" aria-hidden="true" />
                        <span className="truncate">{insurerDisplayName(p.aseguradora)}</span>
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] font-medium text-[var(--ms-muted)]">Cobro</span>
                      {!snap.hasAccount ? (
                        <span className="text-[var(--ms-muted)]">Sin cuenta</span>
                      ) : snap.pending ? (
                        <span className="font-medium tabular-nums text-amber-700 dark:text-amber-300">
                          Pendiente {formatMoneyMx(snap.saldoPorPagar)}
                        </span>
                      ) : (
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                          Al corriente
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--ms-border)]">
                    {viewMode !== 'papelera' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setQuickPeekPatient(p);
                        }}
                        className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-[var(--ms-text)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] transition cursor-pointer inline-flex items-center gap-1"
                        title="Vista rápida clínica sin salir de la lista"
                      >
                        <Eye className="w-3.5 h-3.5 text-[var(--ms-muted)]" aria-hidden />
                        <span>Rápida</span>
                      </button>
                    )}
                    {viewMode !== 'papelera' ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openFromList(p.id);
                        }}
                        className="his-btn-primary !min-h-[44px] flex-1 !py-2 !px-3.5 !rounded-xl !text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden />
                        <span>Abrir expediente</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden />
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
                            className="flex-1 min-h-[44px] py-2 px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden />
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
                            className="min-h-[44px] py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden />
                            <span>Eliminar definitivo</span>
                          </button>
                        )}
                      </div>
                    )}
                    {viewMode !== 'papelera' && canDelete && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openPatientMenu(p.id, e.currentTarget);
                        }}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] transition cursor-pointer"
                        title="Más opciones"
                        aria-label="Más opciones"
                        aria-haspopup="menu"
                        aria-expanded={activeMenuPatientId === p.id}
                      >
                        <MoreHorizontal className="w-4 h-4" aria-hidden />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          ) : (
          /* Vista de Tabla Limpia para Escritorio y Tablets (>= 768px) */
          <div className="ms-table-container max-h-[calc(100dvh-260px)] rounded-[2px] border border-[var(--ms-border)] bg-[var(--ms-surface)]" tabIndex={0} role="region" aria-label="Tabla de pacientes y expedientes">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-[11px] font-semibold text-[var(--ms-muted)]">
                  {canDelete && (
                    <th className="py-1.5 pl-2.5 pr-1.5 w-8 text-center font-semibold">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={handleToggleSelectAll}
                        className="w-3.5 h-3.5 rounded cursor-pointer"
                        title="Seleccionar / Deseleccionar todos"
                        aria-label="Seleccionar todos los pacientes visibles"
                      />
                    </th>
                  )}
                  <th className="py-1.5 px-2 font-semibold whitespace-nowrap" aria-sort={getAriaSort('folio')}>
                    <button
                      type="button"
                      onClick={() => toggleSort('folio')}
                      className="inline-flex items-center gap-1 hover:text-[var(--ms-text)] cursor-pointer font-semibold"
                      title="Ordenar por folio"
                    >
                      <span>Folio</span>
                      {renderSortIcon('folio')}
                    </button>
                  </th>
                  <th className="py-1.5 px-2 font-semibold" aria-sort={getAriaSort('nombre')}>
                    <button
                      type="button"
                      onClick={() => toggleSort('nombre')}
                      className="inline-flex items-center gap-1 hover:text-[var(--ms-text)] cursor-pointer font-semibold"
                      title="Ordenar por nombre del paciente"
                    >
                      <span>Paciente</span>
                      {renderSortIcon('nombre')}
                    </button>
                  </th>
                  <th className="py-1.5 px-2 font-semibold whitespace-nowrap">Edad</th>
                  <th className="py-1.5 px-2 font-semibold hidden xl:table-cell whitespace-nowrap">Nacimiento</th>
                  <th className="py-1.5 px-2 font-semibold whitespace-nowrap" aria-sort={getAriaSort('fecha')}>
                    <button
                      type="button"
                      onClick={() => toggleSort('fecha')}
                      className="inline-flex items-center gap-1 hover:text-[var(--ms-text)] cursor-pointer font-semibold"
                      title="Ordenar por fecha de recepción"
                    >
                      <span>Recepción</span>
                      {renderSortIcon('fecha')}
                    </button>
                  </th>
                  <th className="py-1.5 px-2 font-semibold whitespace-nowrap">Triage</th>
                  <th className="py-1.5 px-2 font-semibold hidden lg:table-cell whitespace-nowrap">Cama</th>
                  <th className="py-1.5 px-2 font-semibold whitespace-nowrap">Estado</th>
                  <th className="py-1.5 px-2 font-semibold whitespace-nowrap" aria-sort={getAriaSort('aseguradora')}>
                    <button
                      type="button"
                      onClick={() => toggleSort('aseguradora')}
                      className="inline-flex items-center gap-1 hover:text-[var(--ms-text)] cursor-pointer font-semibold"
                      title="Ordenar por aseguradora"
                    >
                      <span>Aseguradora</span>
                      {renderSortIcon('aseguradora')}
                    </button>
                  </th>
                  <th className="py-1.5 px-2 font-semibold whitespace-nowrap">Cobro</th>
                  <th className="py-1.5 px-2 font-semibold text-right whitespace-nowrap">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visiblePatients.map((p) => {
                  const { hora, fecha } = formatReceptionDateTime(p.fechaIngreso, p.horaRecepcion);
                  const isSelected = selectedIds.has(p.id);
                  const triage = getTriageBadge(p.prioridad);
                  const snap = financeSnapshot(p);
                  const allergyText = extractPositivePatientAllergy(p);

                  return (
                    <tr
                      key={p.id}
                      className={`ms-catalog-row border-b border-[var(--ms-border)] last:border-b-0 hover:bg-[var(--ms-surface-alt)] transition ${
                        isSelected ? 'bg-rose-500/10' : ''
                      }`}
                    >
                      {canDelete && (
                        <td className="py-1.5 pl-2.5 pr-1.5 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) =>
                              handleToggleSelectPatient(p.id, e as unknown as React.MouseEvent)
                            }
                            aria-label={`Seleccionar a ${p.nombre}`}
                            className="w-3.5 h-3.5 rounded cursor-pointer"
                          />
                        </td>
                      )}
                      <td
                        onClick={() => openFromList(p.id)}
                        className="py-1.5 px-2 font-mono text-[11px] font-semibold tabular-nums text-[var(--ms-muted)] cursor-pointer whitespace-nowrap"
                      >
                        {displayFolio(p)}
                      </td>
                      <td
                        onClick={() => openFromList(p.id)}
                        className="py-1.5 px-2 text-xs font-semibold text-[var(--ms-text)] cursor-pointer leading-tight"
                      >
                        <div className="flex items-center gap-1.5 flex-nowrap min-w-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openFromList(p.id);
                            }}
                            className="truncate max-w-[240px] text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-accent,#0284c7)] rounded cursor-pointer"
                          >
                            {p.nombre}
                          </button>
                          {allergyText && (
                            <span
                              className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30"
                              title={`Alergias: ${allergyText}`}
                            >
                              Alergia
                            </span>
                          )}
                        </div>
                      </td>
                      <td
                        onClick={() => openFromList(p.id)}
                        className="py-1.5 px-2 text-[11px] text-[var(--ms-text)] tabular-nums cursor-pointer whitespace-nowrap"
                      >
                        {ageLabel(p)}
                      </td>
                      <td
                        onClick={() => openFromList(p.id)}
                        className="py-1.5 px-2 text-[11px] text-[var(--ms-muted)] tabular-nums cursor-pointer hidden xl:table-cell whitespace-nowrap"
                      >
                        <DateValue value={formatBirthDate(p.fechaNacimiento)} />
                      </td>
                      <td
                        onClick={() => openFromList(p.id)}
                        className="py-1.5 px-2 cursor-pointer whitespace-nowrap text-[11px]"
                      >
                        <span className="font-medium text-[var(--ms-text)] tabular-nums">
                          <DateValue value={fecha} />
                        </span>
                        <span className="text-[var(--ms-muted)] tabular-nums ml-1">
                          <DateValue value={hora} />
                        </span>
                      </td>
                      <td onClick={() => openFromList(p.id)} className="py-1.5 px-2 cursor-pointer">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${triage.chip}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${triage.dot}`} aria-hidden />
                          <span>{triage.label}</span>
                        </span>
                      </td>
                      <td
                        onClick={() => openFromList(p.id)}
                        className="py-1.5 px-2 cursor-pointer text-[11px] hidden lg:table-cell whitespace-nowrap"
                      >
                        {p.camaLabel ? (
                          <span className="font-medium text-[var(--ms-text)] inline-flex items-center gap-1">
                            <Bed className="w-3 h-3 text-[var(--ms-muted)]" aria-hidden />
                            <span>{p.camaLabel}</span>
                            {p.habitacion && (
                              <span className="text-[10.5px] text-[var(--ms-muted)]">({p.habitacion})</span>
                            )}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[var(--ms-muted)]">Sin cama</span>
                        )}
                      </td>
                      <td onClick={() => openFromList(p.id)} className="py-1.5 px-2 cursor-pointer">
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-full border whitespace-nowrap ${statusBadgeClass(p.estado)}`}
                        >
                          {p.estado}
                        </span>
                      </td>
                      <td
                        onClick={() => openFromList(p.id)}
                        className="py-1.5 px-2 text-[11px] cursor-pointer whitespace-nowrap"
                      >
                        <span className="ms-aseg-badge" style={insurerBadgeCssVars(p.aseguradora)}>
                          <span className="ms-aseg-dot" aria-hidden="true" />
                          <span>{insurerDisplayName(p.aseguradora)}</span>
                        </span>
                      </td>
                      <td
                        onClick={() => openFromList(p.id)}
                        className="py-1.5 px-2 cursor-pointer text-[11px] whitespace-nowrap"
                      >
                        {!snap.hasAccount ? (
                          <span className="text-[var(--ms-muted)]">Sin cuenta</span>
                        ) : snap.pending ? (
                          <span className="font-medium tabular-nums text-amber-700 dark:text-amber-300">
                            Pendiente {formatMoneyMx(snap.saldoPorPagar)}
                          </span>
                        ) : (
                          <span className="font-medium text-emerald-700 dark:text-emerald-400">
                            Al corriente
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 px-2 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          {viewMode !== 'papelera' && (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setQuickPeekPatient(p);
                                }}
                                className="inline-flex items-center justify-center px-2 py-1 rounded-lg text-[11px] font-medium text-[var(--ms-muted)] hover:text-[var(--ms-text)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] transition cursor-pointer min-h-[36px] lg:min-h-[28px]"
                                title={`Vista rápida clínica de ${p.nombre}`}
                                aria-label={`Vista rápida clínica de ${p.nombre}`}
                              >
                                <Eye className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openFromList(p.id);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-[var(--ms-text)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] transition cursor-pointer whitespace-nowrap min-h-[36px] lg:min-h-[28px]"
                                title={`Abrir expediente clínico de ${p.nombre}`}
                              >
                                <span>Abrir expediente</span>
                              </button>
                            </>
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
                                  className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-xl text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 transition cursor-pointer"
                                  title={`Restaurar expediente de ${p.nombre}`}
                                >
                                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden />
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
                                  className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-xl text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 transition cursor-pointer"
                                  title={`Eliminar definitivamente el expediente de ${p.nombre}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden />
                                  <span>Eliminar definitivo</span>
                                </button>
                              )}
                            </div>
                          ) : (
                            canDelete && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openPatientMenu(p.id, e.currentTarget);
                                }}
                                className="p-2 min-h-[44px] min-w-[44px] lg:min-h-[36px] lg:min-w-[36px] inline-flex items-center justify-center rounded-xl text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] transition cursor-pointer"
                                title="Opciones del paciente"
                                aria-label="Opciones del paciente"
                                aria-haspopup="menu"
                                aria-expanded={activeMenuPatientId === p.id}
                              >
                                <MoreHorizontal className="w-4 h-4" aria-hidden />
                              </button>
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
          )}

          {!isInitialLoading && (filteredPatients.length > visiblePatients.length || (hasMorePatients && onLoadMorePatients)) && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-xs">
              <span className="text-[var(--ms-muted)] tabular-nums">
                Mostrando <strong className="text-[var(--ms-text)]">{visiblePatients.length}</strong> de{' '}
                <strong className="text-[var(--ms-text)]">{filteredPatients.length}</strong> expedientes
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {filteredPatients.length > visiblePatients.length && (
                  <>
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + PATIENTS_PAGE_SIZE)}
                      className="px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-semibold border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] transition-colors cursor-pointer"
                    >
                      Mostrar {Math.min(PATIENTS_PAGE_SIZE, filteredPatients.length - visiblePatients.length)} más
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibleCount(filteredPatients.length)}
                      className="px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-medium text-[var(--ms-muted)] hover:text-[var(--ms-text)] transition-colors cursor-pointer"
                    >
                      Ver todos ({filteredPatients.length})
                    </button>
                  </>
                )}
                {hasMorePatients && onLoadMorePatients && (
                  <button
                    type="button"
                    onClick={onLoadMorePatients}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-semibold border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Cargar catálogo histórico completo</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {!isInitialLoading && filteredPatients.length === 0 && (
            <div className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-center py-10 px-4 space-y-3">
              <Users className="w-9 h-9 mx-auto text-[var(--ms-muted)] opacity-50" aria-hidden />
              <p className="text-sm font-medium text-[var(--ms-text)]">
                {patients.length === 0
                  ? 'Esta clínica aún no tiene pacientes registrados.'
                  : 'No se encontraron pacientes que coincidan con la búsqueda o filtro activo.'}
              </p>
              {(filters.query ||
                filters.estado !== 'all' ||
                filters.aseguradora !== 'all' ||
                filters.prioridad !== 'all' ||
                filters.cobro !== 'all' ||
                filterScope !== 'todos' ||
                initialLetter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setFilters(EMPTY_PATIENT_FILTERS);
                    setFilterScope('todos');
                    setInitialLetter('all');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Restablecer catálogo completo</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Drawer de Vista Rápida Clínica */}
      {quickPeekPatient && (
        <OverlayPortal open={true}>
          <div className="fixed inset-0 z-[75] flex justify-end bg-black/40 backdrop-blur-[1px]">
            <button
              type="button"
              className="flex-1 bg-transparent"
              aria-label="Cerrar vista rápida"
              onClick={() => setQuickPeekPatient(null)}
            />
            <aside
              role="dialog"
              aria-modal="true"
              aria-label={`Vista rápida de ${quickPeekPatient.nombre}`}
              className="w-full max-w-md h-full bg-[var(--ms-surface)] border-l border-[var(--ms-border)] shadow-2xl flex flex-col"
            >
              <div className="px-4 py-3.5 border-b border-[var(--ms-border)] flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-mono font-semibold text-[var(--ms-muted)] flex items-center gap-2 flex-wrap">
                    <span>Folio {displayFolio(quickPeekPatient)}</span>
                    <span className="ms-aseg-badge" style={insurerBadgeCssVars(quickPeekPatient.aseguradora)}>
                      <span className="ms-aseg-dot" aria-hidden="true" />
                      <span>{insurerDisplayName(quickPeekPatient.aseguradora)}</span>
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[var(--ms-text)] truncate mt-0.5">
                    {quickPeekPatient.nombre}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickPeekPatient(null)}
                  className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] cursor-pointer"
                  aria-label="Cerrar vista rápida"
                >
                  <X className="w-4 h-4" aria-hidden />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${statusBadgeClass(quickPeekPatient.estado)}`}
                  >
                    {quickPeekPatient.estado}
                  </span>
                  {quickPeekPatient.camaLabel && (
                    <span className="px-2 py-0.5 rounded-full bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] font-medium">
                      Cama {quickPeekPatient.camaLabel}
                    </span>
                  )}
                  <span className="text-[var(--ms-muted)]">
                    {[ageLabel(quickPeekPatient), quickPeekPatient.sexo, quickPeekPatient.curp ? `CURP: ${quickPeekPatient.curp}` : '']
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>

                {(() => {
                  const qpAlergia = extractPositivePatientAllergy(quickPeekPatient);
                  return (
                    <div
                      className={`p-3 rounded-xl border ${
                        qpAlergia
                          ? 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                          : 'border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-[var(--ms-muted)]'
                      }`}
                    >
                      <div className="text-[10px] font-bold uppercase tracking-wide mb-0.5">Alergias</div>
                      <div className="font-semibold">
                        {qpAlergia || 'Negadas / sin registro de alergias positivas'}
                      </div>
                    </div>
                  );
                })()}

                <div className="p-3 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--ms-muted)]">
                    Diagnóstico
                    {quickPeekPatient.historiaClinicaNom004?.codigoCie10
                      ? ` · CIE-10 ${quickPeekPatient.historiaClinicaNom004.codigoCie10}`
                      : ''}
                  </div>
                  <div className="font-semibold text-[var(--ms-text)]">
                    {quickPeekPatient.diagnostico ||
                      quickPeekPatient.historiaClinicaNom004?.diagnostico ||
                      'Sin diagnóstico registrado'}
                  </div>
                  {quickPeekPatient.historiaClinicaNom004?.tratamientoPlan && (
                    <div className="pt-1 text-[11.5px] text-[var(--ms-muted)] leading-relaxed">
                      <span className="font-semibold text-[var(--ms-text)]">Plan: </span>
                      {String(quickPeekPatient.historiaClinicaNom004.tratamientoPlan).slice(0, 280)}
                    </div>
                  )}
                </div>

                {quickPeekPatient.signosVitales && (
                  <div className="p-3 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)]">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--ms-muted)] mb-2">
                      Últimos signos vitales
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ['TA', quickPeekPatient.signosVitales.ta],
                          ['FC', quickPeekPatient.signosVitales.fc],
                          ['FR', quickPeekPatient.signosVitales.fr],
                          ['Temp', quickPeekPatient.signosVitales.temp],
                          ['SpO2', quickPeekPatient.signosVitales.satO2],
                          ['Gluc', quickPeekPatient.signosVitales.glucosa],
                        ] as const
                      )
                        .filter(([, val]) => val !== undefined && val !== null && String(val).trim() !== '')
                        .map(([lbl, val]) => (
                          <div
                            key={lbl}
                            className="px-2.5 py-1.5 rounded-lg bg-[var(--ms-surface)] border border-[var(--ms-border)]"
                          >
                            <div className="text-[10px] text-[var(--ms-muted)]">{lbl}</div>
                            <div className="font-bold text-[var(--ms-text)] tabular-nums">{String(val)}</div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3.5 border-t border-[var(--ms-border)] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setQuickPeekPatient(null)}
                  className="his-btn-secondary text-xs px-3.5 py-2 cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const pid = quickPeekPatient.id;
                    setQuickPeekPatient(null);
                    onSelect(pid);
                  }}
                  className="his-btn-primary text-xs px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Abrir expediente completo</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                </button>
              </div>
            </aside>
          </div>
        </OverlayPortal>
      )}

      {/* Menú contextual de fila */}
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
          className="fixed z-[80] w-52 rounded-xl bg-[var(--ms-surface)] border border-[var(--ms-border)] shadow-xl py-1"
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
              className="w-full px-3 py-2.5 min-h-[44px] text-left text-xs font-medium text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] flex items-center gap-2 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[var(--ms-muted)]" aria-hidden />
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
                const patient =
                  filteredPatients.find((x) => x.id === id) ||
                  patients.find((x) => x.id === id);
                closePatientMenu();
                if (patient) setDeletingPatient(patient);
              }}
              className="w-full px-3 py-2.5 min-h-[44px] text-left text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-patient-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="p-3 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="w-6 h-6" aria-hidden />
              </div>
              <button
                type="button"
                onClick={() => setDeletingPatient(null)}
                className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" aria-hidden />
              </button>
            </div>

            <div className="space-y-1">
              <h3 id="delete-patient-title" className="text-base font-semibold text-[var(--ms-text)]">
                ¿Anular este expediente?
              </h3>
              <p className="text-xs text-[var(--ms-muted)]">
                No se destruye. Pasa a papelera con fecha, quién lo anuló y el resto de la bitácora de auditoría. Se puede restaurar después.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] text-xs space-y-1.5 text-[var(--ms-text)]">
              <div>
                <span className="font-medium text-[var(--ms-muted)]">Paciente:</span>{' '}
                <span className="font-medium">{deletingPatient.nombre}</span>
              </div>
              <div>
                <span className="font-medium text-[var(--ms-muted)]">Folio:</span>{' '}
                <span className="font-mono tabular-nums">{displayFolio(deletingPatient)}</span>
              </div>
              <div>
                <span className="font-medium text-[var(--ms-muted)]">Triage / Estado:</span>{' '}
                {(deletingPatient.prioridad && deletingPatient.prioridad.trim()) || 'Sin triage'} · {deletingPatient.estado}
              </div>
              <div>
                <span className="font-medium text-[var(--ms-muted)]">Aseguradora:</span>{' '}
                {deletingPatient.aseguradora || 'Particular'}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingPatient(null)}
                className="his-btn-secondary text-xs px-4 py-2 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmSingleDelete}
                className="px-4 py-2 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" aria-hidden />
                <span>{isDeleting ? 'Anulando…' : 'Sí, anular expediente'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmación de Eliminación Definitiva desde Papelera */}
      {purgingPatient && onPurgePatient && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="purge-patient-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="p-3 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="w-6 h-6" aria-hidden />
              </div>
              <button
                type="button"
                disabled={isPurging}
                onClick={() => setPurgingPatient(null)}
                className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" aria-hidden />
              </button>
            </div>

            <div className="space-y-1">
              <h3 id="purge-patient-title" className="text-base font-semibold text-[var(--ms-text)]">
                ¿Eliminar definitivamente este expediente?
              </h3>
              <p className="text-xs text-[var(--ms-muted)]">
                Desaparecerá de la lista y papelera en MediSwift y Ache-Swift, y no volverá a aparecer al recargar la página.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] text-xs space-y-1.5 text-[var(--ms-text)]">
              <div>
                <span className="font-medium text-[var(--ms-muted)]">Paciente:</span>{' '}
                <span className="font-medium">{purgingPatient.nombre}</span>
              </div>
              <div>
                <span className="font-medium text-[var(--ms-muted)]">Folio:</span>{' '}
                <span className="font-mono tabular-nums">{displayFolio(purgingPatient)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isPurging}
                onClick={() => setPurgingPatient(null)}
                className="his-btn-secondary text-xs px-4 py-2 cursor-pointer"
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
                className="px-4 py-2 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" aria-hidden />
                <span>{isPurging ? 'Eliminando…' : 'Sí, eliminar definitivo'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmación de Eliminación Masiva */}
      {showBulkDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-delete-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] shadow-2xl overflow-hidden p-6 space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-start justify-between gap-3 border-b pb-3 border-[var(--ms-border)]">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="w-6 h-6" aria-hidden />
                </div>
                <div>
                  <h3 id="bulk-delete-title" className="text-base font-semibold text-[var(--ms-text)]">
                    ¿Anular {selectedIds.size} expedientes?
                  </h3>
                  <p className="text-xs text-[var(--ms-muted)]">
                    Van a papelera con rastro de auditoría. No se destruyen.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkDeleteModal(false)}
                className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" aria-hidden />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-500/10 p-3 rounded-xl border border-amber-500/25 font-medium">
                Los expedientes se anulan y quedan en papelera (quién, cuándo). Se pueden restaurar. No se borra el historial clínico.
              </p>

              <h5 className="text-xs font-medium text-[var(--ms-muted)] pt-1">
                Lista de expedientes a anular ({selectedPatientsList.length}):
              </h5>
            </div>

            <div className="flex-1 overflow-y-auto max-h-56 space-y-1.5 p-2.5 rounded-xl bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] text-xs">
              {selectedPatientsList.map((p) => {
                const triage = getTriageBadge(p.prioridad);
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--ms-surface)] border border-[var(--ms-border)]"
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <span className="font-medium text-[var(--ms-text)] block truncate">
                        {p.nombre}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-[var(--ms-muted)]">
                        {displayFolio(p)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${triage.chip}`}
                      >
                        {triage.label}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] text-[var(--ms-muted)]">
                        {p.estado}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[var(--ms-border)]">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setShowBulkDeleteModal(false)}
                className="his-btn-secondary text-xs px-4 py-2 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmBulkDelete}
                className="px-4 py-2 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition flex items-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" aria-hidden />
                <span>{isDeleting ? 'Anulando…' : `Sí, anular ${selectedIds.size}`}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}