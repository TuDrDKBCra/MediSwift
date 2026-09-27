import { SmartTextarea } from './SmartTextarea';
import type { Patient } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { NotaMedicaNom004 } from '../../types/nom004';
import { logoMedicaCiudadUrl } from '../../assets/brand';
import {
  HOSPITAL_NAME,
  HOSPITAL_TAGLINE,
} from '../../constants/hospitalBranding';
import { ageLabel } from '../../utils/patientAge';
import { displayFolio } from '../../utils/patientFolio';
import { formatReceptionDateTime } from '../../utils/datetime';

interface Props {
  patient: Patient;
  nota: NotaMedicaNom004;
  profile?: UserProfile | null;
  onChange: (key: keyof NotaMedicaNom004, value: string) => void;
  onSiniestroChange: (field: string, value: string) => void;
  readOnly?: boolean;
}

function txt(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return '';
}

function Field({
  label,
  value,
  onChange,
  rows,
  readOnly,
  full,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  rows?: number;
  readOnly?: boolean;
  full?: boolean;
}) {
  return (
    <div className={`as-field ${full ? 'as-full' : ''}`}>
      <label>{label}</label>
      {rows && rows > 1 ? (
        <SmartTextarea
          value={value}
          rows={rows}
          readOnly={readOnly || !onChange}
          onChange={(e) => onChange?.(e.target.value)}
        />
      ) : (
        <input
          type="text"
          value={value}
          readOnly={readOnly || !onChange}
          onChange={(e) => onChange?.(e.target.value)}
        />
      )}
    </div>
  );
}

function Block({
  label,
  value,
  onChange,
  readOnly,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  readOnly?: boolean;
  rows?: number;
}) {
  return (
    <>
      <div className="as-block-label">{label}</div>
      <div className="as-block-body">
        <SmartTextarea
          value={value || ''}
          rows={rows}
          readOnly={readOnly}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </>
  );
}

export function AcheSwiftHistoriaClinicaSheet({
  patient,
  nota,
  profile,
  onChange,
  onSiniestroChange,
  readOnly,
}: Props) {
  const { fecha, hora } = formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion);
  const sexo =
    patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : patient.sexo || '—';
  
  const sv = patient.signosVitales || {};
  const soma = nota.somatometria || {};

  return (
    <div className="as-doc hc-sheet w-full max-w-[1020px] mx-auto p-4 sm:p-6">
      <div className="as-header">
        <img src={logoMedicaCiudadUrl} alt={HOSPITAL_NAME} />
        <h2>HISTORIA CLÍNICA</h2>
        <p>
          {HOSPITAL_NAME} — {HOSPITAL_TAGLINE.split('—')[0].trim()}
        </p>
      </div>

      <div className="as-sec">1. Ficha de identificación</div>
      <div className="as-grid as-g3">
        <Field label="Nombre completo" value={patient.nombre || '—'} readOnly />
        <Field label="Edad y sexo" value={`${ageLabel(patient)} · ${sexo}`} readOnly />
        <Field label="Aseguradora" value={patient.aseguradora || 'Particular'} readOnly />
      </div>
      <div className="as-grid as-g4">
        <Field label="Folio" value={displayFolio(patient)} readOnly />
        <Field label="Fecha" value={fecha} readOnly />
        <Field label="Hora" value={hora} readOnly />
        <Field label="Póliza / Siniestro" value={patient.poliza || patient.siniestro ? `${patient.poliza || '—'} / ${patient.siniestro || '—'}` : 'N/A'} readOnly />
      </div>
      <div className="as-grid as-g2">
        <Field label="No. Siniestro" value={nota.siniestro?.nSiniestro || ''} onChange={(v) => onSiniestroChange('nSiniestro', v)} readOnly={readOnly} />
        <Field label="No. Reporte" value={nota.siniestro?.nReporte || ''} onChange={(v) => onSiniestroChange('nReporte', v)} readOnly={readOnly} />
      </div>

      <div className="as-sec">2. Motivo de consulta</div>
      <Block label="Sintomatología inicial" value={nota.motivoConsulta} onChange={(v) => onChange('motivoConsulta', v)} readOnly={readOnly} />

      <div className="as-sec">3. Padecimiento actual</div>
      <Block label="Evolución y estado actual" value={nota.padecimientoActual} onChange={(v) => onChange('padecimientoActual', v)} readOnly={readOnly} rows={5} />

      <div className="as-sec">4. Antecedentes heredo-familiares</div>
      <Block label="Enfermedades crónicas, cáncer, genéticas" value={nota.antecedentesHeredofamiliares} onChange={(v) => onChange('antecedentesHeredofamiliares', v)} readOnly={readOnly} />

      <div className="as-sec">5. Antecedentes personales patológicos</div>
      <Block label="Enfermedades, cirugías, traumatismos, transfusiones" value={nota.antecedentesPersonalesPatologicos} onChange={(v) => onChange('antecedentesPersonalesPatologicos', v)} readOnly={readOnly} />

      <div className="as-sec">6. Antecedentes no patológicos</div>
      <Block label="Alergias, tabaquismo, alcoholismo, toxicomanías" value={nota.antecedentesPersonalesNoPatologicos} onChange={(v) => onChange('antecedentesPersonalesNoPatologicos', v)} readOnly={readOnly} />

      <div className="as-sec">7. Signos vitales y somatometría</div>
      <div className="as-sv">
        <Field label="Peso (kg)" value={txt(soma.peso || (sv as any).peso)} onChange={(v) => onChange('somatometria', { ...soma, peso: v } as any)} readOnly={readOnly} />
        <Field label="Talla (m)" value={txt(soma.talla)} onChange={(v) => onChange('somatometria', { ...soma, talla: v } as any)} readOnly={readOnly} />
        <Field label="IMC" value={txt(soma.imc)} onChange={(v) => onChange('somatometria', { ...soma, imc: v } as any)} readOnly={readOnly} />
        <Field label="TA (mmHg)" value={txt(sv.ta)} readOnly />
        <Field label="FC (lpm)" value={txt(sv.fc)} readOnly />
        <Field label="FR (rpm)" value={txt(sv.fr)} readOnly />
        <Field label="Temp (°C)" value={txt(sv.temp)} readOnly />
        <Field label="SpO2 (%)" value={txt(sv.satO2)} readOnly />
      </div>

      <div className="as-sec">8. Exploración física</div>
      <Block label="Inspección, palpación, percusión, auscultación" value={nota.exploracionFisica} onChange={(v) => onChange('exploracionFisica', v)} readOnly={readOnly} rows={5} />

      <div className="as-sec">9. Interrogatorio por aparatos y sistemas</div>
      <Block label="Revisión generalizada" value={nota.interrogatorioAparatosSistemas} onChange={(v) => onChange('interrogatorioAparatosSistemas', v)} readOnly={readOnly} />

      <div className="as-sec">10. Estudios auxiliares y de gabinete</div>
      <Block label="Resultados previos y solicitados" value={nota.estudiosAuxiliares} onChange={(v) => onChange('estudiosAuxiliares', v)} readOnly={readOnly} />

      <div className="as-sec">11. Diagnóstico(s)</div>
      <Block label="Diagnósticos clínicos y presuntivos" value={nota.diagnostico} onChange={(v) => onChange('diagnostico', v)} readOnly={readOnly} />

      <div className="as-sec">12. Plan de tratamiento y manejo</div>
      <Block label="Prescripciones, indicaciones y cuidados" value={nota.tratamientoPlan} onChange={(v) => onChange('tratamientoPlan', v)} readOnly={readOnly} rows={5} />

      <div className="as-sec">13. Pronóstico</div>
      <Block label="Reservado, bueno para la vida/función, etc." value={nota.pronostico} onChange={(v) => onChange('pronostico', v)} readOnly={readOnly} rows={2} />

      <div className="as-grid as-g2" style={{ border: 'none', marginTop: 22 }}>
        <div className="text-center pt-6">
          <div className="border-t border-slate-800 w-[80%] mx-auto" />
          {profile?.nombre ? <div className="mt-1 font-bold text-[12px]">{profile.nombre}</div> : null}
          {profile?.cedulaProfesional ? (
            <div className="text-[10px] text-slate-600">Cédula: {profile.cedulaProfesional}</div>
          ) : null}
          <div className="text-[11px] text-slate-600 mt-0.5">Médico tratante</div>
        </div>
        <div className="text-center pt-6">
          <div className="border-t border-slate-800 w-[80%] mx-auto" />
          <div className="text-[11px] text-slate-600 mt-1.5">Sello de la institución</div>
        </div>
      </div>
    </div>
  );
}
