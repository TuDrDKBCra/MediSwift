/**
 * Catálogo de Farmacopea y Vademécum Hospitalario
 * Contiene fichas técnicas, dosificaciones estándar, ajustes renales, contraindicaciones e interacciones.
 */

export interface DrugMonograph {
  id: string;
  nombreGenerico: string;
  nombreComercial?: string;
  categoria: string;
  via: string[];
  mecanismo: string;
  dosisAdulto: string;
  dosisPediatrica?: string;
  dosisMaxima: string;
  ajusteRenal: {
    tfgMayor50: string;
    tfg10a50: string;
    tfgMenor10: string;
  };
  contraindicaciones: string[];
  interaccionesGrave: string[];
  embarazoLactancia: string;
}

export const VADEMECUM_CATALOG: DrugMonograph[] = [
  {
    id: "paracetamol",
    nombreGenerico: "Paracetamol (Acetaminofén)",
    nombreComercial: "Tempra, Tylenol",
    categoria: "Analgésico / Antipirético",
    via: ["Oral", "IV", "Rectal"],
    mecanismo: "Inhibición de la síntesis de prostaglandinas a nivel central y bloqueo de impulsos dolorosos.",
    dosisAdulto: "500 mg a 1000 mg cada 6-8 horas.",
    dosisPediatrica: "10-15 mg/kg/dosis cada 6 horas (máx 60 mg/kg/día).",
    dosisMaxima: "4000 mg/día (2000-3000 mg/día en hepatopatía o desnutrición).",
    ajusteRenal: {
      tfgMayor50: "100% dosis cada 6h",
      tfg10a50: "Intervalo cada 6-8h",
      tfgMenor10: "Intervalo cada 8h",
    },
    contraindicaciones: ["Hipersensibilidad al fármaco", "Insuficiencia hepática grave", "Hepatitis activa"],
    interaccionesGrave: ["Alcohol (aumenta riesgo hepatotóxico)", "Warfarina (uso prolongado eleva INR)"],
    embarazoLactancia: "Categoría B. Seguro en dosis terapéuticas.",
  },
  {
    id: "ketorolaco",
    nombreGenerico: "Ketorolaco Trometamina",
    nombreComercial: "Dolac, Toradol",
    categoria: "AINE / Analgésico Potente",
    via: ["Oral", "IV", "IM", "Sublingual"],
    mecanismo: "Inhibidor no selectivo de las enzimas ciclooxigenasa (COX-1 y COX-2).",
    dosisAdulto: "10 mg a 30 mg IV/IM cada 6-8 horas (duración máx 5 días).",
    dosisPediatrica: "0.5 mg/kg IV cada 6 horas (máx 2 días).",
    dosisMaxima: "90 mg/día (60 mg/día en ancianos o peso < 50 kg).",
    ajusteRenal: {
      tfgMayor50: "Dosis habitual",
      tfg10a50: "Reducir dosis al 50%",
      tfgMenor10: "Contraindicado",
    },
    contraindicaciones: ["Úlcera péptica activa o sangrado GI", "Insuficiencia renal moderada a grave", "Profilaxis preoperatoria de analgesia", "Hipersensibilidad a AINEs/Aspirina"],
    interaccionesGrave: ["Anticoagulantes (eleva riesgo hemorrágico)", "Metotrexato", "IECA / ARA II (nefrotoxicidad)"],
    embarazoLactancia: "Categoría C (1er/2do trimestre), Categoría D (3er trimestre - cierre de ductus).",
  },
  {
    id: "ceftriaxona",
    nombreGenerico: "Ceftriaxona",
    nombreComercial: "Rocephin, Ceftrex",
    categoria: "Antibiótico / Cefalosporina 3ra Gen",
    via: ["IV", "IM"],
    mecanismo: "Bactericida por inhibición de la síntesis de pared celular bacteriana (PBP-3).",
    dosisAdulto: "1 g a 2 g IV cada 24 horas (hasta 4 g/día en meningitis).",
    dosisPediatrica: "50-75 mg/kg/día IV en 1 o 2 dosis (hasta 100 mg/kg en meningitis).",
    dosisMaxima: "4000 mg/día.",
    ajusteRenal: {
      tfgMayor50: "No requiere ajuste",
      tfg10a50: "No requiere ajuste salvo falla hepática concomitante",
      tfgMenor10: "Máx 2 g/día",
    },
    contraindicaciones: ["Alergia severa/anafilaxia a betalactámicos", "Neonatos con hiperbilirrubinemia", "Coadministración con soluciones de calcio en neonatos"],
    interaccionesGrave: ["Soluciones con Calcio (formación de precipitados)", "Aminoglucósidos (compatibilidad física)"],
    embarazoLactancia: "Categoría B. Compatible.",
  },
  {
    id: "omeprazol",
    nombreGenerico: "Omeprazol",
    nombreComercial: "Losec, Ulsen",
    categoria: "Gastrointestinal / IBP",
    via: ["Oral", "IV"],
    mecanismo: "Inhibidor selectivo e irreversible de la bomba de protones H+/K+-ATPasa gástrica.",
    dosisAdulto: "40 mg IV/Oral cada 24 horas (o infusión continua 8 mg/h en HDA).",
    dosisPediatrica: "0.7 - 1 mg/kg/día (máx 40 mg/día).",
    dosisMaxima: "160 mg/día.",
    ajusteRenal: {
      tfgMayor50: "Sin ajuste",
      tfg10a50: "Sin ajuste",
      tfgMenor10: "Sin ajuste",
    },
    contraindicaciones: ["Hipersensibilidad a benzimidazoles", "Coadministración con nelfinavir/rilpivirina"],
    interaccionesGrave: ["Clopidogrel (disminuye activación antiplaquetaria)", "Ketoconazol", "Metotrexato"],
    embarazoLactancia: "Categoría C. Usar si el beneficio supera el riesgo.",
  },
  {
    id: "metoclopramida",
    nombreGenerico: "Metoclopramida",
    nombreComercial: "Carnotprim, Plasil",
    categoria: "Antiemético / Procinético",
    via: ["Oral", "IV", "IM"],
    mecanismo: "Antagonista dopaminérgico D2 y serotoninérgico 5-HT3 central y periférico.",
    dosisAdulto: "10 mg IV lento en al menos 3 min cada 8 horas.",
    dosisPediatrica: "0.1 - 0.15 mg/kg/dosis cada 8 horas.",
    dosisMaxima: "30 mg/día.",
    ajusteRenal: {
      tfgMayor50: "100% dosis",
      tfg10a50: "75% dosis",
      tfgMenor10: "50% dosis",
    },
    contraindicaciones: ["Obstrucción o perforación gastrointestinal", "Feocromocitoma", "Epilepsia", "Hipersensibilidad"],
    interaccionesGrave: ["Antipsicóticos (aumenta síntomas extrapiramidales)", "Levodopa"],
    embarazoLactancia: "Categoría B.",
  }
];
