import { useState, useEffect } from 'react';
import type { Patient, Theme, Solicitudes } from '../../types';
import { SectionLockActions } from '../SectionLockActions';
import { useSectionLock } from '../../hooks/useSectionLock';
import { TextArea } from '../forms';
import { HisPanel } from '../ui/HisPanel';
import type { UserProfile } from '../../types/auth';
import { FormatoEditorModal } from './FormatoEditorModal';
import { DiagnosticOrderConfigurator } from './DiagnosticOrderConfigurator';
import { printSolicitudImagenologia, physicianFromProfile } from '../../utils/clinicalPrint';
import {
  makeClinicalEvent,
  appendClinicalEvent,
  parseCleanStudiesArray,
} from '../../utils/clinicalEvents';
import { appendAudit, actorFromProfile } from '../../utils/auditLog';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { tenantService } from '../../services/tenantService';
import { tenantDatabaseBridge } from '../../services/tenantDatabaseBridge';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
}

export function ImagenologiaTab({ patient, onSave, theme, readOnly, profile }: Props) {
  const lock = useSectionLock(!!patient.solicitudes?.imaging, readOnly, patient.id);
  const fieldsLocked = lock.isLocked || (!lock.editing && lock.canEdit);

  const [solicitudes, setSolicitudes] = useState<Solicitudes>(patient.solicitudes || {});
  const [regionAnatomica, setRegionAnatomica] = useState<string>('');
  const [indicacionesPreparacion, setIndicacionesPreparacion] = useState<string>('');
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
      setSolicitudes((prev) => ({ ...prev, imaging: value }));
    } else if (key === 'regionAnatomica') {
      setRegionAnatomica(value);
    } else if (key === 'indicacionesPreparacion') {
      setIndicacionesPreparacion(value);
      setSolicitudes((prev) => ({
        ...prev,
        imagingNotas: prev.imagingNotas || value,
      }));
    }
  };

  const handleSave = () => {
    const updatedSolicitudes: Solicitudes = {
      ...solicitudes,
      imaging: solicitudes.imaging || '',
      imagingNotas:
        solicitudes.imagingNotas ||
        [regionAnatomica ? `Región: ${regionAnatomica}` : '', indicacionesPreparacion]
          .filter(Boolean)
          .join(' · '),
    };

    const actor = actorFromProfile(profile);
    const cleanStudies = parseCleanStudiesArray(updatedSolicitudes.imaging);
    const reqId = cleanStudies.length > 0 ? crypto.randomUUID() : undefined;
    const bodyPayload = {
      __templateId: 'sol_imagen',
      ...(reqId ? { __auxRequestId: reqId } : {}),
      estudios: updatedSolicitudes.imaging || '',
      regionAnatomica: regionAnatomica || 'Según indicación clínica',
      diagnosticoPresuntivo: patient.diagnostico || '',
      indicacionesPreparacion:
        updatedSolicitudes.imagingNotas ||
        indicacionesPreparacion ||
        'Retirar objetos metálicos.',
    };

    const event = makeClinicalEvent({
      type: 'solicitud_radiologia',
      title: 'Solicitud de Imagenología y Radiología',
      body: JSON.stringify(bodyPayload),
      createdBy: actor.actorNombre,
    });

    const updatedEvents = appendClinicalEvent(patient, event);
    const updatedBitacora = appendAudit(patient, {
      ...actor,
      action: 'edicion',
      detalle: 'Registró Solicitud de Imagenología y Radiología',
    });

    if (cleanStudies.length > 0 && reqId) {
      const tenant = tenantService.getActiveTenant();
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', tenant);
      setDoc(doc(db, colName, reqId), {
        tenantId: tenant.id,
        clinicId: tenant.id,
        patientId: patient.id,
        patientNombre: patient.nombreCompleto || patient.nombre,
        type: 'imagenologia',
        studies: cleanStudies,
        priority: 'rutina',
        status: 'pendiente',
        requestedBy: actor.actorNombre,
        requestedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
        notes: updatedSolicitudes.imagingNotas || regionAnatomica || '',
      }).catch((err) => console.error('Error creating digital imaging order:', err));
    }

    try {
      localStorage.removeItem(`mediswift_draft_formato_${patient.id}_sol_imagen`);
      localStorage.removeItem(`mediswift_wip_formato_${patient.id}_sol_imagen`);
      localStorage.setItem(
        `mediswift_patient_formato_${patient.id}_sol_imagen`,
        JSON.stringify(bodyPayload),
      );
    } catch {}

    onSave({
      id: patient.id,
      solicitudes: updatedSolicitudes,
      eventosClinicos: updatedEvents,
      bitacora: updatedBitacora,
    });
    lock.lock();
    printSolicitudImagenologia(
      { ...patient, solicitudes: updatedSolicitudes, eventosClinicos: updatedEvents },
      {
        estudios: updatedSolicitudes.imaging || '',
        regionAnatomica: regionAnatomica || 'Según indicación clínica',
        diagnosticoPresuntivo: patient.diagnostico || '',
        indicacionesPreparacion:
          updatedSolicitudes.imagingNotas ||
          indicacionesPreparacion ||
          'Retirar objetos metálicos.',
      },
      undefined,
      physicianFromProfile(profile),
    );
  };

  const QUICK_IMAGING_STUDIES = [
    { label: '+ Rx Tórax PA/Lat', value: 'Radiografía de Tórax PA y Lateral' },
    { label: '+ Rx Abdomen', value: 'Radiografía de Abdomen simple (de pie y decúbito)' },
    { label: '+ USG Abdominal', value: 'Ultrasonido Abdominal Completo' },
    { label: '+ USG Renal', value: 'Ultrasonido Renal y Vías Urinarias' },
    { label: '+ TAC Cráneo simple', value: 'Tomografía Axial Computarizada (TAC) de Cráneo simple' },
    { label: '+ TAC Abdomen contrastada', value: 'Tomografía Axial Computarizada (TAC) Abdomino-pélvica contrastada' },
    { label: '+ Electrocardiograma', value: 'Electrocardiograma (ECG) de 12 derivaciones' },
  ];

  const handleQuickAddImaging = (studyName: string) => {
    if (fieldsLocked) return;
    const cur = (solicitudes.imaging || '').trim();
    if (cur.toLowerCase().includes(studyName.toLowerCase())) return;
    const nextVal = cur ? `${cur}\n• ${studyName}` : `• ${studyName}`;
    setSolicitudes((prev) => ({ ...prev, imaging: nextVal }));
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

      <HisPanel title="Solicitud de Imagenología">
        <div className="p-4 space-y-4">
          {!fieldsLocked && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Estudios de gabinete rápidos
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_IMAGING_STUDIES.map((st) => (
                  <button
                    key={st.value}
                    type="button"
                    onClick={() => handleQuickAddImaging(st.value)}
                    className="px-3 py-2 min-h-[44px] rounded-lg text-xs font-semibold bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-blue-800 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 transition cursor-pointer"
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <DiagnosticOrderConfigurator
            mode="sol_imagen"
            values={{
              estudios: solicitudes.imaging || '',
              regionAnatomica,
              indicacionesPreparacion,
            }}
            onChange={handleConfiguratorChange}
            readOnly={fieldsLocked}
          />

          <TextArea
            label="Notas adicionales / Proyecciones / Contraste"
            name="imagingNotas"
            value={solicitudes.imagingNotas || ''}
            onChange={handleChange}
            theme={theme}
            rows={3}
            placeholder=""
            readOnly={fieldsLocked}
          />

          {solicitudes.imaging && (
            <div className="text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3">
              <span className={`font-bold ${theme.text}`}>
                Vista previa de lo que se imprimirá en el formato:
              </span>
              <pre className={`mt-1 whitespace-pre-wrap font-sans ${theme.muted}`}>
                {solicitudes.imaging}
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
        initialFormatId="sol_imagen"
        onSavePatient={onSave}
      />
    </div>
  );
}
