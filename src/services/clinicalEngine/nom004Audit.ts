import type { Patient } from '../../types';
import type { NotaMedicaNom004 } from '../../types/nom004';
import type { UserProfile } from '../../types/auth';
import type { Nom004AuditResult, Nom004CheckItem } from './types';

export class Nom004AuditEngine {
  /**
   * Realiza una auditoría de completitud de la nota de consulta (NOM-004-SSA3-2012).
   * El score no equivale a certificación DGIS ni a apego pleno de la norma.
   */
  static auditExpediente(
    patient: Patient,
    nota: Partial<NotaMedicaNom004>,
    modalidad: 'adulto' | 'pediatrico' | 'rn' = 'adulto',
    _profile?: UserProfile | null,
  ): Nom004AuditResult {
    const items: Nom004CheckItem[] = [];

    // 1. Identificación del Paciente
    const hasName = Boolean(patient.nombre && patient.nombre.trim().length > 3);
    const hasAge = patient.edad != null;
    const hasGender = Boolean(patient.sexo);
    items.push({
      id: 'id_paciente',
      label: 'Identificación demográfica completa (Nombre, Edad, Sexo)',
      categoria: 'identificacion',
      cumplido: hasName && hasAge && hasGender,
      peso: 10,
      observacion: !hasName ? 'Falta nombre completo' : !hasAge ? 'Falta edad' : undefined,
    });

    // 2. Motivo de Consulta
    const hasMotivo = Boolean(
      (nota.motivoConsulta && nota.motivoConsulta.trim().length > 3) ||
      (typeof patient.diagnostico === 'string' && patient.diagnostico.trim().length > 3),
    );
    items.push({
      id: 'motivo_consulta',
      label: 'Motivo de consulta o ingreso',
      categoria: 'interrogatorio',
      cumplido: hasMotivo,
      peso: 10,
      observacion: !hasMotivo ? 'Se requiere especificar el motivo de consulta' : undefined,
    });

    // 3. Padecimiento Actual
    const hasPadecimiento = Boolean(nota.padecimientoActual && nota.padecimientoActual.trim().length > 10);
    items.push({
      id: 'padecimiento_actual',
      label: 'Padecimiento actual detallado (semiología clínica)',
      categoria: 'interrogatorio',
      cumplido: hasPadecimiento,
      peso: 10,
      observacion: !hasPadecimiento ? 'Describa la evolución cronológica del padecimiento' : undefined,
    });

    // 4. Antecedentes Heredofamiliares (AHF)
    const hasAhf = Boolean(
      nota.antecedentesHeredofamiliares && nota.antecedentesHeredofamiliares.trim().length > 3,
    );
    items.push({
      id: 'ahf',
      label: 'Antecedentes heredo-familiares (AHF)',
      categoria: 'interrogatorio',
      cumplido: hasAhf,
      peso: 8,
      observacion: !hasAhf ? 'Interrogar y registrar AHF o negaciones' : undefined,
    });

    // 5. Antecedentes Personales Patológicos y Alergias (APP)
    const hasApp = Boolean(
      (nota.antecedentesPersonalesPatologicos && nota.antecedentesPersonalesPatologicos.trim().length > 3) ||
      (nota.alergias && nota.alergias.trim().length > 1),
    );
    items.push({
      id: 'app_alergias',
      label: 'Antecedentes patológicos y estado de alergias',
      categoria: 'interrogatorio',
      cumplido: hasApp,
      peso: 10,
      observacion: !hasApp ? 'Obligatorio interrogar alergias medicamentosas y patologías' : undefined,
    });

    // 6. Signos Vitales
    const sv = patient.signosVitales;
    const hasVitals = Boolean(
      sv && (sv.ta || sv.fc || sv.temp || sv.fr || sv.satO2),
    );
    items.push({
      id: 'signos_vitales',
      label: 'Signos vitales esenciales (PA, FC, FR, Temp, SpO₂)',
      categoria: 'somatometria',
      cumplido: hasVitals,
      peso: 10,
      observacion: !hasVitals ? 'Registrar signos vitales de la consulta' : undefined,
    });

    // 7. Somatometría
    const som = nota.somatometria;
    const hasSomato = Boolean(som && (som.peso || som.talla || som.imc));
    items.push({
      id: 'somatometria',
      label: 'Somatometría (Peso, Talla, IMC)',
      categoria: 'somatometria',
      cumplido: hasSomato,
      peso: 7,
      observacion: !hasSomato ? 'Registrar peso y talla para cálculo de IMC/dosis' : undefined,
    });

    // 8. Exploración Física Sistemática
    const hasEf = Boolean(
      (nota.exploracionFisica && nota.exploracionFisica.trim().length > 10) ||
      (nota.interrogatorioAparatosSistemas && nota.interrogatorioAparatosSistemas.trim().length > 5),
    );
    items.push({
      id: 'exploracion_fisica',
      label: 'Exploración física sistemática',
      categoria: 'exploracion',
      cumplido: hasEf,
      peso: 10,
      observacion: !hasEf ? 'Documentar inspección general y exploración por regiones' : undefined,
    });

    // 9. Diagnóstico con Código CIE-10
    const hasDx = Boolean(
      (nota.diagnostico && nota.diagnostico.trim().length > 3) ||
      (typeof patient.diagnostico === 'string' && patient.diagnostico.trim().length > 3),
    );
    const hasCie10 = Boolean(nota.codigoCie10 && nota.codigoCie10.trim().length >= 3);
    items.push({
      id: 'diagnostico_cie10',
      label: 'Diagnóstico clínico estructurado con código CIE-10',
      categoria: 'diagnostico',
      cumplido: hasDx && hasCie10,
      peso: 10,
      observacion: !hasDx ? 'Falta diagnóstico principal' : !hasCie10 ? 'Asignar código CIE-10' : undefined,
    });

    // 10. Plan de Tratamiento e Indicaciones
    const hasPlan = Boolean(
      nota.tratamientoPlan && nota.tratamientoPlan.trim().length > 5,
    );
    items.push({
      id: 'plan_tratamiento',
      label: 'Plan de manejo, terapéutica e indicaciones',
      categoria: 'tratamiento',
      cumplido: hasPlan,
      peso: 10,
      observacion: !hasPlan ? 'Describir farmacoterapia, dosis y recomendaciones' : undefined,
    });

    // 11. Pronóstico Médico
    const hasPronostico = Boolean(nota.pronostico && nota.pronostico.trim().length > 2);
    items.push({
      id: 'pronostico',
      label: 'Pronóstico para la vida y para la función',
      categoria: 'diagnostico',
      cumplido: hasPronostico,
      peso: 5,
      observacion: !hasPronostico ? 'Especificar pronóstico (bueno, reservado, etc.)' : undefined,
    });

    // Validaciones específicas de modalidad
    if (modalidad === 'pediatrico') {
      const hasVacunas = Boolean(nota.pediatrico?.vacunacion);
      items.push({
        id: 'ped_vacunas',
        label: 'Esquema de vacunación pediátrico',
        categoria: 'interrogatorio',
        cumplido: hasVacunas,
        peso: 5,
        observacion: !hasVacunas ? 'Verificar estado de cartilla de vacunación' : undefined,
      });
    } else if (modalidad === 'rn') {
      const hasApgar = Boolean(nota.pediatrico?.apgar || nota.pediatrico?.silverman);
      items.push({
        id: 'rn_escalas',
        label: 'Puntuación APGAR / Silverman-Andersen',
        categoria: 'somatometria',
        cumplido: hasApgar,
        peso: 5,
        observacion: !hasApgar ? 'Registrar escalas de valoración neonatal' : undefined,
      });
    }

    // Cálculo de score ponderado
    const totalPeso = items.reduce((acc, it) => acc + it.peso, 0);
    const puntosObtenidos = items.reduce((acc, it) => acc + (it.cumplido ? it.peso : 0), 0);
    const score = Math.round((puntosObtenidos / totalPeso) * 100);

    const faltantesCriticos = items.filter((it) => !it.cumplido).map((it) => it.label);

    let nivel: Nom004AuditResult['nivel'] = 'incompleto';
    if (score >= 90) nivel = 'excelente';
    else if (score >= 75) nivel = 'completo';
    else if (score >= 50) nivel = 'parcial';

    const aptoParaFirma = score >= 75 && hasDx && hasPadecimiento && hasPlan;

    const sugerencias: string[] = [];
    if (!hasCie10) sugerencias.push('Asigne el código CIE-10 correspondiente para validez aseguradora.');
    if (!hasVitals) sugerencias.push('Capture los signos vitales del paciente para fundamentar el criterio clínico.');
    if (!hasPronostico) sugerencias.push('Incluya el pronóstico (NOM-004 numeral 6.1 / 8.2).');

    return {
      score,
      nivel,
      aptoParaFirma,
      items,
      faltantesCriticos,
      sugerencias,
    };
  }
}
