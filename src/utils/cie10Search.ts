import type { Cie10Entry } from '../types/cie10';

export function formatDiagnosticoCie10(code: string, desc: string): string {
  return `${code} — ${desc}`;
}

function norm(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function searchCie10Catalog(catalog: Cie10Entry[], query: string, limit = 25): Cie10Entry[] {
  const q = norm(query);
  if (!q || q.length < 2 || !catalog.length) return [];

  const words = q.split(/\s+/).filter((w) => w.length >= 2);

  const scored = catalog.map((entry) => {
    const code = entry.code.toLowerCase();
    const desc = norm(entry.desc);
    let score = 0;

    if (code === q) score += 120;
    else if (code.startsWith(q)) score += 90;
    else if (code.includes(q)) score += 55;

    if (desc === q) score += 80;
    else if (desc.startsWith(q)) score += 65;
    else if (desc.includes(q)) score += 35;

    for (const w of words) {
      if (desc.includes(w)) score += 14;
      if (code.includes(w)) score += 10;
    }

    return { entry, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.code.localeCompare(b.entry.code, 'es'))
    .slice(0, limit);

  return scored.map((x) => x.entry);
}