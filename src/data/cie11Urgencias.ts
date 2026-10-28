import type { Cie10Entry } from '../types/cie10';

/**
 * Catálogo curado de 37 diagnósticos de alta frecuencia de urgencias CIE-11 (OMS).
 * Idéntico al catálogo maestro CIE11_LIST de AcheSwift.
 */
export const CIE11_URGENCIAS: Cie10Entry[] = [
  { code: 'FA80', desc: 'Osteoartritis de rodilla' },
  { code: 'FA81', desc: 'Osteoartritis de cadera' },
  { code: 'ME84.2', desc: 'Cervicalgia' },
  { code: 'ME84.3', desc: 'Dorsalgia' },
  { code: 'ME84.4', desc: 'Lumbalgia' },
  { code: 'NC13', desc: 'Lesión del cuello' },
  { code: 'NC15', desc: 'Esguince o distensión del cuello' },
  { code: 'NA07', desc: 'Conmoción cerebral' },
  { code: 'NA00', desc: 'Lesión superficial de la cabeza' },
  { code: 'ND50', desc: 'Contusión del tórax' },
  { code: 'NB32', desc: 'Fractura de costilla' },
  { code: 'ND56', desc: 'Contusión de la región lumbar' },
  { code: 'NB93', desc: 'Esguince o distensión de la región lumbar' },
  { code: 'NC60', desc: 'Contusión del hombro o brazo' },
  { code: 'NC61', desc: 'Fractura de clavícula' },
  { code: 'NC65', desc: 'Luxación del hombro' },
  { code: 'NC69', desc: 'Esguince o distensión del hombro' },
  { code: 'NC80', desc: 'Contusión de la muñeca o mano' },
  { code: 'NC90', desc: 'Fractura del radio' },
  { code: 'ND10', desc: 'Contusión de la rodilla' },
  { code: 'ND14', desc: 'Esguince o distensión de la rodilla' },
  { code: 'ND20', desc: 'Contusión del tobillo o pie' },
  { code: 'ND24', desc: 'Esguince o distensión del tobillo' },
  { code: 'PA90', desc: 'Ocupante de automóvil lesionado en colisión' },
  { code: 'PJ20', desc: 'Caída en el mismo nivel' },
  { code: 'MG30.1', desc: 'Cefalea tensional' },
  { code: '8A80', desc: 'Migraña' },
  { code: 'BA00', desc: 'Hipertensión esencial' },
  { code: '5A11', desc: 'Diabetes mellitus tipo 2' },
  { code: 'CA40', desc: 'Neumonía' },
  { code: 'CA23', desc: 'Asma' },
  { code: 'DA22', desc: 'Enfermedad por reflujo gastroesofágico' },
  { code: 'MD81', desc: 'Dolor abdominal' },
  { code: 'MC81', desc: 'Fiebre' },
  { code: 'MB21', desc: 'Trastorno depresivo' },
  { code: 'MB22', desc: 'Trastorno de ansiedad' },
  { code: 'QA00', desc: 'Examen médico general' },
  { code: 'QA10', desc: 'Examen y observación tras accidente de transporte' },
];

/**
 * Búsqueda instantánea en el catálogo de urgencias CIE-11.
 */
export function searchCie11Urgencias(query: string, limit = 20): Cie10Entry[] {
  const q = query.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!q) return CIE11_URGENCIAS.slice(0, limit);

  const scored = CIE11_URGENCIAS.map((entry) => {
    const code = entry.code.toLowerCase();
    const cleanCode = code.replace(/[^a-z0-9]/g, '');
    const cleanQ = q.replace(/[^a-z0-9]/g, '');
    const desc = entry.desc.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    let score = 0;

    if (code === q || cleanCode === cleanQ) score += 120;
    else if (code.startsWith(q) || cleanCode.startsWith(cleanQ)) score += 90;
    else if (code.includes(q) || cleanCode.includes(cleanQ)) score += 50;

    if (desc === q) score += 80;
    else if (desc.startsWith(q)) score += 60;
    else if (desc.includes(q)) score += 35;

    const words = q.split(/\s+/).filter((w) => w.length >= 2);
    for (const w of words) {
      if (desc.includes(w)) score += 14;
      if (code.includes(w) || cleanCode.includes(w)) score += 10;
    }

    return { entry, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.code.localeCompare(b.entry.code, 'es'))
    .slice(0, limit);

  return scored.map((x) => x.entry);
}
