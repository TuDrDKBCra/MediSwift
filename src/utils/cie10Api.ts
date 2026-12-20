import type { Cie10Entry } from '../types/cie10';
import { norm } from './cie10Search';

const API_BASE = 'https://notasalud.com/buscar/cie-10';
const apiCache = new Map<string, Cie10Entry[]>();

function formatApiCode(rawCode: string): string {
  const raw = String(rawCode || '').trim().toUpperCase().replace(/\s+/g, '');
  if (/^[A-Z]\d{3}$/.test(raw)) return `${raw.slice(0, 3)}.${raw.slice(3)}`;
  return raw;
}

export function matchesCie10StrictAnd(entry: Cie10Entry, query: string): boolean {
  const qNorm = norm(query);
  if (!qNorm) return false;
  const tokens = qNorm.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;
  const codeNorm = norm(entry.code || '');
  const codeClean = codeNorm.replace(/[.\-\s]/g, '');
  const descNorm = norm(entry.desc || '');
  return tokens.every((t) => {
    const tClean = t.replace(/[.\-\s]/g, '');
    return descNorm.includes(t) || codeNorm.includes(t) || (Boolean(tClean) && codeClean.includes(tClean));
  });
}

export async function searchCie10ApiStrict(
  query: string,
  opts?: { limit?: number; signal?: AbortSignal },
): Promise<Cie10Entry[]> {
  const limit = opts?.limit ?? 20;
  const qNorm = norm(query);
  if (qNorm.length < 2) return [];
  const tokens = qNorm.split(/\s+/).filter(Boolean);

  let rawEntries = apiCache.get(qNorm);
  if (!rawEntries) {
    const apiQuery =
      tokens.length > 1 ? [...tokens].sort((a, b) => b.length - a.length)[0] : query.trim();
    try {
      const res = await fetch(`${API_BASE}?q=${encodeURIComponent(apiQuery)}&limit=30`, {
        signal: opts?.signal,
      });
      if (!res.ok) return [];
      const json = (await res.json()) as {
        results?: Array<{ codigo?: string; nombre?: string }>;
      };
      rawEntries = (Array.isArray(json?.results) ? json.results : [])
        .filter((x) => Boolean(x?.codigo && x?.nombre))
        .map((x) => ({
          code: formatApiCode(String(x.codigo)),
          desc: String(x.nombre).trim(),
        }));
      apiCache.set(qNorm, rawEntries);
      if (apiCache.size > 100) {
        const firstKey = apiCache.keys().next().value;
        if (firstKey !== undefined) apiCache.delete(firstKey);
      }
    } catch {
      return [];
    }
  }

  return rawEntries.filter((e) => matchesCie10StrictAnd(e, query)).slice(0, limit);
}

export function mergeCie10Results(
  localResults: Cie10Entry[],
  apiResults: Cie10Entry[],
  limit = 20,
): Cie10Entry[] {
  const map = new Map<string, Cie10Entry>();
  const add = (entry: Cie10Entry) => {
    const key = entry.code.toUpperCase().replace(/[.\-\s]/g, '');
    if (!key || map.has(key)) return;
    map.set(key, entry);
  };
  apiResults.forEach(add);
  localResults.forEach(add);
  return Array.from(map.values()).slice(0, limit);
}
