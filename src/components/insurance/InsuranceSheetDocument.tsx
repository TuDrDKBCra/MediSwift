import type { Patient } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { NotaMedicaNom004 } from '../../types/nom004';
import type { InsuranceTemplate } from '../../types/insuranceTemplate';
import { LetterSheetCanvas } from '../clinical/LetterSheetCanvas';
import { buildInformeExportFromHc } from '../../utils/informeAcheSwiftParity';
import { fillTemplateField } from '../../utils/resolveMappedHcValue';
import { HOSPITAL_ADDRESS, HOSPITAL_LOCATION, HOSPITAL_NAME, HOSPITAL_PHONE } from '../../constants/hospitalBranding';
import { logoMedicaCiudadUrl } from '../../assets/brand';
import { formatFechaLargaEs } from '../../utils/resumenEngine';

interface Props {
  template: InsuranceTemplate;
  patient: Patient;
  profile?: UserProfile | null;
  nota?: NotaMedicaNom004 | null;
}

export function InsuranceSheetDocument({ template, patient, profile, nota }: Props) {
  const data = buildInformeExportFromHc(patient, profile, nota);
  const fecha = formatFechaLargaEs(data.clinica.fecha_hc || patient.fechaIngreso, patient.horaRecepcion);
  const filled = template.fields.map((field) => ({
    id: field.id,
    label: field.label,
    value: fillTemplateField(field, patient, profile, nota),
    multiline: Boolean(field.multiline),
  }));

  return (
    <LetterSheetCanvas showMarginControls={false} className="mx-auto">
      <div className="as-doc hc-sheet w-full bg-white text-slate-900">
        <header className="as-header text-center border-b-2 border-[#1F4E79] pb-3 mb-4">
          <img src={logoMedicaCiudadUrl} alt="" className="h-12 w-auto object-contain mx-auto mb-1" />
          <p className="text-[10px] font-black uppercase tracking-widest text-[#1F4E79]">
            {template.name || patient.aseguradora || 'Informe de aseguradora'}
          </p>
          <h1 className="text-sm sm:text-base font-black text-slate-900 leading-tight mt-1">
            INFORME MÉDICO OFICIAL DE ATENCIÓN Y RESUMEN CLÍNICO
          </h1>
          <p className="text-[10px] text-slate-500 italic">
            {HOSPITAL_NAME} · {HOSPITAL_LOCATION}
          </p>
        </header>

        <div className="as-grid as-g2 mb-4 p-3 rounded border border-slate-300 bg-slate-50 text-[11px]">
          <div className="as-field">
            <label>Paciente</label>
            <div className="as-val font-bold">{data.paciente.nombre || '—'}</div>
          </div>
          <div className="as-field">
            <label>Edad</label>
            <div className="as-val font-bold">{data.paciente.edad || '—'}</div>
          </div>
          <div className="as-field">
            <label>Aseguradora</label>
            <div className="as-val font-bold">{patient.aseguradora || template.insurerKey}</div>
          </div>
          <div className="as-field">
            <label>Fecha</label>
            <div className="as-val font-bold">{fecha}</div>
          </div>
          {data.aseguradora.n_siniestro ? (
            <div className="as-field">
              <label>Siniestro</label>
              <div className="as-val font-bold">{data.aseguradora.n_siniestro}</div>
            </div>
          ) : null}
          {data.aseguradora.n_poliza ? (
            <div className="as-field">
              <label>Póliza</label>
              <div className="as-val font-bold">{data.aseguradora.n_poliza}</div>
            </div>
          ) : null}
        </div>

        <div className="space-y-3 text-[12.5px] leading-relaxed text-slate-800">
          {filled.length === 0 ? (
            <p className="text-slate-500">Este formato todavía no tiene campos. Agréguelos en Aseguradoras.</p>
          ) : (
            filled.map((field) => (
              <section key={field.id} className="as-sec">
                <p className="as-block-label">{field.label}</p>
                <p className={`as-block-body whitespace-pre-wrap ${field.multiline ? 'min-h-[2.5rem]' : ''}`}>
                  {field.value || '—'}
                </p>
              </section>
            ))
          )}
        </div>

        <div className="mt-10 text-center text-[11px]">
          <div className="border-t border-slate-800 w-56 mx-auto" />
          <p className="font-black mt-1.5">{data.medico.nombre || '—'}</p>
          {data.medico.cedula ? (
            <p className="text-slate-600">Cédula Profesional: {data.medico.cedula}</p>
          ) : null}
          {data.medico.especialidad && data.medico.especialidad !== 'Médico General' ? (
            <p className="text-slate-500">{data.medico.especialidad}</p>
          ) : null}
        </div>

        <footer className="mt-8 pt-3 border-t border-slate-300 text-[9px] text-slate-500 text-center">
          {HOSPITAL_NAME} · {HOSPITAL_ADDRESS} · {HOSPITAL_PHONE}
        </footer>
      </div>
    </LetterSheetCanvas>
  );
}
