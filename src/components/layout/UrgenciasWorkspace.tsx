import type { Theme, Patient, Med } from '../../types';
import type { ServicePrice } from '../../types/settings';
import type { UserProfile, ClinicalTabId } from '../../types/auth';
import type { PharmacyRequestItem } from '../../types/pharmacy';
import { normalizeClinicalTab } from '../../constants/permissions';
import { hasHistoriaClinicaInicial } from '../../utils/clinicalEvents';
import { PatientBanner } from './PatientBanner';
import { HisModuleNav } from './HisModuleNav';
import { PatientSidebar } from './PatientSidebar';
import { PatientVisitHub } from '../PatientVisitHub';
import { BrandLogo } from '../BrandLogo';
import { SignosVitalesTab } from '../SignosVitalesTab';
import { NotaMedicaTab } from '../NotaMedicaTab';
import { SolicitudesTab } from '../SolicitudesTab';
import { RecetaTab } from '../RecetaTab';
import { Nom004Tab } from '../Nom004Tab';
import { ConsentimientoTab } from '../ConsentimientoTab';
import { FinanzasTab } from '../FinanzasTab';
import { InformeAseguradoraTab } from '../InformeAseguradoraTab';
import { UrgenciasCensusPanel } from './UrgenciasCensusPanel';

export interface UrgenciasWorkspaceProps {
  theme: Theme;
  isDark: boolean;
  activePatient?: Patient;
  filteredPatients: Patient[];
  patients: Patient[];
  selectedPatientId: string | null;
  searchQuery: string;
  statusFilter: string;
  isSidebarOpen: boolean;
  loadingPatients: boolean;
  activeTab: string;
  allowedTabs: ClinicalTabId[];
  tabReadOnly: boolean;
  canCreatePatient: boolean;
  canChangeStatus: boolean;
  canDeletePatient: boolean;
  canEditPatientDemographics: boolean;
  canRequestPharmacy: boolean;
  uiProfile: UserProfile | null;
  senderName: string;
  medStock: Med[];
  medStockLoading: boolean;
  servicePrices: ServicePrice[];
  setIsSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSearchQuery: (query: string) => void;
  setStatusFilter: (filter: string) => void;

  onSelectPatient: (id: string) => void;
  onTabChange: (tab: string) => void;
  onEditDemographics: () => void;
  onStatusChange: (estado: any) => Promise<void>;
  onDeletePatient: () => void;
  onSavePatient: (updatedPatient: Partial<Patient> & { id: string }) => Promise<void>;
  onPharmacyRequest?: (patientId: string, patientNombre: string, items: PharmacyRequestItem[]) => Promise<void>;
  onNewPatient: () => void;
}

export function UrgenciasWorkspace({
  theme,
  isDark,
  activePatient,
  filteredPatients,
  patients,
  selectedPatientId,
  searchQuery,
  statusFilter,
  isSidebarOpen,
  loadingPatients,
  activeTab,
  allowedTabs,
  tabReadOnly,
  canCreatePatient,
  canChangeStatus,
  canDeletePatient,
  canEditPatientDemographics,
  canRequestPharmacy,
  uiProfile,
  senderName,
  medStock,
  medStockLoading,
  servicePrices,
  setIsSidebarOpen,
  setSearchQuery,
  setStatusFilter,
  onSelectPatient,
  onTabChange,
  onEditDemographics,
  onStatusChange,
  onDeletePatient,
  onSavePatient,
  onPharmacyRequest,
  onNewPatient,
}: UrgenciasWorkspaceProps) {
  const hcFocus = activeTab === 'nota';

  return (
    <>
      {isSidebarOpen && !hcFocus && (
        <button
          type="button"
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          aria-label="Cerrar lista"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      {!hcFocus && (
      <PatientSidebar
        theme={theme}
        patients={filteredPatients}
        selectedId={selectedPatientId}
        searchQuery={searchQuery}
        statusFilter={statusFilter}
        isOpen={isSidebarOpen}
        loading={loadingPatients}
        isDark={isDark}
        onSearchChange={setSearchQuery}
        onStatusFilter={setStatusFilter}
        onSelect={(id) => {
          onSelectPatient(id);
          setIsSidebarOpen(false);
        }}
        onClose={() => setIsSidebarOpen(false)}
      />
      )}

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {activePatient ? (
          <div className="flex flex-col flex-1 overflow-hidden min-h-0">
            <PatientBanner
              patient={activePatient}
              isDark={isDark}
              canChangeStatus={canChangeStatus}
              canDelete={canDeletePatient}
              canEditDemographics={canEditPatientDemographics}
              profile={uiProfile}
              onEditDemographics={onEditDemographics}
              onStatusChange={onStatusChange}
              onDelete={onDeletePatient}
              onOpenHistoriaClinica={() => onTabChange('nota')}
              compact={hcFocus}
            />
            {!hcFocus && (
              <details className={`border-b px-3 py-2 ${theme.panel}`}>
                <summary className="cursor-pointer text-xs font-bold uppercase tracking-wide min-h-[36px] flex items-center">
                  Camas y consulta en curso
                </summary>
                <div className="pt-2 pb-1">
                  <UrgenciasCensusPanel
                    theme={theme}
                    patients={patients}
                    onSelectPatient={onSelectPatient}
                  />
                </div>
              </details>
            )}
            {allowedTabs.length > 0 ? (
              <div className={`flex flex-1 overflow-hidden min-h-0 ${hcFocus ? 'flex-col' : 'flex-col lg:flex-row'}`}>
                <HisModuleNav
                  activeTab={activeTab}
                  allowedTabs={allowedTabs}
                  onTabChange={onTabChange}
                  missingHistoriaClinica={!hasHistoriaClinicaInicial(activePatient)}
                  strip={hcFocus}
                />
                <main
                  id={`panel-${activeTab}`}
                  role="tabpanel"
                  className={
                    hcFocus
                      ? 'flex-1 min-h-0 overflow-hidden p-0 flex flex-col'
                      : `flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5 pb-24 md:pb-6 ${theme.content}`
                  }
                >
                  {!hcFocus && (
                  <PatientVisitHub
                    patient={activePatient}
                    theme={theme}
                    readOnly={tabReadOnly}
                    canWrite={!tabReadOnly || canChangeStatus}
                    actorName={senderName}
                    profile={uiProfile}
                    onOpenTab={(tab) => onTabChange(normalizeClinicalTab(tab) ?? tab)}
                    onSave={onSavePatient}
                  />
                  )}
                  {activeTab === 'signos' && (
                    <SignosVitalesTab
                      patient={activePatient}
                      onSave={onSavePatient}
                      theme={theme}
                      readOnly={tabReadOnly}
                      profile={uiProfile}
                    />
                  )}
                  {activeTab === 'nota' && (
                    <div className="flex-1 min-h-0 flex flex-col">
                    <NotaMedicaTab
                      patient={activePatient}
                      onSave={onSavePatient}
                      theme={theme}
                      readOnly={tabReadOnly}
                      profile={uiProfile}
                    />
                    </div>
                  )}
                  {activeTab === 'solicitudes' && (
                    <SolicitudesTab
                      patient={activePatient}
                      onSave={onSavePatient}
                      theme={theme}
                      readOnly={tabReadOnly}
                      profile={uiProfile}
                    />
                  )}
                  {activeTab === 'receta' && (
                    <RecetaTab
                      patient={activePatient}
                      onSave={onSavePatient}
                      onPharmacyRequest={
                        canRequestPharmacy && onPharmacyRequest
                          ? (items) =>
                              onPharmacyRequest(activePatient.id, activePatient.nombre, items)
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
                  {activeTab === 'consentimiento' && (
                    <ConsentimientoTab
                      patient={activePatient}
                      theme={theme}
                      readOnly={tabReadOnly}
                      profile={uiProfile}
                      onSave={onSavePatient}
                    />
                  )}
                  {activeTab === 'finanzas' && (
                    <FinanzasTab
                      patient={activePatient}
                      onSave={onSavePatient}
                      theme={theme}
                      readOnly={tabReadOnly}
                      servicePrices={servicePrices}
                    />
                  )}
                  {(activeTab === 'informe' || activeTab === 'aseguradoras') && (
                    <InformeAseguradoraTab
                      patient={activePatient}
                      theme={theme}
                      readOnly={tabReadOnly}
                      profile={uiProfile}
                      onOpenClinical={(tab) => onTabChange(tab)}
                    />
                  )}
                </main>
              </div>
            ) : (
              <main className={`flex-1 overflow-y-auto p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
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
          <main className={`flex-1 overflow-y-auto p-3 sm:p-5 pb-24 md:pb-6 ${theme.content}`}>
            <div className="max-w-5xl mx-auto space-y-4">
              <div className={`flex flex-wrap items-center justify-between gap-3 ${theme.panel} rounded-2xl border px-4 py-3`}>
                <div className="flex items-center gap-3 min-w-0">
                  <BrandLogo className="h-10 shrink-0" alt="" />
                  <div>
                    <h2 className={`text-base font-black ${theme.text}`}>Urgencias</h2>
                    <p className={`text-xs ${theme.muted}`}>
                      Cola de atención. El tablero de camas y pendientes está en Inicio.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canCreatePatient && (
                    <button onClick={onNewPatient} className="his-btn-primary">
                      + Nuevo ingreso
                    </button>
                  )}
                  <button
                    onClick={() => setIsSidebarOpen(true)}
                    className="his-btn-secondary lg:hidden"
                  >
                    Ver cola
                  </button>
                </div>
              </div>
              <UrgenciasCensusPanel
                theme={theme}
                patients={patients}
                onSelectPatient={onSelectPatient}
                showBeds={false}
                showConsult
              />
            </div>
          </main>
        )}
      </div>
    </>
  );
}
