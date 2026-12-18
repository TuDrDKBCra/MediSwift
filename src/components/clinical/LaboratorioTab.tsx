import { useState, useEffect } from 'react';
import type { Patient, Theme, Solicitudes } from '../../types';
import { SectionLockActions } from '../SectionLockActions';
import { useSectionLock } from '../../hooks/useSectionLock';
import { TextArea } from '../forms';
import { HisPanel } from '../ui/HisPanel';
import type { UserProfile } from '../../types/auth';
import { FormatoEditorModal } from './FormatoEditorModal';
import { DiagnosticOrderConfigurator } from './DiagnosticOrderConfigurator';
import { printSolicitudLaboratorio, physicianFromProfile } from '../../utils/clinicalPrint';
import {
  makeClinicalEvent,
  appendClinicalEvent,
  parseCleanStudiesArray,
} from '../../utils/clinicalEvents';
import { appendAudit, actorFromProfile } from '../../utils/auditLog';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { tenantService } from '../../services/tenantService';
import { tenantDatabaseBridge } from '../../services/tenantDatabaseBridge';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
}

export function LaboratorioTab({ patient, onSave, theme, readOnly, profile }: Props) {
  const lock = useSectionLock(!!patient.solicitudes?.lab, readOnly, patient.id);
  const fieldsLocked = lock.isLocked || (!lock.editing && lock.canEdit);

  const [solicitudes, setSolicitudes] = useState<Solicitudes>(patient.solicitudes || {});
  const [indicacionesMuestra, setIndicacionesMuestra] = useState<string>('');
  const [showFormatEditor, setShowFormatEditor] = useState(false);

  useEffect(() => {
    setSolicitudes(patient.solicitudes || {});
  }, [patient]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setSolicitudes((prev) => ({ ...prev, [name]: value }));
  };

  const handleConfiguratorChange = (key: string, value: string) => {
    if (key === 'estudios') {
      setSolicitudes((prev) => ({ ...prev, lab: value }));
    } else if (key === 'indicacionesMuestra') {
      setIndicacionesMuestra(value);
      setSolicitudes((prev) => ({
        ...prev,
        labNotas: prev.labNotas || value,
      }));
    }
  };

  const handleSave = () => {
    const updatedSolicitudes: Solicitudes = {
      ...solicitudes,
      lab: solicitudes.lab || '',
      labNotas: solicitudes.labNotas || indicacionesMuestra,
    };

    const actor = actorFromProfile(profile);
    const cleanStudies = parseCleanStudiesArray(updatedSolicitudes.lab);
    const reqId = cleanStudies.length > 0 ? crypto.randomUUID() : undefined;
    const bodyPayload = {
      __templateId: 'sol_lab',
      ...(reqId ? { __auxRequestId: reqId } : {}),
      estudios: updatedSolicitudes.lab || '',
      diagnostico: patient.diagnostico || '',
      prioridad: 'Rutina / Urgente según estado clínico',
      indicacionesMuestra:
        updatedSolicitudes.labNotas ||
        indicacionesMuestra ||
        'Ayuno mínimo de 8 horas si aplica.',
    };

    const event = makeClinicalEvent({
      type: 'solicitud_laboratorio',
      title: 'Solicitud de Laboratorio Clínico',
      body: JSON.stringify(bodyPayload),
      createdBy: actor.actorNombre,
    });

    const updatedEvents = appendClinicalEvent(patient, event);
    const updatedBitacora = appendAudit(patient, {
      ...actor,
      action: 'edicion',
      detalle: 'Registró Solicitud de Laboratorio Clínico',
    });

    if (cleanStudies.length > 0 && reqId) {
      const tenant = tenantService.getActiveTenant();
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', tenant);
      setDoc(doc(targetDb, colName, reqId), {
        tenantId: tenant.id,
        clinicId: tenant.id,
        patientId: patient.id,
        patientNombre: patient.nombreCompleto || patient.nombre,
        type: 'laboratorio',
        studies: cleanStudies,
        priority: 'rutina',
        status: 'pendiente',
        requestedBy: actor.actorNombre,
        requestedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
        notes: updatedSolicitudes.labNotas || indicacionesMuestra || '',
      }).catch((err) => console.error('Error creating digital lab order:', err));
    }

    try {
      localStorage.removeItem(`mediswift_draft_formato_${patient.id}_sol_lab`);
      localStorage.removeItem(`mediswift_wip_formato_${patient.id}_sol_lab`);
      localStorage.setItem(
        `mediswift_patient_formato_${patient.id}_sol_lab`,
        JSON.stringify(bodyPayload),
      );
    } catch {}

    const nextSolicitudes = updatedSolicitudes;
    onSave({
      id: patient.id,
      solicitudes: nextSolicitudes,
      eventosClinicos: updatedEvents,
      bitacora: updatedBitacora,
    });
    lock.lock();
    printSolicitudLaboratorio(
      { ...patient, solicitudes: nextSolicitudes, eventosClinicos: updatedEvents },
      {
        estudios: nextSolicitudes.lab || '',
        diagnostico: patient.diagnostico || '',
        indicacionesMuestra:
          nextSolicitudes.labNotas ||
          indicacionesMuestra ||
          'Ayuno mínimo de 8 horas si aplica.',
      },
      undefined,
      physicianFromProfile(profile),
    );
  };

  const QUICK_LAB_STUDIES = [
    { label: '+ Biometría hemática', value: 'Biometría Hemática Completa' },
    { label: '+ QS 6 elementos', value: 'Química Sanguínea (6 elementos)' },
    { label: '+ EGO', value: 'Examen General de Orina (EGO)' },
    { label: '+ Tiempos TP/TTPA', value: 'Tiempos de Coagulación (TP, TTPA, INR)' },
    { label: '+ Electrólitos', value: 'Electrólitos Séricos (Na, K, Cl)' },
    { label: '+ PFH', value: 'Pruebas de Función Hepática (PFH)' },
    { label: '+ Grupo y Rh', value: 'Grupo Sanguíneo y Factor Rh' },
    { label: '+ Glucosa', value: 'Glucosa Capilar / Sérica' },
  ];

  const handleQuickAddStudy = (studyName: string) => {
    if (fieldsLocked) return;
    const cur = (solicitudes.lab || '').trim();
    if (cur.toLowerCase().includes(studyName.toLowerCase())) return;
    const nextVal = cur ? `${cur}\n• ${studyName}` : `• ${studyName}`;
    setSolicitudes((prev) => ({ ...prev, lab: nextVal }));
  };

  const handleGuardarImprimir = () => {
    handleSave();
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <SectionLockActions
        isLocked={lock.isLocked}
        canEdit={lock.canEdit}
        editing={lock.editing}
        onEdit={lock.startEdit}
        onCancel={lock.cancelEdit}
        onSave={handleSave}
        saveLabel="Confirmar creación"
        extra={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGuardarImprimir}
              className="text-xs bg-[#0B2F64] hover:bg-[#1F4E79] text-white px-3.5 py-2 min-h-[44px] rounded-lg font-bold transition flex items-center gap-2 cursor-pointer"
            >
              Confirmar creación e Imprimir Oficial
            </button>
            <button
              type="button"
              onClick={() => setShowFormatEditor(true)}
              className="text-xs border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 px-3 py-2 min-h-[44px] rounded-lg font-semibold transition cursor-pointer"
            >
              Editor Avanzado
            </button>
          </div>
        }
      />

      <HisPanel title="Solicitud de Laboratorio Clínico">
        <div className="p-4 space-y-4">
          {!fieldsLocked && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Estudios rápidos de alta frecuencia
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_LAB_STUDIES.map((st) => (
                  <button
                    key={st.value}
                    type="button"
                    onClick={() => handleQuickAddStudy(st.value)}
                    className="px-3 py-2 min-h-[44px] rounded-lg text-xs font-semibold bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-blue-800 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 transition cursor-pointer"
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <DiagnosticOrderConfigurator
            mode="sol_lab"
            values={{
              estudios: solicitudes.lab || '',
              indicacionesMuestra,
            }}
            onChange={handleConfiguratorChange}
            readOnly={fieldsLocked}
          />

          <TextArea
            label="Indicaciones adicionales / Toma de muestra / Notas"
            name="labNotas"
            value={solicitudes.labNotas || ''}
            onChange={handleChange}
            theme={theme}
            rows={3}
            placeholder=""
            readOnly={fieldsLocked}
          />

          {solicitudes.lab && (
            <div className="text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3">
              <span className={`font-bold ${theme.text}`}>
                Vista previa de lo que se imprimirá en el formato:
              </span>
              <pre className={`mt-1 whitespace-pre-wrap font-sans ${theme.muted}`}>
                {solicitudes.lab}
              </pre>
            </div>
          )}
        </div>
      </HisPanel>

      <FormatoEditorModal
        isOpen={showFormatEditor}
        onClose={() => setShowFormatEditor(false)}
        patient={patient}
        profile={profile}
        theme={theme}
        initialFormatId="sol_lab"
        onSavePatient={onSave}
      />
    </div>
  );
}
