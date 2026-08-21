import type { Cie10Entry } from '../types/cie10';

export interface IndexedCie10Entry extends Cie10Entry {
  _normCode?: string;
  _normDesc?: string;
}

export function formatDiagnosticoCie10(code: string, desc: string): string {
  return `${code} — ${desc}`;
}

export function norm(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Precomputa las cadenas normalizadas para las 11,000 entradas de CIE-10.
 * Se ejecuta una sola vez al cargar el catálogo en memoria, evitando 11,000 llamadas a normalize() y RegExp por cada pulsación de tecla.
 */
export function indexCie10Catalog(catalog: Cie10Entry[]): IndexedCie10Entry[] {
  return catalog.map((entry) => {
    const existing = entry as IndexedCie10Entry;
    if (existing._normCode && existing._normDesc) return existing;
    return {
      code: entry.code,
      desc: entry.desc,
      _normCode: entry.code.toLowerCase(),
      _normDesc: norm(entry.desc),
    };
  });
}

export function searchCie10Catalog(
  catalog: (Cie10Entry | IndexedCie10Entry)[],
  query: string,
  limit = 25,
): Cie10Entry[] {
  const q = norm(query);
  if (!q || q.length < 2 || !catalog.length) return [];

  const words = q.split(/\s+/).filter((w) => w.length >= 2);
  const results: { entry: Cie10Entry; score: number }[] = [];

  for (let i = 0; i < catalog.length; i++) {
    const item = catalog[i] as IndexedCie10Entry;
    const code = item._normCode || (item._normCode = item.code.toLowerCase());
    const desc = item._normDesc || (item._normDesc = norm(item.desc));

    let score = 0;

    if (code === q) score += 120;
    else if (code.startsWith(q)) score += 90;
    else if (code.includes(q)) score += 55;

    if (desc === q) score += 80;
    else if (desc.startsWith(q)) score += 65;
    else if (desc.includes(q)) score += 35;

    if (score === 0) {
      let matchedWord = false;
      for (let j = 0; j < words.length; j++) {
        const w = words[j];
        if (desc.includes(w)) {
          score += 14;
          matchedWord = true;
        }
        if (code.includes(w)) {
          score += 10;
          matchedWord = true;
        }
      }
      if (!matchedWord) continue;
    } else {
      for (let j = 0; j < words.length; j++) {
        const w = words[j];
        if (desc.includes(w)) score += 14;
        if (code.includes(w)) score += 10;
      }
    }

    results.push({ entry: item, score });
  }

  results.sort((a, b) => b.score - a.score || a.entry.code.localeCompare(b.entry.code, 'es'));
  return results.slice(0, limit).map((x) => x.entry);
}