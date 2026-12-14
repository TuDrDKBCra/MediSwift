import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import type { Patient } from '../types';
import { isAppSection, type AppSection } from '../constants/navigation';
import type { ClinicalTabId, UserRole } from '../types/auth';
import {
  getDefaultSection,
  getDefaultTab,
  canWriteTab,
  canAccessSection,
  normalizeClinicalTab,
} from '../constants/permissions';
import { isAnulado } from '../utils/auditLog';
import { isInUrgenciasQueue } from '../constants/patientStatus';

function readModuloParam(): AppSection | null {
  try {
    const value = new URLSearchParams(window.location.search).get('modulo');
    return isAppSection(value) ? value : null;
  } catch {
    return null;
  }
}

export interface NavigationHistoryEntry {
  section: AppSection;
  tab?: string;
  patientId?: string | null;
}

export interface UseAppNavigationOptions {
  effectiveRole: UserRole | null;
  isSuperAdmin?: boolean;
  allowedSections: AppSection[];
  allowedTabs: ClinicalTabId[];
  patients: Patient[];
  defaultLanding?: AppSection;
}

export function useAppNavigation({
  effectiveRole,
  isSuperAdmin = false,
  allowedTabs,
  patients,
  defaultLanding = 'inicio',
}: UseAppNavigationOptions) {
  const [activeSection, setActiveSectionState] = useState<AppSection>(defaultLanding);
  const [landingApplied, setLandingApplied] = useState(false);
  const [selectedPatientId, setSelectedPatientIdState] = useState<string | null>(null);
  const [activeTab, setActiveTabState] = useState<string>('hub');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('Todos');
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mediswift_queue_pinned_v2') === 'true';
    } catch {
      return false;
    }
  });

  // Pila de historial de navegación para retroceder y avanzar
  const [historyStack, setHistoryStack] = useState<NavigationHistoryEntry[]>([
    { section: defaultLanding, tab: 'hub', patientId: null },
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const isNavigatingHistory = useRef<boolean>(false);

  const pushHistory = useCallback((entry: NavigationHistoryEntry) => {
    if (isNavigatingHistory.current) return;
    setHistoryStack((prev) => {
      const current = prev[historyIndex];
      if (
        current &&
        current.section === entry.section &&
        current.tab === entry.tab &&
        current.patientId === entry.patientId
      ) {
        return prev;
      }
      const newStack = prev.slice(0, historyIndex + 1);
      newStack.push(entry);
      // Mantener un límite razonable de 50 entradas
      if (newStack.length > 50) newStack.shift();
      return newStack;
    });
    setHistoryIndex((prev) => Math.min(prev + 1, 49));
  }, [historyIndex]);

  const setActiveSection = useCallback((section: AppSection) => {
    setActiveSectionState(section);
    pushHistory({ section, tab: activeTab, patientId: selectedPatientId });
  }, [activeTab, pushHistory, selectedPatientId]);

  const setActiveTab = useCallback((tab: string) => {
    setActiveTabState(tab);
    if (tab === 'nota') setIsSidebarOpen(false);
    pushHistory({ section: activeSection, tab, patientId: selectedPatientId });
  }, [activeSection, pushHistory, selectedPatientId]);

  const setSelectedPatientId = useCallback((patientId: string | null) => {
    setSelectedPatientIdState(patientId);
    pushHistory({ section: activeSection, tab: activeTab, patientId });
  }, [activeSection, activeTab, pushHistory]);

  const canGoBack = historyIndex > 0;
  const canGoForward = historyIndex < historyStack.length - 1;

  const goBack = useCallback(() => {
    if (!canGoBack) return;
    const prevIndex = historyIndex - 1;
    const target = historyStack[prevIndex];
    if (!target) return;

    isNavigatingHistory.current = true;
    setHistoryIndex(prevIndex);
    setActiveSectionState(target.section);
    if (target.tab) setActiveTabState(target.tab);
    setSelectedPatientIdState(target.patientId ?? null);

    setTimeout(() => {
      isNavigatingHistory.current = false;
    }, 50);
  }, [canGoBack, historyIndex, historyStack]);

  const goForward = useCallback(() => {
    if (!canGoForward) return;
    const nextIndex = historyIndex + 1;
    const target = historyStack[nextIndex];
    if (!target) return;

    isNavigatingHistory.current = true;
    setHistoryIndex(nextIndex);
    setActiveSectionState(target.section);
    if (target.tab) setActiveTabState(target.tab);
    setSelectedPatientIdState(target.patientId ?? null);

    setTimeout(() => {
      isNavigatingHistory.current = false;
    }, 50);
  }, [canGoForward, historyIndex, historyStack]);

  // Atajos de teclado (Alt+Left / Alt+Right, Alt+1..6, Ctrl+S, Esc)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Navegación de historial
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        goBack();
        return;
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        goForward();
        return;
      }

      // Atajos de pestañas clínicas Alt+1 a Alt+6
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key >= '1' && e.key <= '6') {
        const tabIndex = parseInt(e.key, 10) - 1;
        if (allowedTabs && allowedTabs[tabIndex]) {
          e.preventDefault();
          setActiveTab(allowedTabs[tabIndex]);
          return;
        }
      }

      // Guardado rápido global Ctrl+S / Cmd+S
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('mediswift_quick_save'));
        return;
      }

      // Tecla Escape universal
      if (e.key === 'Escape') {
        window.dispatchEvent(new CustomEvent('mediswift_escape_pressed'));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goBack, goForward, allowedTabs, setActiveTab]);

  // Section access guard
  useEffect(() => {
    if (!effectiveRole) return;
    if (!canAccessSection(effectiveRole, activeSection, isSuperAdmin)) {
      setActiveSectionState(getDefaultSection(effectiveRole));
    }
  }, [effectiveRole, activeSection, isSuperAdmin]);

  // Preferred landing (deep link Android `/?modulo=` tiene prioridad)
  useEffect(() => {
    if (!effectiveRole || landingApplied) return;
    if (selectedPatientId) {
      setLandingApplied(true);
      return;
    }
    const fromUrl = readModuloParam();
    if (fromUrl && canAccessSection(effectiveRole, fromUrl, isSuperAdmin)) {
      setActiveSectionState(fromUrl);
      setLandingApplied(true);
      return;
    }
    if (defaultLanding && canAccessSection(effectiveRole, defaultLanding, isSuperAdmin)) {
      setActiveSectionState(defaultLanding);
    }
    setLandingApplied(true);
  }, [effectiveRole, isSuperAdmin, defaultLanding, landingApplied, selectedPatientId]);

  useEffect(() => {
    const apply = (modulo: string | null) => {
      if (!effectiveRole || !isAppSection(modulo)) return;
      if (!canAccessSection(effectiveRole, modulo, isSuperAdmin)) return;
      setActiveSectionState(modulo);
    };
    const onPop = () => apply(readModuloParam());
    const onCustom = (ev: Event) => {
      const detail = (ev as CustomEvent<{ modulo?: string }>).detail;
      apply(detail?.modulo ?? null);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('mediswift:open-modulo', onCustom as EventListener);
    (window as Window & { MediSwiftOpenModulo?: (m: string) => void }).MediSwiftOpenModulo = (m: string) =>
      apply(m);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('mediswift:open-modulo', onCustom as EventListener);
    };
  }, [effectiveRole, isSuperAdmin]);

  useEffect(() => {
    if (activeTab === 'nota') setIsSidebarOpen(false);
  }, [activeTab]);

  // Clinical Tab access guard and normalization
  useEffect(() => {
    if (!effectiveRole) return;
    const normalized = normalizeClinicalTab(activeTab) ?? activeTab;
    if (normalized !== activeTab) {
      setActiveTabState(normalized);
      return;
    }
    if (allowedTabs.length && !allowedTabs.includes(activeTab as ClinicalTabId)) {
      setActiveTabState(getDefaultTab(effectiveRole) ?? allowedTabs[0]);
    }
  }, [effectiveRole, allowedTabs, activeTab]);

  const rememberRecentPatient = (id: string) => {
    if (!id) return;
    try {
      const raw = localStorage.getItem('mediswift_recent_patients');
      const list: string[] = raw ? JSON.parse(raw) : [];
      localStorage.setItem(
        'mediswift_recent_patients',
        JSON.stringify([id, ...list.filter((x) => x !== id)].slice(0, 10)),
      );
    } catch {}
  };

  const selectPatient = useCallback(
    (id: string) => {
      setSelectedPatientIdState(id);
      rememberRecentPatient(id);
      if (effectiveRole && canAccessSection(effectiveRole, 'urgencias', isSuperAdmin)) {
        setActiveSectionState('urgencias');
        const tab = getDefaultTab(effectiveRole) || 'hub';
        setActiveTabState(tab);
        pushHistory({ section: 'urgencias', tab, patientId: id });
      } else {
        pushHistory({ section: activeSection, tab: activeTab, patientId: id });
      }
    },
    [activeSection, activeTab, effectiveRole, isSuperAdmin, pushHistory],
  );

  /**
   * Elige paciente SIN cambiar de vista (p. ej. el selector de Seguros > Informes): solo actualiza el
   * paciente activo, lo recuerda como reciente y registra el historial en la sección actual.
   */
  const selectPatientQuiet = useCallback(
    (id: string) => {
      setSelectedPatientIdState(id || null);
      rememberRecentPatient(id);
      pushHistory({ section: activeSection, tab: activeTab, patientId: id || null });
    },
    [activeSection, activeTab, pushHistory],
  );

  /** Abre al paciente en Admisión → Signos (flujo de 30 s). */
  const startTurn = useCallback(
    (id: string) => {
      setSelectedPatientIdState(id);
      rememberRecentPatient(id);
      setActiveSectionState('urgencias');
      setActiveTabState('signos');
      setIsSidebarOpen(true);
      pushHistory({ section: 'urgencias', tab: 'signos', patientId: id });
    },
    [pushHistory],
  );

  const PATIENT_SCOPED_SECTIONS = new Set<AppSection>(['urgencias', 'pacientes', 'aseguradoras']);

  const navigateToSection = useCallback((section: AppSection) => {
    // Evita arrastrar un expediente abierto a módulos no clínicos (reportes, usuarios, etc.).
    if (selectedPatientId && !PATIENT_SCOPED_SECTIONS.has(section)) {
      setSelectedPatientIdState(null);
    }
    setActiveSection(section);
  }, [setActiveSection, selectedPatientId]);

  const activePatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId),
    [patients, selectedPatientId],
  );

  const filteredPatients = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return patients.filter((p) => {
      if (isAnulado(p)) return false;
      if (!isInUrgenciasQueue(p)) return false;
      const folio = `${p.folioPrefijo || ''}${p.folioNumero || ''}`.toLowerCase();
      const match =
        (p.nombre || '').toLowerCase().includes(q) ||
        (p.id || '').toLowerCase().includes(q) ||
        folio.includes(q) ||
        (p.aseguradora || '').toLowerCase().includes(q);
      const statusMatch =
        statusFilter === 'Todos' ||
        p.estado === statusFilter ||
        (statusFilter === 'Urgencias' && (p.estado === 'Registrado' || p.estado === 'En toma de signos vitales' || p.estado === 'Pendiente de autorización' || p.prioridad === 'Rojo')) ||
        (statusFilter === 'Hospitalizados' && (p.estado === 'Hospitalizado' || p.hospitalizado)) ||
        (statusFilter === 'Espera consulta' && (p.estado === 'En consulta' || p.estado === 'En sala de espera'));
      return statusMatch && match;
    });
  }, [patients, searchQuery, statusFilter]);

  const resolvedTab = (normalizeClinicalTab(activeTab) ?? activeTab) as ClinicalTabId;
  const tabReadOnly =
    effectiveRole && resolvedTab ? !canWriteTab(effectiveRole, resolvedTab) : true;

  return {
    activeSection,
    setActiveSection,
    activeTab,
    setActiveTab,
    selectedPatientId,
    setSelectedPatientId,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    isSidebarOpen,
    setIsSidebarOpen,
    selectPatient,
    selectPatientQuiet,
    startTurn,
    navigateToSection,
    activePatient,
    filteredPatients,
    resolvedTab,
    tabReadOnly,
    canGoBack,
    canGoForward,
    goBack,
    goForward,
  };
}

export type AppNavigationState = ReturnType<typeof useAppNavigation>;
