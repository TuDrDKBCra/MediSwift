import React, { useEffect, useState } from 'react';
import type { Patient } from '../../types';
import type { NotaMedicaNom004 } from '../../types/nom004';
import type { UserProfile } from '../../types/auth';
import { logoMedicaCiudadUrl } from '../../assets/brand';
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
} from './historia-clinica';

export interface AcheSwiftHistoriaClinicaSheetProps {
  patient: Patient;
  nota: NotaMedicaNom004;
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
    return () => window.removeEventListener(INSTITUTION_CHANGED_EVENT, onUpdate);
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

  const activeLogo = localInst?.logoUrl || logoMedicaCiudadUrl;
  const activeName = localInst?.name || HOSPITAL_NAME;
  const activeTagline = localInst?.tagline || HOSPITAL_TAGLINE.split('—')[0].trim();
  const currentLogoH = formatSettings.logoHeight || 98;

  const documentContent = (
    <div
      className={`as-doc hc-sheet w-full ${
        printPreviewMode ? 'as-print-preview' : ''
      }`}
    >
      {/* Cabecera membretada oficial */}
      <div className="as-header">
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
        <h2>HISTORIA CLÍNICA</h2>
        <p>
          {activeName}{activeTagline ? ` — ${activeTagline}` : ''}
        </p>
      </div>

      {/* Secciones 1 a 14 */}
      <Section01Identificacion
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
      <LetterSheetCanvas id="print-area">
        {documentContent}
      </LetterSheetCanvas>
    );
  }

  return documentContent;
}
