import { useState, useEffect, useMemo } from 'react';
import { SectionLockActions } from './SectionLockActions';
import { useSectionLock } from '../hooks/useSectionLock';
import { hasSolicitudesData } from '../utils/sectionData';
import type { Patient, Theme, Solicitudes } from '../types';
import { TextArea, Select } from './forms';
import { HisPanel } from './ui/HisPanel';
import { ESTUDIOS_LAB, ESTUDIOS_IMAGEN, getActiveEspecialidades } from '../constants/catalogs';
import { printClinicalDocument, physicianFromProfile, escapeHtml } from '../utils/print';
import { openClinicalPrintWindow } from '../utils/clinicalPrintViewer';
import type { UserProfile } from '../types/auth';
import { logoUrl } from '../assets/brand';
import { Printer, Zap, AlertTriangle, ExternalLink, Stethoscope } from '../constants/icons';
import { EMERGENCY_ORDER_BUNDLES, type EmergencyBundle } from '../constants/clinicalMacros';
import { syncPatientFinanzas } from '../services/billingEngine';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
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

function buildPatientFields(patient: Patient) {
  return `
    <div class="section">
      <div class="section-title">Datos del paciente</div>
      <div class="grid">
        <div class="field"><span class="label">Nombre:</span><span class="value">${escapeHtml(patient.nombre)}</span></div>
        <div class="field"><span class="label">Folio:</span><span class="value folio">${escapeHtml(patient.id)}</span></div>
        <div class="field"><span class="label">Edad:</span><span class="value">${escapeHtml(String(patient.edad))} años</span></div>
        <div class="field"><span class="label">Aseguradora:</span><span class="value">${escapeHtml(patient.aseguradora)}</span></div>
        <div class="field"><span class="label">Póliza:</span><span class="value">${escapeHtml(patient.poliza || '—')}</span></div>
        <div class="field"><span class="label">Siniestro:</span><span class="value">${escapeHtml(patient.siniestro || '—')}</span></div>
      </div>
    </div>`;
}

function buildStudiesSection(title: string, studies: string[], notes?: string) {
  const list = studies.length
    ? `<ul class="studies">${studies.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>`
    : '<p style="color:#94a3b8;">Sin estudios seleccionados</p>';
  const notesBlock = notes?.trim()
    ? `<div class="section"><div class="section-title">Indicaciones / Notas</div><div class="notes">${escapeHtml(notes)}</div></div>`
    : '';
  return `
    <div class="section">
      <div class="section-title">${escapeHtml(title)}</div>
      ${list}
    </div>
    ${notesBlock}`;
}

export const SolicitudesTab = ({ patient, onSave, theme, readOnly, profile }: Props) => {
  const physician = physicianFromProfile(profile);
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
    printClinicalDocument(
      'Solicitud de Laboratorio',
      buildPatientFields(patient) + buildStudiesSection('Estudios de laboratorio solicitados', labList, s.labNotas),
      logoUrl,
      physician,
    );
  };

  const printImaging = () => {
    const s = syncAndSave();
    printClinicalDocument(
      'Solicitud de Imagenología / Radiología',
      buildPatientFields(patient) + buildStudiesSection('Estudios de imagen solicitados', imgList, s.imagingNotas),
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
      documentSubtitle: 'Norma Oficial Mexicana NOM-004-SSA3-2012 · Cláusula 6.3',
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
            { label: 'Cama / Ubicación Actual', value: `${patient.cama || 'Consulta Externa'} (${patient.area || 'Urgencias'})` },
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

  const openFullOrdersWindow = () => {
    const s = syncAndSave();
    openClinicalPrintWindow({
      documentTitle: 'ÓRDENES MÉDICAS Y SOLICITUDES CLÍNICAS',
      documentSubtitle: 'Laboratorio, Imagenología e Interconsultas · NOM-004-SSA3-2012',
      badge: 'ÓRDENES CLÍNICAS',
      patient,
      profile,
      timestamp: new Date(),
      sections: [
        ...(s.especialidad
          ? [
              {
                title: 'INTERCONSULTA MÉDICA SOLICITADA',
                items: [{ label: 'Especialidad', value: s.especialidad }],
              },
            ]
          : []),
        {
          title: 'ESTUDIOS DE LABORATORIO',
          items: labList.map((st) => ({ label: '•', value: st })),
          content: s.labNotas ? `Indicaciones / Notas: ${s.labNotas}` : undefined,
        },
        {
          title: 'ESTUDIOS DE IMAGENOLOGÍA Y RADIOLOGÍA',
          items: imgList.map((st) => ({ label: '•', value: st })),
          content: s.imagingNotas ? `Indicaciones / Notas: ${s.imagingNotas}` : undefined,
        },
      ],
    });
  };

  const printAll = () => {
    openFullOrdersWindow();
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

  return (
    <div className="max-w-5xl space-y-4">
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
        title="Órdenes médicas"
        subtitle="Laboratorio, radiología e interconsultas — NOM-004"
        actions={
          <SectionLockActions
            isLocked={lock.isLocked}
            canEdit={lock.canEdit}
            editing={lock.editing}
            onEdit={lock.startEdit}
            onCancel={handleCancel}
            onSave={handleSave}
            extra={
              <>
                <button type="button" onClick={printLab} className="his-btn-print min-h-[44px]">
                  <Printer className="w-4 h-4" strokeWidth={1.75} /> Lab
                </button>
                <button type="button" onClick={printImaging} className="his-btn-print min-h-[44px]">
                  <Printer className="w-4 h-4" strokeWidth={1.75} /> Imagen
                </button>
                <button type="button" onClick={printAll} className="his-btn-print min-h-[44px]">
                  <Printer className="w-4 h-4" strokeWidth={1.75} /> Todo
                </button>
              </>
            }
          />
        }
      >
        <div className="mb-6 p-4 rounded-xl border border-teal-500/30 bg-gradient-to-r from-teal-900/20 via-blue-900/15 to-transparent">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400">
                <Stethoscope className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                  Interconsulta Médica Especializada (NOM-004 Cláusula 6.3)
                </h4>
                <p className={`text-[11px] ${theme.muted}`}>
                  Solicite valoración y diagnóstico por especialistas del hospital o red médica.
                </p>
              </div>
            </div>
            {solicitudes.especialidad && (
              <button
                type="button"
                onClick={openInterconsultaWindow}
                className="his-btn-primary text-xs px-3.5 py-2 flex items-center gap-1.5 shadow-xs font-bold"
                title="Abrir solicitud de interconsulta diligenciada en nueva ventana para firma e impresión"
              >
                <span>↗ Abrir Interconsulta en Nueva Ventana</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <Select
            label="Servicio / Especialidad Solicitada"
            name="especialidad"
            value={solicitudes.especialidad || ''}
            onChange={handleChange}
            theme={theme}
            options={['', ...especialidadesOptions]}
            readOnly={fieldsLocked}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Laboratorio */}
          <div className="border border-slate-200 rounded">
            <div className="px-4 py-2.5 bg-mdc-blue text-white text-sm font-bold uppercase tracking-wide flex justify-between items-center">
              <span>Laboratorio</span>
              <button type="button" onClick={printLab} className="text-xs bg-white/20 hover:bg-white/30 px-2 py-1 rounded">
                Imprimir
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className={`text-xs font-semibold uppercase ${theme.muted}`}>Catálogo de estudios</p>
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
                <div className="text-xs bg-blue-50 border border-blue-100 rounded p-3">
                  <span className="font-bold text-mdc-blue">{labList.length} estudio(s) seleccionado(s)</span>
                  <pre className="mt-1 text-slate-600 whitespace-pre-wrap font-sans">{studiesToText(labList)}</pre>
                </div>
              )}
            </div>
          </div>

          {/* Imagenología */}
          <div className="border border-slate-200 rounded">
            <div className="px-4 py-2.5 bg-mdc-navy text-white text-sm font-bold uppercase tracking-wide flex justify-between items-center">
              <span>Imagenología</span>
              <button type="button" onClick={printImaging} className="text-xs bg-white/20 hover:bg-white/30 px-2 py-1 rounded">
                Imprimir
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className={`text-xs font-semibold uppercase ${theme.muted}`}>Catálogo de estudios</p>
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
                <div className="text-xs bg-slate-50 border border-slate-200 rounded p-3">
                  <span className={`font-bold ${theme.text}`}>{imgList.length} estudio(s) seleccionado(s)</span>
                  <pre className={`mt-1 whitespace-pre-wrap font-sans ${theme.muted}`}>{studiesToText(imgList)}</pre>
                </div>
              )}
            </div>
          </div>
        </div>
      </HisPanel>
    </div>
  );
};