import type { ImcResult, PamResult, VitalSignAlert, ApgarInput, ApgarResult, SilvermanInput, SilvermanResult } from './types';
import type { SignosVitales } from '../../types';

export class SomatometryEngine {
  /**
   * Calcula el Índice de Masa Corporal e interpreta según la OMS
   * @param pesoKg Peso en kilogramos
   * @param tallaCm Talla en centímetros (o metros)
   */
  static calculateImc(pesoKg: number | string | undefined | null, tallaCm: number | string | undefined | null): ImcResult {
    const peso = typeof pesoKg === 'string' ? parseFloat(pesoKg) : pesoKg;
    let talla = typeof tallaCm === 'string' ? parseFloat(tallaCm) : tallaCm;

    if (!peso || !talla || isNaN(peso) || isNaN(talla) || peso <= 0 || talla <= 0) {
      return {
        imc: null,
        clasificacion: 'No evaluable',
        color: 'slate',
      };
    }

    // Convertir a metros si viene en cm
    if (talla > 3) {
      talla = talla / 100;
    }

    const imcRaw = peso / (talla * talla);
    const imc = Math.round(imcRaw * 10) / 10;

    if (imc < 18.5) {
      return { imc, clasificacion: 'Bajo peso', color: 'amber' };
    } else if (imc < 25.0) {
      return { imc, clasificacion: 'Peso normal', color: 'emerald' };
    } else if (imc < 30.0) {
      return { imc, clasificacion: 'Sobrepeso', color: 'amber' };
    } else if (imc < 35.0) {
      return { imc, clasificacion: 'Obesidad grado I', color: 'orange' };
    } else if (imc < 40.0) {
      return { imc, clasificacion: 'Obesidad grado II', color: 'rose' };
    } else {
      return { imc, clasificacion: 'Obesidad grado III', color: 'rose' };
    }
  }

  /**
   * Calcula la Presión Arterial Media (PAM = PAD + (PAS - PAD)/3)
   * Acepta formatos: "120/80", o valores numéricos separados
   */
  static calculatePam(pa: string | undefined | null, pasNum?: number, padNum?: number): PamResult {
    let pas: number | null = null;
    let pad: number | null = null;

    if (typeof pasNum === 'number' && typeof padNum === 'number') {
      pas = pasNum;
      pad = padNum;
    } else if (typeof pa === 'string' && pa.includes('/')) {
      const parts = pa.split('/').map((s) => parseFloat(s.trim()));
      if (parts.length >= 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
        pas = parts[0];
        pad = parts[1];
      }
    }

    if (!pas || !pad || isNaN(pas) || isNaN(pad) || pas <= 0 || pad <= 0) {
      return { pam: null, rango: 'No evaluable', color: 'slate' };
    }

    const pamRaw = pad + (pas - pad) / 3;
    const pam = Math.round(pamRaw * 10) / 10;

    if (pam < 65) {
      return { pam, rango: 'Hipotensión', color: 'rose' };
    } else if (pam <= 100) {
      return { pam, rango: 'Normal', color: 'emerald' };
    } else if (pam <= 115) {
      return { pam, rango: 'Elevada', color: 'amber' };
    } else {
      return { pam, rango: 'Crisis hipertensiva', color: 'rose' };
    }
  }

  /**
   * Evalúa los signos vitales y genera alertas clínicas de advertencia o riesgo
   */
  static evaluateVitals(vitals?: SignosVitales | null): VitalSignAlert[] {
    if (!vitals) return [];
    const alerts: VitalSignAlert[] = [];

    // Presión arterial (ta)
    if (vitals.ta) {
      const pam = this.calculatePam(vitals.ta);
      if (pam.rango === 'Hipotensión') {
        alerts.push({
          signo: 'Presión Arterial',
          valor: vitals.ta,
          tipo: 'critico',
          mensaje: `PAM baja (${pam.pam} mmHg). Riesgo de hipoperfusión.`,
        });
      } else if (pam.rango === 'Crisis hipertensiva') {
        alerts.push({
          signo: 'Presión Arterial',
          valor: vitals.ta,
          tipo: 'critico',
          mensaje: `PAM muy elevada (${pam.pam} mmHg). Evaluar daño a órgano blanco.`,
        });
      }
    }

    // Frecuencia cardiaca (fc)
    if (vitals.fc) {
      const fc = parseFloat(vitals.fc);
      if (!isNaN(fc)) {
        if (fc < 50) {
          alerts.push({
            signo: 'Frecuencia Cardiaca',
            valor: `${fc} lpm`,
            tipo: 'advertencia',
            mensaje: 'Bradicardia. Verificar sintomatología o medicación cronotrópica.',
          });
        } else if (fc > 110) {
          alerts.push({
            signo: 'Frecuencia Cardiaca',
            valor: `${fc} lpm`,
            tipo: 'advertencia',
            mensaje: 'Taquicardia. Descartar dolor, deshidratación, fiebre o arritmia.',
          });
        }
      }
    }

    // Temperatura (temp)
    if (vitals.temp) {
      const temp = parseFloat(vitals.temp);
      if (!isNaN(temp)) {
        if (temp >= 38.0) {
          alerts.push({
            signo: 'Temperatura',
            valor: `${temp} °C`,
            tipo: 'advertencia',
            mensaje: 'Fiebre activa. Aplicar medios físicos y antipirético según protocolo.',
          });
        } else if (temp < 35.5) {
          alerts.push({
            signo: 'Temperatura',
            valor: `${temp} °C`,
            tipo: 'advertencia',
            mensaje: 'Hipotermia. Proteger termorregulación.',
          });
        }
      }
    }

    // Saturación de Oxígeno (satO2)
    if (vitals.satO2) {
      const sat = parseFloat(vitals.satO2);
      if (!isNaN(sat)) {
        if (sat < 90) {
          alerts.push({
            signo: 'Saturación O₂',
            valor: `${sat} %`,
            tipo: 'critico',
            mensaje: 'Hipoxemia severa. Requiere aporte suplementario de oxígeno inmediato.',
          });
        } else if (sat < 94) {
          alerts.push({
            signo: 'Saturación O₂',
            valor: `${sat} %`,
            tipo: 'advertencia',
            mensaje: 'Saturación límite. Monitorear patrón respiratorio.',
          });
        }
      }
    }

    // Frecuencia respiratoria (fr)
    if (vitals.fr) {
      const fr = parseFloat(vitals.fr);
      if (!isNaN(fr)) {
        if (fr > 24) {
          alerts.push({
            signo: 'Frecuencia Respiratoria',
            valor: `${fr} rpm`,
            tipo: 'advertencia',
            mensaje: 'Taquipnea. Evaluar mecánica ventilatoria.',
          });
        } else if (fr < 10) {
          alerts.push({
            signo: 'Frecuencia Respiratoria',
            valor: `${fr} rpm`,
            tipo: 'critico',
            mensaje: 'Bradipnea. Riesgo de depresión respiratoria.',
          });
        }
      }
    }

    return alerts;
  }

  /**
   * Cálculo de APGAR (0 - 10 puntos)
   */
  static calculateApgar(input: ApgarInput): ApgarResult {
    const score =
      input.frecuenciaCardiaca +
      input.esfuerzoRespiratorio +
      input.tonoMuscular +
      input.irritabilidadRefleja +
      input.coloracion;

    if (score >= 7) {
      return { score, clasificacion: 'Normal (Sin depresión)', color: 'emerald' };
    } else if (score >= 4) {
      return { score, clasificacion: 'Depresión moderada', color: 'amber' };
    } else {
      return { score, clasificacion: 'Depresión severa', color: 'rose' };
    }
  }

  /**
   * Cálculo de Silverman-Andersen (0 - 10 puntos, menor es mejor)
   */
  static calculateSilverman(input: SilvermanInput): SilvermanResult {
    const score =
      input.movimientosToracoAbdominales +
      input.tirajeIntercostal +
      input.retraccionXifoidea +
      input.aleteoNasal +
      input.quejidoRespiratorio;

    if (score === 0) {
      return { score, clasificacion: 'Sin dificultad respiratoria', color: 'emerald' };
    } else if (score <= 3) {
      return { score, clasificacion: 'Dificultad leve', color: 'emerald' };
    } else if (score <= 5) {
      return { score, clasificacion: 'Dificultad moderada', color: 'amber' };
    } else {
      return { score, clasificacion: 'Dificultad severa', color: 'rose' };
    }
  }
}
