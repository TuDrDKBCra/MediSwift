import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { stripUndefined } from '../utils/firestore';
import {
  INSURANCE_TEMPLATES_COLLECTION,
  type InsuranceTemplate,
  type InsuranceTemplateField,
} from '../types/insuranceTemplate';

function col() {
  return collection(db, INSURANCE_TEMPLATES_COLLECTION);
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
      id: 'pemex_informe',
      name: 'PEMEX — Informe médico (AMHI)',
      insurerKey: 'pemex',
      kind: 'pdf',
      pdfUrl: '/pdfs/pemex_informe.pdf',
      fields: sheetFields(),
      createdAt: now,
      updatedAt: now,
    },

    {
      id: 'banorte_informe',
      name: 'Banorte — Informe médico',
      insurerKey: 'banorte',
      kind: 'sheet',
      fields: sheetFields(),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'metlife_informe',
      name: 'MetLife — Informe médico',
      insurerKey: 'metlife',
      kind: 'sheet',
      fields: sheetFields(),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'axa_informe',
      name: 'AXA — Informe médico',
      insurerKey: 'axa',
      kind: 'sheet',
      fields: sheetFields(),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'gnp_gastos_medicos',
      name: 'GNP Gastos Médicos Mayores',
      insurerKey: 'gnp',
      kind: 'sheet',
      fields: sheetFields(),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'monterrey_informe',
      name: 'Seguros Monterrey — Informe médico',
      insurerKey: 'monterrey',
      kind: 'sheet',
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
    {
      id: 'inbursa_informe',
      name: 'Inbursa — Informe médico',
      insurerKey: 'inbursa',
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

export async function ensureInsuranceTemplateSeed(): Promise<void> {
  const snap = await getDocs(col());
  const seeds = buildSeedInsuranceTemplates();
  if (snap.empty) {
    await Promise.all(seeds.map((t) => setDoc(doc(db, INSURANCE_TEMPLATES_COLLECTION, t.id), stripUndefined(t))));
    return;
  }
  
  // Agregar los que falten de Ache-Swift
  const existingIds = snap.docs.map(d => d.id);
  const missing = seeds.filter(s => !existingIds.includes(s.id));
  if (missing.length > 0) {
    await Promise.all(missing.map((t) => setDoc(doc(db, INSURANCE_TEMPLATES_COLLECTION, t.id), stripUndefined(t))));
  }

  // Eliminar los que sobren y no existan en Ache-Swift
  const allowedKeys = ['qualitas', 'chubb', 'banorte', 'metlife', 'axa', 'gnp', 'monterrey', 'mapfre', 'inbursa'];
  const toDelete = snap.docs.filter(d => !allowedKeys.includes(d.data().insurerKey));
  if (toDelete.length > 0) {
    await Promise.all(toDelete.map(d => deleteDoc(d.ref)));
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
  await setDoc(doc(db, INSURANCE_TEMPLATES_COLLECTION, payload.id), stripUndefined(payload));
}

export async function deleteInsuranceTemplate(id: string): Promise<void> {
  await deleteDoc(doc(db, INSURANCE_TEMPLATES_COLLECTION, id));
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
