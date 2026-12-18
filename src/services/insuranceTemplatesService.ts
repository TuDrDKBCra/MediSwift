import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth } from '../lib/firebase';
import { tenantDatabaseBridge } from './tenantDatabaseBridge';
import { stripUndefined } from '../utils/firestore';
import {
  INSURANCE_TEMPLATES_COLLECTION,
  type InsuranceTemplate,
  type InsuranceTemplateField,
} from '../types/insuranceTemplate';

function globalDb() {
  return tenantDatabaseBridge.getGlobalPlatformFirestore('insurance_templates');
}

function col() {
  return collection(globalDb(), INSURANCE_TEMPLATES_COLLECTION);
}

function slugId(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || 'formato'}_${suffix}`;
}

function field(
  id: string,
  label: string,
  mappedHcField: string | null,
  extra?: Partial<InsuranceTemplateField>,
): InsuranceTemplateField {
  return { id, label, mappedHcField, ...extra };
}

function sheetFields(): InsuranceTemplateField[] {
  return [
    field('nombre_paciente', 'Nombre del paciente', 'nombre'),
    field('edad', 'Edad', 'edad'),
    field('motivo', 'Motivo de atención', 'motivo', { multiline: true }),
    field('padecimiento', 'Padecimiento actual', 'padecimiento', { multiline: true }),
    field('dx', 'Diagnóstico', 'dx', { multiline: true }),
    field('cie10', 'CIE-10', 'cie10'),
    field('plan', 'Plan / tratamiento', 'plan', { multiline: true }),
    field('estudios', 'Estudios auxiliares', 'estudios', { multiline: true }),
    field('pronostico', 'Pronóstico', 'pronostico'),
    field('habitus', 'Exploración / habitus', 'habitus', { multiline: true }),
    field('poliza', 'N° de póliza', 'n_poliza'),
    field('siniestro', 'N° de siniestro', 'n_siniestro'),
  ];
}

export function buildSeedInsuranceTemplates(now = Date.now()): InsuranceTemplate[] {
  return [
    {
      id: 'qualitas_informe',
      name: 'Quálitas — Informe médico',
      insurerKey: 'qualitas',
      kind: 'pdf',
      pdfUrl: '/pdfs/qualitas_informe.pdf',
      fields: sheetFields(),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'chubb_informe',
      name: 'CHUBB — Informe médico',
      insurerKey: 'chubb',
      kind: 'pdf',
      pdfUrl: '/pdfs/chubb_informe.pdf',
      fields: sheetFields(),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'mapfre_informe',
      name: 'MAPFRE — Informe médico',
      insurerKey: 'mapfre',
      kind: 'sheet',
      fields: sheetFields(),
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function parseTemplate(id: string, data: Record<string, unknown>): InsuranceTemplate {
  const fieldsRaw = Array.isArray(data.fields) ? data.fields : [];
  const fields: InsuranceTemplateField[] = fieldsRaw.map((row, i) => {
    const f = asRecord(row);
    return {
      id: String(f.id || `campo_${i + 1}`),
      label: String(f.label || `Campo ${i + 1}`),
      mappedHcField: typeof f.mappedHcField === 'string' && f.mappedHcField ? f.mappedHcField : null,
      defaultValue: typeof f.defaultValue === 'string' ? f.defaultValue : undefined,
      multiline: Boolean(f.multiline),
    };
  });
  return {
    id,
    name: String(data.name || id),
    insurerKey: String(data.insurerKey || 'otra'),
    kind: data.kind === 'pdf' ? 'pdf' : 'sheet',
    fields,
    pdfUrl: typeof data.pdfUrl === 'string' ? data.pdfUrl : undefined,
    pdfStoragePath: typeof data.pdfStoragePath === 'string' ? data.pdfStoragePath : undefined,
    createdAt: Number(data.createdAt) || Date.now(),
    updatedAt: Number(data.updatedAt) || Date.now(),
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
  };
}

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' ? (val as Record<string, unknown>) : {};
}

export function subscribeInsuranceTemplates(
  onData: (list: InsuranceTemplate[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    col(),
    (snap) => {
      const list = snap.docs.map((d) => parseTemplate(d.id, d.data() as Record<string, unknown>));
      list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
      onData(list);
    },
    (err) => onError?.(err),
  );
}

const DELETED_TPL_STORAGE_KEY = 'mediswift_deleted_template_ids';
const SEEDED_TPL_FLAG_KEY = 'mediswift_insurance_templates_seeded';

function getDeletedTemplateIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DELETED_TPL_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set();
  }
}

export async function ensureInsuranceTemplateSeed(): Promise<void> {
  const snap = await getDocs(col());
  const deletedSet = getDeletedTemplateIds();
  const alreadySeeded = (() => {
    try { return localStorage.getItem(SEEDED_TPL_FLAG_KEY) === '1'; } catch { return false; }
  })();
  if (snap.empty) {
    if (alreadySeeded || deletedSet.size > 0) return;
    const seeds = buildSeedInsuranceTemplates().filter((t) => !deletedSet.has(t.id));
    await Promise.all(seeds.map((t) => setDoc(doc(globalDb(), INSURANCE_TEMPLATES_COLLECTION, t.id), stripUndefined(t))));
    try { localStorage.setItem(SEEDED_TPL_FLAG_KEY, '1'); } catch {}
    return;
  }
  try { localStorage.setItem(SEEDED_TPL_FLAG_KEY, '1'); } catch {}
  // Depurar plantillas no autorizadas o eliminadas que pudieran quedar en Firestore
  const unwanted = ['banorte_informe', 'metlife_informe', 'axa_informe', 'gnp_gastos_medicos', 'monterrey_informe', 'inbursa_informe', 'pemex_informe'];
  const toDelete = snap.docs.filter((d) => unwanted.includes(d.id) || deletedSet.has(d.id));
  if (toDelete.length > 0) {
    await Promise.all(toDelete.map((d) => deleteDoc(d.ref)));
  }
}

export async function saveInsuranceTemplate(template: InsuranceTemplate): Promise<void> {
  const uid = auth.currentUser?.uid;
  const payload: InsuranceTemplate = {
    ...template,
    updatedAt: Date.now(),
    createdAt: template.createdAt || Date.now(),
    createdBy: template.createdBy || uid,
  };
  await setDoc(doc(globalDb(), INSURANCE_TEMPLATES_COLLECTION, payload.id), stripUndefined(payload));
}

export async function deleteInsuranceTemplate(id: string): Promise<void> {
  try {
    const set = getDeletedTemplateIds();
    set.add(id);
    localStorage.setItem(DELETED_TPL_STORAGE_KEY, JSON.stringify(Array.from(set)));
    localStorage.setItem(SEEDED_TPL_FLAG_KEY, '1');
  } catch {}
  await deleteDoc(doc(globalDb(), INSURANCE_TEMPLATES_COLLECTION, id));
}

export function newBlankInsuranceTemplate(partial?: Partial<InsuranceTemplate>): InsuranceTemplate {
  const name = partial?.name?.trim() || 'Nuevo formato de aseguradora';
  const now = Date.now();
  return {
    id: partial?.id || slugId(name),
    name,
    insurerKey: partial?.insurerKey || 'otra',
    kind: partial?.kind || 'sheet',
    fields: partial?.fields || sheetFields(),
    pdfUrl: partial?.pdfUrl,
    pdfStoragePath: partial?.pdfStoragePath,
    createdAt: now,
    updatedAt: now,
    createdBy: auth.currentUser?.uid,
  };
}

export function newTemplateField(label: string, mappedHcField: string | null = null): InsuranceTemplateField {
  const id = slugId(label || 'campo');
  return {
    id,
    label: label.trim() || 'Campo nuevo',
    mappedHcField,
    multiline: true,
  };
}
