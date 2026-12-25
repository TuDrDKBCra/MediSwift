import { useState, useCallback, useMemo, useEffect, useRef, useDeferredValue } from 'react';
import type { Patient } from '../types';
import { isAppSection, type AppSection } from '../constants/navigation';
import type { ClinicalTabId, UserRole } from '../types/auth';
import {
  getDefaultTab,
  canWriteTab,
  normalizeClinicalTab,
} from '../constants/permissions';
import {
  isSectionPermitted,
  resolveDeepLinkSection,
  resolveFallbackSection,
  sanitizeModuloQueryUrl,
} from '../utils/navigationGuard';
import { isAnulado } from '../utils/auditLog';
import { isInUrgenciasQueue } from '../constants/patientStatus';
import { matchesPatientTokens, tokenizeSearchQuery } from '../utils/patientSearch';

const PATIENT_SCOPED_SECTIONS = new Set<AppSection>(['urgencias', 'pacientes', 'aseguradoras']);

function readModuloParam(): AppSection | null {
  try {
    const value = new URLSearchParams(window.location.search).get('modulo');
    if (isAppSection(value)) return value;
    const rawHash = window.location.hash.replace(/^#\/?/, '').split('?')[0].trim();
    return isAppSection(rawHash) ? rawHash : null;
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
  allowedSections,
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

  const resolvePermittedSection = useCallback(
    (target: AppSection | null | undefined): AppSection =>
      resolveDeepLinkSection({
        section: target,
        effectiveRole,
        isSuperAdmin,
        allowedSections,
        defaultLanding,
      }).section,
    [effectiveRole, isSuperAdmin, allowedSections, defaultLanding],
  );

  const setActiveSection = useCallback((section: AppSection) => {
    const safeSection = resolvePermittedSection(section);
    setActiveSectionState(safeSection);
    try {
      const targetHash = `#/${safeSection}`;
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash);
      }
    } catch {
      /* history unavailable */
    }
    pushHistory({ section: safeSection, tab: activeTab, patientId: selectedPatientId });
  }, [activeTab, pushHistory, resolvePermittedSection, selectedPatientId]);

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
    setActiveSectionState(resolvePermittedSection(target.section));
    if (target.tab) setActiveTabState(target.tab);
    setSelectedPatientIdState(target.patientId ?? null);

    setTimeout(() => {
      isNavigatingHistory.current = false;
    }, 50);
  }, [canGoBack, historyIndex, historyStack, resolvePermittedSection]);

  const goForward = useCallback(() => {
    if (!canGoForward) return;
    const nextIndex = historyIndex + 1;
    const target = historyStack[nextIndex];
    if (!target) return;

    isNavigatingHistory.current = true;
    setHistoryIndex(nextIndex);
    setActiveSectionState(resolvePermittedSection(target.section));
    if (target.tab) setActiveTabState(target.tab);
    setSelectedPatientIdState(target.patientId ?? null);

    setTimeout(() => {
      isNavigatingHistory.current = false;
    }, 50);
  }, [canGoForward, historyIndex, historyStack, resolvePermittedSection]);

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

  // Section access guard (valida rol + allowedSections del tenant)
  useEffect(() => {
    if (!effectiveRole) return;
    if (!isSectionPermitted({ section: activeSection, effectiveRole, isSuperAdmin, allowedSections })) {
      const fallback = resolveFallbackSection({
        effectiveRole,
        isSuperAdmin,
        allowedSections,
        defaultLanding,
      });
      setActiveSectionState(fallback);
      try {
        const sanitized = sanitizeModuloQueryUrl(window.location.href, fallback);
        if (sanitized) window.history.replaceState(null, '', sanitized);
      } catch {
        // ignore history error
      }
    }
  }, [effectiveRole, activeSection, isSuperAdmin, allowedSections, defaultLanding]);

  // Preferred landing (deep link Android `/?modulo=` validado contra allowedSections)
  useEffect(() => {
    if (!effectiveRole || landingApplied) return;
    if (selectedPatientId) {
      setLandingApplied(true);
      return;
    }
    const fromUrl = readModuloParam();
    const res = resolveDeepLinkSection({
      section: fromUrl,
      effectiveRole,
      isSuperAdmin,
      allowedSections,
      defaultLanding,
    });
    setActiveSectionState(res.section);
    if (res.redirected) {
      try {
        const sanitized = sanitizeModuloQueryUrl(window.location.href, res.section);
        if (sanitized) window.history.replaceState(null, '', sanitized);
      } catch {
        // ignore history error
      }
    }
    setLandingApplied(true);
  }, [effectiveRole, isSuperAdmin, allowedSections, defaultLanding, landingApplied, selectedPatientId]);

  useEffect(() => {
    const apply = (modulo: string | null) => {
      if (!effectiveRole) return;
      const requested = isAppSection(modulo) ? modulo : null;
      if (!requested && modulo != null && modulo.trim() !== '') {
        const fallback = resolveFallbackSection({
          effectiveRole,
          isSuperAdmin,
          allowedSections,
          defaultLanding,
        });
        setActiveSectionState(fallback);
        return;
      }
      if (!requested) return;
      const res = resolveDeepLinkSection({
        section: requested,
        effectiveRole,
        isSuperAdmin,
        allowedSections,
        defaultLanding,
      });
      setActiveSectionState(res.section);
      if (res.redirected) {
        try {
          const sanitized = sanitizeModuloQueryUrl(window.location.href, res.section);
          if (sanitized) window.history.replaceState(null, '', sanitized);
        } catch {
          // ignore history error
        }
      }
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
  }, [effectiveRole, isSuperAdmin, allowedSections, defaultLanding]);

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
      if (!id) {
        setSelectedPatientIdState(null);
        return;
      }
      setSelectedPatientIdState(id);
      rememberRecentPatient(id);
      if (isSectionPermitted({ section: 'urgencias', effectiveRole, isSuperAdmin, allowedSections })) {
        setActiveSectionState('urgencias');
        const tab = (effectiveRole && getDefaultTab(effectiveRole)) || 'hub';
        setActiveTabState(tab);
        pushHistory({ section: 'urgencias', tab, patientId: id });
      } else {
        pushHistory({ section: activeSection, tab: activeTab, patientId: id });
      }
    },
    [activeSection, activeTab, allowedSections, effectiveRole, isSuperAdmin, pushHistory],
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
      if (isSectionPermitted({ section: 'urgencias', effectiveRole, isSuperAdmin, allowedSections })) {
        setActiveSectionState('urgencias');
        setActiveTabState('signos');
        setIsSidebarOpen(true);
        pushHistory({ section: 'urgencias', tab: 'signos', patientId: id });
      } else {
        pushHistory({ section: activeSection, tab: activeTab, patientId: id });
      }
    },
    [activeSection, activeTab, allowedSections, effectiveRole, isSuperAdmin, pushHistory],
  );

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

  const deferredSearchQuery = useDeferredValue(searchQuery);

  const filteredPatients = useMemo(() => {
    const tokens = tokenizeSearchQuery(deferredSearchQuery);
    return patients.filter((p) => {
      if (isAnulado(p)) return false;
      if (!isInUrgenciasQueue(p)) return false;
      const statusMatch =
        statusFilter === 'Todos' ||
        p.estado === statusFilter ||
        (statusFilter === 'Urgencias' &&
          (p.estado === 'Registrado' ||
            p.estado === 'En toma de signos vitales' ||
            p.estado === 'Pendiente de autorización' ||
            p.prioridad === 'Rojo' ||
            p.prioridad === 'Naranja')) ||
        (statusFilter === 'Hospitalizados' && (p.estado === 'Hospitalizado' || p.hospitalizado)) ||
        (statusFilter === 'Espera consulta' && (p.estado === 'En consulta' || p.estado === 'En sala de espera'));
      if (!statusMatch) return false;
      return matchesPatientTokens(p, tokens);
    });
  }, [patients, deferredSearchQuery, statusFilter]);

  const resolvedTab = (normalizeClinicalTab(activeTab) ?? activeTab) as ClinicalTabId;
  const tabReadOnly =
    effectiveRole && resolvedTab ? !canWriteTab(effectiveRole, resolvedTab) : true;

  return useMemo(
    () => ({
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
    }),
    [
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
    ],
  );
}

export type AppNavigationState = ReturnType<typeof useAppNavigation>;
