import type { LabResultItem } from '../types/auxiliary';

export interface LabProfileTemplate {
  id: string;
  nombre: string;
  categoria: string;
  muestraDefault: string;
  items: Omit<LabResultItem, 'id'>[];
}

export const LAB_PROFILE_TEMPLATES: LabProfileTemplate[] = [
  {
    id: 'biometria_hematica',
    nombre: 'Biometría Hemática Completa (Citometría Hemática)',
    categoria: 'Hematología',
    muestraDefault: 'Sangre total con EDTA (Tubo Lila)',
    items: [
      { parametro: 'Leucocitos Totales', resultado: '', unidades: '10³/µL', referencia: '4.5 - 11.0' },
      { parametro: 'Eritrocitos', resultado: '', unidades: '10⁶/µL', referencia: '4.2 - 5.8' },
      { parametro: 'Hemoglobina', resultado: '', unidades: 'g/dL', referencia: '12.0 - 16.5' },
      { parametro: 'Hematocrito', resultado: '', unidades: '%', referencia: '37.0 - 49.0' },
      { parametro: 'Volumen Corpuscular Medio (VCM)', resultado: '', unidades: 'fL', referencia: '80.0 - 100.0' },
      { parametro: 'Hemoglobina Corpuscular Media (HCM)', resultado: '', unidades: 'pg', referencia: '27.0 - 33.0' },
      { parametro: 'Conc. Media de Hb Corpuscular (CHCM)', resultado: '', unidades: 'g/dL', referencia: '32.0 - 36.0' },
      { parametro: 'Plaquetas', resultado: '', unidades: '10³/µL', referencia: '150 - 450' },
      { parametro: 'Neutrófilos segmentados', resultado: '', unidades: '%', referencia: '45.0 - 70.0' },
      { parametro: 'Linfocitos', resultado: '', unidades: '%', referencia: '20.0 - 45.0' },
      { parametro: 'Monocitos', resultado: '', unidades: '%', referencia: '2.0 - 10.0' },
      { parametro: 'Eosinófilos', resultado: '', unidades: '%', referencia: '1.0 - 5.0' },
      { parametro: 'Basófilos', resultado: '', unidades: '%', referencia: '0.0 - 2.0' },
    ],
  },
  {
    id: 'quimica_6',
    nombre: 'Química Sanguínea de 6 Elementos',
    categoria: 'Bioquímica Clínica',
    muestraDefault: 'Suero / Tubo Rojo o Oro',
    items: [
      { parametro: 'Glucosa en Ayuno', resultado: '', unidades: 'mg/dL', referencia: '70 - 100' },
      { parametro: 'Urea', resultado: '', unidades: 'mg/dL', referencia: '15.0 - 45.0' },
      { parametro: 'Nitrógeno Ureico (BUN)', resultado: '', unidades: 'mg/dL', referencia: '7.0 - 20.0' },
      { parametro: 'Creatinina Sérica', resultado: '', unidades: 'mg/dL', referencia: '0.6 - 1.2' },
      { parametro: 'Ácido Úrico', resultado: '', unidades: 'mg/dL', referencia: '3.5 - 7.2' },
      { parametro: 'Colesterol Total', resultado: '', unidades: 'mg/dL', referencia: '< 200' },
      { parametro: 'Triglicéridos', resultado: '', unidades: 'mg/dL', referencia: '< 150' },
    ],
  },
  {
    id: 'tiempos_coagulacion',
    nombre: 'Tiempos de Coagulación (TP, TTP, INR)',
    categoria: 'Coagulación',
    muestraDefault: 'Plasma citratado (Tubo Azul)',
    items: [
      { parametro: 'Tiempo de Protrombina (TP)', resultado: '', unidades: 'segundos', referencia: '11.0 - 14.0' },
      { parametro: 'Testigo TP', resultado: '', unidades: 'segundos', referencia: '12.0 - 13.0' },
      { parametro: 'INR', resultado: '', unidades: 'ratio', referencia: '0.85 - 1.15' },
      { parametro: 'Tiempo de Tromboplastina Parcial (TTP)', resultado: '', unidades: 'segundos', referencia: '25.0 - 38.0' },
      { parametro: 'Fibrinógeno', resultado: '', unidades: 'mg/dL', referencia: '200 - 400' },
    ],
  },
  {
    id: 'ego',
    nombre: 'Examen General de Orina (EGO)',
    categoria: 'Uroanálisis',
    muestraDefault: 'Orina en frasco estéril',
    items: [
      { parametro: 'Color', resultado: '', unidades: 'aspecto', referencia: 'Amarillo claro' },
      { parametro: 'Aspecto', resultado: '', unidades: 'transparencia', referencia: 'Transparente' },
      { parametro: 'Densidad Específica', resultado: '', unidades: 'densidad', referencia: '1.010 - 1.025' },
      { parametro: 'pH', resultado: '', unidades: 'pH', referencia: '5.0 - 7.0' },
      { parametro: 'Proteínas', resultado: '', unidades: 'mg/dL', referencia: 'Negativo' },
      { parametro: 'Glucosa', resultado: '', unidades: 'mg/dL', referencia: 'Negativo' },
      { parametro: 'Cetonas', resultado: '', unidades: 'mg/dL', referencia: 'Negativo' },
      { parametro: 'Bilirrubina', resultado: '', unidades: 'mg/dL', referencia: 'Negativo' },
      { parametro: 'Hemoglobina / Sangre Oculta', resultado: '', unidades: 'campo', referencia: 'Negativo' },
      { parametro: 'Leucocitos', resultado: '', unidades: 'por campo', referencia: '0 - 3' },
      { parametro: 'Eritrocitos', resultado: '', unidades: 'por campo', referencia: '0 - 2' },
      { parametro: 'Bacterias', resultado: '', unidades: 'campo', referencia: 'Escasas o Nulas' },
    ],
  },
  {
    id: 'electrolitos_sericos',
    nombre: 'Electrólitos Séricos',
    categoria: 'Bioquímica Clínica',
    muestraDefault: 'Suero / Tubo Rojo',
    items: [
      { parametro: 'Sodio (Na⁺)', resultado: '', unidades: 'mEq/L', referencia: '135 - 145' },
      { parametro: 'Potasio (K⁺)', resultado: '', unidades: 'mEq/L', referencia: '3.5 - 5.0' },
      { parametro: 'Cloro (Cl⁻)', resultado: '', unidades: 'mEq/L', referencia: '96 - 106' },
      { parametro: 'Calcio Total', resultado: '', unidades: 'mg/dL', referencia: '8.5 - 10.5' },
      { parametro: 'Magnesio', resultado: '', unidades: 'mg/dL', referencia: '1.7 - 2.4' },
    ],
  },
  {
    id: 'perfil_hepatico',
    nombre: 'Pruebas de Funcionamiento Hepático (PFH)',
    categoria: 'Bioquímica Clínica',
    muestraDefault: 'Suero / Tubo Rojo',
    items: [
      { parametro: 'TGO / AST', resultado: '', unidades: 'U/L', referencia: '10 - 40' },
      { parametro: 'TGP / ALT', resultado: '', unidades: 'U/L', referencia: '10 - 45' },
      { parametro: 'Fosfatasa Alcalina (FA)', resultado: '', unidades: 'U/L', referencia: '44 - 147' },
      { parametro: 'GGT (Gama Glutamil Transferasa)', resultado: '', unidades: 'U/L', referencia: '9 - 48' },
      { parametro: 'Bilirrubina Total', resultado: '', unidades: 'mg/dL', referencia: '0.2 - 1.2' },
      { parametro: 'Bilirrubina Directa', resultado: '', unidades: 'mg/dL', referencia: '0.0 - 0.3' },
      { parametro: 'Bilirrubina Indirecta', resultado: '', unidades: 'mg/dL', referencia: '0.2 - 0.9' },
      { parametro: 'Proteínas Totales', resultado: '', unidades: 'g/dL', referencia: '6.4 - 8.3' },
      { parametro: 'Albúmina', resultado: '', unidades: 'g/dL', referencia: '3.5 - 5.0' },
    ],
  },
  {
    id: 'en_blanco',
    nombre: 'Formato Libre en Blanco',
    categoria: 'Personalizado',
    muestraDefault: 'Muestra biológica',
    items: [
      { parametro: '', resultado: '', unidades: '', referencia: '' },
    ],
  },
];

/**
 * Parser inteligente de texto copiado de analizadores o reportes de laboratorio.
 * Extrae parámetros, resultados numéricos o cualitativos y rangos de referencia.
 */
export function parseCopiedLabText(text: string): LabResultItem[] {
  if (!text || !text.trim()) return [];

  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const items: LabResultItem[] = [];

  for (const line of lines) {
    // Si la línea es muy corta o un encabezado obvio, omitir
    if (line.length < 3 || /^(fecha|paciente|estudio|resultado|pagina|folio|laboratorio)/i.test(line)) {
      continue;
    }

    // Patrón típico: "Nombre del Parametro [:] Valor [Unidades] [(Referencia)]"
    // Ej: "Glucosa : 108 mg/dL (70 - 100)"
    // Ej: "Hemoglobina 14.5 g/dL [12.0 - 16.0]"
    // Ej: "Leucocitos 7.8 10^3/uL 4.5 - 11.0"
    
    let parametro = '';
    let resultado = '';
    let unidades = '';
    let referencia = '';

    // 1. Extraer referencia entre paréntesis o corchetes si existe
    const refMatch = line.match(/[\(\[]\s*([0-9\.\-\s<>]|negativo|positivo)+[\)\]]/i);
    let lineSinRef = line;
    if (refMatch) {
      referencia = refMatch[0].replace(/[\(\[\]\)]/g, '').trim();
      lineSinRef = line.replace(refMatch[0], ' ');
    }

    // 2. Buscar número de resultado o valor
    // Coincide con número decimal o entero (ej 14.5, 120, <0.5, Negativo)
    const valMatch = lineSinRef.match(/(?:[:\s]|^)([<>]?\s*\d+(?:\.\d+)?|negativo|positivo|transparente|amarillo|escasas?)/i);
    
    if (valMatch && valMatch.index !== undefined) {
      parametro = lineSinRef.substring(0, valMatch.index).replace(/[:\-–—\.]/g, ' ').trim();
      resultado = valMatch[1].trim();

      const resto = lineSinRef.substring(valMatch.index + valMatch[0].length).trim();
      if (resto) {
        // El resto puede contener unidades y opcionalmente la referencia si no tenía paréntesis
        const tokens = resto.split(/\s{2,}|\t|\s+(?=\d+\s*[\-–])/);
        if (tokens.length > 1) {
          unidades = tokens[0].trim();
          if (!referencia) referencia = tokens.slice(1).join(' ').trim();
        } else {
          unidades = resto.trim();
        }
      }
    } else {
      // Línea libre sin número detectable: poner la línea como parámetro y resultado en blanco
      parametro = line;
    }

    if (parametro) {
      items.push({
        id: crypto.randomUUID(),
        parametro,
        resultado,
        unidades,
        referencia,
        esAutomatico: true,
        bloqueado: true, // Se bloquea por defecto como pide el requerimiento
      });
    }
  }

  return items;
}
