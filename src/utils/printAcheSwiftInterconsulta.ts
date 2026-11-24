import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import { resolveClinicalDoctor } from './resolveClinicalDoctor';
import {
  asBlock,
  asField,
  asFooter,
  asHeader,
  asPatientId,
  escapeHtml,
  formatPrintDateYYYYMMDD,
  openAsDocWin,
} from './printOfficialClinical';

export function printAcheSwiftNotaInterconsulta(
  patient: Patient,
  vals: Record<string, string>,
  profile?: UserProfile | null,
): void {
  const acheData: Record<string, unknown> = (patient.acheSwift?.data as Record<string, unknown>) || {};
  const docFirmante = resolveClinicalDoctor({
    patient,
    nota: null,
    vals,
    acheData,
    profile,
  });
  const medNombre = docFirmante.nombre;
  const medCedula = docFirmante.cedula;
  const medEspecialidad = docFirmante.especialidad;
  const prio = (vals.prioridadConsulta || 'URGENTE').toUpperCase();

  const body = `
    ${asHeader('SOLICITUD FORMAL DE INTERCONSULTA')}
    ${asPatientId(patient)}

    <div class="as-sec" data-block="datos_interconsulta">1. DATOS GENERALES DE LA SOLICITUD</div>
    <div class="as-grid as-g2" data-block="datos_interconsulta">
      ${asField('Aseguradora / Convenio', patient.aseguradora || (acheData.expediente as string) || 'Particular')}
      ${asField('Fecha de solicitud', formatPrintDateYYYYMMDD(vals.fechaSolicitud || patient.fechaIngreso, patient.createdAt), undefined, 'row-end')}
      ${asField('Servicio al que se consulta', vals.servicioConsultado || patient.solicitudes?.especialidad || '—', undefined, 'row-last')}
      ${asField('Diagnóstico presuntivo / CIE-10', vals.diagnosticoPresuntivo || vals.motivoInterconsulta || '—', undefined, 'row-last row-end')}
    </div>

    ${asBlock('2. MOTIVO POR EL QUE EL PACIENTE REQUIERE LA INTERCONSULTA', vals.resumenClinico || '', 'resumen_clinico')}

    <div class="as-sec" data-block="prioridad_interconsulta">3. TIPO / PRIORIDAD DE LA CONSULTA</div>
    <div class="as-prio" data-block="prioridad_interconsulta">
      <span>La consulta es:</span>
      <span style="font-weight:800; color:${prio === 'PROGRAMADA' ? '#0ea5e9' : '#dc2626'}; background:${prio === 'PROGRAMADA' ? '#e0f2fe' : '#fee2e2'}; padding:2px 8px; border-radius:4px;">
        ${escapeHtml(prio)}
      </span>
    </div>

    <div class="as-sec" data-block="medico_solicitante">4. MÉDICO QUE SOLICITA LA INTERCONSULTA</div>
    <div class="as-grid as-g2" data-block="medico_solicitante">
      ${asField('Nombre completo', medNombre || '—')}
      ${asField('Cédula profesional', medCedula || '—', undefined, 'row-end')}
      ${asField('Servicio solicitante', vals.servicioSolicitante || '—', undefined, 'row-last')}
      ${asField('Especialidad', medEspecialidad || '—', undefined, 'row-last row-end')}
    </div>
    <div style="border:1px solid var(--as-accent);border-top:none;padding:10px;text-align:center;background:#fff;">
      <div style="font-size:8.5px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:6px;">Firma autógrafa del médico solicitante</div>
      <div style="border-bottom:1px solid #94a3b8;width:180px;height:24px;margin:0 auto;"></div>
      ${medNombre ? `<div style="font-size:9.5px;color:#334155;margin-top:4px;font-weight:600;">${escapeHtml(medNombre)}${medCedula && medCedula !== '—' ? ` · Céd. ${escapeHtml(medCedula)}` : ''}</div>` : ''}
    </div>

    <div class="as-sec" data-block="programacion_interconsulta">5. RESERVADO PARA PROGRAMACIÓN Y ATENCIÓN DE INTERCONSULTA</div>
    <div class="as-grid as-g2" data-block="programacion_interconsulta">
      ${asField('Se programa para el día', vals.progDia || '—')}
      ${asField('Hora', vals.progHora || '—', undefined, 'row-end')}
      ${asField('Médico que atenderá', vals.medicoAtiende || '—', undefined, 'row-last')}
      ${asField('Persona que programó', vals.personaProgramo || '—', undefined, 'row-last row-end')}
    </div>

    ${asFooter()}
  `;

  openAsDocWin(`Solicitud de Interconsulta — ${patient.nombre || 'Paciente'}`, body, {
    patientId: patient.id,
    docType: 'sol_interconsulta',
    width: 940,
    height: 1100,
  });
}
