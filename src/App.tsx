import { useState, useCallback, useMemo, useEffect } from 'react';
import type { Patient, Notification } from './types';
import type { AppSection } from './constants/navigation';
import type { ClinicalTabId } from './types/auth';
import type { SessionIdentity } from './types/comms';
import { getTheme } from './theme/hospitalTheme';
import { useThemeMode } from './hooks/useThemeMode';
import { useAuth } from './hooks/useAuth';
import { useInactivityTimeout } from './hooks/useInactivityTimeout';
import { usePatients } from './hooks/usePatients';
import { useMedStock } from './hooks/useMedStock';
import { usePresence } from './hooks/usePresence';
import { useStaffDirectory } from './hooks/useStaffDirectory';
import { useChat } from './hooks/useChat';
import { useAnnouncements } from './hooks/useAnnouncements';
import { useSystemControl } from './hooks/useSystemControl';
import {
  getAllowedSections,
  getAllowedTabs,
  getDefaultSection,
  getDefaultTab,
  canPerform,
  canWriteTab,
  canAccessSection,
  normalizeClinicalTab,
  ROLE_LABELS,
} from './constants/permissions';
import { Header } from './components/layout/Header';
import { HomeDashboard } from './components/layout/HomeDashboard';
import { HisDashboard } from './components/layout/HisDashboard';
import { PatientSidebar } from './components/layout/PatientSidebar';
import { PatientBanner } from './components/layout/PatientBanner';
import { HisModuleNav } from './components/layout/HisModuleNav';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { LoginScreen } from './components/LoginScreen';
import { SignosVitalesTab } from './components/SignosVitalesTab';
import { NotaMedicaTab } from './components/NotaMedicaTab';
import { SolicitudesTab } from './components/SolicitudesTab';
import { RecetaTab } from './components/RecetaTab';
import { FinanzasTab } from './components/FinanzasTab';
import { Nom004Tab } from './components/Nom004Tab';
import { InformeAseguradoraTab } from './components/InformeAseguradoraTab';
import { SegurosHub } from './components/SegurosHub';
import { ReceptionModal } from './components/ReceptionModal';
import { PatientEditModal } from './components/PatientEditModal';
import { ConfirmationModal } from './components/ConfirmationModal';
import { PharmacyView } from './views/PharmacyView';
import { PatientsView } from './views/PatientsView';
import { ReportsView } from './views/ReportsView';
import { UsersAdminView } from './views/UsersAdminView';
import { AseguradorasAdminView } from './views/AseguradorasAdminView';
import { ServicePricesView } from './views/ServicePricesView';
import { AppCustomizerView } from './views/AppCustomizerView';
import { GeneralSettingsView } from './views/GeneralSettingsView';
import { useAppConfig } from './hooks/useAppConfig';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { AccountSettingsModal } from './components/AccountSettingsModal';
import { ShortcutsConfigModal } from './components/ShortcutsConfigModal';
import { useCustomShortcuts } from './hooks/useCustomShortcuts';
import { AnnouncementBanner } from './components/AnnouncementBanner';
import { ServiceNoticeBanner, SuspensionScreen } from './components/ServiceNoticeBanner';
import { ChatView } from './views/ChatView';
import { useServicePrices } from './hooks/useServicePrices';
import { useUsers } from './hooks/useUsers';
import { usePharmacyRequests } from './hooks/usePharmacyRequests';
import { AdminRolePreviewModal, type RolePreviewState } from './components/AdminRolePreviewModal';
import { BrandLogo } from './components/BrandLogo';
import { InactivityWarningModal } from './components/InactivityWarningModal';
import { useSessionSecurity } from './hooks/useSessionSecurity';
import { LOCKED_IDENTITY_KEY } from './constants/session';
import { canCreatePharmacyRequest, requestAreaForRole } from './types/pharmacy';
import type { PharmacyRequest, PharmacyRequestItem } from './types/pharmacy';
import type { UserRole } from './types/auth';
import { getDemoLoginConfig } from './constants/demo';
import { withSyncedAge } from './utils/patientAge';
import { uploadPatientDocument } from './utils/patientDocuments';
import { PatientVisitHub } from './components/PatientVisitHub';
import { OfflineBanner } from './components/OfflineBanner';
import { hasHistoriaClinicaInicial, makeClinicalEvent, appendClinicalEvent } from './utils/clinicalEvents';
import { requiresAltaNote } from './constants/clinicalWorkflow';

const IDENTITY_KEY = 'mediswift_session_identity';
const PREVIEW_KEY = 'mediswift_role_preview';
const LEGACY_PREVIEW_KEY = 'mdc_role_preview';

function loadStoredPreview(): RolePreviewState | null {
  try {
    const raw = sessionStorage.getItem(PREVIEW_KEY) ?? sessionStorage.getItem(LEGACY_PREVIEW_KEY);
    return raw ? (JSON.parse(raw) as RolePreviewState) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const { mode, isDark, toggle: toggleTheme } = useThemeMode();
  const theme = useMemo(() => getTheme(isDark), [isDark]);
  const { config: appConfig } = useAppConfig();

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
  } = useAuth();

  const { activePrices } = useServicePrices(!!user);
  const { patients, loading, syncError, savePatient, deletePatient } = usePatients(user);
  const { medStock, loading: medStockLoading, updateMed, decrementMedStock, importMeds } = useMedStock(user);

  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Cierre de sesión automático por 20 minutos de inactividad sincronizada
  useInactivityTimeout({
    isAuthenticated,
    onTimeout: () => {
      logout();
      setLoginError('Sesión cerrada automáticamente por 20 minutos de inactividad.');
    },
  });
  const [activeSection, setActiveSection] = useState<AppSection>(appConfig.defaultLanding ?? 'inicio');
  const [landingApplied, setLandingApplied] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('signos');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [showReceptionModal, setShowReceptionModal] = useState(false);
  const [showPatientEditModal, setShowPatientEditModal] = useState(false);
  const [notification, setNotification] = useState<Notification | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showAccountSettings, setShowAccountSettings] = useState(false);

  const [sessionIdentity] = useState<SessionIdentity | null>(null);
  const [rolePreview, setRolePreview] = useState<RolePreviewState | null>(loadStoredPreview);
  const [showRolePreview, setShowRolePreview] = useState(false);

  const isAdminAccount = profile?.role === 'administradora';
  const effectiveRole: UserRole | null =
    isAdminAccount && rolePreview ? rolePreview.role : role;
  const uiProfile =
    profile && isAdminAccount && rolePreview
      ? { ...profile, role: rolePreview.role, nombre: rolePreview.displayName }
      : profile;

  /** Identidad de empleado + PIN desactivados: solo cuenta Firebase. */
  const senderName = uiProfile?.nombre ?? profile?.nombre ?? 'Usuario';

  const { users: allUsers } = useUsers(isAdminAccount);
  const pharmacyHookEnabled =
    isAdminAccount || (effectiveRole ? canPerform(effectiveRole, 'managePharmacy') : false);
  const {
    requests: pharmacyRequests,
    pendingCount: pharmacyPending,
    createRequest,
    markAccepted,
    markDispatched,
  } = usePharmacyRequests(user, pharmacyHookEnabled);

  const { staff, addStaff } = useStaffDirectory(!!user);
  const { presenceList } = usePresence(user, profile, null);
  const { messages, threadWith, sendMessage, markThreadAsRead, unreadCount, unreadByPeer } = useChat(
    user,
    senderName,
  );
  const { announcements, latest, broadcast, removeAnnouncement } = useAnnouncements(!!user);
  const { control, scheduleSuspension, cancelSuspension, isNoticePeriod, isSuspended } =
    useSystemControl(!!user);

  const applyRolePreview = useCallback(
    (preview: RolePreviewState | null) => {
      setRolePreview(preview);
      if (preview) sessionStorage.setItem(PREVIEW_KEY, JSON.stringify(preview));
      else sessionStorage.removeItem(PREVIEW_KEY);
      if (preview && !canAccessSection(preview.role, activeSection)) {
        setActiveSection(getDefaultSection(preview.role));
      }
    },
    [activeSection],
  );

  const handleLogout = useCallback(async () => {
    sessionStorage.removeItem(IDENTITY_KEY);
    sessionStorage.removeItem(LOCKED_IDENTITY_KEY);
    sessionStorage.removeItem(PREVIEW_KEY);
    setRolePreview(null);
    await logout();
  }, [logout]);

  // Soft lock de identidad: pendiente de definición. Solo logout duro por inactividad.
  const sessionSecurity = useSessionSecurity({
    enabled: isAuthenticated,
    softLockEnabled: false,
    onSoftLock: () => {},
    onHardLogout: handleLogout,
  });

  const allowedSections = useMemo(
    () => (effectiveRole ? getAllowedSections(effectiveRole) : []),
    [effectiveRole],
  );
  const allowedTabs = useMemo(
    () => (effectiveRole ? getAllowedTabs(effectiveRole) : []),
    [effectiveRole],
  );

  useEffect(() => {
    if (!effectiveRole) return;
    if (!canAccessSection(effectiveRole, activeSection)) {
      setActiveSection(getDefaultSection(effectiveRole));
    }
  }, [effectiveRole, activeSection]);

  useEffect(() => {
    if (!effectiveRole || landingApplied) return;
    const preferred = appConfig.defaultLanding;
    if (preferred && canAccessSection(effectiveRole, preferred)) {
      setActiveSection(preferred);
    }
    setLandingApplied(true);
  }, [effectiveRole, appConfig.defaultLanding, landingApplied]);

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

  const triggerNotification = useCallback((text: string, type: Notification['type'] = 'success') => {
    setNotification({ text, type });
    setTimeout(() => setNotification(null), 3500);
  }, []);

  const handleChangeIdentity = useCallback(() => {
    setShowAccountSettings(false);
    triggerNotification('La identidad de empleado está desactivada. Use su cuenta de usuario.', 'warning');
  }, [triggerNotification]);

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

  const handleSavePatient = useCallback(
    async (updatedPatient: Partial<Patient> & { id: string }) => {
      if (!profile) {
        const msg = 'Sesión incompleta: no se puede guardar. Cierre sesión y vuelva a entrar.';
        triggerNotification(msg, 'error');
        throw new Error(msg);
      }
      if (!user) {
        const msg = 'Sin sesión de Firebase. Vuelva a iniciar sesión.';
        triggerNotification(msg, 'error');
        throw new Error(msg);
      }

      const current = patients.find((p) => p.id === updatedPatient.id);
      let payload = { ...updatedPatient };

      // Al pasar a Alta desde hospitalización (no ambulatorio) exigir nota de alta en eventos
      if (
        payload.estado === 'Alta' &&
        current &&
        requiresAltaNote(current) &&
        !(current.eventosClinicos ?? []).some((e) => e.type === 'nota_alta') &&
        !(payload.eventosClinicos ?? []).some((e) => e.type === 'nota_alta')
      ) {
        const msg =
          'Para dar de alta a un hospitalizado debe registrar la nota de alta con motivo (panel del paciente → Solicitudes / notas).';
        triggerNotification(msg, 'warning');
        throw new Error(msg);
      }

      if (payload.estado === 'Hospitalizado') {
        payload = { ...payload, hospitalizado: true, esAmbulatorio: false };
      }
      if (payload.estado === 'Ambulatorio') {
        payload = { ...payload, esAmbulatorio: true, hospitalizado: false };
      }

      // Registrar eventos al completar HC / signos / solicitudes
      if (current && payload.historiaClinicaCompleta && !hasHistoriaClinicaInicial(current)) {
        const ev = makeClinicalEvent({
          type: 'historia_clinica',
          createdBy: senderName,
          body: 'Historia clínica / nota médica inicial capturada',
        });
        payload.eventosClinicos = appendClinicalEvent(
          { ...current, ...payload } as Patient,
          ev,
        );
      }

      try {
        await savePatient(payload, { profile, identity: sessionIdentity });
        triggerNotification(`Guardado: ${updatedPatient.nombre ?? current?.nombre ?? 'Paciente'}`);
      } catch (e) {
        console.error(e);
        const offline = typeof navigator !== 'undefined' && !navigator.onLine;
        const msg =
          offline
            ? 'Sin internet: no se pudo guardar. Reintente al recuperar la red.'
            : e instanceof Error
              ? e.message
              : 'Error al guardar en Firebase';
        triggerNotification(msg, 'error');
        throw e instanceof Error ? e : new Error(msg);
      }
    },
    [savePatient, triggerNotification, profile, user, sessionIdentity, patients, senderName],
  );

  const handleDeletePatient = useCallback(
    async (patientId: string) => {
      try {
        await deletePatient(patientId);
        triggerNotification('Paciente eliminado');
        setSelectedPatientId(null);
      } catch (e) {
        console.error(e);
        triggerNotification('Error al eliminar', 'error');
      }
      setShowDeleteConfirmation(false);
    },
    [deletePatient, triggerNotification],
  );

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

  const activePatient = patients.find((p) => p.id === selectedPatientId);
  const filteredPatients = patients.filter((p) => {
    const q = searchQuery.toLowerCase();
    const match =
      (p.nombre || '').toLowerCase().includes(q) ||
      (p.id || '').toLowerCase().includes(q) ||
      (p.aseguradora || '').toLowerCase().includes(q);
    return (statusFilter === 'Todos' || p.estado === statusFilter) && match;
  });

  const connectionError = authError ?? syncError ?? profileError;
  const canCreatePatient = effectiveRole ? canPerform(effectiveRole, 'createPatient') : false;
  const canEditPatientDemographics =
    canCreatePatient || (effectiveRole ? canPerform(effectiveRole, 'changeStatus') : false);
  const canDeletePatient = isAdminAccount
    ? canPerform('administradora', 'deletePatient')
    : effectiveRole
      ? canPerform(effectiveRole, 'deletePatient')
      : false;
  const canChangeStatus = effectiveRole ? canPerform(effectiveRole, 'changeStatus') : false;
  const canManagePharmacy = isAdminAccount
    ? true
    : effectiveRole
      ? canPerform(effectiveRole, 'managePharmacy')
      : false;
  const canManageFormats = isAdminAccount
    ? true
    : effectiveRole
      ? canPerform(effectiveRole, 'manageFormats')
      : false;
  const canManageServicePrices = isAdminAccount
    ? true
    : effectiveRole
      ? canPerform(effectiveRole, 'manageServicePrices')
      : false;
  const canBroadcast = isAdminAccount
    ? true
    : effectiveRole
      ? canPerform(effectiveRole, 'broadcastAnnouncements')
      : false;
  const canManageStaff = isAdminAccount
    ? true
    : effectiveRole
      ? canPerform(effectiveRole, 'manageStaff')
      : false;
  const canManageSystem = isAdminAccount ? canPerform('administradora', 'manageSystemControl') : false;
  const canManageUsers = isAdminAccount;
  const resolvedTab = (normalizeClinicalTab(activeTab) ?? activeTab) as ClinicalTabId;
  const tabReadOnly =
    effectiveRole && resolvedTab ? !canWriteTab(effectiveRole, resolvedTab) : true;
  const canRequestPharmacy = effectiveRole ? canCreatePharmacyRequest(effectiveRole) : false;

  const shortcutHandlers = useMemo(
    () => ({
      openReception: () => {
        if (canCreatePatient) setShowReceptionModal(true);
        else triggerNotification('Su rol no tiene permisos para recepción de pacientes', 'warning');
      },
      searchPatients: () => {
        if (effectiveRole && canAccessSection(effectiveRole, 'urgencias')) {
          setActiveSection('urgencias');
          const searchInput = document.querySelector('input[placeholder*="Buscar"]') as HTMLInputElement | null;
          searchInput?.focus();
        }
      },
      goToPharmacy: () => {
        if (effectiveRole && canAccessSection(effectiveRole, 'farmacia')) {
          setActiveSection('farmacia');
        }
      },
      goToChat: () => {
        if (effectiveRole && canAccessSection(effectiveRole, 'comunicacion')) {
          setActiveSection('comunicacion');
        }
      },
      toggleTheme: () => {
        toggleTheme();
      },
    }),
    [canCreatePatient, effectiveRole, toggleTheme, triggerNotification],
  );

  const {
    shortcuts,
    isConfigOpen: isShortcutsConfigOpen,
    setIsConfigOpen: setIsShortcutsConfigOpen,
    saveShortcut,
    resetDefaults: resetShortcutsDefaults,
  } = useCustomShortcuts(shortcutHandlers);

  const handlePharmacyRequest = useCallback(
    async (patientId: string, patientNombre: string, items: PharmacyRequestItem[]) => {
      if (!user || !effectiveRole || !canRequestPharmacy || !items.length) return;
      await createRequest({
        patientId,
        patientNombre,
        area: requestAreaForRole(effectiveRole),
        items,
        requestedBy: senderName,
        requestedByUid: user.uid,
        requestedStaffId: sessionIdentity?.staffId ?? null,
        requesterRole: effectiveRole,
      });
      triggerNotification('Solicitud enviada a farmacia', 'success');
    },
    [user, effectiveRole, canRequestPharmacy, createRequest, senderName, sessionIdentity, triggerNotification],
  );

  const handleAcceptRequest = useCallback(
    async (request: PharmacyRequest) => {
      const status = request.status ?? 'pendiente';
      if (status !== 'pendiente') throw new Error('La solicitud ya fue procesada');
      await markAccepted(request.id, senderName);
      triggerNotification('Solicitud aceptada — lista para despacho');
    },
    [markAccepted, senderName, triggerNotification],
  );

  const handleDispatchRequest = useCallback(
    async (request: PharmacyRequest) => {
      const status = request.status ?? 'pendiente';
      if (status !== 'aceptada') throw new Error('Primero debe aceptar la solicitud antes de despachar');
      for (const item of request.items) {
        await decrementMedStock(item.medId, item.cantidad, {
          patientId: request.patientId,
          patientNombre: request.patientNombre,
          requestedBy: request.requestedBy,
          dispatchedBy: senderName,
        });
      }
      await markDispatched(request.id, senderName);
      triggerNotification('Medicamentos despachados e inventario actualizado con registro de trazabilidad');
    },
    [decrementMedStock, markDispatched, senderName, triggerNotification],
  );

  const handlePharmacyAction = useCallback(
    async (action: (request: PharmacyRequest) => Promise<void>, request: PharmacyRequest) => {
      try {
        await action(request);
      } catch (e) {
        console.error(e);
        triggerNotification(e instanceof Error ? e.message : 'Error en farmacia', 'error');
        throw e;
      }
    },
    [triggerNotification],
  );

  const blockedBySuspension = isSuspended && role !== 'administradora';

  if (!isAuthenticated || !profile || !role || !effectiveRole || !uiProfile) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        onDemoLogin={getDemoLoginConfig().enabled ? handleDemoLogin : undefined}
        error={loginError ?? profileError ?? authError}
        loading={loginLoading || isLoadingSession}
      />
    );
  }

  if (blockedBySuspension) {
    return <SuspensionScreen control={control} />;
  }

  return (
    <div
      className={`h-screen h-[100dvh] w-screen ${theme.bg} ${theme.text} font-sans flex flex-col overflow-hidden has-mobile-nav`}
    >
      <a href="#contenido-principal" className="skip-link">
        Saltar al contenido principal
      </a>
      <OfflineBanner />
      {profile.isDemoAccount && (
        <div className="px-4 py-1.5 bg-mdc-teal text-mdc-navy text-xs font-semibold text-center" role="status">
          Modo demostración — acceso completo al HIS. Use el menú de cuenta → Vista previa de rol para simular otros perfiles.
        </div>
      )}

      {rolePreview && isAdminAccount && (
        <div
          className="px-4 py-1.5 bg-amber-500 text-mdc-navy text-xs font-semibold flex items-center justify-between gap-2"
          role="status"
        >
          <span>
            Vista previa: {rolePreview.displayName} ({ROLE_LABELS[rolePreview.role]}) — cuenta administradora
            activa
          </span>
          <button type="button" onClick={() => applyRolePreview(null)} className="underline font-bold shrink-0">
            Salir
          </button>
        </div>
      )}

      <Header
        connectionStatus={status}
        connectionError={connectionError}
        patientCount={patients.length}
        themeMode={mode}
        activeSection={activeSection}
        allowedSections={allowedSections}
        profile={uiProfile}
        identity={sessionIdentity}
        unreadMessages={unreadCount}
        pharmacyPending={pharmacyPending}
        isAdminAccount={isAdminAccount}
        canCreatePatient={canCreatePatient}
        onSectionChange={setActiveSection}
        onToggleSidebar={() => setIsSidebarOpen((v) => !v)}
        onNewPatient={() => setShowReceptionModal(true)}
        onToggleTheme={toggleTheme}
        onLogout={handleLogout}
        onChangePassword={() => setShowPasswordModal(true)}
        onAccountSettings={() => setShowAccountSettings(true)}
        onRolePreview={isAdminAccount ? () => setShowRolePreview(true) : undefined}
        canOpenAppearance={allowedSections.includes('apariencia')}
        canOpenGeneralSettings={allowedSections.includes('configuracion')}
        onOpenAppearance={() => setActiveSection('apariencia')}
        onOpenGeneralSettings={() => setActiveSection('configuracion')}
        onOpenShortcuts={() => setIsShortcutsConfigOpen(true)}
        showPatientCount={appConfig.showPatientCounter}
      />

      <ServiceNoticeBanner control={control} isNoticePeriod={isNoticePeriod} isSuspended={isSuspended} />
      {latest && <AnnouncementBanner announcement={latest} />}

      {(authError || syncError || profileError) && (
        <div className="px-4 py-1.5 bg-red-900 text-red-100 text-xs border-b border-red-800" role="alert">
          <strong>Sistema:</strong> {connectionError}
        </div>
      )}

      {notification && (
        <div
          className={`fixed top-14 right-3 left-3 sm:left-auto sm:right-4 z-50 px-4 py-3 shadow-lg text-sm font-semibold sm:max-w-sm border rounded-lg ${
            notification.type === 'success'
              ? 'bg-mdc-teal text-mdc-navy'
              : notification.type === 'warning'
                ? 'bg-mdc-gold text-mdc-navy'
                : 'bg-red-600 text-white'
          }`}
          role="status"
          aria-live="polite"
        >
          {notification.text}
        </div>
      )}

      {activeSection === 'urgencias' && allowedSections.includes('urgencias') && (
        <HisDashboard patients={patients} isDark={isDark} />
      )}

      <div id="contenido-principal" className="flex-1 flex overflow-hidden min-h-0" tabIndex={-1}>
        {activeSection === 'urgencias' && allowedSections.includes('urgencias') && (
          <>
            {isSidebarOpen && (
              <button
                type="button"
                className="fixed inset-0 bg-black/40 z-30 lg:hidden"
                aria-label="Cerrar lista"
                onClick={() => setIsSidebarOpen(false)}
              />
            )}
            <PatientSidebar
              theme={theme}
              patients={filteredPatients}
              selectedId={selectedPatientId}
              searchQuery={searchQuery}
              statusFilter={statusFilter}
              isOpen={isSidebarOpen}
              loading={loading}
              isDark={isDark}
              onSearchChange={setSearchQuery}
              onStatusFilter={setStatusFilter}
              onSelect={selectPatient}
            />
          </>
        )}

        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          {activeSection === 'inicio' && allowedSections.includes('inicio') && (
            <main className={`flex-1 overflow-y-auto ${theme.content}`}>
              <HomeDashboard
                theme={theme}
                isDark={isDark}
                role={effectiveRole}
                displayName={senderName}
                patients={patients}
                allowedSections={allowedSections}
                pharmacyPending={pharmacyPending}
                unreadMessages={unreadCount}
                onNavigate={setActiveSection}
              />
            </main>
          )}

          {activeSection === 'farmacia' && (
            <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
              <PharmacyView
                theme={theme}
                medStock={medStock}
                loading={medStockLoading}
                onUpdateMed={updateMed}
                onImportMeds={importMeds}
                readOnly={!canManagePharmacy}
                pharmacyRequests={pharmacyRequests}
                requestsLoading={false}
                onAcceptRequest={(req) => handlePharmacyAction(handleAcceptRequest, req)}
                onDispatchRequest={(req) => handlePharmacyAction(handleDispatchRequest, req)}
                onNotify={triggerNotification}
              />
            </main>
          )}

          {activeSection === 'pacientes' && (
            <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
              <PatientsView
                patients={patients}
                theme={theme}
                canDelete={canDeletePatient}
                onSelect={selectPatient}
                onDeletePatient={handleDeletePatient}
              />
            </main>
          )}

          {activeSection === 'reportes' && (
            <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
              <ReportsView
                patients={patients}
                theme={theme}
                medStock={medStock}
                servicePrices={activePrices}
                onSelectPatient={(id) => {
                  selectPatient(id);
                  if (effectiveRole && canAccessSection(effectiveRole, 'urgencias')) {
                    setActiveSection('urgencias');
                  }
                }}
              />
            </main>
          )}

          {activeSection === 'usuarios' && canManageUsers && (
            <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
              <UsersAdminView
                theme={theme}
                currentUserProfile={uiProfile}
                isAdminAccount={isAdminAccount}
                onNotify={triggerNotification}
              />
            </main>
          )}

          {activeSection === 'apariencia' && allowedSections.includes('apariencia') && (
            <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
              <AppCustomizerView theme={theme} onNotify={triggerNotification} />
            </main>
          )}

          {activeSection === 'configuracion' && allowedSections.includes('configuracion') && (
            <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
              <GeneralSettingsView theme={theme} onNotify={triggerNotification} />
            </main>
          )}

          {activeSection === 'comunicacion' && (
            <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
              <ChatView
                theme={theme}
                currentUid={user!.uid}
                senderName={senderName}
                presenceList={presenceList}
                messages={messages}
                threadWith={threadWith}
                unreadByPeer={unreadByPeer}
                onSendMessage={sendMessage}
                onMarkThreadRead={markThreadAsRead}
                canBroadcast={canBroadcast}
                canDeleteAnnouncements={canBroadcast}
                announcements={announcements}
                onBroadcast={async (title, body) => {
                  await broadcast(title, body, user!.uid, senderName);
                  triggerNotification('Anuncio publicado para todo el hospital', 'success');
                }}
                onDeleteAnnouncement={async (id) => {
                  await removeAnnouncement(id);
                  triggerNotification('Anuncio eliminado', 'success');
                }}
              />
            </main>
          )}

          {activeSection === 'aseguradoras' && (
            <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content} space-y-6`}>
              <SegurosHub
                theme={theme}
                hasPatient={!!activePatient}
                patient={activePatient}
                canManageFormats={canManageFormats}
                canManagePrices={canManageServicePrices}
                canOpenPatientInforme={
                  !!effectiveRole && canAccessSection(effectiveRole, 'urgencias')
                    ? getAllowedTabs(effectiveRole).includes('informe')
                    : false
                }
                canOpenPatientFinanzas={
                  !!effectiveRole && getAllowedTabs(effectiveRole).includes('finanzas')
                }
                onGoUrgencias={() => setActiveSection('urgencias')}
                onOpenPatientTab={(tab) => {
                  setActiveSection('urgencias');
                  setActiveTab(tab);
                }}
              />
              {canManageFormats && <AseguradorasAdminView theme={theme} onNotify={triggerNotification} />}
              {canManageServicePrices && <ServicePricesView theme={theme} onNotify={triggerNotification} />}
            </main>
          )}

          {activeSection === 'urgencias' && allowedSections.includes('urgencias') && (
            activePatient ? (
              <div className="flex flex-col flex-1 overflow-hidden min-h-0">
                <PatientBanner
                  patient={activePatient}
                  isDark={isDark}
                  canChangeStatus={canChangeStatus}
                  canDelete={canDeletePatient}
                  canEditDemographics={canEditPatientDemographics}
                  profile={uiProfile}
                  activeTab={activeTab}
                  allowedTabs={allowedTabs}
                  onTabChange={setActiveTab}
                  onEditDemographics={() => setShowPatientEditModal(true)}
                  onStatusChange={(estado) => handleSavePatient({ id: activePatient.id, estado })}
                  onDelete={() => setShowDeleteConfirmation(true)}
                  onOpenHistoriaClinica={() => setActiveTab('nota')}
                />
                {allowedTabs.length > 0 ? (
                  <div className="flex flex-col lg:flex-row flex-1 overflow-hidden min-h-0">
                    <HisModuleNav
                      activeTab={activeTab}
                      allowedTabs={allowedTabs}
                      onTabChange={setActiveTab}
                      missingHistoriaClinica={!hasHistoriaClinicaInicial(activePatient)}
                    />
                    <main
                      id={`panel-${activeTab}`}
                      role="tabpanel"
                      className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}
                    >
                      <PatientVisitHub
                        patient={activePatient}
                        theme={theme}
                        readOnly={tabReadOnly}
                        canWrite={!tabReadOnly || canChangeStatus}
                        actorName={senderName}
                        profile={uiProfile}
                        onOpenTab={(tab) => setActiveTab(normalizeClinicalTab(tab) ?? tab)}
                        onSave={handleSavePatient}
                      />
                      {activeTab === 'signos' && (
                        <SignosVitalesTab
                          patient={activePatient}
                          onSave={handleSavePatient}
                          theme={theme}
                          readOnly={tabReadOnly}
                          profile={uiProfile}
                        />
                      )}
                      {activeTab === 'nota' && (
                        <NotaMedicaTab
                          patient={activePatient}
                          onSave={handleSavePatient}
                          theme={theme}
                          readOnly={tabReadOnly}
                          profile={uiProfile}
                        />
                      )}
                      {activeTab === 'solicitudes' && (
                        <SolicitudesTab
                          patient={activePatient}
                          onSave={handleSavePatient}
                          theme={theme}
                          readOnly={tabReadOnly}
                          profile={uiProfile}
                        />
                      )}
                      {activeTab === 'receta' && (
                        <RecetaTab
                          patient={activePatient}
                          onSave={handleSavePatient}
                          onPharmacyRequest={
                            canRequestPharmacy
                              ? (items) =>
                                  handlePharmacyRequest(activePatient.id, activePatient.nombre, items)
                              : undefined
                          }
                          medStock={medStock}
                          medStockLoading={medStockLoading}
                          theme={theme}
                          readOnly={tabReadOnly}
                          profile={uiProfile}
                        />
                      )}
                      {activeTab === 'nom004' && (
                        <Nom004Tab patient={activePatient} theme={theme} profile={uiProfile} />
                      )}
                      {activeTab === 'finanzas' && (
                        <FinanzasTab
                          patient={activePatient}
                          onSave={handleSavePatient}
                          theme={theme}
                          readOnly={tabReadOnly}
                          servicePrices={activePrices}
                        />
                      )}
                      {(activeTab === 'informe' || activeTab === 'aseguradoras') && (
                        <InformeAseguradoraTab
                          patient={activePatient}
                          theme={theme}
                          readOnly={tabReadOnly}
                          profile={uiProfile}
                          onOpenClinical={(tab) => setActiveTab(tab)}
                        />
                      )}
                    </main>
                  </div>
                ) : (
                  <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
                    <div className="his-panel p-6 max-w-lg">
                      <h3 className={`font-bold ${theme.text}`}>Registro de paciente</h3>
                      <p className={`mt-2 text-sm ${theme.muted}`}>
                        Puede consultar datos demográficos y actualizar el estado del paciente. La captura
                        clínica corresponde a enfermería y médicos.
                      </p>
                    </div>
                  </main>
                )}
              </div>
            ) : (
              <main className={`flex-1 flex items-center justify-center p-8 ${theme.content}`}>
                <div className="his-panel max-w-lg w-full text-center p-8">
                  <BrandLogo className="h-14 mx-auto mb-5" alt="" />
                  <h2 className={`text-lg font-bold uppercase tracking-wide ${theme.text}`}>Urgencias</h2>
                  <p className={`mt-2 text-sm ${theme.muted}`}>
                    {canCreatePatient
                      ? 'Seleccione un paciente de la lista o registre un nuevo ingreso.'
                      : 'Seleccione un paciente de la lista para consultar su información.'}
                  </p>
                  {canCreatePatient && (
                    <button
                      onClick={() => setShowReceptionModal(true)}
                      className="his-btn-primary mt-6 mx-auto"
                    >
                      + Nuevo ingreso
                    </button>
                  )}
                  <button
                    onClick={() => setIsSidebarOpen(true)}
                    className="his-btn-secondary mt-3 mx-auto lg:hidden"
                  >
                    Ver cola de pacientes
                  </button>
                </div>
              </main>
            )
          )}
        </div>
      </div>

      <MobileBottomNav
        activeSection={activeSection}
        allowedSections={allowedSections}
        unreadMessages={unreadCount}
        pharmacyPending={pharmacyPending}
        onSectionChange={setActiveSection}
      />

      {showReceptionModal && canCreatePatient && (
        <ReceptionModal
          onClose={() => setShowReceptionModal(false)}
          onAddPatient={async ({ patient, identificacionFile, paseMedicoFile }) => {
            if (!profile) throw new Error('Sin sesión activa');
            const record = { ...patient };
            if (identificacionFile) {
              record.identificacionScan = await uploadPatientDocument(
                patient.id,
                'identificacion',
                identificacionFile,
              );
            }
            if (paseMedicoFile) {
              record.paseMedicoScan = await uploadPatientDocument(
                patient.id,
                'pase-medico',
                paseMedicoFile,
              );
            }
            await savePatient(record, { profile, identity: sessionIdentity });
            setSelectedPatientId(patient.id);
            triggerNotification(`Registrado: ${patient.nombre}`);
          }}
          theme={theme}
        />
      )}

      {showPatientEditModal && activePatient && canEditPatientDemographics && (
        <PatientEditModal
          patient={activePatient}
          theme={theme}
          onClose={() => setShowPatientEditModal(false)}
          onSave={async ({ updates }) => {
            await savePatient(withSyncedAge(updates), { profile, identity: sessionIdentity });
            triggerNotification(`Datos actualizados: ${updates.nombre ?? activePatient.nombre}`);
          }}
        />
      )}

      {showPasswordModal && (
        <ChangePasswordModal
          theme={theme}
          onClose={() => setShowPasswordModal(false)}
          onSubmit={async (current, next) => {
            await changePassword(current, next);
            triggerNotification('Contraseña actualizada correctamente');
          }}
        />
      )}

      {showRolePreview && isAdminAccount && (
        <AdminRolePreviewModal
          theme={theme}
          users={allUsers}
          current={rolePreview}
          onApply={applyRolePreview}
          onClose={() => setShowRolePreview(false)}
        />
      )}

      {showAccountSettings && (
        <AccountSettingsModal
          theme={theme}
          profile={profile}
          identity={sessionIdentity}
          staff={staff}
          onClose={() => setShowAccountSettings(false)}
          onSaveProfile={updateOwnProfile}
          onAddStaff={async (data) => {
            if (!canManageStaff) return;
            await addStaff({ ...data, activo: true });
            triggerNotification(`Personal agregado: ${data.nombre}`);
          }}
          onChangeIdentity={handleChangeIdentity}
          onScheduleSuspension={
            canManageSystem && !profile.isDemoAccount
              ? async (msg) => {
                  await scheduleSuspension(msg, profile.nombre);
                  triggerNotification('Suspensión programada con 1 semana de anticipación', 'warning');
                }
              : undefined
          }
          onCancelSuspension={
            canManageSystem
              ? async () => {
                  await cancelSuspension();
                  triggerNotification('Suspensión cancelada');
                }
              : undefined
          }
          systemMessage={control.suspensionScheduled ? control.message : undefined}
        />
      )}

      {sessionSecurity.showWarning && (
        <InactivityWarningModal
          theme={theme}
          secondsLeft={sessionSecurity.secondsLeft}
          timeoutMinutes={sessionSecurity.hardLogoutMinutes}
          onStayLoggedIn={sessionSecurity.stayLoggedIn}
          onLogoutNow={sessionSecurity.logoutNow}
        />
      )}

      {showDeleteConfirmation && activePatient && (
        <ConfirmationModal
          title="Eliminar registro"
          message={`¿Eliminar a ${activePatient.nombre}?`}
          onConfirm={() => handleDeletePatient(activePatient.id)}
          onCancel={() => setShowDeleteConfirmation(false)}
          theme={theme}
        />
      )}

      <ShortcutsConfigModal
        isOpen={isShortcutsConfigOpen}
        theme={theme}
        shortcuts={shortcuts}
        onSaveShortcut={saveShortcut}
        onResetDefaults={resetShortcutsDefaults}
        onClose={() => setIsShortcutsConfigOpen(false)}
        onNotify={triggerNotification}
      />
    </div>
  );
}
