import { generatePatientId } from '../../utils/patientFolio';
import { lazy, Suspense, useEffect, useState, useCallback } from 'react';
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

import { SignosVitalesTab } from '../SignosVitalesTab';
import { PatientVisitHub } from '../PatientVisitHub';
const HistoriaClinicaSuite = lazy(() =>
  import('../clinical/HistoriaClinicaSuite').then((m) => ({ default: m.HistoriaClinicaSuite })),
);
import { ClinicalErrorBoundary } from './ClinicalErrorBoundary';
const ResultadosTab = lazy(() =>
  import('../clinical/ResultadosTab').then((m) => ({ default: m.ResultadosTab })),
);
const OrdenesYRecetasTab = lazy(() =>
  import('../clinical/OrdenesYRecetasTab').then((m) => ({ default: m.OrdenesYRecetasTab })),
);
const SegurosHub = lazy(() =>
  import('../SegurosHub').then((m) => ({ default: m.SegurosHub })),
);
const Nom004Tab = lazy(() =>
  import('../Nom004Tab').then((m) => ({ default: m.Nom004Tab })),
);
import { TriageDashboard } from './TriageDashboard';
import { useDeviceProfile } from '../../hooks/useDeviceProfile';
import { Activity, Check } from '../../constants/icons';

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
  onStatusChange: (estado: Patient['estado']) => Promise<void>;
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
  canChangeStatus,
  canDeletePatient,
  canEditPatientDemographics,
  uiProfile,
  medStock = [],
  medStockLoading = false,
  servicePrices = [],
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
  onViewClinicalTab,
}: UrgenciasWorkspaceProps) {
  const hcFocus = activeTab === 'nota';
  const device = useDeviceProfile();
  const isDesktopTools = device.viewportWidth >= 1024;
  const [isToolsDrawerOpen, setIsToolsDrawerOpen] = useState(false);

  const [isRailCollapsed, setIsRailCollapsed] = useState(() => {
    try {
      const pinned = localStorage.getItem('mediswift_tools_rail_pinned_v2') === 'true';
      return !pinned;
    } catch {
      return true;
    }
  });

  const notifyToolsRailPinned = useCallback((pinned: boolean) => {
    if (pinned) {
      window.dispatchEvent(new CustomEvent('mediswift:tools-rail-pinned'));
    }
  }, []);

  const handleToggleToolsPin = useCallback(() => {
    setIsRailCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mediswift_tools_rail_pinned_v2', String(!next));
      } catch {
        // Ignorar errores de localStorage
      }
      setIsToolsDrawerOpen(next);
      if (!next) notifyToolsRailPinned(true);
      return next;
    });
  }, [notifyToolsRailPinned]);

  const handleToggleToolsButton = useCallback(() => {
    if (isDesktopTools && !isRailCollapsed) {
      setIsRailCollapsed(true);
      try {
        localStorage.setItem('mediswift_tools_rail_pinned_v2', 'false');
      } catch {
        // Ignorar errores de localStorage
      }
      setIsToolsDrawerOpen(false);
      return;
    }
    setIsToolsDrawerOpen((prev) => {
      const next = !prev;
      if (next) notifyToolsRailPinned(true);
      return next;
    });
  }, [isDesktopTools, isRailCollapsed, notifyToolsRailPinned]);

  const handleCloseTools = useCallback(() => {
    setIsToolsDrawerOpen(false);
    setIsRailCollapsed(true);
    try {
      localStorage.setItem('mediswift_tools_rail_pinned_v2', 'false');
    } catch {
      // Ignorar errores de localStorage
    }
  }, []);

  // Coordinación de rieles en desktop: si se ancla el riel de HC en pantallas < 1440px, colapsar herramientas derechas
  useEffect(() => {
    const onHcRailPinned = () => {
      if (typeof window !== 'undefined' && window.innerWidth < 1440) {
        setIsRailCollapsed(true);
        setIsToolsDrawerOpen(false);
      }
    };
    window.addEventListener('mediswift:hc-rail-pinned', onHcRailPinned);
    return () => window.removeEventListener('mediswift:hc-rail-pinned', onHcRailPinned);
  }, []);

  const handleToggleQueuePin = useCallback(() => {
    setIsSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mediswift_queue_pinned_v2', String(next));
      } catch {
        // Ignorar errores de localStorage
      }
      return next;
    });
  }, [setIsSidebarOpen]);

  useEffect(() => {
    if (!(activeTab === 'nota' || ((device.isMobile || device.isTablet) && selectedPatientId))) {
      return;
    }
    const timer = window.setTimeout(() => {
      setIsSidebarOpen(false);
      setIsRailCollapsed(true);
      setIsToolsDrawerOpen(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeTab, selectedPatientId, device.isMobile, device.isTablet, setIsSidebarOpen]);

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

  // Sincronizar edición de folio hecha directamente desde la ventana de impresión (openAsDocWin)
  useEffect(() => {
    const onPrintFolioMessage = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      const msg = ev.data;
      if (!msg || msg.type !== 'SWIFTS_PRINT_FOLIO_UPDATED') return;
      const targetId = String(msg.patientId || activePatient?.id || '').trim();
      if (!targetId) return;
      const rawFolio = String(msg.folio || '').trim().toUpperCase();
      let folioPrefijo = '';
      let folioNumero = '';
      if (rawFolio) {
        const m = rawFolio.match(/^([A-Z-]+?)(\d+)$/);
        if (m) {
          folioPrefijo = m[1];
          folioNumero = m[2];
        } else {
          folioPrefijo = rawFolio;
        }
      }
      void onSavePatient({
        id: targetId,
        folioPrefijo,
        folioNumero,
      });
    };
    window.addEventListener('message', onPrintFolioMessage);
    return () => window.removeEventListener('message', onPrintFolioMessage);
  }, [activePatient?.id, onSavePatient]);

  const handlePharmacyRequest = _onPharmacyRequest
    ? async (items: PharmacyRequestItem[]) => {
        if (!activePatient) return;
        await _onPharmacyRequest(activePatient.id, activePatient.nombre, items);
      }
    : undefined;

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
    <div className="flex-1 flex flex-row overflow-hidden min-h-0 min-w-0 relative bg-[var(--ms-bg-canvas)]">
      {isSidebarOpen && (
        <button
          type="button"
          className={`fixed inset-0 bg-black/40 z-[40] ${hcFocus ? '' : 'md:hidden'}`}
          aria-label="Cerrar cola de pacientes"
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
        loading={loadingPatients}
        isDark={isDark}
        hideDesktopStrip={hcFocus}
        onSearchChange={setSearchQuery}
        onStatusFilter={setStatusFilter}
        onSelect={(id) => {
          onSelectPatient(id);
        }}
        onClose={() => setIsSidebarOpen(false)}
        onTogglePin={handleToggleQueuePin}
      />

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {activePatient ? (
          <div className="flex flex-col flex-1 overflow-hidden min-h-0">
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
                  onToggleQueue={() => setIsSidebarOpen(!isSidebarOpen)}
                  queueOpen={isSidebarOpen}
                  onToggleTools={allowedTabs.length > 0 ? handleToggleToolsButton : undefined}
                  toolsOpen={isDesktopTools ? (!isRailCollapsed || isToolsDrawerOpen) : isToolsDrawerOpen}
                  patient={activePatient}
                  isDark={isDark}
                  canChangeStatus={canChangeStatus}
                  canDelete={canDeletePatient}
                  canEditDemographics={canEditPatientDemographics}
                  profile={uiProfile}
                  onEditDemographics={onEditDemographics}
                  onStatusChange={onStatusChange}
                  onOpenAltaNote={() => {
                    try {
                      localStorage.setItem(`mediswift_active_format_${activePatient.id}`, 'nota_egreso');
                    } catch {
                      // Ignorar errores de localStorage
                    }
                    window.dispatchEvent(
                      new CustomEvent('mediswift:open-format', {
                        detail: { patientId: activePatient.id, formatId: 'nota_egreso' },
                      }),
                    );
                    onTabChange('nota');
                  }}
                  onFinalizeConsult={() => {
                    void handleSavePatient({
                      id: activePatient.id,
                      estado: 'Alta',
                      esAmbulatorio: true,
                      hospitalizado: false,
                    });
                  }}
                  onHospitalize={() => {
                    void handleSavePatient({
                      id: activePatient.id,
                      estado: 'Hospitalizado',
                      hospitalizado: true,
                      esAmbulatorio: false,
                    });
                    try {
                      localStorage.setItem(`mediswift_active_format_${activePatient.id}`, 'nota_ingreso');
                    } catch {
                      // Ignorar errores de localStorage
                    }
                    window.dispatchEvent(
                      new CustomEvent('mediswift:open-format', {
                        detail: { patientId: activePatient.id, formatId: 'nota_ingreso' },
                      }),
                    );
                    onTabChange('nota');
                  }}
                  onDelete={onDeletePatient}
                  onClosePatient={() => onSelectPatient('')}
                  onPrevPatient={handlePrev}
                  onNextPatient={handleNext}
                  hasPrevPatient={hasPrev}
                  hasNextPatient={hasNext}
                  compact={true}
                  onSavePatient={handleSavePatient}
                />
              );
            })()}
            {allowedTabs.length > 0 ? (
              <div className="flex flex-1 overflow-hidden min-h-0 flex-row">
                {/* Contenido clínico central */}
                <div className="flex flex-1 overflow-hidden min-h-0 flex-col">
                  {/* Franja 2: selector segmentado limpio de módulos clínicos */}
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
                  <div
                    id={`panel-${activeTab}`}
                    role="tabpanel"
                    aria-labelledby={`tab-${activeTab}`}
                    className={`flex-1 min-h-0 min-w-0 bg-[var(--ms-bg-canvas)] ${
                      hcFocus
                        ? 'overflow-hidden p-0'
                        : 'overflow-y-auto overscroll-contain p-2 sm:p-3 lg:p-4 pb-20 md:pb-6'
                    }`}
                  >
                    {activeTab === 'hub' && (
                      <div className="w-full max-w-5xl mx-auto">
                        <PatientVisitHub
                          patient={activePatient}
                          theme={theme}
                          readOnly={tabReadOnly}
                          canWrite={!tabReadOnly}
                          onOpenTab={(tab) => {
                            onViewClinicalTab?.(tab as ClinicalTabId);
                            onTabChange(tab);
                          }}
                          onSave={handleSavePatient}
                          actorName={uiProfile?.nombre}
                          profile={uiProfile}
                        />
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
                          <Suspense fallback={<div className="p-6 text-sm text-[var(--ms-muted)]">Cargando historia clínica…</div>}>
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

                    {(activeTab === 'resultados' || activeTab === 'laboratorio' || activeTab === 'imagenologia') && (
                      <Suspense fallback={<div className="p-6 text-sm text-[var(--ms-muted)]">Cargando resultados…</div>}>
                        <ResultadosTab
                          patient={activePatient}
                          theme={theme}
                          readOnly={tabReadOnly}
                          profile={uiProfile}
                        />
                      </Suspense>
                    )}

                    {(activeTab === 'solicitudes' || activeTab === 'receta') && (
                      <div className="w-full h-full min-h-0 flex flex-col overflow-hidden">
                        <ClinicalErrorBoundary fallbackTitle="No se pudieron cargar las Órdenes y Recetas">
                          <Suspense fallback={<div className="p-6 text-sm text-[var(--ms-muted)]">Cargando órdenes y recetas…</div>}>
                            <OrdenesYRecetasTab
                              patient={activePatient}
                              onSave={handleSavePatient}
                              onPharmacyRequest={handlePharmacyRequest}
                              onCancelPharmacyRequest={_onCancelPharmacyRequest}
                              pharmacyRequests={_pharmacyRequests}
                              theme={theme}
                              medStock={medStock}
                              medStockLoading={medStockLoading}
                              readOnly={tabReadOnly}
                              profile={uiProfile}
                            />
                          </Suspense>
                        </ClinicalErrorBoundary>
                      </div>
                    )}

                    {(activeTab === 'seguros' || activeTab === 'finanzas' || activeTab === 'informe') && (
                      <div className="w-full h-full min-h-0 flex flex-col overflow-hidden">
                        <ClinicalErrorBoundary fallbackTitle="No se pudo cargar Aseguradora y Caja">
                          <Suspense fallback={<div className="p-6 text-sm text-[var(--ms-muted)]">Cargando seguros y finanzas…</div>}>
                            <SegurosHub
                              theme={theme}
                              patients={patients}
                              patient={activePatient}
                              canOpenPatientInforme={true}
                              canOpenPatientFinanzas={true}
                              onSelectPatient={onSelectPatient}
                              onSavePatient={handleSavePatient}
                              servicePrices={servicePrices}
                              profile={uiProfile}
                            />
                          </Suspense>
                        </ClinicalErrorBoundary>
                      </div>
                    )}

                    {activeTab === 'nom004' && (
                      <Suspense fallback={<div className="p-6 text-sm text-[var(--ms-muted)]">Cargando expediente…</div>}>
                        <Nom004Tab patient={activePatient} theme={theme} profile={uiProfile} />
                      </Suspense>
                    )}
                  </div>
                </div>

                {/* Cajón / panel de herramientas clínicas bajo demanda */}
                <PatientQuickToolsRail
                  patient={activePatient}
                  drawerOpen={isToolsDrawerOpen}
                  onCloseDrawer={() => setIsToolsDrawerOpen(false)}
                  pinned={!isRailCollapsed}
                  onTogglePin={handleToggleToolsPin}
                  onCloseTools={handleCloseTools}
                  isDark={isDark}
                  profile={uiProfile}
                  canEditDemographics={canEditPatientDemographics}
                  canDelete={canDeletePatient}
                  onEditDemographics={onEditDemographics}
                  onDelete={onDeletePatient}
                  onSavePatient={handleSavePatient}
                  showCalculators={activeTab !== 'nota'}
                />
              </div>
            ) : (
              <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 lg:p-5 pb-24 md:pb-5 bg-[var(--ms-bg-canvas)]">
                <div className="his-panel p-6 max-w-lg">
                  <h3 className="font-semibold text-[var(--ms-text)]">Registro de paciente</h3>
                  <p className="mt-2 text-sm text-[var(--ms-muted)]">
                    Puede consultar datos demográficos y actualizar el estado del paciente. La captura
                    clínica corresponde a enfermería y médicos.
                  </p>
                </div>
              </main>
            )}
          </div>
        ) : (
          <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5 pb-24 md:pb-6 bg-[var(--ms-bg-canvas)]">
            <div className="max-w-5xl mx-auto space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--ms-surface)] border border-[var(--ms-border)] rounded-2xl px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[var(--ms-brand-soft)] border border-[var(--ms-border)] flex items-center justify-center text-[var(--ms-primary)] dark:text-sky-300 shrink-0">
                    <Activity className="w-5 h-5" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-[var(--ms-text)]">Admisión</h2>
                    <p className="text-xs text-[var(--ms-muted)]">
                      Cola de atención y recepción de pacientes. El tablero de camas y pendientes está en Inicio.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setIsSidebarOpen(true)}
                    className="his-btn-secondary lg:hidden !min-h-[44px]"
                  >
                    Ver cola
                  </button>
                </div>
              </div>
              <TriageDashboard
                theme={theme}
                patients={patients}
                onSelectPatient={onSelectPatient}
                onCodeRed={async () => {
                  try {
                    const newId = generatePatientId();
                    const p = {
                      id: newId,
                      nombre: 'Paciente Desconocido (Código Rojo)',
                      estado: 'Espera Triage' as const,
                      prioridad: 'Rojo' as const,
                    };
                    await onSavePatient(p);
                    onSelectPatient(newId);
                  } catch (e) {
                    console.error('Error Code Red', e);
                  }
                }}
              />
            </div>
          </main>
        )}
      </div>

      {showSaveToast && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="bg-emerald-700 text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-semibold">
            <Check className="w-4 h-4 text-emerald-100 shrink-0" aria-hidden />
            <span>Guardado clínicamente confirmado</span>
          </div>
        </div>
      )}
    </div>
  );
}
