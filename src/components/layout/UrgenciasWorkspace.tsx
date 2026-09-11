import { useEffect } from 'react';
import type { Theme, Patient, Med } from '../../types';
import type { ServicePrice } from '../../types/settings';
import type { UserProfile, ClinicalTabId } from '../../types/auth';
import type { PharmacyRequestItem } from '../../types/pharmacy';
import { normalizeClinicalTab } from '../../constants/permissions';
import { MODULOS_HIS } from '../../constants/catalogs';
import { hasHistoriaClinicaInicial } from '../../utils/clinicalEvents';
import { clinicalTabAlertsForPatient } from '../../constants/attention';
import { PatientBanner } from './PatientBanner';
import { HisModuleNav } from './HisModuleNav';
import { PatientSidebar } from './PatientSidebar';
import { PatientQuickToolsRail } from './PatientQuickToolsRail';
import { PatientVisitHub } from '../PatientVisitHub';
import { BrandLogo } from '../BrandLogo';
import { SignosVitalesTab } from '../SignosVitalesTab';
import { HistoriaClinicaSuite } from '../clinical/HistoriaClinicaSuite';
import { ClinicalErrorBoundary } from './ClinicalErrorBoundary';
import { SolicitudesTab } from '../SolicitudesTab';
import { RecetaTab } from '../RecetaTab';
import { Nom004Tab } from '../Nom004Tab';
import { UrgenciasCensusPanel } from './UrgenciasCensusPanel';
import { ChevronRight } from '../../constants/icons';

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
  onViewClinicalTab?: (tab: ClinicalTabId) => void;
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
  servicePrices: _servicePrices,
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
  onViewClinicalTab,
}: UrgenciasWorkspaceProps) {
  const hcFocus = activeTab === 'nota';

  // Atajos 1–5 del expediente clínico (MODULOS_HIS), respetando allowedTabs
  useEffect(() => {
    if (!activePatient || allowedTabs.length === 0) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const digit =
        e.code.startsWith('Digit') && e.code.length === 6
          ? e.code.slice(-1)
          : e.key;
      if (!digit || !'12345'.includes(digit)) return;

      const mod = MODULOS_HIS.find((m) => m.shortcut === digit);
      if (!mod || !allowedTabs.includes(mod.id as ClinicalTabId)) return;

      e.preventDefault();
      const tabId = mod.id as ClinicalTabId;
      onViewClinicalTab?.(tabId);
      onTabChange(tabId);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePatient, allowedTabs, onTabChange, onViewClinicalTab]);

  return (
    <div className="relative flex flex-1 min-h-0 min-w-0 overflow-hidden flex-row">
      {/* Backdrop: solo cuando la cola es overlay (< lg) */}
      {isSidebarOpen && !hcFocus && (
        <button
          type="button"
          className="absolute inset-0 bg-black/40 z-30 lg:hidden"
          aria-label="Cerrar lista"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Cola overlay en phone/tablet — no participa del flex */}
      {!hcFocus && (
        <div className="lg:hidden contents">
          <PatientSidebar
            theme={theme}
            patients={filteredPatients}
            selectedId={selectedPatientId}
            searchQuery={searchQuery}
            statusFilter={statusFilter}
            isOpen={isSidebarOpen}
            loading={loadingPatients}
            isDark={isDark}
            overlay
            onSearchChange={setSearchQuery}
            onStatusFilter={setStatusFilter}
            onSelect={(id) => {
              onSelectPatient(id);
              setIsSidebarOpen(false);
            }}
            onClose={() => setIsSidebarOpen(false)}
          />
        </div>
      )}

      {/* Cola panel lateral en desktop: flex-row, min-h-0 — nunca aplastar tabs */}
      {!hcFocus && (
        <div className="hidden lg:flex h-full min-h-0 shrink-0">
          <PatientSidebar
            theme={theme}
            patients={filteredPatients}
            selectedId={selectedPatientId}
            searchQuery={searchQuery}
            statusFilter={statusFilter}
            isOpen={isSidebarOpen}
            loading={loadingPatients}
            isDark={isDark}
            overlay={false}
            onSearchChange={setSearchQuery}
            onStatusFilter={setStatusFilter}
            onSelect={(id) => {
              onSelectPatient(id);
            }}
            onClose={() => setIsSidebarOpen(false)}
          />
        </div>
      )}

      {!isSidebarOpen && !hcFocus && (
        <button
          type="button"
          onClick={() => setIsSidebarOpen(true)}
          className="absolute left-0 top-20 z-20 bg-mdc-navy hover:bg-blue-800 text-white py-2.5 px-2.5 rounded-r-xl shadow-xl border border-l-0 border-cyan-400/50 flex items-center gap-1 text-xs font-bold transition-all min-h-[44px] touch-manipulation"
          title="Abrir lista de pacientes"
          aria-label="Abrir lista de pacientes"
        >
          <ChevronRight className="w-4 h-4 text-cyan-300" />
          <span className="hidden sm:inline">Cola</span>
        </button>
      )}

      <div className="flex-1 flex flex-col overflow-hidden min-w-0 min-h-0">
        {activePatient ? (
          <div className="flex flex-col flex-1 overflow-hidden min-h-0 min-w-0">
            {(() => {
              const currentIndex = filteredPatients.findIndex((p) => p.id === activePatient.id);
              const hasPrev = currentIndex > 0;
              const hasNext = currentIndex >= 0 && currentIndex < filteredPatients.length - 1;
              const handlePrev = () => {
                if (hasPrev) onSelectPatient(filteredPatients[currentIndex - 1].id);
              };
              const handleNext = () => {
                if (hasNext) onSelectPatient(filteredPatients[currentIndex + 1].id);
              };

              return (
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
                  onClosePatient={() => onSelectPatient('')}
                  onPrevPatient={handlePrev}
                  onNextPatient={handleNext}
                  hasPrevPatient={hasPrev}
                  hasNextPatient={hasNext}
                  onOpenHistoriaClinica={() => {
                    onTabChange('nota');
                  }}
                  onNavigateClinicalTab={(tab) => {
                    onTabChange(tab);
                  }}
                  onSelectClinicalFormat={(formatId) => {
                    onTabChange('nota');
                    try {
                      localStorage.setItem(`mediswift_active_format_${activePatient.id}`, formatId);
                    } catch {}
                  }}
                  onToggleQueue={() => setIsSidebarOpen((v) => !v)}
                  compact={hcFocus}
                />
              );
            })()}

            {/* Tabs clínicos: pills horizontales bajo contexto del paciente */}
            {allowedTabs.length > 0 && (
              <HisModuleNav
                activeTab={activeTab}
                allowedTabs={allowedTabs}
                onTabChange={(tab) => {
                  const normalized = normalizeClinicalTab(tab) ?? (tab as ClinicalTabId);
                  onViewClinicalTab?.(normalized);
                  onTabChange(tab);
                }}
                missingHistoriaClinica={!hasHistoriaClinicaInicial(activePatient)}
                pills
                tabAlerts={clinicalTabAlertsForPatient(activePatient, allowedTabs)}
              />
            )}

            {!hcFocus && (
              <details className={`border-b px-3 py-1.5 ${theme.panel}`}>
                <summary className="cursor-pointer text-[10px] font-bold uppercase tracking-wide min-h-[32px] flex items-center text-slate-500">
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
              <div className="flex flex-1 overflow-hidden min-h-0 min-w-0 flex-row">
                <div className="flex flex-1 overflow-hidden min-h-0 min-w-0 flex-col">
                  <main
                    id={`panel-${activeTab}`}
                    role="tabpanel"
                    className={`flex-1 min-h-0 min-w-0 ${
                      hcFocus
                        ? 'overflow-hidden p-0 pb-16 md:pb-0'
                        : 'overflow-y-auto overflow-x-hidden p-2 sm:p-3 lg:p-4 pb-20 md:pb-6'
                    } ${theme.content}`}
                  >
                  {!hcFocus && (
                    <details className={`mb-3 rounded-xl border overflow-hidden ${theme.panel}`}>
                      <summary className="cursor-pointer text-xs font-bold uppercase tracking-wide px-3 py-2 flex items-center justify-between select-none hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <span>Resumen de la visita y eventos del paciente</span>
                        <span className={`text-[11px] font-normal lowercase ${theme.muted}`}>clic para ver historial / acciones rápidas</span>
                      </summary>
                      <div className="p-3 border-t">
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
                      </div>
                    </details>
                  )}
                  {activeTab === 'signos' && (
                    <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Signos vitales">
                      <SignosVitalesTab
                        patient={activePatient}
                        onSave={onSavePatient}
                        theme={theme}
                        readOnly={tabReadOnly}
                        profile={uiProfile}
                      />
                    </ClinicalErrorBoundary>
                  )}
                  {activeTab === 'nota' && (
                    <div className="w-full h-full min-h-0 flex flex-col overflow-hidden">
                      <ClinicalErrorBoundary fallbackTitle="No se pudo cargar la Historia Clínica">
                        <HistoriaClinicaSuite
                          patient={activePatient}
                          onSave={onSavePatient}
                          theme={theme}
                          readOnly={tabReadOnly}
                          profile={uiProfile}
                        />
                      </ClinicalErrorBoundary>
                    </div>
                  )}
                  {activeTab === 'solicitudes' && (
                    <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Solicitudes">
                      <SolicitudesTab
                        patient={activePatient}
                        onSave={onSavePatient}
                        theme={theme}
                        readOnly={tabReadOnly}
                        profile={uiProfile}
                      />
                    </ClinicalErrorBoundary>
                  )}
                  {activeTab === 'receta' && (
                    <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Receta">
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
                    </ClinicalErrorBoundary>
                  )}
                  {activeTab === 'nom004' && (
                    <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Resumen Clínico">
                      <Nom004Tab patient={activePatient} theme={theme} profile={uiProfile} />
                    </ClinicalErrorBoundary>
                  )}
                  {!['signos','nota','solicitudes','receta','nom004','consentimiento'].includes(activeTab) && (
                    <div className={`rounded-xl border p-4 ${theme.panel}`}>
                      <p className={`text-sm font-bold ${theme.text}`}>Panel clínico</p>
                      <p className={`text-xs mt-1 ${theme.muted}`}>
                        No hay vista para la pestaña «{activeTab}». Elija Signos, Historia, Solicitudes, Receta o Resumen.
                      </p>
                    </div>
                  )}

                  {activeTab === 'consentimiento' && (
                    <SolicitudesTab
                      patient={activePatient}
                      onSave={onSavePatient}
                      theme={theme}
                      readOnly={tabReadOnly}
                      profile={uiProfile}
                      initialSubTab="consentimiento"
                    />
                  )}
                </main>
              </div>
              <PatientQuickToolsRail
                patient={activePatient}
                isDark={isDark}
                profile={uiProfile}
                canEditDemographics={canEditPatientDemographics}
                canDelete={canDeletePatient}
                onEditDemographics={onEditDemographics}
                onDelete={onDeletePatient}
                onClosePatient={() => onSelectPatient('')}
                onOpenHistoriaClinica={() => onTabChange('nota')}
                onSelectClinicalFormat={(formatId) => {
                  onTabChange('nota');
                  try {
                    localStorage.setItem(`mediswift_active_format_${activePatient.id}`, formatId);
                  } catch {}
                }}
                responsive
              />
            </div>
            ) : (
              <main className={`flex-1 overflow-y-auto p-4 lg:p-5 pb-24 md:pb-5 min-h-0 ${theme.content}`}>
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
          <main className={`flex-1 overflow-y-auto p-3 sm:p-5 pb-24 md:pb-6 min-h-0 ${theme.content}`}>
            <div className="max-w-5xl mx-auto space-y-4">
              <div className={`flex flex-wrap items-center justify-between gap-3 ${theme.panel} rounded-2xl border px-4 py-3`}>
                <div className="flex items-center gap-3 min-w-0">
                  <BrandLogo className="h-10 shrink-0" alt="" />
                  <div>
                    <h2 className={`text-base font-black ${theme.text}`}>Admisión</h2>
                    <p className={`text-xs ${theme.muted}`}>
                      Cola de atención y recepción de pacientes. El tablero de camas y pendientes está en Inicio.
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
                    className="his-btn-secondary"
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
    </div>
  );
}
