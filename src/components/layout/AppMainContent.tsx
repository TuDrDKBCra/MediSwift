import React, { Suspense } from 'react';
import type {
  Theme,
  Patient,
  Med,
  Notification,
} from '../../types';
import type { ServicePrice } from '../../types/settings';
import type { PharmacyRequest, PharmacyRequestItem } from '../../types/pharmacy';
import type { PresenceRecord, ChatMessage, Announcement } from '../../types/comms';
import type { ClinicalTabId } from '../../types/auth';
import type { AppNavigationState } from '../../hooks/useAppNavigation';
import type { RoleSimulationState } from '../../hooks/useRoleSimulation';
import { getAllowedTabs, canAccessSection } from '../../constants/permissions';
import { HomeDashboard } from './HomeDashboard';
import { SegurosHub } from '../SegurosHub';
import type { SegurosSubTab } from '../../constants/catalogs';
import { UrgenciasWorkspace } from './UrgenciasWorkspace';
import { ClinicalErrorBoundary } from './ClinicalErrorBoundary';

const PharmacyView = React.lazy(() => import('../../views/PharmacyView').then(m => ({ default: m.PharmacyView })));
const PatientsView = React.lazy(() => import('../../views/PatientsView').then(m => ({ default: m.PatientsView })));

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

function ViewLoader() {
  return (
    <div className="flex items-center justify-center p-12 text-sm opacity-60">
      <div className="animate-spin rounded-full h-5 w-5 border-2 border-current border-t-transparent mr-3" />
      Cargando módulo...
    </div>
  );
}

export interface AppMainContentProps {
  nav: AppNavigationState;
  roleSim: RoleSimulationState;
  theme: Theme;
  isDark: boolean;
  patients: Patient[];
  loadingPatients: boolean;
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
  announcements: Announcement[];
  onSelectPatientFromReports: (id: string) => void;
  onEditDemographics: () => void;
  onStatusChange: (estado: any) => Promise<void>;
  onDeletePatient: () => void;
  onDeletePatientDirect: (id: string) => Promise<void>;
  onDeletePatientsBulk?: (ids: string[]) => Promise<void>;
  onRestorePatient?: (id: string) => Promise<void>;
  onSavePatient: (updatedPatient: Partial<Patient> & { id: string }) => Promise<void>;
  onUpdateMed: (med: any) => Promise<void>;
  onImportMeds: (meds: any[]) => Promise<void>;
  onAcceptPharmacyRequest: (req: PharmacyRequest) => Promise<void>;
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
}

export function AppMainContent({
  nav,
  roleSim,
  theme,
  isDark,
  patients,
  loadingPatients,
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
  announcements,
  onSelectPatientFromReports,
  onEditDemographics,
  onStatusChange,
  onDeletePatient,
  onDeletePatientDirect,
  onDeletePatientsBulk,
  onRestorePatient,
  onSavePatient,
  onUpdateMed,
  onImportMeds,
  onAcceptPharmacyRequest,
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
}: AppMainContentProps) {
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
      {activeSection === 'urgencias' && allowedSections.includes('urgencias') && (
        <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Admisión / Urgencias">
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
            onNewPatient={onNewPatient}
            onViewClinicalTab={onViewClinicalTab}
          />
        </ClinicalErrorBoundary>
      )}

      {activeSection === 'inicio' && allowedSections.includes('inicio') && (
        <main className={`home-fit flex-1 min-h-0 overflow-hidden ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Inicio">
            <HomeDashboard
              theme={theme}
              isDark={isDark}
              role={effectiveRole ?? 'recepcionista'}
              displayName={senderName}
              patients={patients}
              allowedSections={allowedSections}
              pharmacyPending={pharmacyPending}
              pharmacyRequests={pharmacyRequests}
              medStock={medStock}
              unreadMessages={unreadMessages}
              onNavigate={onNavigate}
              onSelectPatient={nav.selectPatient}
            />
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'farmacia' && (
        <main className={`flex-1 min-h-0 min-w-0 w-full overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Farmacia">
            <Suspense fallback={<ViewLoader />}>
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
                  onDispatchRequest={onDispatchPharmacyRequest}
                  onNotify={triggerNotification}
              />
            </Suspense>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'pacientes' && (
        <main className={`flex-1 min-h-0 min-w-0 w-full overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Pacientes">
            <Suspense fallback={<ViewLoader />}>
              <PatientsView
                  patients={patients}
                  theme={theme}
                  canDelete={canDeletePatient}
                  onSelect={onSelectPatient}
                  onDeletePatient={onDeletePatientDirect}
                  onDeletePatientsBulk={onDeletePatientsBulk}
                  onRestorePatient={onRestorePatient}
                  onImportAcheSwift={onImportAcheSwift}
              />
            </Suspense>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'reportes' && (
        <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Reportes">
            <Suspense fallback={<ViewLoader />}>
              <ReportsView
                patients={patients}
                theme={theme}
                medStock={medStock}
                servicePrices={servicePrices}
                onSelectPatient={onSelectPatientFromReports}
              />
            </Suspense>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'usuarios' && canManageUsers && (
        <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Usuarios">
            <Suspense fallback={<ViewLoader />}>
              <UsersAdminView
                theme={theme}
                currentUserProfile={uiProfile}
                isAdminAccount={isAdminAccount}
                onNotify={triggerNotification}
              />
            </Suspense>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'apariencia' && allowedSections.includes('apariencia') && (
        <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Apariencia">
            <Suspense fallback={<ViewLoader />}>
              <AppCustomizerView theme={theme} onNotify={triggerNotification} />
            </Suspense>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'configuracion' && allowedSections.includes('configuracion') && (
        <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Configuración">
            <Suspense fallback={<ViewLoader />}>
              <GeneralSettingsView
                theme={theme}
                onNotify={triggerNotification}
                isAdmin={isAdminAccount}
              />
            </Suspense>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'comunicacion' && (
        <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Comunicación">
            <Suspense fallback={<ViewLoader />}>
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
            </Suspense>
          </ClinicalErrorBoundary>
        </main>
      )}

      {activeSection === 'aseguradoras' && (
        <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content} space-y-4`}>
          <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Seguros">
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
              onSelectPatient={nav.selectPatient}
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
          </ClinicalErrorBoundary>
        </main>
      )}
    </div>
  );
}
