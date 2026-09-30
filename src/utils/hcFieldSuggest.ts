import { HC_FIELD_CATALOG, type HcCatalogField } from '../constants/hcFieldCatalog';

export interface HcFieldSuggestion {
  field: HcCatalogField;
  score: number;
}

export function normalizeSuggestText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = i - 1;
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cur = row[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + cost);
      prev = cur;
    }
  }
  return row[b.length];
}

function scoreAgainst(query: string, target: string): number {
  if (!query || !target) return 0;
  if (query === target) return 1;
  if (target.includes(query) || query.includes(target)) {
    const shorter = Math.min(query.length, target.length);
    const longer = Math.max(query.length, target.length);
    return 0.72 + 0.2 * (shorter / longer);
  }
  const qt = query.split(' ').filter(Boolean);
  const tt = target.split(' ').filter(Boolean);
  if (qt.length && tt.length) {
    const set = new Set(tt);
    const hit = qt.filter((t) => set.has(t)).length;
    const union = new Set([...qt, ...tt]).size;
    const jaccard = union ? hit / union : 0;
    if (jaccard >= 0.4) return 0.5 + jaccard * 0.4;
  }
  if (query.length <= 48 && target.length <= 48) {
    const dist = levenshtein(query, target);
    const sim = 1 - dist / Math.max(query.length, target.length);
    if (sim >= 0.72) return sim * 0.85;
  }
  return 0;
}

function bestScoreForField(query: string, field: HcCatalogField): number {
  const candidates = [
    field.key.replace(/_/g, ' '),
    field.label,
    ...(field.aliases || []),
  ].map(normalizeSuggestText);
  let best = 0;
  for (const c of candidates) {
    const s = scoreAgainst(query, c);
    if (s > best) best = s;
  }
  return best;
}

/** Mejor coincidencia del catálogo HC para una etiqueta de informe. */
export function suggestHcField(label: string, minScore = 0.48): HcFieldSuggestion | null {
  const ranked = rankHcFieldSuggestions(label, 1);
  const top = ranked[0];
  if (!top || top.score < minScore) return null;
  return top;
}

export function rankHcFieldSuggestions(label: string, limit = 3): HcFieldSuggestion[] {
  const query = normalizeSuggestText(label);
  if (!query) return [];
  return HC_FIELD_CATALOG.map((field) => ({ field, score: bestScoreForField(query, field) }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
