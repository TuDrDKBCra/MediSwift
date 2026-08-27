import { useState, useCallback, useMemo, useEffect } from 'react';
import type { Patient } from '../types';
import type { AppSection } from '../constants/navigation';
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

export interface UseAppNavigationOptions {
  effectiveRole: UserRole | null;
  allowedSections: AppSection[];
  allowedTabs: ClinicalTabId[];
  patients: Patient[];
  defaultLanding?: AppSection;
}

export function useAppNavigation({
  effectiveRole,
  allowedTabs,
  patients,
  defaultLanding = 'inicio',
}: UseAppNavigationOptions) {
  const [activeSection, setActiveSection] = useState<AppSection>(defaultLanding);
  const [landingApplied, setLandingApplied] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>('signos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('Todos');
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);

  // Section access guard
  useEffect(() => {
    if (!effectiveRole) return;
    if (!canAccessSection(effectiveRole, activeSection)) {
      setActiveSection(getDefaultSection(effectiveRole));
    }
  }, [effectiveRole, activeSection]);

  // Preferred landing
  useEffect(() => {
    if (!effectiveRole || landingApplied) return;
    if (selectedPatientId) {
      setLandingApplied(true);
      return;
    }
    if (defaultLanding && canAccessSection(effectiveRole, defaultLanding)) {
      setActiveSection(defaultLanding);
    }
    setLandingApplied(true);
  }, [effectiveRole, defaultLanding, landingApplied, selectedPatientId]);

  // Clinical Tab access guard and normalization
  useEffect(() => {
    if (!effectiveRole) return;
    const normalized = normalizeClinicalTab(activeTab) ?? activeTab;
    if (normalized !== activeTab) {
      setActiveTab(normalized);
      return;
    }
    if (allowedTabs.length && !allowedTabs.includes(activeTab as ClinicalTabId)) {
      setActiveTab(getDefaultTab(effectiveRole) ?? allowedTabs[0]);
    }
  }, [effectiveRole, allowedTabs, activeTab]);

  const selectPatient = useCallback(
    (id: string) => {
      setSelectedPatientId(id);
      if (effectiveRole && canAccessSection(effectiveRole, 'urgencias')) {
        setActiveSection('urgencias');
        const tab = getDefaultTab(effectiveRole);
        if (tab) setActiveTab(tab);
      }
      setIsSidebarOpen(false);
    },
    [effectiveRole],
  );

  const navigateToSection = useCallback((section: AppSection) => {
    setActiveSection(section);
  }, []);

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
      return (statusFilter === 'Todos' || p.estado === statusFilter) && match;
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
    navigateToSection,
    activePatient,
    filteredPatients,
    resolvedTab,
    tabReadOnly,
  };
}

export type AppNavigationState = ReturnType<typeof useAppNavigation>;
