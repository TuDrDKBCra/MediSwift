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
import type { AppNavigationState } from '../../hooks/useAppNavigation';
import type { RoleSimulationState } from '../../hooks/useRoleSimulation';
import { getAllowedTabs, canAccessSection } from '../../constants/permissions';
import { HomeDashboard } from './HomeDashboard';
import { SegurosHub } from '../SegurosHub';
import { UrgenciasWorkspace } from './UrgenciasWorkspace';

// Lazy-loaded secondary modules to ensure efficient code splitting
const PharmacyView = React.lazy(() =>
  import('../../views/PharmacyView').then((m) => ({ default: m.PharmacyView })),
);
const PatientsView = React.lazy(() =>
  import('../../views/PatientsView').then((m) => ({ default: m.PatientsView })),
);
const ReportsView = React.lazy(() =>
  import('../../views/ReportsView').then((m) => ({ default: m.ReportsView })),
);
const UsersAdminView = React.lazy(() =>
  import('../../views/UsersAdminView').then((m) => ({ default: m.UsersAdminView })),
);
const AseguradorasAdminView = React.lazy(() =>
  import('../../views/AseguradorasAdminView').then((m) => ({ default: m.AseguradorasAdminView })),
);
const ServicePricesView = React.lazy(() =>
  import('../../views/ServicePricesView').then((m) => ({ default: m.ServicePricesView })),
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
  triggerNotification: (text: string, type?: Notification['type']) => void;
  onImportAcheSwift?: () => Promise<{ imported: number; updated: number; total: number }>;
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
  triggerNotification,
  onImportAcheSwift,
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
    canManageFormats,
    canManageServicePrices,
    canManageUsers,
    canBroadcast,
    canRequestPharmacy,
  } = permissions;

  if (activeSection === 'urgencias' && allowedSections.includes('urgencias')) {
    return (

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
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden min-w-0">
      {activeSection === 'inicio' && allowedSections.includes('inicio') && (
        <main className={`flex-1 overflow-y-auto pb-24 md:pb-5 ${theme.content}`}>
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
        </main>
      )}

      {activeSection === 'farmacia' && (
        <main className={`flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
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
        </main>
      )}

      {activeSection === 'pacientes' && (
        <main className={`flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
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
        </main>
      )}

      {activeSection === 'reportes' && (
        <main className={`flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <Suspense fallback={<ViewLoader />}>
            <ReportsView
              patients={patients}
              theme={theme}
              medStock={medStock}
              servicePrices={servicePrices}
              onSelectPatient={onSelectPatientFromReports}
            />
          </Suspense>
        </main>
      )}

      {activeSection === 'usuarios' && canManageUsers && (
        <main className={`flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <Suspense fallback={<ViewLoader />}>
            <UsersAdminView
              theme={theme}
              currentUserProfile={uiProfile}
              isAdminAccount={isAdminAccount}
              onNotify={triggerNotification}
            />
          </Suspense>
        </main>
      )}

      {activeSection === 'apariencia' && allowedSections.includes('apariencia') && (
        <main className={`flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <Suspense fallback={<ViewLoader />}>
            <AppCustomizerView theme={theme} onNotify={triggerNotification} />
          </Suspense>
        </main>
      )}

      {activeSection === 'configuracion' && allowedSections.includes('configuracion') && (
        <main className={`flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
          <Suspense fallback={<ViewLoader />}>
            <GeneralSettingsView theme={theme} onNotify={triggerNotification} />
          </Suspense>
        </main>
      )}

      {activeSection === 'comunicacion' && (
        <main className={`flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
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
        </main>
      )}

      {activeSection === 'aseguradoras' && (
        <main className={`flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 ${theme.content} space-y-6`}>
          <SegurosHub
            theme={theme}
            patients={patients}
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
            onGoUrgencias={() => onNavigate('urgencias')}
            onSelectPatient={nav.selectPatient}
            onOpenPatientTab={(tab) => {
              onNavigate('urgencias');
              onTabChange(tab);
            }}
          />
          {canManageFormats && (
            <Suspense fallback={<ViewLoader />}>
              <AseguradorasAdminView theme={theme} onNotify={triggerNotification} />
            </Suspense>
          )}
          {canManageServicePrices && (
            <Suspense fallback={<ViewLoader />}>
              <ServicePricesView theme={theme} onNotify={triggerNotification} />
            </Suspense>
          )}
        </main>
      )}
    </div>
  );
}
