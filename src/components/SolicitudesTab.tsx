import { useState, useEffect, useMemo } from 'react';
import { SectionLockActions } from './SectionLockActions';
import { useSectionLock } from '../hooks/useSectionLock';
import { hasSolicitudesData } from '../utils/sectionData';
import type { Patient, Theme, Solicitudes } from '../types';
import { TextArea, Select } from './forms';
import { HisPanel } from './ui/HisPanel';
import { ESTUDIOS_LAB, ESTUDIOS_IMAGEN, getActiveEspecialidades } from '../constants/catalogs';
import {
  printSolicitudLaboratorio,
  printSolicitudImagenologia,
  physicianFromProfile,
} from '../utils/clinicalPrint';
import { openClinicalPrintWindow } from '../utils/clinicalPrintViewer';
import type { UserProfile } from '../types/auth';
import { logoUrl } from '../assets/brand';
import {
  Zap,
  AlertTriangle,
  ExternalLink,
  Stethoscope,
  FlaskConical,
  ShieldCheck,
} from '../constants/icons';
import { EMERGENCY_ORDER_BUNDLES, type EmergencyBundle } from '../constants/clinicalMacros';
import { syncPatientFinanzas } from '../services/billingEngine';
import { ConsentimientoTab } from './ConsentimientoTab';
import { ClinicalActionDropdown } from './clinical/ClinicalActionDropdown';
import { FormatoEditorModal } from './clinical/FormatoEditorModal';

export type SolicitudSubTab = 'ordenes' | 'consentimiento' | 'interconsulta';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
  initialSubTab?: SolicitudSubTab;
}

function parseStudies(text?: string): string[] {
  if (!text) return [];
  return text
    .split('\n')
    .map((l) => l.replace(/^[•\-\d.)\s]+/, '').trim())
    .filter(Boolean);
}

function studiesToText(studies: string[]): string {
  return studies.map((s) => `• ${s}`).join('\n');
}

export const SolicitudesTab = ({
  patient,
  onSave,
  theme,
  readOnly,
  profile,
  initialSubTab = 'ordenes',
}: Props) => {
  const physician = physicianFromProfile(profile);
  const [activeSubTab, setActiveSubTab] = useState<SolicitudSubTab>(initialSubTab);
  const [showFormatEditor, setShowFormatEditor] = useState(false);
  const [formatEditorId, setFormatEditorId] = useState<string>('sol_lab');

  const [solicitudes, setSolicitudes] = useState<Solicitudes>(
    patient.solicitudes || { lab: '', imaging: '', especialidad: '', labNotas: '', imagingNotas: '' }
  );
  const [labSelected, setLabSelected] = useState<string[]>([]);
  const [imgSelected, setImgSelected] = useState<string[]>([]);
  const hasData = useMemo(() => hasSolicitudesData(patient.solicitudes), [patient.solicitudes]);
  const lock = useSectionLock(hasData, readOnly, patient.id);
  const fieldsLocked = lock.isLocked;

  useEffect(() => {
    const s = patient.solicitudes || { lab: '', imaging: '', especialidad: '' };
    setSolicitudes(s);
    setLabSelected(parseStudies(s.lab));
    setImgSelected(parseStudies(s.imaging));
  }, [patient.solicitudes, patient.id]);

  const labList = useMemo(() => {
    const merged = new Set([...labSelected, ...parseStudies(solicitudes.lab)]);
    return Array.from(merged);
  }, [labSelected, solicitudes.lab]);

  const imgList = useMemo(() => {
    const merged = new Set([...imgSelected, ...parseStudies(solicitudes.imaging)]);
    return Array.from(merged);
  }, [imgSelected, solicitudes.imaging]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setSolicitudes((prev) => ({ ...prev, [name]: value }));
  };

  const toggleStudy = (field: 'lab' | 'imaging', study: string) => {
    if (fieldsLocked) return;
    const setter = field === 'lab' ? setLabSelected : setImgSelected;
    setter((prev) =>
      prev.includes(study) ? prev.filter((s) => s !== study) : [...prev, study]
    );
  };

  const syncAndSave = () => {
    const updated: Solicitudes = {
      ...solicitudes,
      lab: studiesToText(labList),
      imaging: studiesToText(imgList),
    };
    setSolicitudes(updated);

    const withUpdated: Patient = {
      ...patient,
      solicitudes: updated,
    };
    const synced = syncPatientFinanzas(withUpdated);
    onSave({
      id: patient.id,
      solicitudes: updated,
      finanzas: synced.finanzas,
    });
    return updated;
  };

  const handleSave = () => {
    syncAndSave();
    lock.lock();
  };

  const handleCancel = () => {
    const s = patient.solicitudes || { lab: '', imaging: '', especialidad: '', labNotas: '', imagingNotas: '' };
    setSolicitudes(s);
    setLabSelected(parseStudies(s.lab));
    setImgSelected(parseStudies(s.imaging));
    lock.cancelEdit();
  };

  const printLab = () => {
    const s = syncAndSave();
    const diagnostico = (patient as any).notaMedica?.diagnostico ||
      patient.historiaClinicaNom004?.diagnostico ||
      (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined);

    printSolicitudLaboratorio(
      patient,
      {
        estudios: studiesToText(labList),
        notas: s.labNotas,
        diagnostico,
        prioridad: patient.prioridad === 'Rojo' ? 'STAT' : patient.prioridad === 'Amarillo' ? 'URGENTE' : 'ORDINARIO',
        indicacionesMuestra: 'Ayuno mínimo de 8 hrs. Muestra venosa periférica estéril.',
      },
      logoUrl,
      physician,
    );
  };

  const printImaging = () => {
    const s = syncAndSave();
    const diagnostico = (patient as any).notaMedica?.diagnostico ||
      patient.historiaClinicaNom004?.diagnostico ||
      (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined);

    printSolicitudImagenologia(
      patient,
      {
        estudios: studiesToText(imgList),
        notas: s.imagingNotas,
        diagnosticoPresuntivo: diagnostico,
        regionAnatomica: 'Según requerimiento clínico',
        indicacionesPreparacion: 'Retirar objetos metálicos. Posicionamiento asistido en sala.',
      },
      logoUrl,
      physician,
    );
  };

  const [especialidadesOptions, setEspecialidadesOptions] = useState<string[]>(() => getActiveEspecialidades());

  useEffect(() => {
    const handleSpecChange = (e: Event) => {
      const customEv = e as CustomEvent<string[]>;
      if (Array.isArray(customEv.detail)) {
        setEspecialidadesOptions(customEv.detail);
      } else {
        setEspecialidadesOptions(getActiveEspecialidades());
      }
    };
    window.addEventListener('mediswift_especialidades_changed', handleSpecChange);
    return () => window.removeEventListener('mediswift_especialidades_changed', handleSpecChange);
  }, []);

  const openInterconsultaWindow = () => {
    const s = syncAndSave();
    openClinicalPrintWindow({
      documentTitle: 'SOLICITUD DE INTERCONSULTA MÉDICA',
      documentSubtitle: 'Expediente Clínico Hospitalario',
      badge: 'INTERCONSULTA',
      patient,
      profile,
      timestamp: new Date(),
      sections: [
        {
          title: '1. SERVICIO Y ESPECIALIDAD SOLICITADA',
          items: [
            { label: 'Especialidad Interconsultada', value: s.especialidad || 'No especificada (General)' },
            { label: 'Carácter / Prioridad', value: patient.prioridad === 'Rojo' ? 'URGENTE / CÓDIGO ROJO' : patient.prioridad === 'Amarillo' ? 'PRIORITARIA' : 'ORDINARIA' },
            { label: 'Cama / Ubicación Actual', value: `${patient.cama || patient.camaLabel || 'Consulta Externa'} (${patient.area || patient.areaId || 'Urgencias'})` },
            { label: 'Médico Solicitante', value: profile?.nombre || 'Médico Tratante' },
          ],
        },
        {
          title: '2. MOTIVO DE INTERCONSULTA Y RESUMEN CLÍNICO',
          content:
            (typeof patient.notaMedica === 'string' ? patient.notaMedica : '') ||
            patient.historiaClinicaNom004?.padecimientoActual ||
            'Se solicita valoración por especialidad médica para coadyuvancia en diagnóstico y plan terapéutico.',
        },
        {
          title: '3. SIGNOS VITALES AL MOMENTO DE LA SOLICITUD',
          items: [
            { label: 'T/A', value: patient.signosVitales?.ta ? `${patient.signosVitales.ta} mmHg` : 'N/A' },
            { label: 'FC', value: patient.signosVitales?.fc ? `${patient.signosVitales.fc} lpm` : 'N/A' },
            { label: 'FR', value: patient.signosVitales?.fr ? `${patient.signosVitales.fr} rpm` : 'N/A' },
            { label: 'Temp', value: patient.signosVitales?.temp ? `${patient.signosVitales.temp} °C` : 'N/A' },
            { label: 'SatO2', value: patient.signosVitales?.satO2 ? `${patient.signosVitales.satO2} %` : 'N/A' },
            { label: 'Glucosa', value: patient.signosVitales?.glucosa ? `${patient.signosVitales.glucosa} mg/dL` : 'N/A' },
          ],
        },
        {
          title: '4. ESTUDIOS COMPLEMENTARIOS SOLICITADOS / DISPONIBLES',
          items: [
            { label: 'Laboratorio', value: s.lab || 'Sin estudios solicitados' },
            { label: 'Imagenología', value: s.imaging || 'Sin estudios solicitados' },
          ],
        },
      ],
    });
  };

  const handleApplyBundle = (bundle: EmergencyBundle) => {
    if (fieldsLocked) return;
    setLabSelected((prev) => Array.from(new Set([...prev, ...bundle.labStudies])));
    setImgSelected((prev) => Array.from(new Set([...prev, ...bundle.imagingStudies])));
    setSolicitudes((prev) => ({
      ...prev,
      labNotas: prev.labNotas ? `${prev.labNotas}; [${bundle.title}] ${bundle.defaultNotes}` : `[${bundle.title}] ${bundle.defaultNotes}`,
      imagingNotas: prev.imagingNotas ? `${prev.imagingNotas}; [${bundle.title}] ${bundle.defaultNotes}` : `[${bundle.title}] ${bundle.defaultNotes}`,
    }));
  };

  const subTabs: { id: SolicitudSubTab; label: string; hint: string; Icon: typeof FlaskConical }[] = [
    { id: 'ordenes', label: 'Órdenes', hint: 'Laboratorio e imagen', Icon: FlaskConical },
    { id: 'consentimiento', label: 'Consentimiento', hint: 'NOM-004 10.1', Icon: ShieldCheck },
    { id: 'interconsulta', label: 'Interconsulta', hint: 'Especialidad', Icon: Stethoscope },
  ];

  return (
    <div className="max-w-5xl mx-auto w-full space-y-4">
      <div
        className="p-1.5 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80 border border-slate-300/80 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-1.5 shadow-xs"
        role="tablist"
        aria-label="Solicitudes y notas del paciente"
      >
        {subTabs.map((tab) => {
          const selected = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`sol-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`sol-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveSubTab(tab.id)}
              className={`py-2.5 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all duration-150 min-h-[48px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
                selected
                  ? tab.id === 'consentimiento'
                    ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-400'
                    : tab.id === 'interconsulta'
                      ? 'bg-teal-600 text-white shadow-sm ring-1 ring-teal-400'
                      : 'bg-mdc-blue text-white shadow-sm ring-1 ring-blue-500'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-700/80'
              }`}
            >
              <tab.Icon className="w-4 h-4 shrink-0" aria-hidden />
              <span className="truncate text-left leading-tight">
                {tab.label}
                <span className={`block text-[10px] font-semibold normal-case tracking-normal ${selected ? 'text-white/80' : 'text-slate-500'}`}>
                  {tab.hint}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Opción 1: Órdenes Diagnósticas (Laboratorio e Imagen) */}
      {activeSubTab === 'ordenes' && (
        <div className="space-y-4" role="tabpanel" id="sol-panel-ordenes" aria-labelledby="sol-tab-ordenes">
          {/* Gatillos de Órdenes de Emergencia 1-Click */}
          {!fieldsLocked && (
            <div className={`p-3.5 rounded-2xl border ${theme.panelAlt} ${theme.border} shadow-xs`}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                  Órdenes de Emergencia 1-Click (Paquetes Diagnósticos)
                </span>
                <span className="text-[10px] text-slate-500 font-medium">Selección instantánea de labs e imagen</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {EMERGENCY_ORDER_BUNDLES.map((bundle) => (
                  <button
                    key={bundle.id}
                    type="button"
                    onClick={() => handleApplyBundle(bundle)}
                    className="p-2.5 min-h-[44px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-red-500 hover:shadow-xs text-left transition flex items-center gap-2 group"
                  >
                    <div className="p-1.5 rounded-lg bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 group-hover:scale-110 transition shrink-0">
                      <Zap className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-red-600 transition">
                        {bundle.title}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {bundle.labStudies.length} labs · {bundle.imagingStudies.length} imagen
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <HisPanel
            title="Órdenes médicas de Laboratorio y Radiología"
            subtitle="Estudios auxiliares de diagnóstico clínico y gabinete"
            actions={
              <SectionLockActions
                isLocked={lock.isLocked}
                canEdit={lock.canEdit}
                editing={lock.editing}
                onEdit={lock.startEdit}
                onCancel={handleCancel}
                onSave={handleSave}
                extra={
                  <ClinicalActionDropdown
                    patient={patient}
                    profile={profile}
                    theme={theme}
                    buttonLabel="Solicitudes y Notas"
                    onOpenFormatEditor={(id) => {
                      if (id) setFormatEditorId(id);
                      setShowFormatEditor(true);
                    }}
                  />
                }
              />
            }
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Laboratorio */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-mdc-blue text-white text-sm font-bold uppercase tracking-wide flex justify-between items-center">
                  <span>Laboratorio clínico</span>
                  <button
                    type="button"
                    onClick={printLab}
                    className="text-xs bg-white/20 hover:bg-white/30 px-2 py-1.5 rounded min-h-[36px]"
                    aria-label="Imprimir solicitud de laboratorio"
                  >
                    Imprimir
                  </button>
                </div>
                <div className="p-4 space-y-3">
                  <fieldset className="m-0 p-0 border-0">
                  <legend className={`text-xs font-semibold uppercase ${theme.muted}`}>Catálogo de estudios</legend>
                  <div className="his-study-grid" role="group" aria-label="Estudios de laboratorio">
                    {ESTUDIOS_LAB.map((study) => (
                      <label key={study} className="his-study-item min-h-[44px] flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer transition">
                        <input
                          type="checkbox"
                          checked={labSelected.includes(study)}
                          onChange={() => toggleStudy('lab', study)}
                          disabled={fieldsLocked}
                          className="rounded border-slate-300 text-mdc-blue focus:ring-mdc-blue"
                        />
                        <span>{study}</span>
                      </label>
                    ))}
                  </div>
                  </fieldset>
                  {labList.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5" aria-label="Estudios de laboratorio seleccionados">
                      {labList.map((study) => (
                        <li key={study}>
                          <button
                            type="button"
                            disabled={fieldsLocked}
                            onClick={() => toggleStudy('lab', study)}
                            className="inline-flex items-center gap-1 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-900 dark:text-blue-100 text-[11px] font-semibold px-2.5 py-1 min-h-[32px]"
                            aria-label={`Quitar ${study}`}
                          >
                            {study}
                            <span aria-hidden>×</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <TextArea
                    label="Notas / Indicaciones clínicas"
                    name="labNotas"
                    value={solicitudes.labNotas || ''}
                    onChange={handleChange}
                    theme={theme}
                    rows={3}
                    placeholder="Diagnóstico presuntivo, ayuno, prioridad…"
                    readOnly={fieldsLocked}
                  />
                  {labList.length > 0 && (
                    <div className="text-xs bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 rounded p-3">
                      <span className="font-bold text-mdc-blue dark:text-blue-400">{labList.length} estudio(s) seleccionado(s)</span>
                      <pre className="mt-1 text-slate-600 dark:text-slate-300 whitespace-pre-wrap font-sans">{studiesToText(labList)}</pre>
                    </div>
                  )}
                </div>
              </div>

              {/* Imagenología */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-mdc-navy text-white text-sm font-bold uppercase tracking-wide flex justify-between items-center">
                  <span>Imagenología y radiología</span>
                  <button
                    type="button"
                    onClick={printImaging}
                    className="text-xs bg-white/20 hover:bg-white/30 px-2 py-1.5 rounded min-h-[36px]"
                    aria-label="Imprimir solicitud de imagenología"
                  >
                    Imprimir
                  </button>
                </div>
                <div className="p-4 space-y-3">
                  <fieldset className="m-0 p-0 border-0">
                  <legend className={`text-xs font-semibold uppercase ${theme.muted}`}>Catálogo de estudios</legend>
                  <div className="his-study-grid" role="group" aria-label="Estudios de imagenología">
                    {ESTUDIOS_IMAGEN.map((study) => (
                      <label key={study} className="his-study-item min-h-[44px] flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer transition">
                        <input
                          type="checkbox"
                          checked={imgSelected.includes(study)}
                          onChange={() => toggleStudy('imaging', study)}
                          disabled={fieldsLocked}
                          className="rounded border-slate-300 text-mdc-blue focus:ring-mdc-blue"
                        />
                        <span>{study}</span>
                      </label>
                    ))}
                  </div>
                  </fieldset>
                  {imgList.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5" aria-label="Estudios de imagen seleccionados">
                      {imgList.map((study) => (
                        <li key={study}>
                          <button
                            type="button"
                            disabled={fieldsLocked}
                            onClick={() => toggleStudy('imaging', study)}
                            className="inline-flex items-center gap-1 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-semibold px-2.5 py-1 min-h-[32px]"
                            aria-label={`Quitar ${study}`}
                          >
                            {study}
                            <span aria-hidden>×</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <TextArea
                    label="Notas / Proyecciones / Contraste"
                    name="imagingNotas"
                    value={solicitudes.imagingNotas || ''}
                    onChange={handleChange}
                    theme={theme}
                    rows={3}
                    placeholder="Proyecciones, portátil, con contraste…"
                    readOnly={fieldsLocked}
                  />
                  {imgList.length > 0 && (
                    <div className="text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded p-3">
                      <span className={`font-bold ${theme.text}`}>{imgList.length} estudio(s) seleccionado(s)</span>
                      <pre className={`mt-1 whitespace-pre-wrap font-sans ${theme.muted}`}>{studiesToText(imgList)}</pre>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </HisPanel>
        </div>
      )}

      {/* Opción 2: Consentimiento Informado ⭐ */}
      {activeSubTab === 'consentimiento' && (
        <div role="tabpanel" id="sol-panel-consentimiento" aria-labelledby="sol-tab-consentimiento">
        <ConsentimientoTab
          patient={patient}
          theme={theme}
          readOnly={readOnly}
          profile={profile}
          onSave={onSave}
        />
        </div>
      )}

      {/* Opción 3: Interconsulta Médica Especializada */}
      {activeSubTab === 'interconsulta' && (
        <div role="tabpanel" id="sol-panel-interconsulta" aria-labelledby="sol-tab-interconsulta">
        <HisPanel
          title="Interconsulta Médica Especializada"
          subtitle="Valoración diagnóstica y terapéutica interdepartamental"
          actions={
            <SectionLockActions
              isLocked={lock.isLocked}
              canEdit={lock.canEdit}
              editing={lock.editing}
              onEdit={lock.startEdit}
              onCancel={handleCancel}
              onSave={handleSave}
              extra={
                solicitudes.especialidad ? (
                  <button
                    type="button"
                    onClick={openInterconsultaWindow}
                    className="his-btn-primary min-h-[44px] flex items-center gap-1.5 shadow-sm font-bold"
                  >
                    <span>↗ Imprimir Solicitud</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                ) : undefined
              }
            />
          }
        >
          <div className="p-4 rounded-xl border border-teal-500/30 bg-teal-500/5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                    Solicitud Formal de Interconsulta Médica
                  </h4>
                  <p className={`text-[11px] ${theme.muted}`}>
                    Solicite valoración diagnóstica y terapéutica por especialistas del cuerpo médico hospitalario.
                  </p>
                </div>
              </div>
              {solicitudes.especialidad && (
                <button
                  type="button"
                  onClick={openInterconsultaWindow}
                  className="his-btn-primary text-xs px-3.5 py-2 flex items-center gap-1.5 shadow-xs font-bold"
                  title="Abrir solicitud de interconsulta en nueva ventana para firma e impresión"
                >
                  <span>↗ Abrir en Nueva Ventana</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Select
                label="Servicio / Especialidad Solicitada"
                name="especialidad"
                value={solicitudes.especialidad || ''}
                onChange={handleChange}
                theme={theme}
                options={['', ...especialidadesOptions]}
                readOnly={fieldsLocked}
              />
              <div>
                <label className={`block text-xs font-bold uppercase tracking-wider mb-1 ${theme.muted}`}>
                  Carácter / Prioridad de la Solicitud
                </label>
                <div className="p-2.5 rounded-lg border bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] text-white ${
                      patient.prioridad === 'Rojo' ? 'bg-red-600' : patient.prioridad === 'Amarillo' ? 'bg-amber-500' : 'bg-emerald-600'
                    }`}
                  >
                    {patient.prioridad === 'Rojo' ? 'URGENTE / ROJO' : patient.prioridad === 'Amarillo' ? 'PRIORITARIA' : 'ORDINARIA'}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">
                    Cama: {String(patient.cama || patient.camaLabel || 'Consulta Externa')} ({String(patient.area || patient.areaId || 'Urgencias')})
                  </span>
                </div>
              </div>
            </div>

            {/* Resumen Clínico Integrado */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                Resumen Clínico y Diagnóstico Presuntivo
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 italic">
                {(typeof patient.notaMedica === 'string' ? patient.notaMedica : '') ||
                  patient.historiaClinicaNom004?.padecimientoActual ||
                  (typeof patient.diagnostico === 'string' ? patient.diagnostico : '') ||
                  'Se solicita valoración médica para determinar conducta y coadyuvancia en tratamiento.'}
              </p>
            </div>

            {/* Signos Vitales Adjuntos */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2">
                Signos Vitales al Momento de la Solicitud
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
                <div className="p-2 rounded bg-white dark:bg-slate-900 border">
                  <div className="font-black text-mdc-blue dark:text-teal-400">{patient.signosVitales?.ta || '—'}</div>
                  <div className="text-[10px] text-slate-400">T/A (mmHg)</div>
                </div>
                <div className="p-2 rounded bg-white dark:bg-slate-900 border">
                  <div className="font-black text-mdc-blue dark:text-teal-400">{patient.signosVitales?.fc || '—'}</div>
                  <div className="text-[10px] text-slate-400">FC (lpm)</div>
                </div>
                <div className="p-2 rounded bg-white dark:bg-slate-900 border">
                  <div className="font-black text-mdc-blue dark:text-teal-400">{patient.signosVitales?.fr || '—'}</div>
                  <div className="text-[10px] text-slate-400">FR (rpm)</div>
                </div>
                <div className="p-2 rounded bg-white dark:bg-slate-900 border">
                  <div className="font-black text-mdc-blue dark:text-teal-400">{patient.signosVitales?.temp || '—'} °C</div>
                  <div className="text-[10px] text-slate-400">Temp</div>
                </div>
                <div className="p-2 rounded bg-white dark:bg-slate-900 border">
                  <div className="font-black text-mdc-blue dark:text-teal-400">{patient.signosVitales?.satO2 || '—'} %</div>
                  <div className="text-[10px] text-slate-400">SatO₂</div>
                </div>
                <div className="p-2 rounded bg-white dark:bg-slate-900 border">
                  <div className="font-black text-mdc-blue dark:text-teal-400">{patient.signosVitales?.glucosa || '—'}</div>
                  <div className="text-[10px] text-slate-400">Glucosa</div>
                </div>
              </div>
            </div>
          </div>
        </HisPanel>
        </div>
      )}

      <FormatoEditorModal
        isOpen={showFormatEditor}
        onClose={() => setShowFormatEditor(false)}
        patient={patient}
        theme={theme}
        profile={profile}
        initialFormatId={formatEditorId}
      />
    </div>
  );
};
