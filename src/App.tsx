import { useState, useCallback, useMemo, useEffect, lazy, Suspense } from 'react';
import type { Notification } from './types';
import type { SessionIdentity } from './types/comms';
import { useTheme } from './contexts/ThemeContext';
import { BedProvider } from './contexts/BedContext';
import { useAuth } from './hooks/useAuth';
import { useInactivityTimeout } from './hooks/useInactivityTimeout';
import { usePatients } from './hooks/usePatients';
import { useAcheSwiftSyncStatus } from './hooks/useAcheSwiftSyncStatus';
import { useMedStock } from './hooks/useMedStock';
import { scheduleLocalStorageMaintenance } from './utils/localStorageCleanup';
import { usePresence } from './hooks/usePresence';
import { useStaffDirectory } from './hooks/useStaffDirectory';
import { useChat } from './hooks/useChat';
import { useAnnouncements } from './hooks/useAnnouncements';
import { useSystemControl } from './hooks/useSystemControl';
import { useAppConfig } from './hooks/useAppConfig';
import { useTenant } from './hooks/useTenant';
import { subscribeHospitalPrintConfig } from './types/printConfig';
import { useServicePrices } from './hooks/useServicePrices';
import { useUsers } from './hooks/useUsers';
import { usePharmacyRequests } from './hooks/usePharmacyRequests';
import { useSessionSecurity } from './hooks/useSessionSecurity';
import { useCustomShortcuts } from './hooks/useCustomShortcuts';
import { useRoleSimulation } from './hooks/useRoleSimulation';
import { useAppNavigation } from './hooks/useAppNavigation';
import { usePatientWorkflows } from './hooks/usePatientWorkflows';
import { usePharmacyWorkflows } from './hooks/usePharmacyWorkflows';
import { useAppModals } from './hooks/useAppModals';
import { Header } from './components/layout/Header';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { AppSidebar } from './components/layout/AppSidebar';
import { AppSecurityBoundary } from './components/layout/AppSecurityBoundary';
import { AppBanners } from './components/layout/AppBanners';
import { TenantWorkspaceBoundary } from './components/layout/TenantWorkspaceBoundary';
import { CommandPalette } from './components/CommandPalette';
import { segurosShortcutsFor, type SegurosShortcutTab } from './utils/segurosShortcuts';
import { AppMainContent } from './components/layout/AppMainContent';
import { ClinicalErrorBoundary } from './components/layout/ClinicalErrorBoundary';
import { AppModalsContainer } from './components/modals/AppModalsContainer';
import { AccessibilityModal } from './components/modals/AccessibilityModal';
import { IdentitySelectModal } from './components/modals/IdentitySelectModal';
import { PreviousAmbulatoryPromptModal } from './components/patients/PreviousAmbulatoryPromptModal';
const HospitalBrandingModal = lazy(() =>
  import('./components/modals/HospitalBrandingModal').then((m) => ({ default: m.HospitalBrandingModal })),
);
import { PlatformStatusModal } from './components/layout/PlatformStatusModal';
import { NotificationHistoryModal } from './components/NotificationHistoryModal';
import { InstallAppBanner } from './components/InstallAppBanner';
import { LOCKED_IDENTITY_KEY } from './constants/session';
import { useRoleAttention } from './hooks/useRoleAttention';
import type { AppSection } from './constants/navigation';
import type { ClinicalTabId } from './types/auth';
import type { SegurosSubTab } from './constants/catalogs';
import { segurosSubTabsForRole } from './engine/insurance/access';
import type { AttentionItem, AttentionHistoryRecord } from './constants/attention';
import { getDemoLoginConfig } from './constants/demo';
import { canAccessSection } from './constants/permissions';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { createTenantStorage, normalizeInstitutionId } from './services/tenantStorage';
import { tenantDatabaseBridge, type DedicatedTenantDatabaseError } from './services/tenantDatabaseBridge';
import { AcheSwiftSyncService } from './services/acheSwiftSyncService';
import { useUserAccessibility } from './hooks/useUserAccessibility';
import { publishAndroidWidgetSnapshot } from './utils/androidWidgetBridge';
import { isKioskRoute, isPortalRoute } from './utils/kioskSanitizer';
import { isOriginLockedToSingleTenant } from './utils/bootBrandingSync';
const PublicKioskView = lazy(() =>
  import('./views/PublicKioskView').then((m) => ({ default: m.PublicKioskView })),
);
const PublicPortalView = lazy(() =>
  import('./views/PublicPortalView').then((m) => ({ default: m.PublicPortalView })),
);
const VisualInspectorTool = lazy(() =>
  import('./components/ui/VisualInspectorTool').then((m) => ({ default: m.VisualInspectorTool })),
);
import { restoreSegurosSubTab } from './engine/insurance/access';
import { useSolicitudPrintSync } from './hooks/useSolicitudPrintSync';

const IDENTITY_KEY = 'mediswift_session_identity';

export default function App() {
  const { mode, isDark, toggleTheme, setThemeMode, theme } = useTheme();
  const { config: appConfig, loading: appConfigLoading } = useAppConfig();

  const {
    user,
    profile,
    role,
    status,
    error: authError,
    profileError,
    login,
    logout,
    changePassword,
    updateOwnProfile,
    isAuthenticated,
    isLoadingSession,
    isSuperAdmin,
  } = useAuth();

  // P0 AISLAMIENTO DE SESIÓN: Ningún hook de datos clínicos recibe `user` hasta que perfil + clínica estén 100% verificados
  const verifiedUser = !isLoadingSession && isAuthenticated && profile ? user : null;

  const { activePrices } = useServicePrices(!!verifiedUser);
  const {
    patients,
    loading: loadingPatients,
    syncError,
    hasMorePatients,
    loadAllPatients,
    retrySync,
    savePatient,
    deletePatient,
    deletePatientsBulk,
    restorePatient,
    purgePatient,
  } = usePatients(verifiedUser);

  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(() => {
    try {
      const msg = sessionStorage.getItem('mediswift_session_expired_message');
      if (msg) {
        sessionStorage.removeItem('mediswift_session_expired_message');
        return msg;
      }
    } catch {
      /* sessionStorage unavailable */
    }
    return null;
  });
  const [sessionIdentity, setSessionIdentity] = useState<SessionIdentity | null>(() => {
    try {
      const raw = sessionStorage.getItem(IDENTITY_KEY);
      return raw ? (JSON.parse(raw) as SessionIdentity) : null;
    } catch {
      return null;
    }
  });
  const [showIdentityModal, setShowIdentityModal] = useState(false);
  const [notification, setNotification] = useState<Notification | null>(null);

  // Modals management
  const modals = useAppModals();

  // Role simulation & RBAC access control
  const { activeTenant } = useTenant();

  // Hidratar ajustes de impresión y membrete desde Firestore al iniciar sesión (cero dependencia de localStorage local)
  useEffect(() => {
    if (!verifiedUser || !activeTenant.id) return;
    return subscribeHospitalPrintConfig(activeTenant.id, () => {});
  }, [verifiedUser, activeTenant.id]);
  const roleSim = useRoleSimulation({ profile, role, isSuperAdmin, sessionIdentity });
  const { rolePreview, isAdminAccount, effectiveRole, uiProfile, senderName, applyRolePreview, allowedSections: rawAllowedSections, permissions } = roleSim;

  // Filtrado de módulos según la matriz habilitada para el hospital / inquilino activo
  const originLocked = isOriginLockedToSingleTenant();
  const allowedSections = useMemo(() => {
    return rawAllowedSections.filter((sec) => {
      if (sec === 'ceo_console') {
        return !originLocked;
      }
      if (sec === 'inicio' || sec === 'comunicacion' || sec === 'usuarios' || sec === 'apariencia' || sec === 'configuracion') {
        return true;
      }
      if (sec === 'urgencias') return activeTenant.modules.urgencias !== false;
      if (sec === 'pacientes') return activeTenant.modules.urgencias !== false || activeTenant.modules.hospitalizacion !== false;
      if (sec === 'agenda') return activeTenant.modules.urgencias !== false || activeTenant.modules.hospitalizacion !== false;
      if (sec === 'farmacia') return activeTenant.modules.farmacia !== false;
      if (sec === 'compras') return activeTenant.modules.farmacia !== false;
      if (sec === 'laboratorio') return activeTenant.modules.laboratorio !== false;
      if (sec === 'imagenologia') return activeTenant.modules.imagenologia !== false;
      if (sec === 'aseguradoras') return activeTenant.modules.aseguradoras !== false;
      if (sec === 'reportes') return activeTenant.modules.reportes !== false;
      return true;
    });
  }, [rawAllowedSections, activeTenant.modules, originLocked]);

  // Routing, filtering, search & patient selection
  const nav = useAppNavigation({
    effectiveRole,
    isSuperAdmin: Boolean(isSuperAdmin && !rolePreview),
    allowedSections,
    allowedTabs: roleSim.allowedTabs,
    patients,
    defaultLanding: appConfig.defaultLanding,
  });
  const {
    activeSection,
    activePatient,
    selectPatient,
    setActiveSection,
    setIsSidebarOpen,
    canGoBack,
    canGoForward,
    goBack,
    goForward,
  } = nav;
  const [isMobileAppNavOpen, setIsMobileAppNavOpen] = useState(false);


  const { users: allUsers } = useUsers(isAdminAccount);
  const pharmacyHookEnabled = isAdminAccount || permissions.canManagePharmacy;
  const medStockHookEnabled =
    pharmacyHookEnabled ||
    Boolean(activePatient) ||
    activeSection === 'farmacia' ||
    activeSection === 'urgencias' ||
    activeSection === 'compras' ||
    activeSection === 'configuracion';
  const { medStock, loading: medStockLoading, updateMed, decrementMedStock, importMeds } = useMedStock(
    verifiedUser,
    medStockHookEnabled,
  );
  useEffect(() => {
    scheduleLocalStorageMaintenance();
  }, []);
  const {
    requests: pharmacyRequests,
    pendingCount: pharmacyPending,
    createRequest,
    markAccepted,
    markRejected,
    markDispatched,
    markCancelled,
  } = usePharmacyRequests(verifiedUser, pharmacyHookEnabled);

  const { staff, loading: staffLoading, addStaff, updateStaff, toggleActive, deleteStaff } = useStaffDirectory(!!verifiedUser);
  const { presenceList } = usePresence(verifiedUser, profile, null);
  const chatHookEnabled = activeSection === 'comunicacion';
  const {
    messages: chatMessages,
    threadWith,
    sendMessage,
    markThreadAsRead,
    unreadCount,
    unreadByPeer,
  } = useChat(verifiedUser, senderName, chatHookEnabled);
  const { announcements, latest: latestAnnouncement, broadcast, removeAnnouncement } = useAnnouncements(!!verifiedUser);
  const { control, scheduleSuspension, cancelSuspension, isNoticePeriod, isSuspended } = useSystemControl(!!verifiedUser);

  const {
    settings: a11ySettings,
    updateSettings: updateA11ySettings,
    resetToDefaults: resetA11yDefaults,
  } = useUserAccessibility(uiProfile);

  const handleSetThemeMode = useCallback(
    (next: typeof mode) => {
      setThemeMode(next);
      void updateA11ySettings({ themeMode: next });
    },
    [setThemeMode, updateA11ySettings],
  );
  const [isAccessibilityModalOpen, setIsAccessibilityModalOpen] = useState(false);
  const [isHospitalBrandingOpen, setIsHospitalBrandingOpen] = useState(false);
  const [isNotificationHistoryOpen, setIsNotificationHistoryOpen] = useState(false);
  const [showPreviousAmbulatoryPrompt, setShowPreviousAmbulatoryPrompt] = useState(false);
  const [isPlatformStatusOpen, setIsPlatformStatusOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [activeSegurosTab, setActiveSegurosTab] = useState<SegurosSubTab>(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem('mediswift_seguros_tab'); } catch { /* almacenamiento no disponible */ }
    return restoreSegurosSubTab(saved);
  });

  const handleSegurosTabChange = useCallback((tab: SegurosSubTab) => {
    setActiveSegurosTab(tab);
    try { localStorage.setItem('mediswift_seguros_tab', tab); } catch { /* almacenamiento no disponible */ }
  }, []);

  // Global listener for Ctrl+K / Cmd+K Universal Search
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Global listener for programmatic navigation
  useEffect(() => {
    const handleNavigate = (e: Event) => {
      const ce = e as CustomEvent<{ section?: string; segurosTab?: string; view?: string; settingsTab?: string }>;
      if (!ce.detail) return;
      if (ce.detail.settingsTab) {
        try {
          sessionStorage.setItem('mediswift_settings_initial_tab', ce.detail.settingsTab);
        } catch {
          /* sessionStorage unavailable */
        }
      }
      const rawTarget = ce.detail.section || ce.detail.view;
      if (rawTarget) {
        const sectionMap: Record<string, typeof activeSection> = {
          settings: 'configuracion',
          configuracion: 'configuracion',
          seguros: 'aseguradoras',
          informes: 'aseguradoras',
          aseguradoras: 'aseguradoras',
          records: 'urgencias',
          urgencias: 'urgencias',
          appearance: 'apariencia',
          apariencia: 'apariencia',
          patients: 'pacientes',
          pacientes: 'pacientes',
          pharmacy: 'farmacia',
          farmacia: 'farmacia',
          home: 'inicio',
          inicio: 'inicio',
        };
        const mapped = sectionMap[rawTarget] || (rawTarget as typeof activeSection);
        if (allowedSections.includes(mapped)) {
          setActiveSection(mapped);
        } else {
          setActiveSection(allowedSections[0] || 'inicio');
        }
      }
      if (ce.detail.segurosTab) {
        const mappedSegurosTab = ce.detail.segurosTab === 'formatos' ? 'plantillas' : ce.detail.segurosTab;
        handleSegurosTabChange(restoreSegurosSubTab(mappedSegurosTab));
      }
    };
    window.addEventListener('mediswift:navigate', handleNavigate);
    return () => window.removeEventListener('mediswift:navigate', handleNavigate);
  }, [allowedSections, setActiveSection, handleSegurosTabChange]);

  const triggerNotification = useCallback((text: string, type: Notification['type'] = 'success') => {
    setNotification({ text, type });
    setTimeout(() => setNotification(null), 3500);
  }, []);

  // Sincronización bidireccional en tiempo real de ediciones realizadas desde ventanas de impresión
  useSolicitudPrintSync(patients, savePatient, profile, triggerNotification);

  const handleLogout = useCallback(async () => {
    sessionStorage.removeItem(IDENTITY_KEY);
    sessionStorage.removeItem(LOCKED_IDENTITY_KEY);
    setSessionIdentity(null);
    roleSim.clearRolePreview();
    await logout();
  }, [logout, roleSim]);

  useInactivityTimeout({
    isAuthenticated,
    onTimeout: () => {
      logout();
      setLoginError('Sesión cerrada automáticamente por 20 minutos de inactividad.');
    },
  });

  const sessionSecurity = useSessionSecurity({
    enabled: isAuthenticated,
    softLockEnabled: false,
    onSoftLock: () => {},
    onHardLogout: handleLogout,
  });

  const {
    handleSavePatient,
    handleDeletePatient,
    handleDeletePatientsBulk,
    handleRestorePatient,
    handlePurgePatient,
  } = usePatientWorkflows({
    user,
    profile,
    patients,
    senderName,
    sessionIdentity,
    savePatient,
    deletePatient,
    deletePatientsBulk,
    restorePatient,
    purgePatient,
    triggerNotification,
    setSelectedPatientId: nav.setSelectedPatientId,
    setShowDeleteConfirmation: modals.setShowDeleteConfirmation,
  });

  const {
    handlePharmacyRequest,
    handleAcceptRequest,
    handleRejectRequest,
    handleCancelRequest,
    handleDispatchRequest,
    handlePharmacyAction,
  } = usePharmacyWorkflows({
    user,
    effectiveRole,
    senderName,
    sessionIdentity,
    canRequestPharmacy: permissions.canRequestPharmacy,
    createRequest,
    markAccepted,
    markRejected,
    markCancelled,
    markDispatched,
    decrementMedStock,
    triggerNotification,
  });

  const handleRequestNewPatient = useCallback(() => {
    const isPrevAmbulatoryActive = Boolean(
      activePatient &&
        activePatient.esAmbulatorio !== false &&
        activePatient.estado !== 'Alta' &&
        activePatient.estado !== 'Hospitalizado',
    );
    if (isPrevAmbulatoryActive) {
      setShowPreviousAmbulatoryPrompt(true);
    } else {
      modals.setShowReceptionModal(true);
    }
  }, [activePatient, modals]);

  const shortcutHandlers = useMemo(
    () => ({
      openReception: () => {
        if (permissions.canCreatePatient) handleRequestNewPatient();
        else triggerNotification('Su rol no tiene permisos para recepción de pacientes', 'warning');
      },
      searchPatients: () => {
        if (effectiveRole && canAccessSection(effectiveRole, 'urgencias') && allowedSections.includes('urgencias')) {
          setActiveSection('urgencias');
          const searchInput = document.querySelector('input[placeholder*="Buscar"]') as HTMLInputElement | null;
          searchInput?.focus();
        }
      },
      goToPharmacy: () => {
        if (effectiveRole && canAccessSection(effectiveRole, 'farmacia') && allowedSections.includes('farmacia')) {
          setActiveSection('farmacia');
        }
      },
      goToChat: () => {
        if (effectiveRole && canAccessSection(effectiveRole, 'comunicacion') && allowedSections.includes('comunicacion')) {
          setActiveSection('comunicacion');
        }
      },
      toggleTheme,
    }),
    [allowedSections, permissions.canCreatePatient, handleRequestNewPatient, effectiveRole, toggleTheme, triggerNotification, setActiveSection],
  );

  const {
    shortcuts,
    isConfigOpen: isShortcutsConfigOpen,
    setIsConfigOpen: setIsShortcutsConfigOpen,
    saveShortcut,
    resetDefaults: resetShortcutsDefaults,
  } = useCustomShortcuts(shortcutHandlers);

  useEffect(() => {
    const onOpenNewPatient = () => {
      if (permissions.canCreatePatient) {
        handleRequestNewPatient();
      } else {
        triggerNotification('Su rol no tiene permisos para recepción de pacientes', 'warning');
      }
    };
    window.addEventListener('mediswift:open-new-patient', onOpenNewPatient);
    return () => window.removeEventListener('mediswift:open-new-patient', onOpenNewPatient);
  }, [permissions.canCreatePatient, handleRequestNewPatient, triggerNotification]);

  const activeTenantId = activeTenant?.id;
  const profileNombre = profile?.nombre;

  const handleSelectIdentity = useCallback(
    (
      staffId: string,
      staffNombre: string,
      area?: string,
      cedulaProfesional?: string,
      especialidad?: string,
    ) => {
      const next: SessionIdentity = {
        staffId,
        staffNombre,
        role: effectiveRole || role || 'medico',
        area,
        cedulaProfesional,
        especialidad,
        selectedAt: Date.now(),
      };
      setSessionIdentity(next);
      try {
        const doctorPayload = {
          nombre: staffNombre,
          cedula: cedulaProfesional || '',
          especialidad: especialidad || '',
          area: area || '',
        };
        sessionStorage.setItem(IDENTITY_KEY, JSON.stringify(next));
        localStorage.setItem('ache_swift_active_doctor', JSON.stringify(doctorPayload));
        const bc = new BroadcastChannel('ache_swift_channel');
        bc.postMessage({
          type: 'DOCTOR_TURN_CHANGED',
          doctor: doctorPayload,
        });
        bc.close();
        const instId = normalizeInstitutionId(activeTenantId);
        const storage = createTenantStorage(instId);
        storage.setJSON('active_doctor_turn', doctorPayload);
        const opsDocPath = tenantDatabaseBridge.getInstitutionConfigDocPath('operations', instId);
        const tenantDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
        void setDoc(
          doc(tenantDb, opsDocPath),
          {
            activeDoctorTurn: doctorPayload,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ).catch(() => {});
      } catch {
        /* storage or BroadcastChannel unavailable */
      }
      setShowIdentityModal(false);
      triggerNotification(`Identidad de turno activa: ${staffNombre}`);
    },
    [activeTenantId, effectiveRole, role, triggerNotification],
  );

  const handleClearIdentity = useCallback(() => {
    setSessionIdentity(null);
    try {
      sessionStorage.removeItem(IDENTITY_KEY);
      localStorage.removeItem('ache_swift_active_doctor');
      const bc = new BroadcastChannel('ache_swift_channel');
      bc.postMessage({
        type: 'DOCTOR_TURN_CLEARED',
        titular: profileNombre || '',
      });
      bc.close();
      const instId = normalizeInstitutionId(activeTenantId);
      const storage = createTenantStorage(instId);
      storage.removeItem('active_doctor_turn');
      const opsDocPath = tenantDatabaseBridge.getInstitutionConfigDocPath('operations', instId);
      const tenantDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      void setDoc(
        doc(tenantDb, opsDocPath),
        {
          activeDoctorTurn: null,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ).catch(() => {});
    } catch {
      /* storage or BroadcastChannel unavailable */
    }
    triggerNotification('Se restableció la identidad a la cuenta titular');
  }, [activeTenantId, profileNombre, triggerNotification]);

  const handleChangeIdentity = useCallback(() => {
    modals.setShowAccountSettings(false);
    setShowIdentityModal(true);
  }, [modals]);

  const handleLogin = useCallback(
    async (identifier: string, password: string) => {
      setLoginLoading(true);
      setLoginError(null);
      if (!identifier.trim() || !password.trim()) {
        setLoginError('Ingrese su nombre de usuario y contraseña');
        setLoginLoading(false);
        return;
      }
      try {
        await login(identifier.trim(), password);
      } catch (err) {
        setLoginError(err instanceof Error ? err.message : 'No se pudo iniciar sesión');
      } finally {
        setLoginLoading(false);
      }
    },
    [login],
  );

  const handleDemoLogin = useCallback(async () => {
    const demo = getDemoLoginConfig();
    if (!demo.enabled) return;
    setLoginLoading(true);
    setLoginError(null);
    try {
      await login(demo.email, demo.password);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'No se pudo entrar en modo demostración');
    } finally {
      setLoginLoading(false);
    }
  }, [login]);

  const [dedicatedDbError, setDedicatedDbError] = useState<DedicatedTenantDatabaseError | null>(null);
  useEffect(() => {
    return tenantDatabaseBridge.subscribeErrors(setDedicatedDbError);
  }, []);

  const connectionError = dedicatedDbError?.message ?? authError ?? syncError ?? profileError;
  const acheSyncStatus = useAcheSwiftSyncStatus(Boolean(verifiedUser), activeTenantId);

  const attention = useRoleAttention({
    uid: user?.uid ?? profile?.uid ?? 'anon',
    role: effectiveRole,
    patients,
    unreadMessages: unreadCount,
    pharmacyPending,
    connectionError,
    latestAnnouncement,
    allowedSections,
  });

  useEffect(() => {
    publishAndroidWidgetSnapshot({
      loggedIn: Boolean(user),
      userName: senderName || profile?.nombre || '',
      role: effectiveRole,
      patients,
      attentionItems: attention.items,
      announcements,
    });
  }, [user, senderName, profile?.nombre, effectiveRole, patients, attention.items, announcements]);

  const sectionAlerts = useMemo(() => {
    const map: Partial<Record<AppSection, ReturnType<typeof attention.sectionPriority>>> = {};
    for (const id of allowedSections) {
      map[id] = attention.sectionPriority(id);
    }
    return map;
  }, [allowedSections, attention]);

  const clinicalTabAlerts = useMemo(() => {
    const map: Partial<Record<ClinicalTabId, ReturnType<typeof attention.clinicalTabPriority>>> = {};
    for (const tab of roleSim.allowedTabs) {
      map[tab] = attention.clinicalTabPriority(tab);
    }
    return map;
  }, [roleSim.allowedTabs, attention]);

  const activePatientCount = useMemo(
    () => patients.filter((p) => !p.anulado && p.estado !== 'Alta').length,
    [patients],
  );

  const handleSectionChange = useCallback(
    (section: AppSection) => {
      attention.dismissSection(section);
      selectPatient('');
      setActiveSection(section);
    },
    [attention, setActiveSection, selectPatient],
  );

  // Atajos móviles / búsqueda global a Seguros > Informes | Plantillas (solo roles con la sección y la subpestaña permitida)
  const segurosShortcuts = useMemo(
    () => segurosShortcutsFor(allowedSections, effectiveRole),
    [allowedSections, effectiveRole],
  );
  const handleSegurosShortcut = useCallback(
    (tab: SegurosShortcutTab) => {
      if (!segurosShortcuts.some((sc) => sc.tab === tab)) return;
      handleSectionChange('aseguradoras');
      handleSegurosTabChange(tab);
    },
    [segurosShortcuts, handleSectionChange, handleSegurosTabChange],
  );

  const handleOpenAttentionItem = useCallback(
    (item: AttentionItem | AttentionHistoryRecord) => {
      if ('dismissed' in item ? !item.dismissed : true) {
        attention.dismissItem(item);
      }
      if (item.patientId) {
        nav.selectPatient(item.patientId);
      }
      if (item.section && allowedSections.includes(item.section)) {
        setActiveSection(item.section);
      }
      if (item.clinicalTab && roleSim.allowedTabs.includes(item.clinicalTab)) {
        nav.setActiveTab(item.clinicalTab);
      }
    },
    [attention, allowedSections, setActiveSection, nav, roleSim.allowedTabs],
  );

  const handleViewClinicalTab = useCallback(
    (tab: ClinicalTabId) => {
      attention.dismissClinicalTab(tab);
    },
    [attention],
  );

  // Public Kiosk & Portal Route Interception (bypasses AppSecurityBoundary)
  const [kioskRoute, setKioskRoute] = useState(() => {
    if (typeof window === 'undefined') return { isKiosk: false };
    const pathname = window.location.pathname;
    const search = window.location.search;
    const hash = window.location.hash ? window.location.hash.replace(/^#/, '') : '';

    const pathMatch = isKioskRoute(pathname, search);
    if (pathMatch.isKiosk) return pathMatch;

    if (hash) {
      const hashMatch = isKioskRoute(hash, '');
      if (hashMatch.isKiosk) return hashMatch;
    }

    return { isKiosk: false };
  });

  const [portalRoute, setPortalRoute] = useState(() => {
    if (typeof window === 'undefined') return { isPortal: false, patientId: '' };
    const pathname = window.location.pathname;
    const search = window.location.search;
    const hash = window.location.hash ? window.location.hash.replace(/^#/, '') : '';

    const pathMatch = isPortalRoute(pathname, search);
    if (pathMatch.isPortal) return pathMatch;

    if (hash) {
      const hashMatch = isPortalRoute(hash, '');
      if (hashMatch.isPortal) return hashMatch;
    }

    return { isPortal: false, patientId: '' };
  });

  useEffect(() => {
    const handleLocationChange = () => {
      const pathname = window.location.pathname;
      const search = window.location.search;
      const hash = window.location.hash ? window.location.hash.replace(/^#/, '') : '';

      const kioskPathMatch = isKioskRoute(pathname, search);
      if (kioskPathMatch.isKiosk) {
        setKioskRoute(kioskPathMatch);
        setPortalRoute({ isPortal: false, patientId: '' });
        return;
      }
      
      const portalPathMatch = isPortalRoute(pathname, search);
      if (portalPathMatch.isPortal) {
        setPortalRoute(portalPathMatch);
        setKioskRoute({ isKiosk: false });
        return;
      }

      if (hash) {
        const kioskHashMatch = isKioskRoute(hash, '');
        if (kioskHashMatch.isKiosk) {
          setKioskRoute(kioskHashMatch);
          setPortalRoute({ isPortal: false, patientId: '' });
          return;
        }
        
        const portalHashMatch = isPortalRoute(hash, '');
        if (portalHashMatch.isPortal) {
          setPortalRoute(portalHashMatch);
          setKioskRoute({ isKiosk: false });
          return;
        }
      }
      
      setKioskRoute({ isKiosk: false });
      setPortalRoute({ isPortal: false, patientId: '' });
    };

    window.addEventListener('popstate', handleLocationChange);
    return () => window.removeEventListener('popstate', handleLocationChange);
  }, []);

  if (kioskRoute.isKiosk) {
    return (
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#090D16] text-slate-200 text-sm">Cargando pantalla pública…</div>}>
        <PublicKioskView
          kioskId={kioskRoute.kioskId}
          profile={profile}
          onExitToLogin={() => {
            if (typeof window !== 'undefined') {
              window.history.pushState({}, '', '/');
              setKioskRoute({ isKiosk: false });
            }
          }}
        />
      </Suspense>
    );
  }

  if (portalRoute.isPortal && portalRoute.patientId) {
    return (
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#090D16] text-slate-200 text-sm">Cargando portal del paciente…</div>}>
        <PublicPortalView
          patientId={portalRoute.patientId}
          onExit={() => {
            if (typeof window !== 'undefined') {
              window.history.pushState({}, '', '/');
              setPortalRoute({ isPortal: false, patientId: '' });
            }
          }}
        />
      </Suspense>
    );
  }

  return (
    <AppSecurityBoundary
      isAuthenticated={isAuthenticated}
      isLoadingSession={isLoadingSession}
      appConfigLoading={appConfigLoading}
      loginLoading={loginLoading}
      profile={profile}
      role={role}
      effectiveRole={effectiveRole}
      uiProfile={uiProfile}
      authError={authError}
      profileError={profileError}
      loginError={loginError}
      onLogin={handleLogin}
      onDemoLogin={getDemoLoginConfig().enabled ? handleDemoLogin : undefined}
      control={control}
      isSuspended={isSuspended}
    >
      <BedProvider>
        <div className={`fixed inset-0 w-screen ${theme.bg} ${theme.text} font-sans flex flex-col overflow-hidden has-mobile-nav`}>
        <a href="#contenido-principal" className="skip-link">Saltar al contenido principal</a>
        <InstallAppBanner />

        <AppBanners
          profile={profile!}
          rolePreview={rolePreview}
          isAdminAccount={isAdminAccount}
          onExitRolePreview={() => applyRolePreview(null)}
          control={control}
          isNoticePeriod={isNoticePeriod}
          isSuspended={isSuspended}
          latestAnnouncement={latestAnnouncement}
          connectionError={connectionError}
        />

        <div className="flex-1 flex overflow-hidden min-h-0">
          <AppSidebar
            activeSection={activeSection}
            allowedSections={allowedSections}
            unreadMessages={unreadCount}
            pharmacyPending={pharmacyPending}
            sectionAlerts={sectionAlerts}
            onSectionChange={handleSectionChange}
            isDark={isDark}
            activeTab={nav.activeTab}
            allowedTabs={roleSim.allowedTabs}
            onTabChange={(tab) => {
              handleViewClinicalTab(tab as ClinicalTabId);
              nav.setActiveTab(tab);
            }}
            hasActivePatient={Boolean(activePatient)}
            missingHistoriaClinica={Boolean(activePatient && !activePatient.historiaClinicaNom004)}
            tabAlerts={clinicalTabAlerts}
            activeSegurosTab={activeSegurosTab}
            onSegurosTabChange={handleSegurosTabChange}
            segurosTabs={segurosSubTabsForRole(effectiveRole, isSuperAdmin)}
            mobileOpen={isMobileAppNavOpen}
            onCloseMobile={() => setIsMobileAppNavOpen(false)}
          />

          <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
            <Header
              connectionStatus={status}
              connectionError={connectionError}
              patientCount={activePatientCount}
              loadingPatients={loadingPatients}
              themeMode={mode}
              activeSection={activeSection}
              allowedSections={allowedSections}
              activePatient={activePatient}
              clinicalTab={activeSection === 'urgencias' ? nav.activeTab : null}
              onClearPatient={() => selectPatient('')}
              profile={uiProfile!}
              identity={sessionIdentity}
              staff={staff}
              onSelectIdentity={handleSelectIdentity}
              onClearIdentity={handleClearIdentity}
              onChangeIdentity={handleChangeIdentity}
              unreadMessages={unreadCount}
              pharmacyPending={pharmacyPending}
              isAdminAccount={isAdminAccount}
              canCreatePatient={permissions.canCreatePatient}
              canGoBack={canGoBack}
              canGoForward={canGoForward}
              onGoBack={goBack}
              onGoForward={goForward}
              onSectionChange={handleSectionChange}
              activeSegurosTab={activeSegurosTab}
              onSegurosTabChange={handleSegurosTabChange}
              segurosTabs={segurosSubTabsForRole(effectiveRole, isSuperAdmin)}
              onToggleSidebar={() => setIsSidebarOpen((v) => !v)}
              onOpenMobileNav={() => setIsMobileAppNavOpen(true)}
              onNewPatient={handleRequestNewPatient}
              onToggleTheme={toggleTheme}
              onSetThemeMode={handleSetThemeMode}
              onLogout={handleLogout}
              onChangePassword={() => modals.setShowPasswordModal(true)}
              onAccountSettings={() => modals.setShowAccountSettings(true)}
              rolePreview={rolePreview}
              onExitRolePreview={() => applyRolePreview(null)}
              onRolePreview={isAdminAccount ? () => roleSim.setShowRolePreview(true) : undefined}
              canOpenAppearance={allowedSections.includes('apariencia')}
              canOpenGeneralSettings={allowedSections.includes('configuracion')}
              onOpenAppearance={() => setActiveSection('apariencia')}
              onOpenAccessibility={() => setIsAccessibilityModalOpen(true)}
              onOpenHospitalBranding={() => setIsHospitalBrandingOpen(true)}
              onOpenGeneralSettings={() => setActiveSection('configuracion')}
              onOpenShortcuts={() => setIsShortcutsConfigOpen(true)}
              onOpenStatus={() => setIsPlatformStatusOpen(true)}
              showPatientCount={appConfig.showPatientCounter}
              acheSyncStatus={acheSyncStatus}
              attentionItems={attention.visible}
              attentionRecentSeen={attention.recentSeen}
              attentionHistoryCount={attention.history.length}
              onOpenAttentionHistory={() => setIsNotificationHistoryOpen(true)}
              attentionFlash={
                attention.incomingFlash?.id === 'hc:missing' &&
                activeSection === 'urgencias' &&
                nav.activeTab === 'nota' &&
                activePatient &&
                attention.incomingFlash.patientId === activePatient.id
                  ? null
                  : attention.incomingFlash
              }
              sectionAlerts={sectionAlerts}
              onOpenAttentionItem={handleOpenAttentionItem}
              onDismissAttentionItem={attention.dismissItem}
              notification={notification}
              onOpenUniversalSearch={() => setIsCommandPaletteOpen(true)}
            />

            <div id="contenido-principal" className="flex-1 flex flex-col overflow-hidden min-h-0" tabIndex={-1}>
              <TenantWorkspaceBoundary institutionId={activeTenant.id} isSuperAdmin={isSuperAdmin}>
                <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
                  <ClinicalErrorBoundary fallbackTitle="Error en el contenido principal">
                    <AppMainContent
            nav={nav}
            roleSim={roleSim}
            theme={theme}
            isDark={isDark}
            isSuperAdmin={isSuperAdmin}
            identity={sessionIdentity}
            staff={staff}
            onSelectIdentity={handleSelectIdentity}
            onClearIdentity={handleClearIdentity}
            onChangeIdentity={handleChangeIdentity}
            activeSegurosTab={activeSegurosTab}
            onSegurosTabChange={handleSegurosTabChange}
            patients={patients}
            loadingPatients={loadingPatients}
            patientsSyncError={syncError}
            hasMorePatients={hasMorePatients}
            onLoadMorePatients={loadAllPatients}
            onRetryPatients={retrySync}
            medStock={medStock}
            medStockLoading={medStockLoading}
            servicePrices={activePrices}
            pharmacyRequests={pharmacyRequests}
            pharmacyPending={pharmacyPending}
            currentUid={user?.uid ?? ''}
            presenceList={presenceList}
            chatMessages={chatMessages}
            threadWith={threadWith}
            unreadByPeer={unreadByPeer}
            unreadMessages={unreadCount}
            announcements={announcements}
            onSelectPatientFromReports={(id) => {
              selectPatient(id);
              if (effectiveRole && canAccessSection(effectiveRole, 'urgencias') && allowedSections.includes('urgencias')) {
                setActiveSection('urgencias');
              }
            }}
            onEditDemographics={() => modals.setShowPatientEditModal(true)}
            onStatusChange={(estado) => activePatient ? handleSavePatient({ id: activePatient.id, estado }) : Promise.resolve()}
            onDeletePatient={() => modals.setShowDeleteConfirmation(true)}
            onDeletePatientDirect={handleDeletePatient}
            onDeletePatientsBulk={handleDeletePatientsBulk}
            onRestorePatient={handleRestorePatient}
            onPurgePatient={handlePurgePatient}
            onSavePatient={handleSavePatient}
            onUpdateMed={updateMed}
            onImportMeds={importMeds}
            onAcceptPharmacyRequest={(req, notes) => handlePharmacyAction(handleAcceptRequest, req, notes)}
            onRejectPharmacyRequest={(req, notes) => handlePharmacyAction(handleRejectRequest, req, notes)}
            onCancelPharmacyRequest={(req, notes) => handlePharmacyAction(handleCancelRequest, req, notes)}
            onDispatchPharmacyRequest={(req) => handlePharmacyAction(handleDispatchRequest, req)}
            onPharmacyRequest={permissions.canRequestPharmacy ? handlePharmacyRequest : undefined}
            onSendMessage={sendMessage}
            onMarkThreadRead={markThreadAsRead}
            onBroadcast={async (title, body) => {
              if (user) {
                await broadcast(title, body, user.uid, senderName);
                triggerNotification('Anuncio publicado para todo el hospital', 'success');
              }
            }}
            onDeleteAnnouncement={async (id) => {
              await removeAnnouncement(id);
              triggerNotification('Anuncio eliminado', 'success');
            }}
            onNewPatient={handleRequestNewPatient}
            onViewClinicalTab={handleViewClinicalTab}
            triggerNotification={triggerNotification}
            onImportAcheSwift={async () => {
              triggerNotification('Importando historias de AcheSwift…', 'warning');
              try {
                const targetDb = tenantDatabaseBridge.getFirestoreForTenant(activeTenantId);
                const res = await AcheSwiftSyncService.reconcileAllAcheSwiftPatients(targetDb, patients);
                triggerNotification(
                  `AcheSwift: ${res.imported} nuevos, ${res.updated} actualizados (${res.total} en total).`,
                  'success',
                );
                return res;
              } catch {
                triggerNotification('No se pudieron importar las historias de AcheSwift.', 'error');
                return { imported: 0, updated: 0, total: 0 };
              }
            }}
          />
                  </ClinicalErrorBoundary>
                </div>
              </TenantWorkspaceBoundary>
            </div>
          </div>
        </div>

        <MobileBottomNav
          activeSection={activeSection}
          allowedSections={allowedSections}
          unreadMessages={unreadCount}
          pharmacyPending={pharmacyPending}
          sectionAlerts={sectionAlerts}
          onSectionChange={handleSectionChange}
          segurosShortcuts={segurosShortcuts}
          activeSegurosTab={activeSegurosTab}
          onSegurosShortcut={handleSegurosShortcut}
        />

        <AppModalsContainer
          theme={theme}
          profile={profile}
          sessionIdentity={sessionIdentity}
          activePatient={activePatient}
          patients={patients}
          allUsers={allUsers}
          staff={staff}
          control={control}
          modals={modals}
          roleSim={roleSim}
          isShortcutsConfigOpen={isShortcutsConfigOpen}
          setIsShortcutsConfigOpen={setIsShortcutsConfigOpen}
          shortcuts={shortcuts}
          saveShortcut={saveShortcut}
          resetShortcutsDefaults={resetShortcutsDefaults}
          sessionSecurity={sessionSecurity}
          savePatient={savePatient}
          setSelectedPatientId={nav.setSelectedPatientId}
          onPatientReady={() => {
            nav.setActiveTab('signos');
            if (effectiveRole && canAccessSection(effectiveRole, 'urgencias')) {
              setActiveSection('urgencias');
            }
          }}
          handleDeletePatient={handleDeletePatient}
          changePassword={changePassword}
          updateOwnProfile={updateOwnProfile}
          addStaff={addStaff}
          updateStaff={updateStaff}
          toggleActiveStaff={toggleActive}
          deleteStaff={deleteStaff}
          handleChangeIdentity={handleChangeIdentity}
          onClearIdentity={handleClearIdentity}
          onSelectIdentity={handleSelectIdentity}
          scheduleSuspension={scheduleSuspension}
          cancelSuspension={cancelSuspension}
          triggerNotification={triggerNotification}
        />

        {showIdentityModal && profile && (
          <IdentitySelectModal
            theme={theme}
            role={effectiveRole || profile.role}
            staffOptions={staff}
            loading={staffLoading}
            onConfirm={handleSelectIdentity}
            onClose={() => setShowIdentityModal(false)}
          />
        )}

        <PlatformStatusModal
          isOpen={isPlatformStatusOpen}
          theme={theme}
          onClose={() => setIsPlatformStatusOpen(false)}
        />

        <AccessibilityModal
          isOpen={isAccessibilityModalOpen}
          onClose={() => setIsAccessibilityModalOpen(false)}
          theme={theme}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          themeMode={mode}
          onSetThemeMode={handleSetThemeMode}
          settings={a11ySettings}
          onUpdateSettings={updateA11ySettings}
          onResetToDefaults={resetA11yDefaults}
        />

        {isHospitalBrandingOpen && (
          <Suspense fallback={null}>
            <HospitalBrandingModal
              isOpen={isHospitalBrandingOpen}
              onClose={() => setIsHospitalBrandingOpen(false)}
              theme={theme}
              isDark={isDark}
              role={effectiveRole ?? profile?.role}
            />
          </Suspense>
        )}

        <NotificationHistoryModal
          open={isNotificationHistoryOpen}
          onClose={() => setIsNotificationHistoryOpen(false)}
          history={attention.history}
          onOpenItem={handleOpenAttentionItem}
          onClearHistory={attention.clearHistory}
        />

        <PreviousAmbulatoryPromptModal
          open={showPreviousAmbulatoryPrompt}
          patient={activePatient ?? null}
          theme={theme}
          onCancel={() => setShowPreviousAmbulatoryPrompt(false)}
          onKeepSavedAndContinue={() => {
            setShowPreviousAmbulatoryPrompt(false);
            modals.setShowReceptionModal(true);
          }}
          onDischargeAndContinue={() => {
            const prevId = activePatient?.id;
            setShowPreviousAmbulatoryPrompt(false);
            if (prevId) {
              void handleSavePatient({ id: prevId, estado: 'Alta' });
            }
            modals.setShowReceptionModal(true);
          }}
        />

        <CommandPalette
          isOpen={isCommandPaletteOpen}
          onClose={() => setIsCommandPaletteOpen(false)}
          patients={patients}
          theme={theme}
          isDark={isDark}
          allowedSections={allowedSections}
          onSelectPatient={(patientId) => {
            selectPatient(patientId);
            setIsCommandPaletteOpen(false);
            if (effectiveRole && canAccessSection(effectiveRole, 'urgencias')) {
              setActiveSection('urgencias');
            }
          }}
          onNavigateSection={(section) => {
            handleSectionChange(section);
            setIsCommandPaletteOpen(false);
          }}
          segurosShortcuts={segurosShortcuts}
          onNavigateSegurosTab={(tab) => {
            handleSegurosShortcut(tab);
            setIsCommandPaletteOpen(false);
          }}
          onNewPatient={() => {
            setIsCommandPaletteOpen(false);
            handleRequestNewPatient();
          }}
          onToggleTheme={toggleTheme}
          onOpenAccessibility={() => {
            setIsAccessibilityModalOpen(true);
            setIsCommandPaletteOpen(false);
          }}
          onOpenHospitalBranding={() => {
            setIsHospitalBrandingOpen(true);
            setIsCommandPaletteOpen(false);
          }}
        />

        {/* Herramienta de Señalador Visual con Cursor y Sugerencias */}
        {isAdminAccount && appConfig.enableVisualInspector && (
          <Suspense fallback={null}>
            <VisualInspectorTool />
          </Suspense>
        )}
        </div>
      </BedProvider>
    </AppSecurityBoundary>
  );
}

