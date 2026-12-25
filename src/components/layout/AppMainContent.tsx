import React from 'react';
import type {
  Theme,
  Patient,
  Med,
  Notification,
} from '../../types';
import type { ServicePrice } from '../../types/settings';
import type { PharmacyRequest, PharmacyRequestItem } from '../../types/pharmacy';
import type { PresenceRecord, ChatMessage, Announcement, SessionIdentity } from '../../types/comms';
import type { StaffMember } from '../../types/staff';
import type { ClinicalTabId } from '../../types/auth';
import type { AppNavigationState } from '../../hooks/useAppNavigation';
import type { RoleSimulationState } from '../../hooks/useRoleSimulation';
import { getAllowedTabs, canAccessSection } from '../../constants/permissions';
import { tenantService } from '../../services/tenantService';
import { HomeDashboard } from './HomeDashboard';
import type { SegurosSubTab } from '../../constants/catalogs';
import { ClinicalErrorBoundary } from './ClinicalErrorBoundary';

const SegurosHub = React.lazy(() => import('../SegurosHub').then((m) => ({ default: m.SegurosHub })));
const UrgenciasWorkspace = React.lazy(() =>
  import('./UrgenciasWorkspace').then((m) => ({ default: m.UrgenciasWorkspace })),
);

const PharmacyView = React.lazy(() => import('../../views/PharmacyView').then(m => ({ default: m.PharmacyView })));
const PurchasesView = React.lazy(() => import('../../views/PurchasesView').then(m => ({ default: m.PurchasesView })));
const PatientsView = React.lazy(() => import('../../views/PatientsView').then(m => ({ default: m.PatientsView })));
const AuxiliaryView = React.lazy(() => import('../../views/AuxiliaryView').then(m => ({ default: m.AuxiliaryView })));
const AgendaCalendar = React.lazy(() => import('../agenda/AgendaCalendar').then(m => ({ default: m.AgendaCalendar })));

// Lazy-loaded secondary modules (Pacientes/Farmacia estáticos: descartar Suspense colgado)
const ReportsView = React.lazy(() =>
  import('../../views/ReportsView').then((m) => ({ default: m.ReportsView })),
);
const UsersAdminView = React.lazy(() =>
  import('../../views/UsersAdminView').then((m) => ({ default: m.UsersAdminView })),
);
const AppCustomizerView = React.lazy(() =>
  import('../../views/AppCustomizerView').then((m) => ({ default: m.AppCustomizerView })),
);
const GeneralSettingsView = React.lazy(() =>
  import('../../views/GeneralSettingsView').then((m) => ({ default: m.GeneralSettingsView })),
);
const ChatView = React.lazy(() =>
  import('../../views/ChatView').then((m) => ({ default: m.ChatView })),
);
const CeoMasterConsoleView = React.lazy(() =>
  import('../../views/CeoMasterConsoleView').then((m) => ({ default: m.CeoMasterConsoleView })),
);
const SuperAdminConsoleView = React.lazy(() =>
  import('../../views/SuperAdminConsoleView').then((m) => ({ default: m.SuperAdminConsoleView })),
);

function ViewLoader({ onRetry }: { onRetry?: () => void }) {
  const [timedOut, setTimedOut] = React.useState(false);
  React.useEffect(() => {
    setTimedOut(false);
    const id = window.setTimeout(() => setTimedOut(true), 10000);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 p-12 text-sm opacity-80"
      role="status"
      aria-live="polite"
      aria-busy={!timedOut}
    >
      {!timedOut ? (
        <div className="flex items-center">
          <div className="animate-spin rounded-full h-5 w-5 border-2 border-current border-t-transparent mr-3" aria-hidden />
          Cargando módulo…
        </div>
      ) : (
        <>
          <p className="text-center max-w-sm">
            El módulo tarda demasiado en responder. Compruebe la red o reintente.
          </p>
          <button
            type="button"
            className="his-btn-primary min-h-[44px] px-4"
            onClick={() => {
              setTimedOut(false);
              onRetry?.();
              // Fuerza remount de lazy boundaries vecinos
              window.dispatchEvent(new CustomEvent('mediswift:retry-module'));
            }}
          >
            Reintentar
          </button>
        </>
      )}
    </div>
  );
}

function SuspenseWithRetry({ children }: { children: React.ReactNode }) {
  const [tick, setTick] = React.useState(0);
  React.useEffect(() => {
    const onRetry = () => setTick((n) => n + 1);
    window.addEventListener('mediswift:retry-module', onRetry);
    return () => window.removeEventListener('mediswift:retry-module', onRetry);
  }, []);
  return (
    <React.Suspense key={tick} fallback={<ViewLoader onRetry={() => setTick((n) => n + 1)} />}>
      {children}
    </React.Suspense>
  );
}

export interface AppMainContentProps {
  nav: AppNavigationState;
  roleSim: RoleSimulationState;
  theme: Theme;
  isDark: boolean;
  patients: Patient[];
  loadingPatients: boolean;
  patientsSyncError?: string | null;
  hasMorePatients?: boolean;
  onLoadMorePatients?: () => void;
  onRetryPatients?: () => void;
  medStock: Med[];
  medStockLoading: boolean;
  servicePrices: ServicePrice[];
  pharmacyRequests: PharmacyRequest[];
  pharmacyPending: number;
  currentUid: string;
  presenceList: PresenceRecord[];
  chatMessages: ChatMessage[];
  threadWith: (peerUid: string) => ChatMessage[];
  unreadByPeer: (peerUid: string) => number;
  unreadMessages: number;
  identity?: SessionIdentity | null;
  staff?: StaffMember[];
  onSelectIdentity?: (
    staffId: string,
    staffNombre: string,
    area?: string,
    cedulaProfesional?: string,
    especialidad?: string,
  ) => void;
  onClearIdentity?: () => void;
  onChangeIdentity?: () => void;
  announcements: Announcement[];
  onSelectPatientFromReports: (id: string) => void;
  onEditDemographics: () => void;
  onStatusChange: (estado: any) => Promise<void>;
  onDeletePatient: () => void;
  onDeletePatientDirect: (id: string) => Promise<void>;
  onDeletePatientsBulk?: (ids: string[]) => Promise<void>;
  onRestorePatient?: (id: string) => Promise<void>;
  onPurgePatient?: (id: string) => Promise<void>;
  onSavePatient: (updatedPatient: Partial<Patient> & { id: string }) => Promise<void>;
  onUpdateMed: (med: any) => Promise<void>;
  onImportMeds: (meds: any[]) => Promise<void>;
  onAcceptPharmacyRequest: (req: PharmacyRequest, notes?: string) => Promise<void>;
  onRejectPharmacyRequest?: (req: PharmacyRequest, notes?: string) => Promise<void>;
  onCancelPharmacyRequest?: (req: PharmacyRequest, notes?: string) => Promise<void>;
  onDispatchPharmacyRequest: (req: PharmacyRequest) => Promise<void>;
  onPharmacyRequest?: (patientId: string, patientNombre: string, items: PharmacyRequestItem[]) => Promise<void>;
  onSendMessage: (toUid: string, toName: string, text: string, replyToId?: string) => Promise<void>;
  onMarkThreadRead: (peerUid: string) => Promise<void>;
  onBroadcast: (title: string, body: string) => Promise<void>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
  onNewPatient: () => void;
  onViewClinicalTab?: (tab: ClinicalTabId) => void;
  triggerNotification: (text: string, type?: Notification['type']) => void;
  onImportAcheSwift?: () => Promise<{ imported: number; updated: number; total: number }>;
  activeSegurosTab?: SegurosSubTab;
  onSegurosTabChange?: (tab: SegurosSubTab) => void;
  isSuperAdmin?: boolean;
}

export const AppMainContent = React.memo(function AppMainContent({
  nav,
  roleSim,
  theme,
  isDark,
  patients,
  loadingPatients,
  patientsSyncError,
  hasMorePatients,
  onLoadMorePatients,
  onRetryPatients,
  medStock,
  medStockLoading,
  servicePrices,
  pharmacyRequests,
  pharmacyPending,
  currentUid,
  presenceList,
  chatMessages,
  threadWith,
  unreadByPeer,
  unreadMessages,
  identity,
  staff,
  onSelectIdentity,
  onClearIdentity,
  onChangeIdentity,
  announcements,
  onSelectPatientFromReports,
  onEditDemographics,
  onStatusChange,
  onDeletePatient,
  onDeletePatientDirect,
  onDeletePatientsBulk,
  onRestorePatient,
  onPurgePatient,
  onSavePatient,
  onUpdateMed,
  onImportMeds,
  onAcceptPharmacyRequest,
  onRejectPharmacyRequest,
  onCancelPharmacyRequest,
  onDispatchPharmacyRequest,
  onPharmacyRequest,
  onSendMessage,
  onMarkThreadRead,
  onBroadcast,
  onDeleteAnnouncement,
  onNewPatient,
  onViewClinicalTab,
  triggerNotification,
  onImportAcheSwift,
  activeSegurosTab,
  onSegurosTabChange,
  isSuperAdmin = false,
}: AppMainContentProps) {
  const [agendaDate, setAgendaDate] = React.useState<string>(() => new Date().toISOString().split('T')[0]);

  const {
    activeSection,
    activePatient,
    filteredPatients,
    selectedPatientId,
    searchQuery,
    statusFilter,
    isSidebarOpen,
    activeTab,
    tabReadOnly,
    selectPatient: onSelectPatient,
    navigateToSection: onNavigate,
    setActiveTab: onTabChange,
    setIsSidebarOpen,
    setSearchQuery,
    setStatusFilter,
  } = nav;

  const {
    allowedSections,
    effectiveRole,
    allowedTabs,
    permissions,
    isAdminAccount,
    senderName,
    uiProfile,
  } = roleSim;


  const {
    canCreatePatient,
    canChangeStatus,
    canDeletePatient,
    canEditPatientDemographics,
    canManagePharmacy,
    canManageServicePrices,
    canManageUsers,
    canBroadcast,
    canRequestPharmacy,
  } = permissions;

  return (
    <div className="flex-1 flex flex-col overflow-hidden min-h-0 min-w-0">
      {activeSection === 'agenda' && allowedSections.includes('agenda') && (
        <main className={`flex-1 min-h-0 min-w-0 w-full overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Agenda">
            <SuspenseWithRetry>
              <div className="min-h-[52rem] flex flex-col bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
                <AgendaCalendar 
                  theme={theme} 
                  isDark={isDark} 
                  patients={patients} 
                  actorName={senderName} 
                  onOpenPatient={nav.selectPatient} 
                  selectedDate={agendaDate} 
                  onSelectDate={setAgendaDate} 
                  fill 
                />
              </div>
            </SuspenseWithRetry>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'urgencias' && allowedSections.includes('urgencias') && (
        <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Admisión">
          <SuspenseWithRetry>
            <UrgenciasWorkspace
              theme={theme}
              isDark={isDark}
              activePatient={activePatient}
              filteredPatients={filteredPatients}
              patients={patients}
              selectedPatientId={selectedPatientId}
              searchQuery={searchQuery}
              statusFilter={statusFilter}
              isSidebarOpen={isSidebarOpen}
              loadingPatients={loadingPatients}
              activeTab={activeTab}
              allowedTabs={allowedTabs}
              tabReadOnly={tabReadOnly}
              canCreatePatient={canCreatePatient}
              canChangeStatus={canChangeStatus}
              canDeletePatient={canDeletePatient}
              canEditPatientDemographics={canEditPatientDemographics}
              canRequestPharmacy={canRequestPharmacy}
              uiProfile={uiProfile}
              senderName={senderName}
              medStock={medStock}
              medStockLoading={medStockLoading}
              servicePrices={servicePrices}
              setIsSidebarOpen={setIsSidebarOpen}
              setSearchQuery={setSearchQuery}
              setStatusFilter={setStatusFilter}
              onSelectPatient={onSelectPatient}
              onTabChange={onTabChange}
              onEditDemographics={onEditDemographics}
              onStatusChange={onStatusChange}
              onDeletePatient={onDeletePatient}
              onSavePatient={onSavePatient}
              onPharmacyRequest={onPharmacyRequest}
              onCancelPharmacyRequest={onCancelPharmacyRequest}
              pharmacyRequests={pharmacyRequests}
              onNewPatient={onNewPatient}
              onViewClinicalTab={onViewClinicalTab}
            />
          </SuspenseWithRetry>
        </ClinicalErrorBoundary>
      )}

      {activeSection === 'inicio' && allowedSections.includes('inicio') && (
        <main className={`home-fit flex-1 min-h-0 overflow-y-auto pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Inicio">
            <HomeDashboard
              theme={theme}
              isDark={isDark}
              role={effectiveRole ?? 'recepcionista'}
              displayName={senderName}
              identity={identity}
              staff={staff}
              onSelectIdentity={onSelectIdentity}
              onClearIdentity={onClearIdentity}
              onChangeIdentity={onChangeIdentity}
              patients={patients}
              allowedSections={allowedSections}
              pharmacyPending={pharmacyPending}
              pharmacyRequests={pharmacyRequests}
              medStock={medStock}
              unreadMessages={unreadMessages}
              onNavigate={onNavigate}
              onSelectPatient={nav.selectPatient}
              onStartTurn={nav.startTurn}
            />
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'farmacia' && (
        <main className={`flex-1 min-h-0 min-w-0 w-full overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Farmacia">
            <SuspenseWithRetry>
              <PharmacyView
                  theme={theme}
                  medStock={medStock}
                  loading={medStockLoading}
                  onUpdateMed={onUpdateMed}
                  onImportMeds={onImportMeds}
                  readOnly={!canManagePharmacy}
                  pharmacyRequests={pharmacyRequests}
                  requestsLoading={false}
                  onAcceptRequest={onAcceptPharmacyRequest}
                  onRejectRequest={onRejectPharmacyRequest}
                  onCancelRequest={onCancelPharmacyRequest}
                  onDispatchRequest={onDispatchPharmacyRequest}
                  onNotify={triggerNotification}
                  onNavigateToPurchases={allowedSections.includes('compras') ? () => onNavigate('compras') : undefined}
              />
            </SuspenseWithRetry>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'compras' && (
        <main className={`flex-1 min-h-0 min-w-0 w-full overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Compras">
            <SuspenseWithRetry>
              <PurchasesView />
            </SuspenseWithRetry>
          </ClinicalErrorBoundary>
        </main>
      )}

      {(activeSection === 'laboratorio' || activeSection === 'imagenologia') && (() => {
        const activeTenant = tenantService.getActiveTenant();
        const isModuleEnabled =
          activeSection === 'laboratorio'
            ? activeTenant.modules?.laboratorio !== false
            : activeTenant.modules?.imagenologia !== false;
        const canSwitchToOther =
          activeSection === 'laboratorio'
            ? activeTenant.modules?.imagenologia !== false && allowedSections.includes('imagenologia')
            : activeTenant.modules?.laboratorio !== false && allowedSections.includes('laboratorio');

        if (!isModuleEnabled) {
          return (
            <main className={`flex-1 min-h-0 min-w-0 w-full overflow-y-auto overscroll-contain p-4 lg:p-6 pb-24 md:pb-6 ${theme.content}`}>
              <div className={`max-w-lg mx-auto mt-10 rounded-2xl border p-6 text-center space-y-3 ${theme.panel} ${theme.border}`}>
                <h2 className={`text-base font-bold ${theme.text}`}>
                  Módulo de {activeSection === 'laboratorio' ? 'Laboratorio Clínico' : 'Imagenología'} no habilitado
                </h2>
                <p className={`text-sm ${theme.muted}`}>
                  Esta clínica no tiene activo el módulo solicitado en su configuración institucional.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('inicio')}
                  className="his-btn-primary text-xs px-4 py-2 cursor-pointer"
                >
                  Volver al Inicio
                </button>
              </div>
            </main>
          );
        }

        return (
          <main className={`flex-1 min-h-0 min-w-0 w-full overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
            <ClinicalErrorBoundary fallbackTitle={`No se pudo abrir ${activeSection}`}>
              <SuspenseWithRetry>
                <AuxiliaryView
                  theme={theme}
                  type={activeSection}
                  onTypeChange={canSwitchToOther ? (t) => onNavigate(t) : undefined}
                />
              </SuspenseWithRetry>
            </ClinicalErrorBoundary>
          </main>
        );
      })()}

      {activeSection === 'pacientes' && (
        <main className={`flex-1 min-h-0 min-w-0 w-full overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Pacientes">
            <SuspenseWithRetry>
              <PatientsView
                  patients={patients}
                  loading={loadingPatients}
                  syncError={patientsSyncError}
                  hasMorePatients={hasMorePatients}
                  onLoadMorePatients={onLoadMorePatients}
                  onRetry={onRetryPatients}
                  theme={theme}
                  canDelete={canDeletePatient}
                  onSelect={onSelectPatient}
                  onDeletePatient={onDeletePatientDirect}
                  onDeletePatientsBulk={onDeletePatientsBulk}
                  onRestorePatient={onRestorePatient}
                  onPurgePatient={onPurgePatient}
                  onImportAcheSwift={onImportAcheSwift}
              />
            </SuspenseWithRetry>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'reportes' && (
        <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Reportes">
            <SuspenseWithRetry>
              <ReportsView
                patients={patients}
                theme={theme}
                medStock={medStock}
                servicePrices={servicePrices}
                onSelectPatient={onSelectPatientFromReports}
              />
            </SuspenseWithRetry>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'usuarios' && canManageUsers && (
        <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Usuarios">
            <SuspenseWithRetry>
              <UsersAdminView
                theme={theme}
                currentUserProfile={uiProfile}
                isAdminAccount={isAdminAccount}
                onNotify={triggerNotification}
              />
            </SuspenseWithRetry>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'apariencia' && allowedSections.includes('apariencia') && (
        <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Apariencia">
            <SuspenseWithRetry>
              <AppCustomizerView
                theme={theme}
                onNotify={triggerNotification}
                isAdmin={isAdminAccount}
                onOpenUsers={() => onNavigate('usuarios')}
              />
            </SuspenseWithRetry>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'configuracion' && allowedSections.includes('configuracion') && (
        <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Configuración">
            <SuspenseWithRetry>
              <GeneralSettingsView
                theme={theme}
                onNotify={triggerNotification}
                isAdmin={isAdminAccount}
                onOpenUsers={() => onNavigate('usuarios')}
              />
            </SuspenseWithRetry>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'comunicacion' && (
        <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Comunicación">
            <SuspenseWithRetry>
              <ChatView
                theme={theme}
                currentUid={currentUid}
                senderName={senderName}
                presenceList={presenceList}
                messages={chatMessages}
                threadWith={threadWith}
                unreadByPeer={unreadByPeer}
                onSendMessage={onSendMessage}
                onMarkThreadRead={onMarkThreadRead}
                canBroadcast={canBroadcast}
                canDeleteAnnouncements={canBroadcast}
                announcements={announcements}
                onBroadcast={onBroadcast}
                onDeleteAnnouncement={onDeleteAnnouncement}
              />
            </SuspenseWithRetry>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'aseguradoras' && (
        <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content} space-y-4`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Seguros" onBack={() => onNavigate('inicio')} backLabel="Volver al inicio">
            <SuspenseWithRetry>
              <SegurosHub
                theme={theme}
                patients={patients}
                hasPatient={!!activePatient}
                patient={activePatient}
                canManagePrices={canManageServicePrices}
                canOpenPatientInforme={
                  !!effectiveRole && canAccessSection(effectiveRole, 'urgencias')
                    ? getAllowedTabs(effectiveRole).includes('informe')
                    : false
                }
                canOpenPatientFinanzas={
                  !!effectiveRole && getAllowedTabs(effectiveRole).includes('finanzas')
                }
                onGoUrgencias={() => onNavigate('urgencias')}
                onSelectPatient={nav.selectPatientQuiet}
                onOpenPatientTab={(tab) => {
                  onNavigate('urgencias');
                  onTabChange(tab);
                }}
                onSavePatient={onSavePatient}
                servicePrices={servicePrices}
                profile={uiProfile}
                onNotify={triggerNotification}
                activeSubTab={activeSegurosTab}
                onSubTabChange={onSegurosTabChange}
              />
            </SuspenseWithRetry>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'ceo_console' && (
        <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-6 pb-24 md:pb-6 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir la Consola de Super Administrador">
            <SuspenseWithRetry>
              {isSuperAdmin ? (
                <SuperAdminConsoleView
                  theme={theme}
                  onNotify={triggerNotification}
                />
              ) : (
                <CeoMasterConsoleView
                  theme={theme}
                  onNotify={triggerNotification}
                />
              )}
            </SuspenseWithRetry>
          </ClinicalErrorBoundary>
        </main>
      )}
    </div>
  );
});
