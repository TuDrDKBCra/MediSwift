import React, { useEffect, useState } from 'react';
import type { BaseSectionProps } from './types';
import { useHospitalDoctors } from '../../../hooks/useHospitalDoctors';
import {
  HOSPITAL_NAME,
  HOSPITAL_ADDRESS,
  HOSPITAL_PHONE,
} from '../../../constants/hospitalBranding';
import {
  clinicalInstitutionService,
  INSTITUTION_CHANGED_EVENT,
  type ClinicalInstitution,
} from '../../../services/clinicalInstitutionService';

export const Section14Firma: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
  sectionNumber = '14',
}) => {
  const [inst, setInst] = useState<ClinicalInstitution>(() =>
    clinicalInstitutionService.getActiveInstitution(),
  );
  const { doctors } = useHospitalDoctors();

  useEffect(() => {
    const onUpdate = () => {
      const next = clinicalInstitutionService.getActiveInstitution();
      setInst(next);
    };
    window.addEventListener(INSTITUTION_CHANGED_EVENT, onUpdate);
    return () => window.removeEventListener(INSTITUTION_CHANGED_EVENT, onUpdate);
  }, []);

  const estabName = data.med_estab !== undefined ? data.med_estab : (inst.name || HOSPITAL_NAME);
  const estabAddress = data.med_dom !== undefined ? data.med_dom : (inst.address ?? HOSPITAL_ADDRESS);
  const estabPhone = inst.phone ?? HOSPITAL_PHONE;
  const estabClues = data.med_clues !== undefined ? (data.med_clues as string) : (inst.clues || '');

  return (
    <div className="as-section-group" id="sec-firma">
      <div className="as-sec">{sectionNumber}. MÉDICO TRATANTE</div>

      {!printPreviewMode && (
        <div className="text-[10px] text-slate-500 py-1 px-2 italic print:hidden">
          Información del médico tratante y datos institucionales del expediente clínico
        </div>
      )}

      <div className="as-firma-box">
        {/* Columna 1: DATOS DEL MÉDICO */}
        <div className="as-firma-col">
          <div className="flex items-center gap-1.5 mb-2.5">
            <h3 style={{ fontSize: '11px', fontWeight: 800, margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>DATOS DEL MÉDICO</h3>
          </div>

          {!printPreviewMode && (
            <div className="med-firmante-wrap no-print mb-2.5">
              <label htmlFor="med_firmante_select" style={{ fontSize: '10px', fontWeight: 800, color: '#1e3a8a', display: 'block', marginBottom: '4px' }}>
                Médico / Médica que firma
              </label>
              <select
                id="med_firmante_select"
                name="med_firmante_id"
                className="med-firmante-select"
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1.5px solid #93c5fd',
                  borderRadius: '8px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  background: '#f0f9ff',
                  color: '#0f172a',
                  marginBottom: '4px',
                  boxSizing: 'border-box',
                }}
                value={data.med_firmante_id || ''}
                disabled={readOnly}
                onChange={(e) => {
                  const id = e.target.value;
                  onChangeField('med_firmante_id', id);
                  const doc = doctors.find((d) => d.id === id);
                  if (doc) {
                    onChangeField('med_nombre', doc.nombre);
                    if (doc.cedula) onChangeField('med_cedula', doc.cedula);
                    if (doc.caracter) onChangeField('med_caracter', doc.caracter);
                    if (doc.universidad) onChangeField('med_universidad', doc.universidad);
                  }
                }}
              >
                <option value="">— Seleccione médico firmante —</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nombre}{d.cedula ? ` · Céd. ${d.cedula}` : ''}{d.caracter ? ` (${d.caracter})` : ''}
                  </option>
                ))}
              </select>
              <div style={{ fontSize: '10px', color: '#64748b', marginBottom: '8px', lineHeight: '1.35' }}>
                Catálogo en Configuración &gt; Médicos firmantes. Rellena automáticamente nombre, cédula y universidad.
              </div>
            </div>
          )}

          <label>Médico(a) que firma</label>
          {printPreviewMode ? (
            <div className="as-val font-semibold text-slate-900">{data.med_nombre || '—'}</div>
          ) : (
            <input
              type="text"
              name="med_nombre"
              placeholder=""
              value={data.med_nombre || ''}
              disabled={readOnly}
              onChange={(e) => onChangeField('med_nombre', e.target.value)}
            />
          )}

          <label>Cédula profesional</label>
          {printPreviewMode ? (
            <div className="as-val">{data.med_cedula || '—'}</div>
          ) : (
            <input
              type="text"
              name="med_cedula"
              placeholder=""
              value={data.med_cedula || ''}
              disabled={readOnly}
              onChange={(e) => onChangeField('med_cedula', e.target.value)}
            />
          )}

          <label>Universidad de egreso (opcional)</label>
          {printPreviewMode ? (
            <div className="as-val">{data.med_universidad || '—'}</div>
          ) : (
            <input
              type="text"
              name="med_universidad"
              placeholder=""
              value={data.med_universidad || ''}
              disabled={readOnly}
              onChange={(e) => onChangeField('med_universidad', e.target.value)}
            />
          )}

          <label>Carácter / Especialidad</label>
          {printPreviewMode ? (
            <div className="as-val">{data.med_caracter || '—'}</div>
          ) : (
            <input
              type="text"
              name="med_caracter"
              placeholder=""
              value={data.med_caracter || ''}
              disabled={readOnly}
              onChange={(e) => onChangeField('med_caracter', e.target.value)}
            />
          )}

          <label>Firma</label>
          <div className="mt-6 text-center">
            <div className="border-b border-slate-700 w-48 mx-auto" />
            <div className="text-[10px] text-slate-600 mt-1 font-mono">
              {data.med_firma || 'Firma del Médico'}
            </div>
          </div>
        </div>

        {/* Columna 2: DATOS DEL ESTABLECIMIENTO */}
        <div className="as-firma-col">
          <h4>DATOS DEL ESTABLECIMIENTO</h4>

          <label>Fecha y hora de elaboración</label>
          {printPreviewMode ? (
            <div className="as-val">{data.med_fecha || '—'}</div>
          ) : (
            <input
              type="datetime-local"
              name="med_fecha"
              value={data.med_fecha || ''}
              disabled={readOnly}
              onChange={(e) => onChangeField('med_fecha', e.target.value)}
            />
          )}

          <label>Establecimiento / Consultorio</label>
          {printPreviewMode ? (
            <div className="as-val">{estabName}</div>
          ) : (
            <input
              type="text"
              name="med_estab"
              value={estabName}
              disabled={readOnly}
              onChange={(e) => onChangeField('med_estab', e.target.value)}
            />
          )}

          <label>Clave CLUES</label>
          {printPreviewMode ? (
            <div className="as-val">{estabClues || '—'}</div>
          ) : (
            <input
              type="text"
              name="med_clues"
              placeholder=""
              value={estabClues}
              disabled={readOnly}
              onChange={(e) => onChangeField('med_clues', e.target.value)}
            />
          )}

          <label>Domicilio del establecimiento</label>
          {printPreviewMode ? (
            <div className="as-val text-[11px]">{estabAddress}</div>
          ) : (
            <input
              type="text"
              name="med_dom"
              value={estabAddress}
              disabled={readOnly}
              onChange={(e) => onChangeField('med_dom', e.target.value)}
            />
          )}

          <label>Sello (si aplica)</label>
          <div className="h-16 border border-dashed border-slate-300 rounded flex items-center justify-center text-[10px] text-slate-400 bg-white">
            {data.med_sello && !data.med_sello.toLowerCase().includes('espacio para sello') ? data.med_sello : ''}
          </div>
        </div>
      </div>

      {/* Pie de página institucional */}
      <div className="as-footer text-center" style={{ marginTop: '14px', paddingTop: '8px', borderTop: '1.5px solid #1F4E79' }}>
        <div className="font-bold text-slate-800 text-[11px] uppercase tracking-wide">
          {estabName || 'MediSwift Clinical Platform'}
        </div>
        {(estabPhone || estabAddress) && (
          <div className="text-[9px] text-slate-500 mt-0.5">
            {[estabPhone, estabAddress ? `Dirección: ${estabAddress}` : ''].filter(Boolean).join(' · ')}
          </div>
        )}
      </div>
    </div>
  );
};
