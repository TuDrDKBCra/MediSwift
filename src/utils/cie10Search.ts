import type { Cie10Entry } from '../types/cie10';

export interface IndexedCie10Entry extends Cie10Entry {
  _normCode?: string;
  _cleanCode?: string;
  _normDesc?: string;
  _tokens?: string[];
}

export interface CatalogSearchIndex {
  entries: IndexedCie10Entry[];
  codeMap: Map<string, number>;
  cleanCodeMap: Map<string, number[]>;
  tokenMap: Map<string, number[]>;
}

const catalogIndexWeakMap = new WeakMap<Cie10Entry[], CatalogSearchIndex>();

export function formatDiagnosticoCie10(code: string, desc: string): string {
  return `${code} — ${desc}`;
}

const NFD_REGEX = /[\u0300-\u036f]/g;
const NON_ALPHANUM_REGEX = /[^a-z0-9]/g;
const WHITESPACE_REGEX = /\s+/;

export function norm(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(NFD_REGEX, '')
    .trim();
}

export function cleanAlphanumeric(value: string): string {
  return norm(value).replace(NON_ALPHANUM_REGEX, '');
}

const CIE_FRECUENTES_KEY = 'hc_cie_frecuentes';

export function getCieFrecuencias(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(localStorage.getItem(CIE_FRECUENTES_KEY) || '{}');
  } catch {
    return {};
  }
}

export function registrarFrecuenciaCie(codigo: string): void {
  if (!codigo || typeof window === 'undefined') return;
  try {
    const frecs = getCieFrecuencias();
    const c = String(codigo).toUpperCase().trim();
    frecs[c] = (frecs[c] || 0) + 1;
    localStorage.setItem(CIE_FRECUENTES_KEY, JSON.stringify(frecs));
  } catch {
    // LocalStorage indisponible o cuota excedida
  }
}

/**
 * Normaliza y construye las estructuras de indexación rápida para el catálogo CIE-10 (10,982 entradas).
 * Se ejecuta una sola vez al cargar el catálogo en memoria.
 */
export function indexCie10Catalog(catalog: Cie10Entry[]): IndexedCie10Entry[] {
  const codeMap = new Map<string, number>();
  const cleanCodeMap = new Map<string, number[]>();
  const tokenMap = new Map<string, number[]>();

  const indexedEntries: IndexedCie10Entry[] = new Array(catalog.length);

  for (let i = 0; i < catalog.length; i++) {
    const entry = catalog[i];
    const normCode = entry.code.toLowerCase();
    const cleanCode = normCode.replace(NON_ALPHANUM_REGEX, '');
    const normDesc = norm(entry.desc);
    const rawTokens = normDesc.split(WHITESPACE_REGEX);
    const tokens: string[] = [];

    for (let j = 0; j < rawTokens.length; j++) {
      const tok = rawTokens[j];
      if (tok.length >= 2) tokens.push(tok);
    }

    const indexedItem: IndexedCie10Entry = {
      code: entry.code,
      desc: entry.desc,
      _normCode: normCode,
      _cleanCode: cleanCode,
      _normDesc: normDesc,
      _tokens: tokens,
    };

    indexedEntries[i] = indexedItem;
    codeMap.set(normCode, i);

    const existingClean = cleanCodeMap.get(cleanCode);
    if (existingClean) {
      existingClean.push(i);
    } else {
      cleanCodeMap.set(cleanCode, [i]);
    }

    for (let j = 0; j < tokens.length; j++) {
      const tok = tokens[j];
      const existingTok = tokenMap.get(tok);
      if (existingTok) {
        if (existingTok[existingTok.length - 1] !== i) {
          existingTok.push(i);
        }
      } else {
        tokenMap.set(tok, [i]);
      }
    }
  }

  catalogIndexWeakMap.set(catalog, {
    entries: indexedEntries,
    codeMap,
    cleanCodeMap,
    tokenMap,
  });

  return indexedEntries;
}

export function searchCie10Rapido(
  catalog: (Cie10Entry | IndexedCie10Entry)[],
  query: string,
  limit = 25,
): Cie10Entry[] {
  return searchCie10Catalog(catalog, query, limit);
}

export function searchCie10Catalog(
  catalog: (Cie10Entry | IndexedCie10Entry)[],
  query: string,
  limit = 25,
): Cie10Entry[] {
  const q = norm(query);
  if (!q || q.length < 2 || !catalog.length) return [];

  let searchIndex = catalogIndexWeakMap.get(catalog as Cie10Entry[]);
  if (!searchIndex) {
    indexCie10Catalog(catalog as Cie10Entry[]);
    searchIndex = catalogIndexWeakMap.get(catalog as Cie10Entry[]);
  }

  const cleanQ = cleanAlphanumeric(q);
  if (cleanQ.length < 2) return [];
  const words = q
    .split(/\s+/)
    .map((w) => cleanAlphanumeric(w))
    .filter((w) => w.length >= 2);
  const frecuencias = getCieFrecuencias();

  if (searchIndex) {
    const { entries, codeMap, cleanCodeMap, tokenMap } = searchIndex;
    const candidateSet = new Set<number>();

    // 1. Coincidencia directa de código
    const exactCodeIdx = codeMap.get(q);
    if (exactCodeIdx !== undefined) candidateSet.add(exactCodeIdx);

    const cleanCodeMatches = cleanCodeMap.get(cleanQ);
    if (cleanCodeMatches) {
      for (let k = 0; k < cleanCodeMatches.length; k++) {
        candidateSet.add(cleanCodeMatches[k]);
      }
    }

    // 2. Prefijo en mapas de código (si cleanQ tiene longitud médica común)
    for (const [codeKey, idx] of codeMap.entries()) {
      if (codeKey.startsWith(q)) {
        candidateSet.add(idx);
        if (candidateSet.size > 200) break;
      }
    }

    // 3. Tokens coincidentes
    for (let w = 0; w < words.length; w++) {
      const word = words[w];
      const directList = tokenMap.get(word);
      if (directList) {
        for (let l = 0; l < directList.length; l++) {
          candidateSet.add(directList[l]);
        }
      }

      // Prefijo de token
      for (const [tokKey, idxList] of tokenMap.entries()) {
        if (tokKey.startsWith(word)) {
          for (let l = 0; l < idxList.length; l++) {
            candidateSet.add(idxList[l]);
            if (candidateSet.size > 350) break;
          }
        }
        if (candidateSet.size > 350) break;
      }
    }

    const candidateIndices = Array.from(candidateSet);
    // Si los candidatos son pocos, o si no hubo candidatos vía índice, evaluamos sobre el catálogo indexado
    const pool = candidateIndices.length > 0 ? candidateIndices : null;

    const scoredResults: { entry: Cie10Entry; score: number }[] = [];
    const loopLimit = pool ? pool.length : entries.length;

    for (let i = 0; i < loopLimit; i++) {
      const idx = pool ? pool[i] : i;
      const item = entries[idx];
      const code = item._normCode!;
      const cleanCode = item._cleanCode!;
      const desc = item._normDesc!;

      let score = 0;

      if (code === q || cleanCode === cleanQ) score += 120;
      else if (code.startsWith(q) || cleanCode.startsWith(cleanQ)) score += 90;
      else if (code.includes(q) || cleanCode.includes(cleanQ)) score += 55;

      if (desc === q) score += 80;
      else if (desc.startsWith(q)) score += 65;
      else if (desc.includes(q)) score += 35;

      let matchedWord = false;
      for (let j = 0; j < words.length; j++) {
        const w = words[j];
        if (desc.includes(w)) {
          score += 14;
          matchedWord = true;
        }
        if (code.includes(w) || cleanCode.includes(w)) {
          score += 10;
          matchedWord = true;
        }
      }

      if (score === 0 && !matchedWord) continue;

      // Ponderación por frecuencia histórica de uso del médico
      const freq = frecuencias[item.code.toUpperCase()] || 0;
      if (freq > 0) {
        score += Math.min(freq * 15, 60);
      }

      scoredResults.push({ entry: item, score });
    }

    scoredResults.sort((a, b) => b.score - a.score || a.entry.code.localeCompare(b.entry.code, 'es'));
    return scoredResults.slice(0, limit).map((x) => x.entry);
  }

  // Fallback lineal si el índice no estuviese disponible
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
    if (score === 0 && !matchedWord) continue;

    const freq = frecuencias[item.code.toUpperCase()] || 0;
    if (freq > 0) score += Math.min(freq * 15, 60);

    results.push({ entry: item, score });
  }

  results.sort((a, b) => b.score - a.score || a.entry.code.localeCompare(b.entry.code, 'es'));
  return results.slice(0, limit).map((x) => x.entry);
}