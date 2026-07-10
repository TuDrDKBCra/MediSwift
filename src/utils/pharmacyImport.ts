import * as XLSX from 'xlsx';
import type { Med } from '../types';

function excelDate(serial: unknown): string | undefined {
  if (!serial || typeof serial !== 'number') return undefined;
  const utc = (serial - 25569) * 86400 * 1000;
  return new Date(utc).toISOString().slice(0, 10);
}

function slugify(code: string) {
  return code.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

export function parsePharmacyExcel(buffer: ArrayBuffer): Omit<Med, 'id'>[] {
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheet = wb.Sheets['Inventario_Stock'];
  if (!sheet) throw new Error('No se encontró la hoja Inventario_Stock');

  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }) as unknown[][];
  const headerIdx = rows.findIndex((r) => String(r[1]).trim() === 'Código');
  if (headerIdx < 0) throw new Error('Formato de Excel no reconocido');

  const meds: Omit<Med, 'id'>[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    const codigo = String(r[1] ?? '').trim();
    const nombre = String(r[2] ?? '').trim();
    if (!codigo || !nombre) continue;

    meds.push({
      codigo,
      nombre,
      categoria: String(r[3] ?? 'General').trim() || 'General',
      presentacion: String(r[4] ?? '').trim() || 'Sin presentación',
      lote: String(r[5] ?? '').trim() || undefined,
      fechaCaducidad: excelDate(r[6]),
      stock: Number(r[7]) || 0,
      unidad: String(r[8] ?? 'uds').trim(),
      diasRestantes: Number(r[11]) || undefined,
      estadoSemaforo: String(r[12] ?? '').trim() || undefined,
      stockMinimo: Number(r[13]) || 10,
      alertaStock: String(r[14] ?? '').trim() || undefined,
      ubicacion: String(r[15] ?? '').trim() || undefined,
      esControlado: ['sí', 'si', 'yes'].includes(String(r[16] ?? '').toLowerCase()),
      observaciones: String(r[20] ?? '').trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
  }
  return meds;
}

export function medDocId(med: { codigo?: string; nombre?: string; id?: string }) {
  return slugify(med.codigo ?? med.id ?? med.nombre ?? 'med');
}