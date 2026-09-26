import { lazy, Suspense, useEffect, useState } from 'react';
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
import { BrandLogo } from '../BrandLogo';
import { SignosVitalesTab } from '../SignosVitalesTab';
import { PatientVisitHub } from '../PatientVisitHub';
const HistoriaClinicaSuite = lazy(() =>
  import('../clinical/HistoriaClinicaSuite').then((m) => ({ default: m.HistoriaClinicaSuite })),
);
import { ClinicalErrorBoundary } from './ClinicalErrorBoundary';
import { ResultadosTab } from '../clinical/ResultadosTab';
import { Nom004Tab } from '../Nom004Tab';
=======
import { ConsentimientoTab } from '../ConsentimientoTab';
import { FinanzasTab } from '../FinanzasTab';
import { InformeAseguradoraTab } from '../InformeAseguradoraTab';
>>>>>>> origin/nom-004-freeze-consent-rules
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
  onCancelPharmacyRequest?: (req: import('../../types/pharmacy').PharmacyRequest) => Promise<void>;
  pharmacyRequests?: import('../../types/pharmacy').PharmacyRequest[];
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
  canRequestPharmacy: _canRequestPharmacy,
  uiProfile,
  senderName: _senderName,
  medStock: _medStock,
  medStockLoading: _medStockLoading,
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
  onPharmacyRequest: _onPharmacyRequest,
  onCancelPharmacyRequest: _onCancelPharmacyRequest,
  pharmacyRequests: _pharmacyRequests = [],
  onNewPatient,
  onViewClinicalTab,
}: UrgenciasWorkspaceProps) {
  const hcFocus = activeTab === 'nota';

  const [showSaveToast, setShowSaveToast] = useState(false);

  const handleSavePatient = async (updatedPatient: Partial<Patient> & { id: string }) => {
    try {
      await onSavePatient(updatedPatient);
      setShowSaveToast(true);
      setTimeout(() => setShowSaveToast(false), 3000);
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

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
    <div className="flex-1 flex flex-row overflow-hidden min-h-0 min-w-0">
      {isSidebarOpen && !hcFocus && (
        <button
          type="button"
          className="fixed inset-0 bg-black/40 z-[40] md:hidden"
          aria-label="Cerrar lista"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Cola overlay en phone/tablet — no participa del flex */}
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

      {!isSidebarOpen && !hcFocus && (
        <button
          type="button"
          onClick={() => setIsSidebarOpen(true)}
          className="fixed left-0 top-28 z-30 bg-mdc-navy hover:bg-blue-800 text-white py-2 px-2.5 rounded-r-xl shadow-xl border border-l-0 border-cyan-400/50 flex items-center gap-1 text-xs font-bold transition-all min-h-[44px]"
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
                    const id = formatId === 'receta' ? 'nota_receta' : formatId === 'urgencias' ? 'nota_ingreso' : formatId;
                    if (id === 'nota_receta' || formatId === 'receta') {
                      onTabChange('receta');
                      return;
                    }
                    onTabChange('nota');
                    try {
                      localStorage.setItem(`mediswift_active_format_${activePatient.id}`, id);
                    } catch {}
                  }}
                  compact={true}
                  onSavePatient={handleSavePatient}
                />
              );
            })()}
            {allowedTabs.length > 0 ? (
              <div className="flex flex-1 overflow-hidden min-h-0 flex-row">
                {/* Contenido clínico central */}
                <div className="flex flex-1 overflow-hidden min-h-0 flex-col">
                  {/* Pills clínicas bajo el banner del paciente (con atajos 1-5 en desktop y swipe en móvil) */}
                  <div className="w-full shrink-0">
                    <HisModuleNav
                      activeTab={activeTab}
                      allowedTabs={allowedTabs}
                      onTabChange={(tab) => {
                        const normalized = normalizeClinicalTab(tab) ?? (tab as ClinicalTabId);
                        onViewClinicalTab?.(normalized);
                        onTabChange(tab);
                      }}
                      missingHistoriaClinica={!hasHistoriaClinicaInicial(activePatient)}
                      strip
                      tabAlerts={clinicalTabAlertsForPatient(activePatient, allowedTabs)}
                    />
                  </div>
                  <main
                    id={`panel-${activeTab}`}
                    role="tabpanel"
                    aria-labelledby={`tab-${activeTab}`}
                    className={`flex-1 min-h-0 min-w-0 ${
                      hcFocus
                        ? 'overflow-hidden p-0 pb-16 md:pb-0'
                        : 'overflow-y-auto overscroll-contain p-2 sm:p-3 lg:p-4 pb-20 md:pb-6'
                    } ${theme.content}`}
                  >

                  {activeTab === 'hub' && (
                    <div className="w-full max-w-5xl mx-auto">
                      <PatientVisitHub patient={activePatient} theme={theme} readOnly={tabReadOnly} canWrite={!tabReadOnly} onOpenTab={(tab) => {
                        onViewClinicalTab?.(tab as ClinicalTabId);
                        onTabChange(tab);
                      }} onSave={handleSavePatient} actorName={uiProfile?.nombre} profile={uiProfile} />
                    </div>
                  )}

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
                    <div className="w-full h-full min-h-0 flex flex-col overflow-hidden">
                      <ClinicalErrorBoundary fallbackTitle="No se pudo cargar la Historia Clínica">
                        <Suspense fallback={<div className="p-6 text-sm opacity-70">Cargando historia clínica…</div>}>
                        <HistoriaClinicaSuite
                          patient={activePatient}
                          onSave={handleSavePatient}
                          theme={theme}
                          readOnly={tabReadOnly}
                          profile={uiProfile}
                        />
                        </Suspense>
                      </ClinicalErrorBoundary>
                    </div>
                  )}
                  {activeTab === 'resultados' && (
                    <ResultadosTab
                      patient={activePatient}
                      theme={theme}
                    />
                  )}
                  {activeTab === 'nom004' && (
                    <ClinicalErrorBoundary fallbackTitle="No se pudo abrir Resumen Clínico">
                      <Nom004Tab patient={activePatient} theme={theme} profile={uiProfile} />
                    </ClinicalErrorBoundary>
                  )}
<<<<<<< HEAD
{/* Duplicate consentimiento removed */}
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
                  const id = formatId === 'receta' ? 'nota_receta' : formatId === 'urgencias' ? 'nota_ingreso' : formatId;
                  if (id === 'nota_receta' || formatId === 'receta') {
                    onTabChange('receta');
                    return;
                  }
                  onTabChange('nota');
                  try {
                    localStorage.setItem(`mediswift_active_format_${activePatient.id}`, id);
                  } catch {}
                }}
                showCalculators={activeTab !== 'nota'}
              />
            </div>
            ) : (
              <main className={`flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 lg:p-5 pb-24 md:pb-5 ${theme.content}`}>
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
          <main className={`flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5 pb-24 md:pb-6 ${theme.content}`}>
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
<<<<<<< HEAD

      {showSaveToast && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 font-bold">
            <svg className="w-5 h-5 text-emerald-100" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            Guardado clínicamente confirmado
          </div>
        </div>
      )}
=======
>>>>>>> origin/ux/ui-redesign-responsive
    </div>
  );
}




