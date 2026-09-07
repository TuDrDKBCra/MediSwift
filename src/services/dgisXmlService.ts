import type { Patient } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import { displayFolio } from '../utils/patientFolio';

function escapeXml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export type DgisPackageType = 'GIIS-B001' | 'GIIS-B014' | 'GIIS-B002';

export interface DgisHospitalMeta {
  clues: string;
  nombreEstablecimiento: string;
  institucion: string;
  entidad: string;
  municipio: string;
}

export const DEFAULT_DGIS_META: DgisHospitalMeta = {
  clues: 'BCMS00042',
  nombreEstablecimiento: 'Hospital Médica de la Ciudad',
  institucion: 'PRIVADA',
  entidad: '02', // Baja California
  municipio: '002', // Mexicali
};

export class DgisXmlService {
  /**
   * Genera el XML oficial DGIS según el paquete solicitado:
   * - GIIS-B001: Consulta Externa y Valoración Ambulatoria
   * - GIIS-B014: Atención de Urgencias y Triage Manchester
   * - GIIS-B002: Egresos Hospitalarios e Intervenciones Quirúrgicas
   */
  static generateXml(
    packageType: DgisPackageType,
    patient: Patient,
    nota?: NotaMedicaNom004,
    meta: DgisHospitalMeta = DEFAULT_DGIS_META,
  ): string {
    const timestamp = new Date().toISOString();
    const folio = displayFolio(patient);
    const diagCie10 = nota?.codigoCie10 || 'R69';
    const diagText = nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : 'Atención médica');
    const curp = (typeof patient.curp === 'string' ? patient.curp : '') || 'NO_REGISTRADA';
    const sexo = patient.sexo === 'M' ? '1' : patient.sexo === 'F' ? '2' : '9';
    const edad = patient.edad ?? 0;
    const triageNivel = patient.prioridad === 'Rojo' ? '1' : patient.prioridad === 'Amarillo' ? '2' : '3';

    const taParts = (patient.signosVitales?.ta || '').split('/');
    const paSistolica = taParts[0]?.trim() || '';
    const paDiastolica = taParts[1]?.trim() || '';

    let bodyContent = '';

    if (packageType === 'GIIS-B014') {
      // Urgencias
      bodyContent = `  <AtencionUrgencias idAtencion="${escapeXml(folio)}" fechaHora="${escapeXml(timestamp)}">
    <Triage nivel="${escapeXml(triageNivel)}" clasificacion="${escapeXml(patient.prioridad)}" />
    <SignosVitales>
      <PresionArterialSistolica>${escapeXml(paSistolica)}</PresionArterialSistolica>
      <PresionArterialDiastolica>${escapeXml(paDiastolica)}</PresionArterialDiastolica>
      <FrecuenciaCardiaca>${escapeXml(patient.signosVitales?.fc ?? '')}</FrecuenciaCardiaca>
      <FrecuenciaRespiratoria>${escapeXml(patient.signosVitales?.fr ?? '')}</FrecuenciaRespiratoria>
      <Temperatura>${escapeXml(patient.signosVitales?.temp ?? '')}</Temperatura>
      <SaturacionOxigeno>${escapeXml(patient.signosVitales?.satO2 ?? '')}</SaturacionOxigeno>
      <GlucosaCapilar>${escapeXml(patient.signosVitales?.glucosa ?? '')}</GlucosaCapilar>
    </SignosVitales>
    <DiagnosticoIngreso cie10="${escapeXml(diagCie10)}" descripcion="${escapeXml(diagText)}" />
    <DestinoAtencion>${escapeXml(patient.estado)}</DestinoAtencion>
  </AtencionUrgencias>`;
    } else if (packageType === 'GIIS-B002') {
      // Egresos Hospitalarios
      bodyContent = `  <EgresoHospitalario idEgreso="${escapeXml(folio)}" fechaHora="${escapeXml(timestamp)}">
    <CamaAsignada>${escapeXml(patient.camaLabel || patient.camaId || 'Ambulatorio')}</CamaAsignada>
    <DiagnosticoEgreso cie10="${escapeXml(diagCie10)}" descripcion="${escapeXml(diagText)}" />
    <MotivoEgreso>${escapeXml(patient.altaMotivo || 'Mejoria')}</MotivoEgreso>
    <CondicionEgreso>Estable</CondicionEgreso>
  </EgresoHospitalario>`;
    } else {
      // GIIS-B001 Consulta Externa
      bodyContent = `  <ConsultaExterna idConsulta="${escapeXml(folio)}" fechaHora="${escapeXml(timestamp)}">
    <MotivoAtencion>${escapeXml(nota?.motivoConsulta || 'Consulta médica')}</MotivoAtencion>
    <PadecimientoActual>${escapeXml(nota?.padecimientoActual || '')}</PadecimientoActual>
    <DiagnosticoPrincipal cie10="${escapeXml(diagCie10)}" descripcion="${escapeXml(diagText)}" />
    <PlanTratamiento>${escapeXml(nota?.tratamientoPlan || '')}</PlanTratamiento>
  </ConsultaExterna>`;
    }

    return `<?xml version="1.0" encoding="UTF-8"?>
<ExpedienteElectronicoDGIS xmlns="http://www.dgis.salud.gob.mx/catalogo/expediente"
  version="2.0"
  paquete="${packageType}"
  fechaGeneracion="${timestamp}">
  <Establecimiento clues="${escapeXml(meta.clues)}" nombre="${escapeXml(meta.nombreEstablecimiento)}" entidad="${escapeXml(meta.entidad)}" municipio="${escapeXml(meta.municipio)}" institucion="${escapeXml(meta.institucion)}" />
  <Paciente id="${escapeXml(patient.id)}" folio="${escapeXml(folio)}" curp="${escapeXml(curp)}" sexo="${escapeXml(sexo)}" edad="${escapeXml(edad)}">
    <NombreCompleto>${escapeXml(patient.nombre)}</NombreCompleto>
    <FechaNacimiento>${escapeXml(patient.fechaNacimiento || '')}</FechaNacimiento>
    <Aseguradora>${escapeXml(patient.aseguradora || 'Particular')}</Aseguradora>
  </Paciente>
${bodyContent}
</ExpedienteElectronicoDGIS>`;
  }

  static downloadXml(
    packageType: DgisPackageType,
    patient: Patient,
    nota?: NotaMedicaNom004,
    meta?: DgisHospitalMeta,
  ): void {
    const xml = this.generateXml(packageType, patient, nota, meta);
    const folio = displayFolio(patient);
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DGIS_${packageType}_${folio}_${patient.id}.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
