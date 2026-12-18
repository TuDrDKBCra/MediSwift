/**
 * Servicio de Integración Asíncrona y Procesamiento por Lote (§5.3)
 * para el inventario de medicamentos (EXISTENCIA MEDICAMENTOS).
 *
 * Procesa archivos de gran volumen (hasta 20+ MB) en lotes eficientes hacia
 * `/institutions/{institutionId}/meds`, extrayendo sustancia, nombre comercial,
 * stock numérico y restricciones clínicas.
 */

import { collection, doc, writeBatch, type Firestore } from 'firebase/firestore';
import type { Med } from '../types';
import { normalizeInstitutionId } from './tenantStorage';
import { tenantDatabaseBridge } from './tenantDatabaseBridge';
import { medDocId, slugify } from '../utils/pharmacyId';

export interface ParsedBatchMed extends Omit<Med, 'id'> {
  sustancia?: string;
  nombreComercial?: string;
  restricciones?: string;
}

export interface PharmacyBatchSyncReport {
  totalProcessed: number;
  totalSynced: number;
  warnings: string[];
  durationMs: number;
}

/**
 * Parsea cadenas de existencia del tipo "DISPONIBLE (20)", "POCA EXISTENCIA (3)", "AGOTADO (0)" o números puros.
 */
export function parseStockString(val: unknown): { stock: number; alerta?: string; semaforo?: string } {
  if (val == null || val === '') return { stock: 0, alerta: 'Sin datos', semaforo: 'rojo' };
  if (typeof val === 'number') {
    const s = Math.max(0, Math.floor(val));
    if (s === 0) return { stock: 0, alerta: 'Agotado', semaforo: 'rojo' };
    if (s <= 5) return { stock: s, alerta: 'Poca existencia', semaforo: 'amarillo' };
    return { stock: s, alerta: 'Disponible', semaforo: 'verde' };
  }

  const str = String(val).trim();
  const matchNum = str.match(/\((\d+)\)/) || str.match(/(\d+)/);
  const parsedNum = matchNum ? parseInt(matchNum[1], 10) : NaN;
  const stock = !Number.isNaN(parsedNum) ? Math.max(0, parsedNum) : 0;

  const upper = str.toUpperCase();
  if (upper.includes('DISPONIBLE')) {
    return { stock: stock > 0 ? stock : 10, alerta: 'Disponible', semaforo: 'verde' };
  }
  if (upper.includes('POCA') || upper.includes('BAJA') || upper.includes('CRITIC')) {
    return { stock, alerta: 'Poca existencia', semaforo: 'amarillo' };
  }
  if (upper.includes('AGOTADO') || upper.includes('NO DISPONIBLE') || stock === 0) {
    return { stock: 0, alerta: 'Agotado', semaforo: 'rojo' };
  }

  return {
    stock,
    alerta: stock > 5 ? 'Disponible' : stock > 0 ? 'Poca existencia' : 'Agotado',
    semaforo: stock > 5 ? 'verde' : stock > 0 ? 'amarillo' : 'rojo',
  };
}

/**
 * Extrae y mapea filas de la hoja EXISTENCIA MEDICAMENTOS.
 */
export async function parseExistenciaMedicamentosExcel(buffer: ArrayBuffer): Promise<{
  meds: ParsedBatchMed[];
  warnings: string[];
}> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase().includes('existencia') || n.toLowerCase().includes('medicamento')) ??
    wb.SheetNames[0];

  if (!sheetName) throw new Error('El archivo no contiene hojas de cálculo.');
  const sheet = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true }) as unknown[][];
  if (!rows.length) throw new Error('La hoja está vacía.');

  // Localizar fila de encabezados
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 35); i++) {
    const r = rows[i] || [];
    const joined = r.map((c) => String(c || '').toLowerCase().trim()).join(' ');
    if (
      joined.includes('sustancia') ||
      joined.includes('nombre') ||
      joined.includes('medicamento') ||
      joined.includes('codigo') ||
      joined.includes('existencia')
    ) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx < 0) headerIdx = 0;

  const headerRow = (rows[headerIdx] || []).map((c) =>
    String(c || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim(),
  );

  const colMap: Record<string, number> = {};
  headerRow.forEach((h, i) => {
    if (!h) return;
    if (h.includes('codigo') || h === 'clave' || h === 'sku') colMap.codigo = i;
    else if (h.includes('sustancia') || h.includes('generico') || h.includes('activo')) colMap.sustancia = i;
    else if (h.includes('comercial') || h.includes('marca') || h.includes('producto')) colMap.nombreComercial = i;
    else if (h.includes('nombre') || h.includes('medicamento')) colMap.nombre = i;
    else if (h.includes('present') || h.includes('forma')) colMap.presentacion = i;
    else if (h.includes('existencia') || h.includes('stock') || h.includes('cant')) colMap.stock = i;
    else if (h.includes('restric') || h.includes('limite') || h.includes('politica')) colMap.restricciones = i;
    else if (h.includes('categ') || h.includes('grupo')) colMap.categoria = i;
    else if (h.includes('unidad')) colMap.unidad = i;
    else if (h.includes('lote')) colMap.lote = i;
    else if (h.includes('caduc')) colMap.fechaCaducidad = i;
    else if (h.includes('control')) colMap.esControlado = i;
  });

  const meds: ParsedBatchMed[] = [];
  const warnings: string[] = [];

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.every((c) => String(c ?? '').trim() === '')) continue;

    const sustancia = colMap.sustancia != null ? String(r[colMap.sustancia] ?? '').trim() : '';
    const comercial = colMap.nombreComercial != null ? String(r[colMap.nombreComercial] ?? '').trim() : '';
    const rawNombre = colMap.nombre != null ? String(r[colMap.nombre] ?? '').trim() : '';

    const nombreFinal = comercial || rawNombre || sustancia;
    if (!nombreFinal) continue;

    const rawCodigo = colMap.codigo != null ? String(r[colMap.codigo] ?? '').trim() : '';
    const codigoFinal = rawCodigo || slugify(sustancia || nombreFinal).slice(0, 24);

    const stockInfo = parseStockString(colMap.stock != null ? r[colMap.stock] : 0);
    const restricciones = colMap.restricciones != null ? String(r[colMap.restricciones] ?? '').trim() : undefined;
    const esControladoStr = colMap.esControlado != null ? String(r[colMap.esControlado] ?? '').toLowerCase() : '';
    const esControlado = ['si', 'sí', '1', 'true', 'x'].includes(esControladoStr) ||
      (restricciones ? /receta médica|controlado|estupefaciente/i.test(restricciones) : false);

    meds.push({
      codigo: codigoFinal,
      codigoAtc: codigoFinal,
      nombre: nombreFinal,
      sustancia: sustancia || undefined,
      nombreComercial: comercial || undefined,
      presentacion: colMap.presentacion != null ? String(r[colMap.presentacion] ?? '').trim() || 'Sin presentación' : 'Sin presentación',
      categoria: colMap.categoria != null ? String(r[colMap.categoria] ?? '').trim() || 'General' : 'General',
      stock: stockInfo.stock,
      unidad: colMap.unidad != null ? String(r[colMap.unidad] ?? '').trim() || 'uds' : 'uds',
      lote: colMap.lote != null ? String(r[colMap.lote] ?? '').trim() || undefined : undefined,
      alertaStock: stockInfo.alerta,
      estadoSemaforo: stockInfo.semaforo,
      esControlado,
      observaciones: restricciones,
      restricciones,
      updatedAt: new Date().toISOString(),
    });
  }

  return { meds, warnings };
}

/**
 * Persiste los medicamentos procesados en lotes protegidos de Firestore hacia `/institutions/{institutionId}/meds`.
 */
export async function syncPharmacyBatchToFirestore(
  institutionId: string,
  meds: ParsedBatchMed[],
  onProgress?: (synced: number, total: number) => void,
  d?: Firestore,
): Promise<PharmacyBatchSyncReport> {
  const start = Date.now();
  const instId = normalizeInstitutionId(institutionId);
  const targetDb = d || tenantDatabaseBridge.getFirestoreForTenant(instId);
  const total = meds.length;
  let synced = 0;
  const warnings: string[] = [];

  const BATCH_SIZE = 400; // Por debajo del límite de 500 ops por writeBatch
  for (let i = 0; i < total; i += BATCH_SIZE) {
    const chunk = meds.slice(i, i + BATCH_SIZE);
    const batch = writeBatch(targetDb);

    for (const m of chunk) {
      const docId = medDocId({ codigo: String(m.codigo || ''), nombre: String(m.nombre || '') });
      const ref = doc(targetDb, 'institutions', instId, 'meds', docId);
      batch.set(ref, { ...m, id: docId, institutionId: instId }, { merge: true });
    }

    await batch.commit();
    synced += chunk.length;
    onProgress?.(synced, total);
  }

  return {
    totalProcessed: total,
    totalSynced: synced,
    warnings,
    durationMs: Date.now() - start,
  };
}

/**
 * Búsqueda ultrarrápida dual: coincide tanto por sustancia activa como por marca comercial.
 */
export function searchMedsDual(meds: Med[], queryText: string): Med[] {
  const q = String(queryText || '').toLowerCase().trim();
  if (!q) return meds.slice(0, 50);

  const tokens = q.split(/\s+/).filter(Boolean);

  return meds
    .map((m) => {
      const nombre = (m.nombre || '').toLowerCase();
      const sustancia = String(m.sustancia || '').toLowerCase();
      const comercial = String(m.nombreComercial || '').toLowerCase();
      const presentacion = (m.presentacion || '').toLowerCase();

      let score = 0;
      for (const t of tokens) {
        if (sustancia.startsWith(t)) score += 10;
        else if (sustancia.includes(t)) score += 5;

        if (comercial.startsWith(t)) score += 10;
        else if (comercial.includes(t)) score += 5;

        if (nombre.startsWith(t)) score += 8;
        else if (nombre.includes(t)) score += 4;

        if (presentacion.includes(t)) score += 2;
      }

      return { med: m, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 50)
    .map((item) => item.med);
}

/**
 * Validador clínico en tiempo real de alergias cruzadas contra lo prescrito.
 */
export function checkMedicationAllergies(
  medNameOrItem: string | Med,
  rawAllergies: string,
): { hasConflict: boolean; warning?: string } {
  const allergies = String(rawAllergies || '').toLowerCase();
  if (
    !allergies ||
    allergies.includes('negad') ||
    allergies.includes('ningun') ||
    allergies.includes('ninguna') ||
    allergies.includes('no refiere')
  ) {
    return { hasConflict: false };
  }

  const medStr =
    typeof medNameOrItem === 'string'
      ? medNameOrItem.toLowerCase()
      : `${medNameOrItem.nombre} ${medNameOrItem.sustancia || ''} ${medNameOrItem.nombreComercial || ''}`.toLowerCase();

  const RULES: Array<{ trigger: RegExp; conflicts: RegExp; family: string }> = [
    {
      trigger: /penicil|amoxicil|ampicil|piperacil/i,
      conflicts: /penicil|amoxi|ampici|pipera|clavulan|sulbactam/i,
      family: 'Penicilinas y Betalactámicos',
    },
    {
      trigger: /cefalos|ceftria|cefotax|cefalex|cefazol/i,
      conflicts: /cef/i,
      family: 'Cefalosporinas',
    },
    {
      trigger: /sulfa|trimetop/i,
      conflicts: /sulfa|bactrim|trimetoprim/i,
      family: 'Sulfonamidas',
    },
    {
      trigger: /aine|ibuprof|ketorol|diclofen|naproxen|aspirin|metamizol/i,
      conflicts: /ibuprof|ketorol|diclofen|naprox|aspirin|metamizol|paracetamol|clonixin/i,
      family: 'AINEs / Analgésicos no esteroideos',
    },
    {
      trigger: /quinolon|ciproflox|levoflox/i,
      conflicts: /floxacino|cipro|levo/i,
      family: 'Quinolonas',
    },
    {
      trigger: /macrolid|azitromic|claritromic|eritromic/i,
      conflicts: /azitro|claritro|eritro/i,
      family: 'Macrólidos',
    },
  ];

  for (const rule of RULES) {
    if (rule.trigger.test(allergies) && rule.conflicts.test(medStr)) {
      return {
        hasConflict: true,
        warning: `Alerta de Alergia: El paciente tiene registrada sensibilidad a "${rule.family}" y el medicamento seleccionado contiene componentes de esta familia.`,
      };
    }
  }

  return { hasConflict: false };
}
