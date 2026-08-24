/**
 * Descarga el catálogo CIE-10 en español y genera JSON compacto para carga diferida en la app.
 * Fuente: https://github.com/verasativa/CIE-10 (códigos oficiales en español)
 */
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const SOURCE_URL = 'https://raw.githubusercontent.com/verasativa/CIE-10/master/codes.json';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.join(__dirname, '..', 'public', 'data', 'cie10-catalog.json');

function normalize(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

async function main() {
  try {
    console.log('Descargando catálogo CIE-10…');
    const res = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = await res.json();

    const entries = [];
    const seen = new Set();

    for (const row of raw) {
      const code = String(row.code ?? '').trim().toUpperCase();
      const desc = String(row.description ?? '').trim();
      if (!code || !desc || code.includes('-')) continue;
      if (seen.has(code)) continue;
      seen.add(code);
      entries.push([code, desc]);
    }

    entries.sort((a, b) => a[0].localeCompare(b[0], 'es'));

    const payload = {
      v: 1,
      generatedAt: new Date().toISOString(),
      count: entries.length,
      entries,
    };

    await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
    await fs.writeFile(OUT_PATH, JSON.stringify(payload));

    const kb = (JSON.stringify(payload).length / 1024).toFixed(0);
    console.log(`Listo: ${entries.length} códigos → ${OUT_PATH} (~${kb} KB)`);
  } catch (err) {
    try {
      await fs.access(OUT_PATH);
      console.log(`Usando catálogo CIE-10 local existente: ${OUT_PATH}`);
    } catch {
      console.error('Error al descargar catálogo CIE-10 y no existe archivo previo:', err);
      process.exit(1);
    }
  }
}

main();