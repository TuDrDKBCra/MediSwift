import { useState, useCallback, useMemo, useEffect } from 'react';
import type { Patient, Notification } from './types';
import type { AppSection } from './constants/navigation';
import type { ClinicalTabId } from './types/auth';
import { getTheme } from './theme/hospitalTheme';
import { useThemeMode } from './hooks/useThemeMode';
import { useAuth } from './hooks/useAuth';
import { usePatients } from './hooks/usePatients';
import { useMedStock } from './hooks/useMedStock';
import {
  getAllowedSections,
  getAllowedTabs,
  getDefaultSection,
  getDefaultTab,
  canPerform,
  canWriteTab,
  canAccessSection,
} from './constants/permissions';
import { Header } from './components/layout/Header';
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
import { AseguradorasTab } from './components/AseguradorasTab';
import { ReceptionModal } from './components/ReceptionModal';
import { ConfirmationModal } from './components/ConfirmationModal';
import { PharmacyView } from './views/PharmacyView';
import { PatientsView } from './views/PatientsView';
import { ReportsView } from './views/ReportsView';
import { UsersAdminView } from './views/UsersAdminView';
import { logoUrl } from './assets/brand';

export default function App() {
  const { mode, isDark, toggle: toggleTheme } = useThemeMode();
  const theme = useMemo(() => getTheme(isDark), [isDark]);

  const { user, profile, role, status, error: authError, profileError, login, logout, isAuthenticated, isLoadingSession } = useAuth();
  const { patients, loading, syncError, savePatient, deletePatient } = usePatients(user);
  const { medStock, loading: medStockLoading, updateMed, importMeds } = useMedStock(user);

  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<AppSection>('urgencias');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('signos');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [showReceptionModal, setShowReceptionModal] = useState(false);
  const [notification, setNotification] = useState<Notification | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);

  const allowedSections = useMemo(() => (role ? getAllowedSections(role) : []), [role]);
  const allowedTabs = useMemo(() => (role ? getAllowedTabs(role) : []), [role]);

  useEffect(() => {
    if (!role) return;
    if (!canAccessSection(role, activeSection)) {
      setActiveSection(getDefaultSection(role));
    }
  }, [role, activeSection]);

  useEffect(() => {
    if (!role) return;
    if (allowedTabs.length && !allowedTabs.includes(activeTab as ClinicalTabId)) {
      setActiveTab(getDefaultTab(role) ?? allowedTabs[0]);
    }
  }, [role, allowedTabs, activeTab]);

  const triggerNotification = useCallback((text: string, type: Notification['type'] = 'success') => {
    setNotification({ text, type });
    setTimeout(() => setNotification(null), 3500);
  }, []);

  const handleLogin = useCallback(
    async (email: string, password: string) => {
      setLoginLoading(true);
      setLoginError(null);
      try {
        await login(email, password);
      } catch (err) {
        setLoginError(err instanceof Error ? err.message : 'No se pudo iniciar sesión');
      } finally {
        setLoginLoading(false);
      }
    },
    [login, authError],
  );

  const handleSavePatient = useCallback(
    async (updatedPatient: Partial<Patient> & { id: string }) => {
      if (!role) return;
      try {
        await savePatient(updatedPatient);
        triggerNotification(`Guardado: ${updatedPatient.nombre ?? 'Paciente'}`);
      } catch (e) {
        console.error(e);
        triggerNotification('Error al guardar en Firebase', 'error');
      }
    },
    [savePatient, triggerNotification, role],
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

  const selectPatient = useCallback((id: string) => {
    setSelectedPatientId(id);
    if (role && canAccessSection(role, 'urgencias')) {
      setActiveSection('urgencias');
      const tab = getDefaultTab(role);
      if (tab) setActiveTab(tab);
    }
    setIsSidebarOpen(false);
  }, [role]);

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
  const canCreatePatient = role ? canPerform(role, 'createPatient') : false;
  const canDeletePatient = role ? canPerform(role, 'deletePatient') : false;
  const canChangeStatus = role ? canPerform(role, 'changeStatus') : false;
  const canManagePharmacy = role ? canPerform(role, 'managePharmacy') : false;
  const tabReadOnly = role && activeTab ? !canWriteTab(role, activeTab as ClinicalTabId) : true;

  if (!isAuthenticated || !profile || !role) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        error={loginError ?? profileError ?? authError}
        loading={loginLoading || isLoadingSession}
      />
    );
  }

  return (
    <div className={`h-screen h-[100dvh] w-screen ${theme.bg} ${theme.text} font-sans flex flex-col overflow-hidden has-mobile-nav`}>
      <Header
        connectionStatus={status}
        connectionError={connectionError}
        patientCount={patients.length}
        themeMode={mode}
        activeSection={activeSection}
        allowedSections={allowedSections}
        profile={profile}
        canCreatePatient={canCreatePatient}
        onSectionChange={setActiveSection}
        onToggleSidebar={() => setIsSidebarOpen((v) => !v)}
        onNewPatient={() => setShowReceptionModal(true)}
        onToggleTheme={toggleTheme}
        onLogout={logout}
      />

      {(authError || syncError || profileError) && (
        <div className="px-4 py-1.5 bg-red-900 text-red-100 text-xs border-b border-red-800" role="alert">
          <strong>Sistema:</strong> {connectionError}
        </div>
      )}

      {notification && (
        <div
          className={`fixed top-14 right-4 z-50 px-4 py-2.5 shadow-lg text-sm font-semibold max-w-sm border ${
            notification.type === 'success' ? 'bg-mdc-teal text-white' : notification.type === 'warning' ? 'bg-mdc-gold text-mdc-navy' : 'bg-red-600 text-white'
          }`}
          role="status"
        >
          {notification.text}
        </div>
      )}

      {activeSection === 'urgencias' && allowedSections.includes('urgencias') && (
        <HisDashboard patients={patients} isDark={isDark} />
      )}

      <div className="flex-1 flex overflow-hidden min-h-0">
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
          {activeSection === 'farmacia' && (
            <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
              <PharmacyView
                theme={theme}
                medStock={medStock}
                loading={medStockLoading}
                onUpdateMed={updateMed}
                onImportMeds={importMeds}
                readOnly={!canManagePharmacy}
              />
            </main>
          )}

          {activeSection === 'pacientes' && (
            <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
              <PatientsView patients={patients} theme={theme} onSelect={selectPatient} />
            </main>
          )}

          {activeSection === 'reportes' && (
            <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
              <ReportsView patients={patients} theme={theme} />
            </main>
          )}

          {activeSection === 'usuarios' && (
            <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
              <UsersAdminView theme={theme} onNotify={triggerNotification} />
            </main>
          )}

          {activeSection === 'aseguradoras' && (
            <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
              {activePatient ? (
                <AseguradorasTab patient={activePatient} theme={theme} readOnly={tabReadOnly} />
              ) : (
                <div className="his-panel p-8 text-center max-w-lg mx-auto">
                  <p className={theme.muted}>Seleccione un paciente en Urgencias o Pacientes para llenar formatos de aseguradora.</p>
                </div>
              )}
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
                  onStatusChange={(estado) => handleSavePatient({ id: activePatient.id, estado })}
                  onDelete={() => setShowDeleteConfirmation(true)}
                />
                {allowedTabs.length > 0 ? (
                  <div className="flex flex-col lg:flex-row flex-1 overflow-hidden min-h-0">
                    <HisModuleNav activeTab={activeTab} allowedTabs={allowedTabs} onTabChange={setActiveTab} />
                    <main id={`panel-${activeTab}`} role="tabpanel" className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
                      {activeTab === 'signos' && (
                        <SignosVitalesTab patient={activePatient} onSave={handleSavePatient} theme={theme} readOnly={tabReadOnly} />
                      )}
                      {activeTab === 'nota' && (
                        <NotaMedicaTab patient={activePatient} onSave={handleSavePatient} theme={theme} readOnly={tabReadOnly} />
                      )}
                      {activeTab === 'solicitudes' && (
                        <SolicitudesTab patient={activePatient} onSave={handleSavePatient} theme={theme} readOnly={tabReadOnly} />
                      )}
                      {activeTab === 'receta' && (
                        <RecetaTab
                          patient={activePatient}
                          onSave={handleSavePatient}
                          medStock={medStock}
                          medStockLoading={medStockLoading}
                          theme={theme}
                          readOnly={tabReadOnly}
                        />
                      )}
                      {activeTab === 'finanzas' && (
                        <FinanzasTab patient={activePatient} onSave={handleSavePatient} theme={theme} readOnly={tabReadOnly} />
                      )}
                      {activeTab === 'nom004' && <Nom004Tab patient={activePatient} theme={theme} />}
                      {activeTab === 'aseguradoras' && (
                        <AseguradorasTab patient={activePatient} theme={theme} readOnly={tabReadOnly} />
                      )}
                    </main>
                  </div>
                ) : (
                  <main className={`flex-1 overflow-y-auto p-4 lg:p-5 ${theme.content}`}>
                    <div className="his-panel p-6 max-w-lg">
                      <h3 className="font-bold text-mdc-navy dark:text-slate-100">Registro de paciente</h3>
                      <p className={`mt-2 text-sm ${theme.muted}`}>
                        Puede consultar datos demográficos y actualizar el estado del paciente. La captura clínica corresponde a enfermería y médicos.
                      </p>
                    </div>
                  </main>
                )}
              </div>
            ) : (
              <main className={`flex-1 flex items-center justify-center p-8 ${theme.content}`}>
                <div className="his-panel max-w-lg w-full text-center p-8">
                  <img src={logoUrl} alt="" className="h-14 mx-auto mb-5" aria-hidden />
                  <h2 className={`text-lg font-bold uppercase tracking-wide ${theme.text}`}>Urgencias</h2>
                  <p className={`mt-2 text-sm ${theme.muted}`}>
                    {canCreatePatient
                      ? 'Seleccione un paciente de la lista o registre un nuevo ingreso.'
                      : 'Seleccione un paciente de la lista para consultar su información.'}
                  </p>
                  {canCreatePatient && (
                    <button onClick={() => setShowReceptionModal(true)} className="his-btn-primary mt-6 mx-auto">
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
        onSectionChange={setActiveSection}
      />

      {showReceptionModal && canCreatePatient && (
        <ReceptionModal
          onClose={() => setShowReceptionModal(false)}
          onAddPatient={(p) => {
            handleSavePatient(p);
            setSelectedPatientId(p.id);
          }}
          theme={theme}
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
    </div>
  );
}