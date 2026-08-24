import type { Patient } from '../../types';
import type { NotaMedicaNom004 } from '../../types/nom004';
import type { UserProfile } from '../../types/auth';
import type { SoapSummaryResult } from './types';
import { SomatometryEngine } from './somatometry.ts';

export class ClinicalSummaryEngine {
  /**
   * Determina si un valor de texto representa una negación médica (e.g., 'niega', 'neg', 'n/a', 'no')
   */
  static isClinicalNegation(val?: string | null): boolean {
    if (!val) return true;
    const clean = val.trim().toLowerCase();
    return (
      clean === '' ||
      clean === 'neg' ||
      clean === 'negado' ||
      clean === 'niega' ||
      clean === 'n/a' ||
      clean === 'no' ||
      clean === 'ninguno' ||
      clean === 'sin alteraciones' ||
      clean === 'aparentemente sano'
    );
  }

  /**
   * Genera la fraseología de antecedentes según estándar NOM-004
   */
  static formatClinicalNegations(nota: Partial<NotaMedicaNom004>): {
    ahf: string;
    apnp: string;
    app: string;
    ago?: string;
  } {
    const ahf = nota.antecedentesHeredofamiliares?.trim() || 'Interrogados y negados.';
    const apnp = nota.antecedentesPersonalesNoPatologicos?.trim() || 'Hábitos y medio ambiente sin alteraciones referidas.';
    const app = nota.antecedentesPersonalesPatologicos?.trim() || 'Sin antecedentes patológicos personales referidos.';
    const ago = nota.antecedentesGinecoObstetricos?.trim() || undefined;

    return { ahf, apnp, app, ago };
  }

  /**
   * Genera una nota y resumen médico estructurado en formato SOAP (Subjetivo, Objetivo, Análisis, Plan)
   */
  static generateSoapSummary(
    patient: Patient,
    nota: NotaMedicaNom004,
    profile?: UserProfile | null,
  ): SoapSummaryResult {
    const antecedentes = this.formatClinicalNegations(nota);
    const sv = patient.signosVitales;
    const som = nota.somatometria;
    const imcResult = SomatometryEngine.calculateImc(som?.peso, som?.talla);
    const pamResult = SomatometryEngine.calculatePam(sv?.ta);

    // 1. SUBJETIVO
    const subjetivoLines: string[] = [];
    subjetivoLines.push(
      `Paciente ${patient.nombre}, de ${patient.edad != null ? `${patient.edad} años` : 'edad no especificada'}, género ${patient.sexo || 'no especificado'}.`,
    );
    if (patient.aseguradora) {
      subjetivoLines.push(`Cobertura médica: ${patient.aseguradora}${patient.poliza ? ` (Póliza: ${patient.poliza})` : ''}.`);
    }
    if (nota.motivoConsulta || patient.diagnostico) {
      subjetivoLines.push(`Motivo de atención: ${nota.motivoConsulta || patient.diagnostico}.`);
    }
    if (nota.padecimientoActual) {
      subjetivoLines.push(`Padecimiento actual: ${nota.padecimientoActual}`);
    }
    if (nota.alergias && !this.isClinicalNegation(nota.alergias)) {
      subjetivoLines.push(`ALERGIAS: ${nota.alergias}`);
    }
    subjetivoLines.push(`Antecedentes heredo-familiares: ${antecedentes.ahf}`);
    subjetivoLines.push(`Antecedentes personales no patológicos: ${antecedentes.apnp}`);
    subjetivoLines.push(`Antecedentes personales patológicos: ${antecedentes.app}`);
    if (antecedentes.ago) {
      subjetivoLines.push(`Antecedentes gineco-obstétricos: ${antecedentes.ago}`);
    }
    if (nota.interrogatorioAparatosSistemas) {
      subjetivoLines.push(`Interrogatorio por aparatos y sistemas: ${nota.interrogatorioAparatosSistemas}`);
    }
    const subjetivo = subjetivoLines.join('\n');

    // 2. OBJETIVO
    const vitalsStr: string[] = [];
    if (sv?.ta) vitalsStr.push(`PA: ${sv.ta} mmHg${pamResult.pam ? ` (PAM: ${pamResult.pam} mmHg)` : ''}`);
    if (sv?.fc) vitalsStr.push(`FC: ${sv.fc} lpm`);
    if (sv?.fr) vitalsStr.push(`FR: ${sv.fr} rpm`);
    if (sv?.temp) vitalsStr.push(`Temp: ${sv.temp} °C`);
    if (sv?.satO2) vitalsStr.push(`SpO₂: ${sv.satO2}%`);
    if (sv?.glucosa) vitalsStr.push(`Glucosa: ${sv.glucosa} mg/dL`);
    if (som?.peso) vitalsStr.push(`Peso: ${som.peso} kg`);
    if (som?.talla) vitalsStr.push(`Talla: ${som.talla} cm`);
    if (imcResult.imc) vitalsStr.push(`IMC: ${imcResult.imc} kg/m² (${imcResult.clasificacion})`);

    const objetivoLines: string[] = [];
    objetivoLines.push(`Signos vitales y somatometría: ${vitalsStr.length ? vitalsStr.join(', ') : 'Registrados en expediente'}.`);
    if (nota.exploracionFisica) objetivoLines.push(`Exploración física sistemática: ${nota.exploracionFisica}`);
    if (nota.estudiosAuxiliares) objetivoLines.push(`Estudios auxiliares de diagnóstico: ${nota.estudiosAuxiliares}`);
    const objetivo = objetivoLines.join('\n');

    // 3. ANÁLISIS / DIAGNÓSTICO
    const analisisLines: string[] = [];
    const mainDx = nota.diagnostico || patient.diagnostico || 'En estudio / Por definir';
    analisisLines.push(`Impresión diagnóstica principal: ${mainDx}${nota.codigoCie10 ? ` (CIE-10: ${nota.codigoCie10})` : ''}`);
    if (nota.pronostico) analisisLines.push(`Pronóstico: ${nota.pronostico}`);
    const analisis = analisisLines.join('\n');

    // 4. PLAN DE MANEJO
    const planLines: string[] = [];
    if (nota.tratamientoPlan) planLines.push(nota.tratamientoPlan);
    if (profile?.nombre) {
      planLines.push(`\nMédico tratante: ${profile.nombre}${profile.cedulaProfesional ? ` · Céd. Prof. ${profile.cedulaProfesional}` : ''}`);
    }
    const plan = planLines.join('\n');

    const parrafos = [
      `[S - SUBJETIVO]\n${subjetivo}`,
      `[O - OBJETIVO]\n${objetivo}`,
      `[A - ANÁLISIS]\n${analisis}`,
      `[P - PLAN]\n${plan}`,
    ];

    const textoCompleto = parrafos.join('\n\n');

    return {
      subjetivo,
      objetivo,
      analisis,
      plan,
      textoCompleto,
      parrafos,
    };
  }
}
