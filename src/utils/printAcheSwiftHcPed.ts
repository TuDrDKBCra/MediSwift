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

export function printAcheSwiftHcPed(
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
  const edad = (acheData.edad as string) || ageLabel(patient) || (patient.edad ? `${patient.edad} años` : '—');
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

  const peso = soma.peso ?? acheData.peso ?? (sv as { peso?: string }).peso;
  const talla = soma.talla ?? acheData.talla ?? (sv as { talla?: string }).talla;
  const imc = soma.imc ?? acheData.imc ?? (sv as { imc?: string }).imc;
  const fc = acheData.fc ?? sv.fc;
  const fr = acheData.fr ?? sv.fr;
  const temp = acheData.temp ?? sv.temp;
  const sato2 = acheData.sato2 ?? sv.satO2;
  const pa = acheData.pa ?? sv.ta;

  const docFirmante = resolveClinicalDoctor({
    patient,
    nota,
    acheData,
    profile,
  });

  const exploracionCapturada = String(acheData.ef_bloque_unico ?? '').trim();
  const exploracionHtml = exploracionCapturada
    ? [
        renderField('Exploración física', exploracionCapturada, true),
        ...([
          ['Habitus / estado general', 'habitus'],
          ['Cabeza / fontanelas / cuello', 'ef_cabeza'],
          ['Tórax / pulmones', 'ef_torax'],
          ['Cardiovascular', 'ef_cv'],
          ['Abdomen', 'ef_abd'],
          ['Genitales / tanner (si aplica)', 'ef_gen'],
          ['Extremidades / caderas / columna', 'ef_ext'],
          ['Neurológico / reflejos', 'ef_neuro'],
          ['Piel y anexos', 'ef_piel'],
        ] as const)
          .filter(([, k]) => String(acheData[k] ?? '').trim())
          .map(([label, k]) => renderField(label, acheData[k], true)),
      ].join('\n')
    : `
      ${renderField('Habitus / estado general', acheData.habitus, true)}
      ${renderField('Cabeza / fontanelas / cuello', acheData.ef_cabeza, true)}
      ${renderField('Tórax / pulmones', acheData.ef_torax, true)}
      ${renderField('Cardiovascular', acheData.ef_cv, true)}
      ${renderField('Abdomen', acheData.ef_abd, true)}
      ${renderField('Genitales / tanner (si aplica)', acheData.ef_gen, true)}
      ${renderField('Extremidades / caderas / columna', acheData.ef_ext, true)}
      ${renderField('Neurológico / reflejos', acheData.ef_neuro, true)}
      ${renderField('Piel y anexos', acheData.ef_piel, true)}
    `;

  const body = `
    ${asHeader('HISTORIA CLÍNICA PEDIÁTRICA')}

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

    <div class="as-sec" data-block="tutor_responsable">1b. MADRE / PADRE / TUTOR RESPONSABLE</div>
    <div class="as-grid as-g3" data-block="tutor_responsable">
      ${renderField('Nombre', acheData.tutor_nombre)}
      ${renderField('Parentesco', acheData.tutor_parentesco)}
      ${renderField('Edad del tutor', acheData.tutor_edad)}
      ${renderField('Ocupación', acheData.tutor_ocupacion)}
      ${renderField('Escolaridad', acheData.tutor_escolaridad)}
      ${renderField('Teléfono', acheData.tutor_tel)}
    </div>

    ${asBlock('2. MOTIVO DE CONSULTA', (acheData.motivo as string) || nota.motivoConsulta, 'motivo')}
    ${asBlock('3. PADECIMIENTO ACTUAL', (acheData.padecimiento as string) || nota.padecimientoActual, 'padecimiento')}

    <div class="as-sec" data-block="antecedentes_perinatales">4. ANTECEDENTES PERINATALES</div>
    <div class="as-sub">Gestación, parto y periodo neonatal</div>
    <div class="as-grid as-g3" data-block="antecedentes_perinatales">
      ${renderField('Gesta / Para / Abortos / Cesáreas', acheData.ped_gesta)}
      ${renderField('Control prenatal', acheData.ped_cpn)}
      ${renderField('Edad gestacional al nacer (sem)', acheData.ped_eg_sem)}
      ${renderField('Tipo de parto', acheData.ped_parto)}
      ${renderField('Peso al nacer (g)', acheData.ped_peso_nacer)}
      ${renderField('APGAR (1 / 5 min)', acheData.ped_apgar)}
      ${renderField('Complicaciones perinatales / UCIN', acheData.ped_perinatal_comp, true)}
    </div>

    <div class="as-sec" data-block="alimentacion_desarrollo">5. ALIMENTACIÓN Y DESARROLLO</div>
    <div class="as-grid as-g2" data-block="alimentacion_desarrollo">
      ${renderField('Alimentación actual', acheData.ped_alimentacion)}
      ${renderField('Destete / ablactación', acheData.ped_ablactacion)}
      ${renderField('Desarrollo psicomotor (hitos)', acheData.ped_desarrollo, true)}
      ${renderField('Escolaridad / guardería', acheData.ped_escuela)}
      ${renderField('Sueño / conducta', acheData.ped_sueno)}
    </div>

    ${asBlock('6. ESQUEMA DE VACUNACIÓN (Cartilla Nacional de Salud / esquema vigente)', acheData.ped_vacunas as string | undefined, 'vacunacion')}

    <div class="as-sec" data-block="ahf">7. ANTECEDENTES HEREDOFAMILIARES</div>
    <div class="as-grid as-g3" data-block="ahf">
      ${renderField('Diabetes mellitus', acheData.ahf_dm || 'No referido')}
      ${renderField('Hipertensión arterial', acheData.ahf_hta || 'No referido')}
      ${renderField('Cardiopatías', acheData.ahf_cardio || 'No referido')}
      ${renderField('Tiroidopatías', acheData.ahf_tiroides || 'No referido')}
      ${renderField('Cáncer', acheData.ahf_ca || 'No referido')}
      ${renderField('Nefropatías', acheData.ahf_nefro || 'No referido')}
      ${renderField('Enf. mentales / Neurológicos', acheData.ahf_mental || 'No referido')}
      ${renderField('Tuberculosis', acheData.ahf_tb || 'No referido')}
      ${renderField('Asma / Alergias / Atopia', acheData.ahf_asma || 'No referido')}
      ${renderField('Otros', (acheData.ahf_otros as string) || nota.antecedentesHeredofamiliares || 'No referido', true)}
    </div>

    <div class="as-sec" data-block="app">8. ANTECEDENTES PERSONALES PATOLÓGICOS</div>
    <div class="as-grid as-g2" data-block="app">
      ${renderField('Cirugías previas', acheData.app_cirugias || acheData.app_qx || 'No referido')}
      ${renderField('Hospitalizaciones previas', acheData.app_hosp || 'No referido')}
      ${renderField('Diabetes mellitus', acheData.app_dm || 'No referido')}
      ${renderField('Hipertensión arterial', acheData.app_hta || 'No referido')}
      ${renderField('Tiroidopatías', acheData.app_tiroides || 'No referido')}
      ${renderField('Cáncer', acheData.app_ca || 'No referido')}
      ${renderField('Alergias (meds / alimentos / otras)', acheData.app_alergias || alergias)}
      ${renderField('Traumatismos / fracturas', acheData.app_trauma || 'No referido')}
      ${renderField('Transfusiones', acheData.app_transf || acheData.app_tx || 'No referido')}
      ${renderField('Enf. infectocontagiosas', acheData.app_infec || 'No referido')}
      ${renderField('Medicamentos actuales', acheData.app_meds || 'No referido', true)}
      ${renderField('Otros', (acheData.app_otros as string) || nota.antecedentesPersonalesPatologicos || 'No referido', true)}
    </div>

    <div class="as-sec" data-block="exploracion_ped">9. EXPLORACIÓN FÍSICA PEDIÁTRICA</div>
    <div class="as-sub">Signos vitales y somatometría</div>
    <div class="as-grid as-g4" data-block="exploracion_ped">
      ${renderField('Peso', formatPrintVital(peso, 'kg'))}
      ${renderField('Talla / Longitud', formatPrintVital(talla, 'cm'))}
      ${renderField('Perímetro cefálico', formatPrintVital(acheData.ped_pc, 'cm'))}
      ${renderField('IMC / estado nutrición', formatPrintVital(imc, 'kg/m²'))}
      ${renderField('FC', formatPrintVital(fc, 'lpm'))}
      ${renderField('FR', formatPrintVital(fr, 'rpm'))}
      ${renderField('Temp', formatPrintVital(temp, '°C'))}
      ${renderField('SatO₂', formatPrintVital(sato2, '%'))}
      ${renderField('PA (si aplica)', formatPrintVital(pa, 'mmHg'))}
      ${renderField('Percentil peso / talla / PC', acheData.ped_percentiles)}
    </div>
    <div class="as-grid" data-block="exploracion_ped">
      ${exploracionHtml}
    </div>

    ${asBlock('10. ESTUDIOS DE LABORATORIO Y GABINETE', (acheData.estudios as string) || nota.estudiosAuxiliares, 'estudios')}
    ${asBlock('11. DIAGNÓSTICOS O PROBLEMAS CLÍNICOS', (acheData.dx as string) || nota.diagnostico, 'dx')}

    <div class="as-sec" data-block="pronostico">12. PRONÓSTICO</div>
    <div class="as-grid as-g2" data-block="pronostico">
      ${renderField('Pronóstico para la vida y función', (acheData.pronostico as string) || nota.pronostico)}
      ${renderField('Fundamento', acheData.pronostico_fund)}
    </div>

    ${asBlock('13. PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA', (acheData.plan as string) || nota.tratamientoPlan, 'plan')}

    <div class="as-sec" data-block="medico_establecimiento">14. MÉDICO TRATANTE Y ESTABLECIMIENTO</div>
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

  openAsDocWin(`Historia Clínica Pediátrica — ${patient.nombre || 'Paciente'}`, body, {
    patientId: patient.id,
    patientNombre: patient.nombre,
    patient,
    aseguradora: resolvePatientInsurerForFileName(patient, nota),
    fecha: patient.fechaAtencion || patient.fechaIngreso || patient.fecha,
    docType: 'nota_hc_ped',
    width: 940,
    height: 1100,
  });
}
