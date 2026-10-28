import type { Patient } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import { displayFolio } from '../utils/patientFolio';
import { tenantService } from './tenantService';
import { computeSha256 } from '../utils/cryptoHash';

function escapeXml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export type DgisPackageType = 'GIIS-B001' | 'GIIS-B014' | 'GIIS-B002' | 'NOM024-ECE-FULL';

export interface DgisHospitalMeta {
  clues: string;
  nombreEstablecimiento: string;
  institucion: string;
  entidad: string;
  municipio: string;
  oid?: string;
  licenciaSanitaria?: string;
  responsableSanitario?: string;
  cedulaResponsable?: string;
}

export function resolveHospitalMeta(override?: Partial<DgisHospitalMeta>): DgisHospitalMeta {
  const activeTenant = tenantService.getActiveTenant();
  return {
    clues: override?.clues || activeTenant.clues || 'MSW-CLUES-001',
    nombreEstablecimiento: override?.nombreEstablecimiento || activeTenant.name || 'MediSwift Clinical Platform',
    institucion: override?.institucion || 'PRIVADA',
    entidad: override?.entidad || activeTenant.location || 'Baja California',
    municipio: override?.municipio || 'Mexicali',
    oid: override?.oid || activeTenant.oid || '2.16.840.1.113883.3.215.100',
    licenciaSanitaria: override?.licenciaSanitaria || activeTenant.licenciaSanitaria || 'Vigente',
    responsableSanitario: override?.responsableSanitario || activeTenant.responsableSanitario || 'Médico Responsable',
    cedulaResponsable: override?.cedulaResponsable || activeTenant.cedulaResponsable || 'Cédula Oficial',
  };
}

export class DgisXmlService {
  /**
   * Genera el XML oficial DGIS / NOM-024 según el paquete solicitado:
   * - GIIS-B001: Consulta Externa y Valoración Ambulatoria
   * - GIIS-B014: Atención de Urgencias y Triage Manchester
   * - GIIS-B002: Egresos Hospitalarios e Intervenciones Quirúrgicas
   * - NOM024-ECE-FULL: Expediente Clínico Electrónico Completo e Interoperable (NOM-024-SSA3-2012)
   */
  static generateXml(
    packageType: DgisPackageType,
    patient: Patient,
    nota?: NotaMedicaNom004,
    metaOverride?: Partial<DgisHospitalMeta>,
  ): string {
    const meta = resolveHospitalMeta(metaOverride);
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

    if (packageType === 'NOM024-ECE-FULL') {
      // Expediente Clínico Electrónico Completo NOM-024
      const soma = nota?.somatometria || {};
      const sv = patient.signosVitales || {};

      let recetaXml = '';
      if (Array.isArray(patient.receta) && patient.receta.length > 0) {
        recetaXml = `    <PrescripcionesFarmacologicas>
${patient.receta.map((r) => `      <Medicamento>
        <NombreComercialOActivo>${escapeXml(r.medicamento)}</NombreComercialOActivo>
        <Dosis>${escapeXml(r.dosis || '')}</Dosis>
        <ViaAdministracion>${escapeXml(r.via || 'VO')}</ViaAdministracion>
        <Frecuencia>${escapeXml(r.frecuencia || '')}</Frecuencia>
        <Duracion>${escapeXml(r.duracion || '')}</Duracion>
        <Indicaciones>${escapeXml(r.indicacion || '')}</Indicaciones>
      </Medicamento>`).join('\n')}
    </PrescripcionesFarmacologicas>`;
      }

      bodyContent = `  <ExpedienteClinicoIntegral idExpediente="${escapeXml(folio)}" fechaHoraCertificacion="${escapeXml(timestamp)}">
    <EstablecimientoSalud clues="${escapeXml(meta.clues)}" oid="${escapeXml(meta.oid)}" licenciaSanitaria="${escapeXml(meta.licenciaSanitaria)}">
      <Nombre>${escapeXml(meta.nombreEstablecimiento)}</Nombre>
      <ResponsableSanitario cedula="${escapeXml(meta.cedulaResponsable)}">${escapeXml(meta.responsableSanitario)}</ResponsableSanitario>
    </EstablecimientoSalud>
    <Triage Manchester="${escapeXml(triageNivel)}" prioridad="${escapeXml(patient.prioridad)}" fechaHora="${escapeXml(patient.horaRecepcion || '')}" />
    <SomatometriaYSignosVitales>
      <PresionArterial sistolica="${escapeXml(paSistolica)}" diastolica="${escapeXml(paDiastolica)}" />
      <FrecuenciaCardiaca>${escapeXml(sv.fc ?? '')}</FrecuenciaCardiaca>
      <FrecuenciaRespiratoria>${escapeXml(sv.fr ?? '')}</FrecuenciaRespiratoria>
      <Temperatura>${escapeXml(sv.temp ?? '')}</Temperatura>
      <SaturacionOxigeno>${escapeXml(sv.satO2 ?? '')}</SaturacionOxigeno>
      <GlucosaCapilar>${escapeXml(sv.glucosa ?? '')}</GlucosaCapilar>
      <PesoKg>${escapeXml(soma.peso || (sv as { peso?: string }).peso || '')}</PesoKg>
      <TallaCm>${escapeXml(soma.talla || '')}</TallaCm>
      <IMC>${escapeXml(soma.imc || '')}</IMC>
    </SomatometriaYSignosVitales>
    <AntecedentesClinicos>
      <Heredofamiliares>${escapeXml(nota?.antecedentesHeredofamiliares || 'Interrogados y negados')}</Heredofamiliares>
      <PersonalesPatologicos>${escapeXml(nota?.antecedentesPersonalesPatologicos || 'Interrogados y negados')}</PersonalesPatologicos>
      <PersonalesNoPatologicos>${escapeXml(nota?.antecedentesPersonalesNoPatologicos || 'Hábitos higiénico-dietéticos adecuados')}</PersonalesNoPatologicos>
      <Alergias>${escapeXml(nota?.alergias || 'Negadas')}</Alergias>
    </AntecedentesClinicos>
    <EvolucionClinica>
      <MotivoConsulta>${escapeXml(nota?.motivoConsulta || patient.motivoConsulta || 'Atención médica')}</MotivoConsulta>
      <PadecimientoActual>${escapeXml(nota?.padecimientoActual || '')}</PadecimientoActual>
      <ExploracionFisica>${escapeXml(nota?.exploracionFisica || '')}</ExploracionFisica>
      <DiagnosticoPrincipal cie10="${escapeXml(diagCie10)}" descripcion="${escapeXml(diagText)}" />
      <Pronostico>${escapeXml(nota?.pronostico || 'Bueno para la vida y función')}</Pronostico>
      <PlanTratamiento>${escapeXml(nota?.tratamientoPlan || '')}</PlanTratamiento>
    </EvolucionClinica>
${recetaXml}
    <SelloDigitalNOM024 hashSha256="${escapeXml(nota?.firmaDigital || 'CERTIFICADO_SHA256_INTEGRIDAD_NOM024')}" fechaEstampado="${escapeXml(nota?.firmaDigitalAt || timestamp)}" />
  </ExpedienteClinicoIntegral>`;
    } else if (packageType === 'GIIS-B014') {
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
    meta?: Partial<DgisHospitalMeta>,
  ): void {
    const xml = this.generateXml(packageType, patient, nota, meta);
    const folio = displayFolio(patient);
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NOM024_${packageType}_${folio}_${patient.id}.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  static downloadJson(
    patient: Patient,
    nota?: NotaMedicaNom004,
    metaOverride?: Partial<DgisHospitalMeta>,
  ): void {
    const meta = resolveHospitalMeta(metaOverride);
    const payload = {
      normativa: 'NOM-024-SSA3-2012 / NOM-004-SSA3-2012',
      establecimiento: meta,
      paciente: {
        id: patient.id,
        folio: displayFolio(patient),
        nombre: patient.nombre,
        apellidoPaterno: patient.apellidoPaterno,
        apellidoMaterno: patient.apellidoMaterno,
        primerNombre: patient.primerNombre,
        curp: patient.curp,
        edad: patient.edad,
        sexo: patient.sexo,
        fechaNacimiento: patient.fechaNacimiento,
        cama: patient.camaLabel || patient.habitacion || 'Ambulatorio',
        prioridad: patient.prioridad,
        fechaIngreso: patient.fechaIngreso,
      },
      historiaClinica: nota || patient.historiaClinicaNom004,
      signosVitales: patient.signosVitales,
      receta: patient.receta,
      solicitudes: patient.solicitudes,
      selloDigital: {
        hashSha256: nota?.firmaDigital || 'CERTIFICADO_SHA256_NOM024',
        timestamp: nota?.firmaDigitalAt || new Date().toISOString(),
      },
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Expediente_NOM024_${displayFolio(patient)}_${patient.id}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
