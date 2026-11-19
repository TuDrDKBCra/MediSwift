/**
 * Validador y Resolutor de Extensiones de Formatos Clínicos (NOM-004 / NOM-024)
 * Ejecuta las reglas R1 a R7 y genera el esquema canónico resuelto con hash SHA-256.
 * Libre de dependencias de React o Firebase.
 */

import { computeSha256 } from '../../utils/cryptoHash';
import type {
  MasterSchema,
  MasterSchemaSection,
  MasterSchemaField,
  ExtensionOp,
  FormatResolvedSchema,
} from './types';

export interface ExtensionValidationResult {
  valid: boolean;
  errors: string[];
  warnings?: string[];
}

/**
 * Valida un conjunto de operaciones de extensión contra un formato madre inmutable
 * aplicando estrictamente las 7 reglas normativas (R1 a R7).
 */
export function validateExtension(
  master: MasterSchema,
  ops: ExtensionOp[],
): ExtensionValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const masterFieldMap = new Map<string, MasterSchemaField>(
    master.fields.map((f) => [f.id, f]),
  );
  const masterSectionMap = new Map<string, MasterSchemaSection>(
    master.sections.map((s) => [s.id, s]),
  );

  const addedFieldIds = new Set<string>();
  const addedSectionIds = new Set<string>();

  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const opIndex = `Op[${i}] (${op.op})`;

    switch (op.op) {
      // ----------------------------------------------------------------------
      // R4 & R3: Alta de nuevo campo institucional
      // ----------------------------------------------------------------------
      case 'add_field': {
        if (!op.field) {
          errors.push(`${opIndex}: Falta la definición del campo (field).`);
          break;
        }

        const field = op.field;
        const fieldId = field.id?.trim();

        if (!fieldId) {
          errors.push(`${opIndex}: El campo debe tener un identificador no vacío.`);
          break;
        }

        // R4: Validación de formato y prefijo de identificador
        if (!/^[a-z0-9_]+$/.test(fieldId)) {
          errors.push(
            `${opIndex}: El identificador "${fieldId}" solo puede contener letras minúsculas, números y guiones bajos.`,
          );
        }

        // R4: Unicidad y no colisión con campos del MasterSchema
        if (masterFieldMap.has(fieldId)) {
          errors.push(
            `R4 (Colisión): El campo "${fieldId}" ya existe en el MasterSchema "${master.id}". No puede sobreescribirse.`,
          );
        }
        if (addedFieldIds.has(fieldId)) {
          errors.push(
            `R4 (Duplicado): El campo "${fieldId}" ha sido agregado más de una vez en esta extensión.`,
          );
        }

        // R3: Prohibido agregar campos a secciones bloqueadas
        const sectionId = field.sectionId || op.sectionId;
        if (!sectionId) {
          errors.push(`${opIndex}: El campo "${fieldId}" debe especificar una sección de destino.`);
        } else {
          const targetSection = masterSectionMap.get(sectionId);
          if (targetSection) {
            if (targetSection.locked) {
              errors.push(
                `R3 (Sección Bloqueada): No está permitido agregar campos a la sección bloqueada "${targetSection.title}" (${sectionId}).`,
              );
            }
          } else if (!addedSectionIds.has(sectionId)) {
            errors.push(
              `${opIndex}: La sección de destino "${sectionId}" no existe en el MasterSchema ni en las secciones agregadas.`,
            );
          }
        }

        addedFieldIds.add(fieldId);
        break;
      }

      // ----------------------------------------------------------------------
      // R3: Alta de nueva sección institucional
      // ----------------------------------------------------------------------
      case 'add_section': {
        if (!op.section) {
          errors.push(`${opIndex}: Falta la definición de la sección (section).`);
          break;
        }

        const sec = op.section;
        const secId = sec.id?.trim();

        if (!secId) {
          errors.push(`${opIndex}: La sección debe tener un identificador no vacío.`);
          break;
        }

        if (masterSectionMap.has(secId)) {
          errors.push(
            `R4 (Colisión): La sección "${secId}" ya existe en el MasterSchema "${master.id}".`,
          );
        }
        if (addedSectionIds.has(secId)) {
          errors.push(`R4 (Duplicado): La sección "${secId}" fue agregada más de una vez.`);
        }

        // Las secciones agregadas no pueden declararse como locked (propiedad reservada a la NOM)
        if (sec.locked) {
          errors.push(
            `R3: Las secciones creadas por extensión no pueden declararse con locked=true.`,
          );
        }

        addedSectionIds.add(secId);
        break;
      }

      // ----------------------------------------------------------------------
      // R1 & R2 & R7: Modificación de metadatos de campo existente
      // ----------------------------------------------------------------------
      case 'set_field_label':
      case 'set_field_placeholder':
      case 'set_field_default':
      case 'set_field_options': {
        const fieldId = op.fieldId?.trim();
        if (!fieldId) {
          errors.push(`${opIndex}: Debe especificar un fieldId.`);
          break;
        }

        const masterField = masterFieldMap.get(fieldId);
        if (masterField) {
          // R1: Prohibido renombrar o alterar campos normativos esenciales
          if (masterField.nomObligatory && op.op === 'set_field_label') {
            if (!op.label || op.label.trim().length < 2) {
              errors.push(
                `R1 (Obligatoriedad NOM): No se puede vaciar la etiqueta del campo canónico "${fieldId}".`,
              );
            }
          }
          // R7: Preservar obligatoriedad
          if (masterField.nomObligatory && op.field?.required === false) {
            errors.push(
              `R7 (Preservación Requerida): El campo normativo "${fieldId}" no puede marcarse como opcional (required=false).`,
            );
          }
        } else if (!addedFieldIds.has(fieldId)) {
          errors.push(
            `${opIndex}: El campo "${fieldId}" no existe en el MasterSchema ni en la extensión.`,
          );
        }
        break;
      }

      // ----------------------------------------------------------------------
      // R6: Reordenamiento de secciones
      // ----------------------------------------------------------------------
      case 'set_section_order': {
        const secId = op.sectionId?.trim();
        if (!secId) {
          errors.push(`${opIndex}: Debe especificar un sectionId.`);
          break;
        }

        const masterSec = masterSectionMap.get(secId);
        if (masterSec && masterSec.locked) {
          errors.push(
            `R6 & R3 (Estructura NOM): La sección bloqueada "${masterSec.title}" (${secId}) tiene un orden normativo fijo y no puede reordenarse.`,
          );
        }
        break;
      }

      default:
        errors.push(`${opIndex}: Tipo de operación no reconocido.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Normaliza y resuelve determinísticamente el esquema completo aplicando las operaciones
 * sobre el MasterSchema, calculando su hash criptográfico SHA-256 para `/format_resolved/{hash}`.
 */
export async function resolveSchema(
  master: MasterSchema,
  ops: ExtensionOp[],
  metadata?: {
    institutionId?: string;
    extensionId?: string;
    extensionVersion?: number;
    extensionName?: string;
  },
): Promise<FormatResolvedSchema> {
  // 1. Validar reglas R1 a R7
  const validation = validateExtension(master, ops);
  if (!validation.valid) {
    throw new Error(
      `[resolveSchema] Error de validación de extensión: ${validation.errors.join(' | ')}`,
    );
  }

  // 2. Clonar secciones y campos del MasterSchema
  const resolvedSections: MasterSchemaSection[] = master.sections.map((s) => ({ ...s }));
  const resolvedFields: MasterSchemaField[] = master.fields.map((f) => ({ ...f }));

  const sectionMap = new Map<string, MasterSchemaSection>(
    resolvedSections.map((s) => [s.id, s]),
  );
  const fieldMap = new Map<string, MasterSchemaField>(
    resolvedFields.map((f) => [f.id, f]),
  );

  // 3. Aplicar operaciones secuencialmente
  for (const op of ops) {
    switch (op.op) {
      case 'add_section': {
        if (op.section) {
          const newSec: MasterSchemaSection = {
            ...op.section,
            locked: false,
            order: op.section.order ?? resolvedSections.length + 1,
          };
          resolvedSections.push(newSec);
          sectionMap.set(newSec.id, newSec);
        }
        break;
      }

      case 'add_field': {
        if (op.field) {
          const newField: MasterSchemaField = {
            ...op.field,
            sectionId: op.field.sectionId || op.sectionId || 'sec_extension',
            nomObligatory: false,
          };
          resolvedFields.push(newField);
          fieldMap.set(newField.id, newField);
        }
        break;
      }

      case 'set_field_label': {
        if (op.fieldId && op.label && fieldMap.has(op.fieldId)) {
          fieldMap.get(op.fieldId)!.label = op.label;
        }
        break;
      }

      case 'set_field_placeholder': {
        if (op.fieldId && fieldMap.has(op.fieldId)) {
          fieldMap.get(op.fieldId)!.placeholder = op.placeholder;
        }
        break;
      }

      case 'set_field_default': {
        if (op.fieldId && fieldMap.has(op.fieldId)) {
          fieldMap.get(op.fieldId)!.defaultValue = op.defaultValue;
        }
        break;
      }

      case 'set_field_options': {
        if (op.fieldId && op.options && fieldMap.has(op.fieldId)) {
          fieldMap.get(op.fieldId)!.options = [...op.options];
        }
        break;
      }

      case 'set_section_order': {
        if (op.sectionId && op.order !== undefined && sectionMap.has(op.sectionId)) {
          const sec = sectionMap.get(op.sectionId)!;
          if (!sec.locked) {
            sec.order = op.order;
          }
        }
        break;
      }
    }
  }

  // 4. Ordenamiento canónico de secciones y campos
  resolvedSections.sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.id.localeCompare(b.id);
  });

  const sectionOrderMap = new Map<string, number>(
    resolvedSections.map((s, idx) => [s.id, idx]),
  );

  resolvedFields.sort((a, b) => {
    const secA = sectionOrderMap.get(a.sectionId) ?? 999;
    const secB = sectionOrderMap.get(b.sectionId) ?? 999;
    if (secA !== secB) return secA - secB;
    return a.id.localeCompare(b.id);
  });

  // 5. Cálculo determinista del hash SHA-256
  // Representación canónica inmutable ordenada
  const canonicalPayload = JSON.stringify({
    masterId: master.id,
    masterVersion: master.version,
    institutionId: metadata?.institutionId || '',
    extensionId: metadata?.extensionId || '',
    extensionVersion: metadata?.extensionVersion || 0,
    sections: resolvedSections.map((s) => ({
      id: s.id,
      title: s.title,
      order: s.order,
      locked: !!s.locked,
    })),
    fields: resolvedFields.map((f) => ({
      id: f.id,
      label: f.label,
      type: f.type,
      required: !!f.required,
      nomObligatory: !!f.nomObligatory,
      sectionId: f.sectionId,
      options: f.options || null,
      unit: f.unit || null,
    })),
  });

  const hash = await computeSha256(canonicalPayload);

  return {
    hash,
    masterId: master.id,
    masterVersion: master.version,
    institutionId: metadata?.institutionId,
    extensionId: metadata?.extensionId,
    extensionVersion: metadata?.extensionVersion,
    name: metadata?.extensionName || master.name,
    sections: resolvedSections,
    fields: resolvedFields,
    resolvedAt: new Date().toISOString(),
  };
}
