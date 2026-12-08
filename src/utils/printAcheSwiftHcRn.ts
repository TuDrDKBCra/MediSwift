import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { NotaMedicaNom004 } from '../types/nom004';
import { parseNotaFromPatient } from '../types/nom004';
import { clinicalNameParts } from './pdfFormHelpers';
import { ageLabel } from './patientAge';
import { resolveClinicalDoctor } from './resolveClinicalDoctor';
import { resolvePatientInsurerForFileName } from './clinicalFileName';
import {
  asBlock,
  asEntitySignatureBox,
  asFooter,
  asHeader,
  escapeHtml,
  formatPrintDateYYYYMMDD,
  formatPrintVital,
  openAsDocWin,
  sanitizePrintFolio,
} from './printOfficialClinical';

function renderField(label: string, value?: unknown, full = false): string {
  const v = value != null && String(value).trim() ? String(value) : '—';
  return `<div class="as-field ${full ? 'as-span-full' : ''}"><label>${escapeHtml(label)}</label><div class="val">${escapeHtml(v)}</div></div>`;
}

export function printAcheSwiftHcRn(
  patient: Patient,
  notaIn?: NotaMedicaNom004,
  profile?: UserProfile | null,
): void {
  const nota =
    notaIn ||
    parseNotaFromPatient(
      patient.historiaClinicaNom004,
      typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
    );
  const acheData: Record<string, unknown> = {
    ...((patient.acheSwift?.data as Record<string, unknown>) || {}),
    ...((nota.acheSwiftData || {}) as Record<string, unknown>),
  };
  const sv = patient.signosVitales || {};
  const soma = nota.somatometria || {};
  const parts = clinicalNameParts(patient);

  const apellidoPaterno = (acheData.apellido_paterno as string) || parts.apellidoPaterno || '';
  const apellidoMaterno = (acheData.apellido_materno as string) || parts.apellidoMaterno || '';
  const nombres = (acheData.nombres as string) || parts.nombres || patient.nombre || '';
  const edad = (acheData.edad as string) || ageLabel(patient) || (patient.edad != null ? `${patient.edad} años` : '—');
  const genero =
    (acheData.genero as string) ||
    (patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : patient.sexo || '—');
  const curp = (acheData.curp as string) || patient.curp || '—';
  const alergias =
    (acheData.alergias_lista as string) ||
    (acheData.app_alergias as string) ||
    nota.alergias ||
    patient.alergias ||
    'No referido';

  const pesoAct = acheData.peso ?? soma.peso ?? (sv as { peso?: string }).peso;
  const tallaAct = acheData.talla ?? soma.talla ?? (sv as { talla?: string }).talla;
  const fcAct = acheData.fc ?? sv.fc;
  const frAct = acheData.fr ?? sv.fr;
  const tempAct = acheData.temp ?? sv.temp;
  const sato2Act = acheData.sato2 ?? sv.satO2;

  const docFirmante = resolveClinicalDoctor({
    patient,
    nota,
    acheData,
    profile,
  });

  const body = `
    ${asHeader('HISTORIA CLÍNICA · RECIÉN NACIDO')}

    <div class="as-sec" data-block="identificacion_paciente">1. FICHA DE IDENTIFICACIÓN</div>
    <div class="as-grid as-g3" data-block="identificacion_paciente">
      ${renderField('Apellido paterno', apellidoPaterno)}
      ${renderField('Apellido materno', apellidoMaterno)}
      ${renderField('Nombre(s)', nombres)}
    </div>
    <div class="as-grid as-g6" data-block="identificacion_paciente">
      ${renderField('Folio', sanitizePrintFolio(patient))}
      ${renderField('Fecha de elaboración', formatPrintDateYYYYMMDD((acheData.fecha_hc as string) || patient.fechaIngreso, patient.createdAt))}
      ${renderField('CURP / ID', curp)}
      ${renderField('Edad', edad)}
      ${renderField('Sexo', genero)}
      ${renderField('Cuarto / Servicio', (acheData.servicio as string) || patient.camaLabel || patient.habitacion)}
    </div>
    <div class="as-grid" data-block="identificacion_paciente">
      ${renderField('Fecha de nacimiento', (acheData.fnac as string) || patient.fechaNacimiento)}
      ${renderField('Alergias conocidas', alergias, true)}
    </div>

    <div class="as-sec" data-block="datos_madre">1b. DATOS DE LA MADRE</div>
    <div class="as-grid as-g3" data-block="datos_madre">
      ${renderField('Nombre de la madre', acheData.rn_madre_nombre)}
      ${renderField('Edad materna', acheData.rn_madre_edad)}
      ${renderField('Gesta / Para / Abortos / Cesáreas', acheData.rn_gesta)}
      ${renderField('Grupo y Rh materno', acheData.rn_madre_grupo)}
      ${renderField('Control prenatal', acheData.rn_cpn)}
      ${renderField('Patologías maternas', acheData.rn_madre_pat)}
      ${renderField('Medicamentos / exposiciones en el embarazo', acheData.rn_madre_meds, true)}
    </div>

    <div class="as-sec" data-block="parto_nacimiento">2. DATOS DEL PARTO Y NACIMIENTO</div>
    <div class="as-grid as-g3" data-block="parto_nacimiento">
      ${renderField('Fecha y hora de nacimiento', acheData.rn_fecha_nac)}
      ${renderField('Lugar del nacimiento', acheData.rn_lugar)}
      ${renderField('Tipo de parto', acheData.rn_parto)}
      ${renderField('Presentación', acheData.rn_presentacion)}
      ${renderField('Líquido amniótico', acheData.rn_la)}
      ${renderField('Edad gestacional (sem + días)', acheData.rn_eg)}
      ${renderField('Peso al nacer (g)', acheData.rn_peso)}
      ${renderField('Longitud (cm)', acheData.rn_talla)}
      ${renderField('Perímetro cefálico (cm)', acheData.rn_pc)}
      ${renderField('Clasificación peso/EG', acheData.rn_clasif)}
    </div>

    <div class="as-sec" data-block="valoracion_rn">3. VALORACIÓN INMEDIATA DEL RN</div>
    <div class="as-sub">APGAR y valoración respiratoria (Silverman-Andersen)</div>
    <div class="as-grid as-g3" data-block="valoracion_rn">
      ${renderField('APGAR 1 min', acheData.rn_apgar1)}
      ${renderField('APGAR 5 min', acheData.rn_apgar5)}
      ${renderField('APGAR 10 min (si aplica)', acheData.rn_apgar10)}
      ${renderField('Silverman-Andersen', acheData.rn_silverman)}
      ${renderField('Reanimación', acheData.rn_reanim)}
      ${renderField('Método EG clínica', acheData.rn_metodo_eg)}
      ${renderField('Observaciones de la reanimación / transición', acheData.rn_reanim_obs, true)}
    </div>

    <div class="as-sec" data-block="tamizajes">4. TAMIZAJES Y PROFILAXIS</div>
    <div class="as-grid as-g3" data-block="tamizajes">
      ${renderField('Vitamina K', acheData.rn_vitk)}
      ${renderField('Profilaxis oftálmica', acheData.rn_oftal)}
      ${renderField('BCG / Hep B (si aplica)', acheData.rn_vacunas_nac)}
      ${renderField('Tamiz metabólico', acheData.rn_tamiz_met)}
      ${renderField('Tamiz auditivo', acheData.rn_tamiz_aud)}
      ${renderField('Tamiz cardiaco (SpO₂)', acheData.rn_tamiz_card)}
      ${renderField('Resultados / observaciones de tamiz', acheData.rn_tamiz_obs, true)}
    </div>

    <div class="as-sec" data-block="cuidados_rn">5. ALIMENTACIÓN Y CUIDADOS DEL RECIÉN NACIDO</div>
    <div class="as-grid as-g2" data-block="cuidados_rn">
      ${renderField('Lactancia / alimentación', acheData.rn_lactancia)}
      ${renderField('Primera micción / meconio', acheData.rn_orina_mec)}
      ${renderField('Cuidados / alojamiento conjunto / incubadora', acheData.rn_cuidados, true)}
    </div>

    ${asBlock('6. MOTIVO DE CONSULTA', (acheData.motivo as string) || nota.motivoConsulta, 'motivo')}
    ${asBlock('7. PADECIMIENTO ACTUAL', (acheData.padecimiento as string) || nota.padecimientoActual, 'padecimiento')}

    <div class="as-sec" data-block="exploracion_rn">8. EXPLORACIÓN FÍSICA DEL RECIÉN NACIDO</div>
    <div class="as-sub">Signos vitales y somatometría actual</div>
    <div class="as-grid as-g4" data-block="exploracion_rn">
      ${renderField('Peso actual', formatPrintVital(pesoAct, 'kg'))}
      ${renderField('Longitud actual', formatPrintVital(tallaAct, 'cm'))}
      ${renderField('PC actual', formatPrintVital(acheData.rn_pc_act, 'cm'))}
      ${renderField('Coloración / Ictericia', acheData.rn_ictericia)}
      ${renderField('FC', formatPrintVital(fcAct, 'lpm'))}
      ${renderField('FR', formatPrintVital(frAct, 'rpm'))}
      ${renderField('Temp', formatPrintVital(tempAct, '°C'))}
      ${renderField('SatO₂', formatPrintVital(sato2Act, '%'))}
    </div>
    <div class="as-grid" data-block="exploracion_rn">
      ${renderField('Aspecto general / tono muscular / actividad', acheData.habitus || acheData.rn_ef, true)}
      ${renderField('Cabeza, fontanelas, suturas, ojos, oídos, boca', acheData.ef_cabeza, true)}
      ${renderField('Tórax / ruidos respiratorios / ruidos cardiacos', acheData.ef_torax, true)}
      ${renderField('Abdomen / cordón umbilical', acheData.ef_abd, true)}
      ${renderField('Genitales y región anorrectal', acheData.ef_gen, true)}
      ${renderField('Caderas (Ortolani / Barlow) y extremidades', acheData.ef_ext, true)}
      ${renderField('Piel y anexos', acheData.ef_piel, true)}
      ${renderField('Neurológico / reflejos primitivos', acheData.ef_neuro, true)}
    </div>

    ${asBlock('9. ESTUDIOS DE LABORATORIO Y GABINETE', (acheData.estudios as string) || nota.estudiosAuxiliares, 'estudios')}
    ${asBlock('10. DIAGNÓSTICOS O PROBLEMAS CLÍNICOS', (acheData.dx as string) || nota.diagnostico, 'dx')}

    <div class="as-sec" data-block="pronostico">11. PRONÓSTICO</div>
    <div class="as-grid as-g2" data-block="pronostico">
      ${renderField('Pronóstico para la vida y función', (acheData.pronostico as string) || nota.pronostico)}
      ${renderField('Fundamento', acheData.pronostico_fund)}
    </div>

    ${asBlock('12. PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA', (acheData.plan as string) || nota.tratamientoPlan, 'plan')}

    <div class="as-sec" data-block="medico_establecimiento">13. MÉDICO TRATANTE Y ESTABLECIMIENTO</div>
    ${asEntitySignatureBox({
      medNombre: docFirmante.nombre || '—',
      medCedula: docFirmante.cedula || '—',
      medEspecialidad: docFirmante.especialidad || '—',
      medUniversidad: docFirmante.universidad,
      medFecha: docFirmante.fecha,
      estabOverride: acheData.med_estab as string,
      domOverride: acheData.med_dom as string,
      cluesOverride: acheData.med_clues as string,
    })}

    ${asFooter()}
  `;

  openAsDocWin(`Historia Clínica RN — ${patient.nombre || 'Paciente'}`, body, {
    patientId: patient.id,
    patientNombre: patient.nombre,
    patient,
    aseguradora: resolvePatientInsurerForFileName(patient, nota),
    fecha: patient.fechaAtencion || patient.fechaIngreso || patient.fecha,
    docType: 'nota_hc_rn',
    width: 940,
    height: 1100,
  });
}
