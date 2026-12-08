import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import { resolveClinicalDoctor } from './resolveClinicalDoctor';
import { resolvePatientInsurerForFileName } from './clinicalFileName';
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
  const isUrg = !prio.includes('PROGRAM');
  const pregunta = (vals.preguntaConsulta || vals.preguntaEspecifica || '').trim();
  const hasProg = Boolean((vals.progDia || vals.progHora || vals.medicoAtiende || vals.personaProgramo || '').trim());

  const body = `
    ${asHeader('INTERCONSULTA MÉDICA')}
    ${asPatientId(patient)}

    <div class="as-sec" data-block="datos_interconsulta">1. DATOS DE LA SOLICITUD Y SERVICIO CONSULTADO</div>
    <div class="as-grid as-g2" data-block="datos_interconsulta">
      ${asField('Servicio al que se consulta', vals.servicioConsultado || patient.solicitudes?.especialidad || '—')}
      ${asField('Prioridad de la consulta', isUrg ? 'URGENTE' : 'PROGRAMADA', undefined, 'row-end')}
      ${asField('Diagnóstico presuntivo / CIE-10', vals.diagnosticoPresuntivo || vals.motivoInterconsulta || '—', undefined, 'row-last')}
      ${asField('Fecha de solicitud', formatPrintDateYYYYMMDD(vals.fechaSolicitud || patient.fechaIngreso, patient.createdAt), undefined, 'row-last row-end')}
    </div>

    ${asBlock('2. MOTIVO POR EL QUE EL PACIENTE REQUIERE LA INTERCONSULTA', vals.resumenClinico || vals.motivoInterconsulta || '', 'resumen_clinico')}

    ${pregunta ? asBlock('3. CONDUCTA O VALORACIÓN ESPECÍFICA SOLICITADA', pregunta, 'pregunta_interconsulta') : ''}

    ${
      hasProg
        ? `<div class="as-sec" data-block="programacion_interconsulta">PROGRAMACIÓN DE INTERCONSULTA</div>
           <div class="as-grid as-g2" data-block="programacion_interconsulta">
             ${asField('Se programa para el día', vals.progDia || '—')}
             ${asField('Hora', vals.progHora || '—', undefined, 'row-end')}
             ${asField('Médico que atenderá', vals.medicoAtiende || '—', undefined, 'row-last')}
             ${asField('Programó', vals.personaProgramo || '—', undefined, 'row-last row-end')}
           </div>`
        : ''
    }

    <div style="border:1px solid var(--as-accent);margin-top:16px;padding:10px;text-align:center;background:#fff;">
      <div style="font-size:8.5px;font-weight:700;color:#475569;text-transform:uppercase;margin-bottom:6px;">Firma del médico solicitante</div>
      <div style="border-bottom:1px solid #94a3b8;width:200px;height:24px;margin:0 auto;"></div>
      ${medNombre ? `<div style="font-size:9.5px;color:#334155;margin-top:4px;font-weight:600;">${escapeHtml(medNombre)}${medCedula && medCedula !== '—' ? ` · Céd. ${escapeHtml(medCedula)}` : ''}${medEspecialidad ? ` · ${escapeHtml(medEspecialidad)}` : ''}</div>` : ''}
    </div>

    ${asFooter()}
  `;

  openAsDocWin(`Solicitud de Interconsulta — ${patient.nombre || 'Paciente'}`, body, {
    patientId: patient.id,
    patientNombre: patient.nombre,
    patient,
    aseguradora: resolvePatientInsurerForFileName(patient, { acheSwiftData: acheData }),
    fecha: patient.fechaAtencion || patient.fechaIngreso || patient.fecha,
    subType: (acheData.servicio_solicitado || acheData.especialidad) as string,
    docType: 'sol_interconsulta',
    width: 940,
    height: 1100,
  });
}
