import React from 'react';
import type { Patient } from '../../types';
import type { NotaMedicaNom004 } from '../../types/nom004';
import type { UserProfile } from '../../types/auth';
import { logoMedicaCiudadUrl } from '../../assets/brand';
import {
  HOSPITAL_NAME,
  HOSPITAL_TAGLINE,
} from '../../constants/hospitalBranding';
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
  onAutorellenarNeg,
  printPreviewMode = false,
  wrapWithCanvas = true,
}: AcheSwiftHistoriaClinicaSheetProps) {
  const {
    data,
    isMale,
    handleChangeField,
    handleAutorellenarNegativo,
  } = useHistoriaClinicaState(
    patient,
    nota,
    onChangeNota,
    onChange,
    onSiniestroChange,
    onSavePatient,
    profile,
  );

  const handleFillNegatives = () => {
    handleAutorellenarNegativo();
    if (onAutorellenarNeg) {
      onAutorellenarNeg();
    }
  };

  const documentContent = (
    <div
      className={`as-doc hc-sheet w-full ${
        printPreviewMode ? 'as-print-preview' : ''
      }`}
    >
      {/* Botón discreto de Autollenado Negativo en modo edición */}
      {!printPreviewMode && !readOnly && (
        <div className="flex justify-end mb-2 print:hidden no-print">
          <button
            type="button"
            onClick={handleFillNegatives}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-blue-50 text-[#1F4E79] hover:bg-blue-100 border border-blue-200 text-xs font-semibold shadow-sm transition"
            title="Rellena campos vacíos con valores negativos estándar sin sobrescribir los existentes"
          >
            <span>🪄</span>
            <span>Autollenado Negativo (No destructivo)</span>
          </button>
        </div>
      )}

      {/* Cabecera membretada oficial */}
      <div className="as-header">
        <div className="flex justify-center mb-1">
          <img
            src={logoMedicaCiudadUrl}
            alt={HOSPITAL_NAME}
            style={{ maxHeight: '72px', width: 'auto' }}
          />
        </div>
        <h2>HISTORIA CLÍNICA</h2>
        <p>
          {HOSPITAL_NAME} — {HOSPITAL_TAGLINE.split('—')[0].trim()}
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
