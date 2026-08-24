/**
 * Biblioteca de Calculadoras Médicas y Scores Clínicos de Urgencias
 * Incluye: TFG (CKD-EPI / Cockcroft-Gault), Déficit de Agua, Superficie Corporal,
 * Score de Alvarado (Apendicitis), CURB-65 (Neumonía), y qSOFA / Glasgow.
 */

export interface CkdEpiParams {
  creatinina: number; // mg/dL
  edad: number;
  sexo: "M" | "F";
}

export interface CockcroftGaultParams {
  creatinina: number; // mg/dL
  edad: number;
  peso: number; // kg
  sexo: "M" | "F";
}

export interface FreeWaterDeficitParams {
  sodioActual: number; // mEq/L
  sodioMeta?: number; // mEq/L (default 140)
  peso: number; // kg
  sexo: "M" | "F";
  esAdultoMayor?: boolean;
}

export interface BodySurfaceParams {
  peso: number; // kg
  talla: number; // cm
}

export interface AlvaradoParams {
  migracionDolor: boolean; // 1 pt
  anorexia: boolean; // 1 pt
  nauseasVomito: boolean; // 1 pt
  dolorFosailiaca: boolean; // 2 pts
  reboteBlumberg: boolean; // 1 pt
  fiebre: boolean; // (>37.3°C) 1 pt
  leucocitosis: boolean; // (>10,000) 2 pts
  desviacionIzquierda: boolean; // (>75% neutrófilos) 1 pt
}

export interface Curb65Params {
  confusion: boolean; // C: desorientación
  ureaElevada: boolean; // U: BUN > 19 mg/dL o Urea > 40 mg/dL
  frecuenciaRespiratoriaAlta: boolean; // R: FR >= 30 rpm
  presionBaja: boolean; // B: PAS < 90 o PAD <= 60 mmHg
  edadMayor65: boolean; // 65: Edad >= 65 años
}

export const MedicalCalculators = {
  /**
   * Tasa de Filtración Glomerular estimada mediante fórmula CKD-EPI 2021 (sin ajuste de raza).
   */
  ckdEpi: ({ creatinina, edad, sexo }: CkdEpiParams): { tfg: number; categoria: string; descripcion: string } => {
    if (creatinina <= 0 || edad <= 0) return { tfg: 0, categoria: "N/A", descripcion: "Datos inválidos" };
    
    const isFemale = sexo === "F";
    const kappa = isFemale ? 0.7 : 0.9;
    const alpha = isFemale ? -0.241 : -0.302;
    const minRatio = Math.min(creatinina / kappa, 1);
    const maxRatio = Math.max(creatinina / kappa, 1);
    const genderMult = isFemale ? 1.012 : 1.0;

    const tfg = Math.round(
      142 * Math.pow(minRatio, alpha) * Math.pow(maxRatio, -1.2) * Math.pow(0.9938, edad) * genderMult
    );

    let categoria = "G1 - Normal o elevada";
    let descripcion = "Función renal normal o conservada (TFG >= 90)";
    if (tfg < 15) {
      categoria = "G5 - Falla Renal Terminal";
      descripcion = "Falla renal avanzada, requiere terapia de reemplazo renal o monitoreo crítico.";
    } else if (tfg < 30) {
      categoria = "G4 - Severamente disminuida";
      descripcion = "Disminución severa de la TFG (15-29). Ajustar fármacos.";
    } else if (tfg < 45) {
      categoria = "G3b - Moderada a severa";
      descripcion = "Disminución moderada a severa (30-44).";
    } else if (tfg < 60) {
      categoria = "G3a - Leve a moderada";
      descripcion = "Disminución leve a moderada (45-59).";
    } else if (tfg < 90) {
      categoria = "G2 - Levemente disminuida";
      descripcion = "Disminución leve (60-89).";
    }

    return { tfg, categoria, descripcion };
  },

  /**
   * Aclaramiento de Creatinina (Cockcroft-Gault) para ajuste de fármacos.
   */
  cockcroftGault: ({ creatinina, edad, peso, sexo }: CockcroftGaultParams): number => {
    if (creatinina <= 0 || edad <= 0 || peso <= 0) return 0;
    const raw = ((140 - edad) * peso) / (72 * creatinina);
    return Math.round((sexo === "F" ? raw * 0.85 : raw) * 10) / 10;
  },

  /**
   * Déficit de Agua Libre en Hipernatremia.
   */
  freeWaterDeficit: ({ sodioActual, sodioMeta = 140, peso, sexo, esAdultoMayor }: FreeWaterDeficitParams): { deficitLitros: number; act: number } => {
    if (peso <= 0 || sodioActual <= 0) return { deficitLitros: 0, act: 0 };
    
    // Fracción de Agua Corporal Total (ACT)
    let factor = sexo === "M" ? 0.6 : 0.5;
    if (esAdultoMayor) factor -= 0.05;

    const act = peso * factor;
    const deficitLitros = Math.round(act * ((sodioActual / sodioMeta) - 1) * 100) / 100;
    return { deficitLitros: Math.max(0, deficitLitros), act: Math.round(act * 10) / 10 };
  },

  /**
   * Superficie Corporal (Mosteller y DuBois).
   */
  bodySurface: ({ peso, talla }: BodySurfaceParams): { mosteller: number; dubois: number } => {
    if (peso <= 0 || talla <= 0) return { mosteller: 0, dubois: 0 };
    const mosteller = Math.round(Math.sqrt((peso * talla) / 3600) * 100) / 100;
    const dubois = Math.round(0.007184 * Math.pow(peso, 0.425) * Math.pow(talla, 0.725) * 100) / 100;
    return { mosteller, dubois };
  },

  /**
   * Score de Alvarado para Apendicitis Aguda (0-10 puntos).
   */
  alvarado: (params: AlvaradoParams): { score: number; riesgo: string; recomendacion: string } => {
    let score = 0;
    if (params.migracionDolor) score += 1;
    if (params.anorexia) score += 1;
    if (params.nauseasVomito) score += 1;
    if (params.dolorFosailiaca) score += 2;
    if (params.reboteBlumberg) score += 1;
    if (params.fiebre) score += 1;
    if (params.leucocitosis) score += 2;
    if (params.desviacionIzquierda) score += 1;

    let riesgo = "Bajo (< 4 pts)";
    let recomendacion = "Apendicitis improbable. Considerar observación o diagnóstico alternativo.";
    if (score >= 7) {
      riesgo = "Alto (7-10 pts)";
      recomendacion = "Alta probabilidad de apendicitis aguda. Valoración quirúrgica urgente inmediata.";
    } else if (score >= 4) {
      riesgo = "Intermedio (4-6 pts)";
      recomendacion = "Sospecha de apendicitis. Realizar ecografía/TAC abdominal y observación activa.";
    }

    return { score, riesgo, recomendacion };
  },

  /**
   * Score CURB-65 para Neumonía Adquirida en la Comunidad (0-5 puntos).
   */
  curb65: (params: Curb65Params): { score: number; estrato: string; mortalidad: string; manejo: string } => {
    let score = 0;
    if (params.confusion) score += 1;
    if (params.ureaElevada) score += 1;
    if (params.frecuenciaRespiratoriaAlta) score += 1;
    if (params.presionBaja) score += 1;
    if (params.edadMayor65) score += 1;

    let estrato = "Grupo 1 (Bajo riesgo)";
    let mortalidad = "0.6% - 2.7%";
    let manejo = "Tratamiento ambulatorio seguro con seguimiento a 48h.";
    if (score >= 3) {
      estrato = "Grupo 3 (Alto riesgo)";
      mortalidad = "14% - 27.8%";
      manejo = "Hospitalización obligatoria; valorar ingreso a Unidad de Cuidados Intensivos (UCI).";
    } else if (score === 2) {
      estrato = "Grupo 2 (Riesgo moderado)";
      mortalidad = "6.8% - 9.2%";
      manejo = "Hospitalización en sala general u observación médica estrecha.";
    }

    return { score, estrato, mortalidad, manejo };
  },

  /**
   * Genera un reporte formateado listo para insertar en la Nota Médica.
   */
  formatReportForNote: (title: string, lines: { label: string; value: string | number }[]): string => {
    const formatted = lines.map((l) => `  • ${l.label}: ${l.value}`).join("\n");
    return `[CÁLCULO CLÍNICO: ${title.toUpperCase()}]\n${formatted}\n`;
  },
};
