import { useState, useCallback, useMemo } from 'react';
import type { Notification } from './types';
import type { SessionIdentity } from './types/comms';
import { useTheme } from './contexts/ThemeContext';
import { BedProvider } from './contexts/BedContext';
import { useAuth } from './hooks/useAuth';
import { useInactivityTimeout } from './hooks/useInactivityTimeout';
import { usePatients } from './hooks/usePatients';
import { useMedStock } from './hooks/useMedStock';
import { usePresence } from './hooks/usePresence';
import { useStaffDirectory } from './hooks/useStaffDirectory';
import { useChat } from './hooks/useChat';
import { useAnnouncements } from './hooks/useAnnouncements';
import { useSystemControl } from './hooks/useSystemControl';
import { useAppConfig } from './hooks/useAppConfig';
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
import { HisDashboard } from './components/layout/HisDashboard';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { AppSecurityBoundary } from './components/layout/AppSecurityBoundary';
import { AppBanners } from './components/layout/AppBanners';
import { AppMainContent } from './components/layout/AppMainContent';
import { AppModalsContainer } from './components/modals/AppModalsContainer';
import { AccessibilityModal } from './components/modals/AccessibilityModal';
import { InstallAppBanner } from './components/InstallAppBanner';
import { LOCKED_IDENTITY_KEY } from './constants/session';
import { getDemoLoginConfig } from './constants/demo';
import { canAccessSection } from './constants/permissions';
import { db } from './lib/firebase';
import { AcheSwiftSyncService } from './services/acheSwiftSyncService';
import { useUserAccessibility } from './hooks/useUserAccessibility';

const IDENTITY_KEY = 'mediswift_session_identity';

export default function App() {
  const { mode, isDark, toggleTheme, theme } = useTheme();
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
  const { patients, loading: loadingPatients, syncError, savePatient, deletePatient, deletePatientsBulk, restorePatient } = usePatients(user);
  const { medStock, loading: medStockLoading, updateMed, decrementMedStock, importMeds } = useMedStock(user);

  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [sessionIdentity] = useState<SessionIdentity | null>(null);
  const [notification, setNotification] = useState<Notification | null>(null);

  // Modals management
  const modals = useAppModals();

  // Role simulation & RBAC access control
  const roleSim = useRoleSimulation({ profile, role });
  const { rolePreview, isAdminAccount, effectiveRole, uiProfile, senderName, applyRolePreview, allowedSections, permissions } = roleSim;

  // Routing, filtering, search & patient selection
  const nav = useAppNavigation({
    effectiveRole,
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


  const { users: allUsers } = useUsers(isAdminAccount);
  const pharmacyHookEnabled = isAdminAccount || permissions.canManagePharmacy;
  const {
    requests: pharmacyRequests,
    pendingCount: pharmacyPending,
    createRequest,
    markAccepted,
    markDispatched,
  } = usePharmacyRequests(user, pharmacyHookEnabled);

  const { staff, addStaff, updateStaff, toggleActive, deleteStaff } = useStaffDirectory(!!user);
  const { presenceList } = usePresence(user, profile, null);
  const {
    messages: chatMessages,
    threadWith,
    sendMessage,
    markThreadAsRead,
    unreadCount,
    unreadByPeer,
  } = useChat(user, senderName);
  const { announcements, latest: latestAnnouncement, broadcast, removeAnnouncement } = useAnnouncements(!!user);
  const { control, scheduleSuspension, cancelSuspension, isNoticePeriod, isSuspended } = useSystemControl(!!user);

  const {
    settings: a11ySettings,
    updateSettings: updateA11ySettings,
    resetToDefaults: resetA11yDefaults,
  } = useUserAccessibility(uiProfile);
  const [isAccessibilityModalOpen, setIsAccessibilityModalOpen] = useState(false);

  const triggerNotification = useCallback((text: string, type: Notification['type'] = 'success') => {
    setNotification({ text, type });
    setTimeout(() => setNotification(null), 3500);
  }, []);

  const handleLogout = useCallback(async () => {
    sessionStorage.removeItem(IDENTITY_KEY);
    sessionStorage.removeItem(LOCKED_IDENTITY_KEY);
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

  const { handleSavePatient, handleDeletePatient, handleDeletePatientsBulk, handleRestorePatient } = usePatientWorkflows({
    user,
    profile,
    patients,
    senderName,
    sessionIdentity,
    savePatient,
    deletePatient,
    deletePatientsBulk,
    restorePatient,
    triggerNotification,
    setSelectedPatientId: nav.setSelectedPatientId,
    setShowDeleteConfirmation: modals.setShowDeleteConfirmation,
  });

  const {
    handlePharmacyRequest,
    handleAcceptRequest,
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
    markDispatched,
    decrementMedStock,
    triggerNotification,
  });

  const shortcutHandlers = useMemo(
    () => ({
      openReception: () => {
        if (permissions.canCreatePatient) modals.setShowReceptionModal(true);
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
        if (effectiveRole && canAccessSection(effectiveRole, 'farmacia')) setActiveSection('farmacia');
      },
      goToChat: () => {
        if (effectiveRole && canAccessSection(effectiveRole, 'comunicacion')) setActiveSection('comunicacion');
      },
      toggleTheme,
    }),
    [permissions.canCreatePatient, modals, effectiveRole, toggleTheme, triggerNotification, setActiveSection],
  );

  const {
    shortcuts,
    isConfigOpen: isShortcutsConfigOpen,
    setIsConfigOpen: setIsShortcutsConfigOpen,
    saveShortcut,
    resetDefaults: resetShortcutsDefaults,
  } = useCustomShortcuts(shortcutHandlers);

  const handleChangeIdentity = useCallback(() => {
    modals.setShowAccountSettings(false);
    triggerNotification('La identidad de empleado está desactivada. Use su cuenta de usuario.', 'warning');
  }, [modals, triggerNotification]);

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

  const connectionError = authError ?? syncError ?? profileError;

  return (
    <AppSecurityBoundary
      isAuthenticated={isAuthenticated}
      isLoadingSession={isLoadingSession}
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
        <div className={`h-screen h-[100dvh] w-screen ${theme.bg} ${theme.text} font-sans flex flex-col overflow-hidden has-mobile-nav`}>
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
          notification={notification}
        />

        <Header
          connectionStatus={status}
          connectionError={connectionError}
          patientCount={patients.filter((p) => !p.anulado && p.estado !== 'Alta').length}
          themeMode={mode}
          activeSection={activeSection}
          allowedSections={allowedSections}
          profile={uiProfile!}
          identity={sessionIdentity}
          unreadMessages={unreadCount}
          pharmacyPending={pharmacyPending}
          isAdminAccount={isAdminAccount}
          canCreatePatient={permissions.canCreatePatient}
          canGoBack={canGoBack}
          canGoForward={canGoForward}
          onGoBack={goBack}
          onGoForward={goForward}
          onSectionChange={setActiveSection}
          onToggleSidebar={() => setIsSidebarOpen((v) => !v)}
          onNewPatient={() => modals.setShowReceptionModal(true)}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
          onChangePassword={() => modals.setShowPasswordModal(true)}
          onAccountSettings={() => modals.setShowAccountSettings(true)}
          onRolePreview={isAdminAccount ? () => roleSim.setShowRolePreview(true) : undefined}
          canOpenAppearance={allowedSections.includes('apariencia')}
          canOpenGeneralSettings={allowedSections.includes('configuracion')}
          onOpenAppearance={() => setActiveSection('apariencia')}
          onOpenAccessibility={() => setIsAccessibilityModalOpen(true)}
          onOpenGeneralSettings={() => setActiveSection('configuracion')}
          onOpenShortcuts={() => setIsShortcutsConfigOpen(true)}
          showPatientCount={appConfig.showPatientCounter}
        />

        {activeSection === 'urgencias' && allowedSections.includes('urgencias') && (
          <HisDashboard patients={patients} isDark={isDark} />
        )}

        <div id="contenido-principal" className="flex-1 flex overflow-hidden min-h-0" tabIndex={-1}>
          <AppMainContent
            nav={nav}
            roleSim={roleSim}
            theme={theme}
            isDark={isDark}
            patients={patients}
            loadingPatients={loadingPatients}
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
              if (effectiveRole && canAccessSection(effectiveRole, 'urgencias')) {
                setActiveSection('urgencias');
              }
            }}
            onEditDemographics={() => modals.setShowPatientEditModal(true)}
            onStatusChange={(estado) => activePatient ? handleSavePatient({ id: activePatient.id, estado }) : Promise.resolve()}
            onDeletePatient={() => modals.setShowDeleteConfirmation(true)}
            onDeletePatientDirect={handleDeletePatient}
            onDeletePatientsBulk={handleDeletePatientsBulk}
            onRestorePatient={handleRestorePatient}
            onSavePatient={handleSavePatient}
            onUpdateMed={updateMed}
            onImportMeds={importMeds}
            onAcceptPharmacyRequest={(req) => handlePharmacyAction(handleAcceptRequest, req)}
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
            onNewPatient={() => modals.setShowReceptionModal(true)}
            triggerNotification={triggerNotification}
            onImportAcheSwift={async () => {
              triggerNotification('Importando historias de AcheSwift…', 'warning');
              try {
                const res = await AcheSwiftSyncService.reconcileAllAcheSwiftPatients(db, patients);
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
        </div>

        <footer
          className="shrink-0 text-center py-1.5 px-3 border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-100/90 dark:bg-slate-900/90 select-none z-10 text-slate-500 dark:text-slate-400"
          role="contentinfo"
        >
          <p className="text-[10.5px] leading-tight font-semibold text-slate-600 dark:text-slate-300 tracking-wide">
            MediSwift por Dr.JFSF impulsado por Antigravity
          </p>
          <p className="text-[9px] leading-tight text-slate-500 dark:text-slate-400 tracking-normal mt-0.5">
            Sistema de Información de Registro Electrónico para la Salud (SIRES) basado en el modelo internacional Health Information System (HIS) y con apego a la NOM-024-SSA3-2012 del Expediente Clínico Electrónico
          </p>
        </footer>

        <MobileBottomNav
          activeSection={activeSection}
          allowedSections={allowedSections}
          unreadMessages={unreadCount}
          pharmacyPending={pharmacyPending}
          onSectionChange={setActiveSection}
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
          handleDeletePatient={handleDeletePatient}
          changePassword={changePassword}
          updateOwnProfile={updateOwnProfile}
          addStaff={addStaff}
          updateStaff={updateStaff}
          toggleActiveStaff={toggleActive}
          deleteStaff={deleteStaff}
          handleChangeIdentity={handleChangeIdentity}
          scheduleSuspension={scheduleSuspension}
          cancelSuspension={cancelSuspension}
          triggerNotification={triggerNotification}
        />

        <AccessibilityModal
          isOpen={isAccessibilityModalOpen}
          onClose={() => setIsAccessibilityModalOpen(false)}
          theme={theme}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          settings={a11ySettings}
          onUpdateSettings={updateA11ySettings}
          onResetToDefaults={resetA11yDefaults}
        />
        </div>
      </BedProvider>
    </AppSecurityBoundary>
  );
}

