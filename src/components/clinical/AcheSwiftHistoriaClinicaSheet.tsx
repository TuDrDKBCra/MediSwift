import React, { useEffect, useState } from 'react';
import type { Patient } from '../../types';
import type { NotaMedicaNom004 } from '../../types/nom004';
import type { UserProfile } from '../../types/auth';
import {
  HOSPITAL_NAME,
  HOSPITAL_TAGLINE,
} from '../../constants/hospitalBranding';
import {
  clinicalInstitutionService,
  INSTITUTION_CHANGED_EVENT,
  FORMAT_CHANGED_EVENT,
  type ClinicalInstitution,
  type ClinicalFormatSettings,
} from '../../services/clinicalInstitutionService';
import { tenantService } from '../../services/tenantService';
import {
  isCustomHospitalLogoUrl,
  normalizeSwiftTenantId,
  resolveInitialSessionTenantId,
} from '../../utils/bootBrandingSync';
import { LetterSheetCanvas } from './LetterSheetCanvas';
import {
  useHistoriaClinicaState,
  Section01Identificacion,
  Section02Motivo,
  Section03Padecimiento,
  Section04Heredofamiliares,
  Section05NoPatologicos,
  Section06Patologicos,
  Section07GinecoObstetricos,
  Section08AparatosSistemas,
  Section09ExploracionFisica,
  Section10Estudios,
  Section11Diagnosticos,
  Section12Pronostico,
  Section13Plan,
  Section14Firma,
  // Subsecciones Pediátricas
  SectionPed01bTutor,
  SectionPed04Perinatales,
  SectionPed05AlimentacionDesarrollo,
  SectionPed06Vacunacion,
  SectionPed09ExploracionFisica,
  // Subsecciones Recién Nacido
  SectionRn01bMadre,
  SectionRn02PartoNacimiento,
  SectionRn03ValoracionInmediata,
  SectionRn04TamizajesProfilaxis,
  SectionRn05AlimentacionCuidados,
  SectionRn07ExploracionFisica,
} from './historia-clinica';

export interface AcheSwiftHistoriaClinicaSheetProps {
  patient: Patient;
  nota: NotaMedicaNom004;
  modalidad?: 'adulto' | 'pediatrico' | 'rn';
  onChangeNota?: (updater: (prev: NotaMedicaNom004) => NotaMedicaNom004) => void;
  onChange?: (key: keyof NotaMedicaNom004, value: string) => void;
  onSiniestroChange?: (field: string, value: string) => void;
  onSavePatient?: (partial: Partial<Patient>) => void;
  profile?: UserProfile | null;
  readOnly?: boolean;
  onAutorellenarNeg?: () => void;
  printPreviewMode?: boolean;
  wrapWithCanvas?: boolean;
  institution?: ClinicalInstitution;
}

export function AcheSwiftHistoriaClinicaSheet({
  patient,
  nota,
  modalidad = 'adulto',
  onChangeNota,
  onChange,
  onSiniestroChange,
  onSavePatient,
  profile,
  readOnly = false,
  onAutorellenarNeg: _onAutorellenarNeg,
  printPreviewMode = false,
  wrapWithCanvas = true,
  institution,
}: AcheSwiftHistoriaClinicaSheetProps) {
  const [localInst, setLocalInst] = useState<ClinicalInstitution>(() =>
    institution || clinicalInstitutionService.getActiveInstitution(),
  );

  useEffect(() => {
    if (institution) {
      setLocalInst(institution);
      return;
    }
    const onUpdate = () => setLocalInst(clinicalInstitutionService.getActiveInstitution());
    window.addEventListener(INSTITUTION_CHANGED_EVENT, onUpdate);
    window.addEventListener('mediswift_tenant_changed', onUpdate);
    window.addEventListener('mediswift_branding_updated', onUpdate);
    return () => {
      window.removeEventListener(INSTITUTION_CHANGED_EVENT, onUpdate);
      window.removeEventListener('mediswift_tenant_changed', onUpdate);
      window.removeEventListener('mediswift_branding_updated', onUpdate);
    };
  }, [institution]);

  const [formatSettings, setFormatSettings] = useState<ClinicalFormatSettings>(() =>
    clinicalInstitutionService.getFormatSettings(),
  );

  useEffect(() => {
    const onFmtUpdate = () => setFormatSettings(clinicalInstitutionService.getFormatSettings());
    window.addEventListener(FORMAT_CHANGED_EVENT, onFmtUpdate);
    return () => window.removeEventListener(FORMAT_CHANGED_EVENT, onFmtUpdate);
  }, []);

  const {
    data,
    isMale,
    handleChangeField,
  } = useHistoriaClinicaState(
    patient,
    nota,
    onChangeNota,
    onChange,
    onSiniestroChange,
    onSavePatient,
    profile,
  );

  // Auto-ajuste de carácter del médico según modalidad si aún no está asignado
  useEffect(() => {
    if (!data.med_caracter) {
      if (modalidad === 'pediatrico') {
        handleChangeField('med_caracter', 'Médico Pediatra');
      } else if (modalidad === 'rn') {
        handleChangeField('med_caracter', 'Médico Neonatólogo / Pediatra');
      }
    }
  }, [modalidad, data.med_caracter, handleChangeField]);

  const activeTenantId = normalizeSwiftTenantId(
    institution?.id || tenantService.getActiveTenant()?.id || localInst?.id || resolveInitialSessionTenantId(),
  );
  const activeLogo = isCustomHospitalLogoUrl(localInst?.logoUrl)
    ? localInst.logoUrl
    : activeTenantId === 'mediswift-flagship'
      ? '/logo-mediswift.png'
      : '';
  const activeName = localInst?.name || HOSPITAL_NAME;
  const activeTagline = localInst?.tagline || HOSPITAL_TAGLINE.split('—')[0].trim();
  const currentLogoH = formatSettings.logoHeight || 98;

  // Título y modalidad
  let docTitle = 'HISTORIA CLÍNICA';
  const docSubtitle: string | null = null;
  let docKind = 'hc';

  if (modalidad === 'pediatrico') {
    docTitle = 'HISTORIA CLÍNICA PEDIÁTRICA';
    docKind = 'hc_ped';
  } else if (modalidad === 'rn') {
    docTitle = 'HISTORIA CLÍNICA · RECIÉN NACIDO';
    docKind = 'hc_rn';
  }

  const documentContent = (
    <div
      className={`as-doc hc-sheet w-full ${
        printPreviewMode ? 'as-print-preview' : ''
      }`}
      id={modalidad === 'rn' ? 'doc_hc_rn' : modalidad === 'pediatrico' ? 'doc_hc_ped' : 'doc_hc'}
      data-doc-kind={docKind}
    >
      {/* Cabecera membretada oficial */}
      <div className="as-header">
        {activeLogo ? (
          <div className="flex justify-center mb-1">
            <img
              src={activeLogo}
              alt={activeName}
              style={{
                height: `${currentLogoH}px`,
                maxHeight: `${currentLogoH + 12}px`,
                maxWidth: '380px',
                width: 'auto',
                objectFit: 'contain',
              }}
            />
          </div>
        ) : null}
        <h2>{docTitle}</h2>
        {docSubtitle && (
          <div
            className="sub"
            style={{
              margin: '-4px 0 10px',
              color: modalidad === 'rn' ? '#0f766e' : '#1e3a8a',
              fontWeight: 600,
              fontSize: '12px',
              textAlign: 'center',
            }}
          >
            {docSubtitle}
          </div>
        )}
        <p>
          {activeName}{activeTagline ? ` — ${activeTagline}` : ''}
        </p>
      </div>

      {/* 1. Ficha de Identificación Compartida */}
      <Section01Identificacion
        data={data}
        onChangeField={handleChangeField}
        readOnly={readOnly}
        printPreviewMode={printPreviewMode}
      />

      {/* MODALIDAD RECIÉN NACIDO */}
      {modalidad === 'rn' && (
        <>
          <SectionRn01bMadre
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <SectionRn02PartoNacimiento
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <SectionRn03ValoracionInmediata
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <SectionRn04TamizajesProfilaxis
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <SectionRn05AlimentacionCuidados
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <Section02Motivo
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <Section03Padecimiento
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <SectionRn07ExploracionFisica
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
        </>
      )}

      {/* MODALIDAD PEDIÁTRICA */}
      {modalidad === 'pediatrico' && (
        <>
          <SectionPed01bTutor
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <Section02Motivo
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <Section03Padecimiento
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <SectionPed04Perinatales
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <SectionPed05AlimentacionDesarrollo
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <SectionPed06Vacunacion
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <Section04Heredofamiliares
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <Section06Patologicos
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <SectionPed09ExploracionFisica
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
        </>
      )}

      {/* MODALIDAD ADULTO (ESTÁNDAR) */}
      {modalidad === 'adulto' && (
        <>
          <Section02Motivo
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <Section03Padecimiento
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <Section04Heredofamiliares
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <Section05NoPatologicos
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <Section06Patologicos
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <Section07GinecoObstetricos
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
            isMale={isMale}
          />
          <Section08AparatosSistemas
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          <Section09ExploracionFisica
            data={data}
            onChangeField={handleChangeField}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
        </>
      )}

      {/* Secciones finales compartidas: Estudios, Diagnósticos, Pronóstico, Plan, Firma */}
      <Section10Estudios
        data={data}
        onChangeField={handleChangeField}
        readOnly={readOnly}
        printPreviewMode={printPreviewMode}
        patient={patient}
      />
      <Section11Diagnosticos
        data={data}
        onChangeField={handleChangeField}
        readOnly={readOnly}
        printPreviewMode={printPreviewMode}
      />
      <Section12Pronostico
        data={data}
        onChangeField={handleChangeField}
        readOnly={readOnly}
        printPreviewMode={printPreviewMode}
      />
      <Section13Plan
        data={data}
        onChangeField={handleChangeField}
        readOnly={readOnly}
        printPreviewMode={printPreviewMode}
      />
      <Section14Firma
        data={data}
        onChangeField={handleChangeField}
        readOnly={readOnly}
        printPreviewMode={printPreviewMode}
      />
    </div>
  );

  if (wrapWithCanvas) {
    return (
      <LetterSheetCanvas
        id="print-area"
        docId="historia_clinica"
        patientId={patient.id}
        institutionId={activeTenantId}
        enableInlineEdit={!readOnly}
        actor={{
          uid: profile?.uid || 'editor',
          name: profile?.nombre || 'Médico en Turno',
          role: profile?.role,
          cedula: profile?.cedulaProfesional,
        }}
      >
        {documentContent}
      </LetterSheetCanvas>
    );
  }

  return documentContent;
}
