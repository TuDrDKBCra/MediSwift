import { useState } from 'react';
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
  const [prevPatient, setPrevPatient] = useState(patient);
  if (prevPatient !== patient) {
    setPrevPatient(patient);
    setSolicitudes(patient.solicitudes || {});
  }
  const [regionAnatomica, setRegionAnatomica] = useState<string>('');
  const [indicacionesPreparacion, setIndicacionesPreparacion] = useState<string>('');
  const [showFormatEditor, setShowFormatEditor] = useState(false);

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
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', tenant);
      setDoc(doc(targetDb, colName, reqId), {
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
    } catch {
      /* ignore localStorage quota errors */
    }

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
              className="his-btn-primary text-sm px-4 py-2 min-h-[44px] flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Confirmar creación e Imprimir Oficial
            </button>
            <button
              type="button"
              onClick={() => setShowFormatEditor(true)}
              className="his-btn-secondary text-sm px-3.5 py-2 min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Editor Avanzado
            </button>
          </div>
        }
      />

      <HisPanel title="Solicitud de Imagenología">
        <div className="p-4 space-y-4">
          {!fieldsLocked && (
            <div className="space-y-2">
              <div
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--ms-muted)' }}
              >
                Estudios de gabinete rápidos
              </div>
              <div className="flex flex-wrap gap-2">
                {QUICK_IMAGING_STUDIES.map((st) => (
                  <button
                    key={st.value}
                    type="button"
                    onClick={() => handleQuickAddImaging(st.value)}
                    style={{
                      backgroundColor: 'var(--ms-surface-alt)',
                      borderColor: 'var(--ms-border)',
                      color: 'var(--ms-text)',
                    }}
                    className="px-3.5 py-2 min-h-[44px] rounded-xl text-sm font-medium border hover:opacity-90 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50 disabled:cursor-not-allowed"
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
            <div
              style={{
                backgroundColor: 'var(--ms-surface-alt)',
                borderColor: 'var(--ms-border)',
              }}
              className="text-sm border rounded-xl p-3.5"
            >
              <span className="font-semibold" style={{ color: 'var(--ms-text)' }}>
                Vista previa de lo que se imprimirá en el formato:
              </span>
              <pre
                className="mt-1.5 whitespace-pre-wrap font-sans text-sm"
                style={{ color: 'var(--ms-muted)' }}
              >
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
