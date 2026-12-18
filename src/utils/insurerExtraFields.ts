import { collection, getDocs } from 'firebase/firestore';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import type { CanonicalInsurerEntry } from '../constants/catalogs';
import { INSURANCE_TEMPLATES_COLLECTION, type InsuranceTemplate } from '../types/insuranceTemplate';
import type { FormatField } from '../engine/insurance/schema';
import { getBuiltinTemplate } from '../engine/insurance/builtin';
import { describeAcroFormFields } from '../engine/insurance/fill/acroform';
import {
  detectBuiltinInsurerKey,
  findMatchingTemplatesForInsurer,
  normalizeInsurerKey,
} from '../insurance/autofillCapabilities';
import { fetchInsurerPdfBytes, loadPublishedFormatForInsurer } from '../insurance/resolveInsurerAutofill';

export interface InsurerExtraFieldDef {
  name: string;
  label: string;
  type: 'text' | 'date' | 'select';
  options?: Array<{ label: string; value: string }>;
  pdfField?: string;
}

export const INSURER_EXTRA_FIELD_CATALOG: Record<string, InsurerExtraFieldDef> = {
  n_siniestro: { name: 'n_siniestro', label: 'N° Siniestro', type: 'text' },
  n_poliza: { name: 'n_poliza', label: 'N° Póliza', type: 'text' },
  n_reporte: { name: 'n_reporte', label: 'N° Reporte', type: 'text' },
  n_inciso: { name: 'n_inciso', label: 'N° Inciso', type: 'text' },
  fecha_ocurrido: { name: 'fecha_ocurrido', label: 'Fecha ocurrido siniestro', type: 'date' },
  cinematica: {
    name: 'cinematica',
    label: 'Cinemática de trauma',
    type: 'select',
    options: [
      { label: '—', value: '' },
      { label: 'Colisión', value: 'colision' },
      { label: 'Atropello', value: 'atropello' },
      { label: 'Volcadura', value: 'volcadura' },
      { label: 'Caída', value: 'caida' },
      { label: 'Robo con violencia', value: 'robo' },
      { label: 'Otro', value: 'otro' },
    ],
  },
  plan_tipo: {
    name: 'plan_tipo',
    label: 'Tipo plan de manejo',
    type: 'select',
    options: [
      { label: '—', value: '' },
      { label: 'Médico', value: 'medico' },
      { label: 'Hospitalario', value: 'hospitalario' },
      { label: 'Quirúrgico', value: 'quirurgico' },
    ],
  },
  causa_atencion_chubb: {
    name: 'causa_atencion_chubb',
    label: 'Causa de atención',
    type: 'select',
    options: [
      { label: '—', value: '' },
      { label: 'Embarazo', value: 'embarazo' },
      { label: 'Enfermedad', value: 'enfermedad' },
      { label: 'Accidente', value: 'accidente' },
    ],
  },
  tipo_padecimiento: {
    name: 'tipo_padecimiento',
    label: 'Tipo de padecimiento',
    type: 'select',
    options: [
      { label: '—', value: '' },
      { label: 'Agudo', value: 'agudo' },
      { label: 'Crónico', value: 'cronico' },
      { label: 'Adquirido', value: 'adquirido' },
      { label: 'Congénito', value: 'congenito' },
    ],
  },
  referido: { name: 'referido', label: 'Referido por otro médico', type: 'text' },
  relacionado_otro: {
    name: 'relacionado_otro',
    label: 'Relacionado con otro padecimiento',
    type: 'select',
    options: [
      { label: '—', value: '' },
      { label: 'No', value: 'No' },
      { label: 'Sí', value: 'si' },
    ],
  },
  relacionado_otro_cual: {
    name: 'relacionado_otro_cual',
    label: 'Cuál padecimiento (si relaciona)',
    type: 'text',
  },
  cpt: { name: 'cpt', label: 'Código CPT-4', type: 'text' },
  complicaciones: { name: 'complicaciones', label: 'Complicaciones', type: 'text' },
  incapacidad_tipo: {
    name: 'incapacidad_tipo',
    label: 'Incapacidad',
    type: 'select',
    options: [
      { label: '—', value: '' },
      { label: 'Temporal', value: 'temporal' },
      { label: 'Permanente', value: 'permanente' },
    ],
  },
  incapacidad_inicio: { name: 'incapacidad_inicio', label: 'Inicio incapacidad', type: 'date' },
  incapacidad_termino: { name: 'incapacidad_termino', label: 'Término incapacidad', type: 'date' },
  terapias_inicio: { name: 'terapias_inicio', label: 'Inicio terapias rehabilitación', type: 'date' },
  clave_afiliacion: { name: 'clave_afiliacion', label: 'Clave de Afiliación', type: 'text' },
  derechohabiente: {
    name: 'derechohabiente',
    label: 'Derechohabiente',
    type: 'select',
    options: [
      { label: '—', value: '' },
      { label: 'Titular', value: 'titular' },
      { label: 'Cónyuge', value: 'conyuge' },
      { label: 'Hijos', value: 'hijos' },
      { label: 'Padres', value: 'padres' },
    ],
  },
  causa_atencion: {
    name: 'causa_atencion',
    label: 'Causa de atención',
    type: 'select',
    options: [
      { label: '—', value: '' },
      { label: 'Tx Médico', value: 'tx_medico' },
      { label: 'Cirugía Programada', value: 'cirugia_programada' },
      { label: 'Cirugía Urgencia', value: 'cirugia_urgencia' },
      { label: 'Ambulancia', value: 'ambulancia' },
      { label: 'Oxígeno', value: 'oxigeno' },
      { label: 'Accidente', value: 'accidente' },
    ],
  },
  familiar_responsable: { name: 'familiar_responsable', label: 'Familiar Responsable', type: 'text' },
  familiar_telefono: { name: 'familiar_telefono', label: 'Teléfono Familiar', type: 'text' },
  referido_unidad: { name: 'referido_unidad', label: 'Referido por (Médico/Unidad)', type: 'text' },
};

/** Claves ya explícitas en la Historia Clínica NOM-004 (nunca duplicar en #aseg_extra). */
export const HC_EXPLICIT_FIELD_KEYS = new Set<string>([
  'nombre', 'nombres', 'apellidos', 'apellido_paterno', 'apellido_materno', 'edad', 'sexo', 'sexom', 'sexof',
  'genero', 'curp', 'fnac', 'tel', 'telefono', 'correo', 'email', 'direccion', 'domicilio', 'residenciapaciente',
  'etnico', 'origen', 'ocupacion', 'ecivil', 'religion', 'escolaridad', 'hemotipo', 'fuente', 'servicio',
  'expediente', 'folio', 'alergias', 'alergias_lista', 'motivo', 'motivoconsulta', 'padecimiento',
  'padecimientoactual', 'padecimiento_informe', 'signosysintomas', 'resumenmedico', 'resumennarrativo',
  'ahf', 'ahf_otros', 'apnp', 'apnp_otros', 'app', 'app_otros', 'ago', 'go_otros', 'perinatales',
  'antecedentesheredofamiliares', 'antecedentespersonalesnopatologicos', 'antecedentespersonalespatologicos',
  'antecedentesginecoobstetricos', 'antecedentespatologicoslinea', 'antecedentesnopatologicosresumen',
  'antecedentesginecoobstetricosresumen', 'antecedentesperinatales', 'antecedentesresumen',
  'interrogatorioaparatossistemas', 'exploracionfisica', 'exploracionestudios', 'habitus', 'signosvitales',
  'peso', 'talla', 'imc', 'pa', 'ta', 'fc', 'fr', 'temp', 'sato2', 'spo2',
  'estudios', 'estudiosauxiliares', 'dx', 'diagnostico', 'diagnosticocie', 'cie10', 'codigocie10',
  'pronostico', 'plan', 'tratamiento', 'tratamientoplan', 'marcax',
  'hospital', 'hospitaldireccion', 'lugar', 'lugarfecha',
  'med_nombre', 'med_cedula', 'med_universidad', 'med_caracter', 'med_firma', 'med_fecha', 'med_estab', 'med_dom', 'med_clues',
  'mediconombre', 'medicocedula', 'medicoespecialidad', 'medicoemail', 'medicotelefono', 'medicocelular', 'medicorfc',
  'fechahoydd', 'fechahoymm', 'fechahoyyyyy', 'fechaingresodd', 'fechaingresomm', 'fechaingresoyyyy',
  'fechanacimientodd', 'fechanacimientomm', 'fechanacimientoyyyy', 'fechadiagnosticodd', 'fechadiagnosticomm', 'fechadiagnosticoyyyy',
  'fechainiciodd', 'fechainiciomm', 'fechainicioyyyy', 'fechainicio',
  'tratamientoiniciodd', 'tratamientoiniciomm', 'tratamientoinicioyyyy',
  'hospingresodd', 'hospingresomm', 'hospingresoyyyy', 'hospingresohora', 'hospingresomin', 'hospingresominutos',
  'hospegresodd', 'hospegresomm', 'hospegresoyyyy', 'hospegresohora', 'hospegresomin', 'hospegresominutos',
]);

function normToken(v: string | null | undefined): string {
  return String(v ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function humanizeLabel(raw: string): string {
  return String(raw || '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function isExplicitHcSourceKey(rawKey?: string | null): boolean {
  const k = normToken(rawKey);
  if (!k) return true;
  if (HC_EXPLICIT_FIELD_KEYS.has(k)) return true;
  if (/^(ahf|apnp|app|go|dig|resp|cv|gu|sn|me|en|piel|hem|ef|ped|rn|med)/.test(k)) return true;
  if (/^(apellidos|nombres|edad|sexo|ocupacion|diagnostico|tratamiento|estudios|antecedentes|signos|iniciosintomas|dx(dia|mes|anio|ano)|txinicio|hospingreso|hospegreso|lugaryfecha|nombredelhospital|nombrehospital|firmamedico|firmapaciente)/.test(k)) {
    return true;
  }
  return false;
}

export function mapSourceKeyToExtraFieldKey(rawKey?: string | null): string | null {
  if (!rawKey) return null;
  const cleanRaw = rawKey.replace(/^hc\./i, '');
  if (INSURER_EXTRA_FIELD_CATALOG[cleanRaw]) return cleanRaw;
  if (isExplicitHcSourceKey(cleanRaw)) return null;
  const k = normToken(cleanRaw);
  if (k === 'siniestro' || k === 'nsiniestro' || k === 'nosiniestro') return 'n_siniestro';
  if (k === 'poliza' || k === 'npoliza' || k === 'nopoliza') return 'n_poliza';
  if (k === 'reporte' || k === 'nreporte' || k === 'noreporte') return 'n_reporte';
  if (k === 'inciso' || k === 'ninciso' || k === 'noinciso') return 'n_inciso';
  if (k === 'fechaocurrido' || k.startsWith('fechaocurrido')) return 'fecha_ocurrido';
  if (k.startsWith('cinematica')) return 'cinematica';
  if (k === 'plantipo' || k === 'planmedico' || k === 'planhospitalario' || k === 'planquirurgico') return 'plan_tipo';
  if (
    k.startsWith('causaatencionchubb') ||
    k === 'causaatencionembarazo' ||
    k === 'causaatencionenfermedad' ||
    k === 'causaatencionaccidente' ||
    k === 'causaembarazo' ||
    k === 'causaenfermedad' ||
    k === 'causaaccidente'
  ) {
    return 'causa_atencion_chubb';
  }
  if (
    k.startsWith('tipopadecimiento') ||
    k === 'tipocongenito' ||
    k === 'tipoadquirido' ||
    k === 'tipoagudo' ||
    k === 'tipocronico'
  ) {
    return 'tipo_padecimiento';
  }
  if (k === 'referido' || k === 'referidopor' || k === 'referidosi' || k === 'referidono' || k === 'referidocual') {
    return 'referido';
  }
  if (
    k === 'relacionadootro' ||
    k === 'relacionadootrosi' ||
    k === 'relacionadootrono' ||
    k === 'relacionadosi' ||
    k === 'relacionadono'
  ) {
    return 'relacionado_otro';
  }
  if (k === 'relacionadootrocual' || k === 'relacionadocual') return 'relacionado_otro_cual';
  if (k === 'cpt' || k === 'codigocpt' || k === 'codigoctp4' || k === 'codigocpt4') return 'cpt';
  if (
    k === 'complicaciones' ||
    k === 'complicacionessi' ||
    k === 'complicacionesno' ||
    k === 'descripcioncomplicaciones'
  ) {
    return 'complicaciones';
  }
  if (k.startsWith('incapacidadinicio')) return 'incapacidad_inicio';
  if (k.startsWith('incapacidadtermino')) return 'incapacidad_termino';
  if (k.startsWith('incapacidad')) return 'incapacidad_tipo';
  if (k.startsWith('terapiasinicio')) return 'terapias_inicio';
  if (k === 'claveafiliacion') return 'clave_afiliacion';
  if (k.startsWith('derechohabiente')) return 'derechohabiente';
  if (
    k === 'causaatencion' ||
    k === 'causatxmedico' ||
    k === 'causacirugiaprogramada' ||
    k === 'causacirugiaurgencia' ||
    k === 'causaambulancia' ||
    k === 'causaoxigeno'
  ) {
    return 'causa_atencion';
  }
  if (k === 'familiarresponsable') return 'familiar_responsable';
  if (k === 'familiartelefono') return 'familiar_telefono';
  if (k === 'referidounidad') return 'referido_unidad';
  return null;
}

export function mapPdfFieldNameToExtraField(
  pdfFieldName?: string | null,
  labelHint?: string | null,
  hcKeyHint?: string | null,
): InsurerExtraFieldDef | null {
  const mappedKey = mapSourceKeyToExtraFieldKey(hcKeyHint) || mapSourceKeyToExtraFieldKey(pdfFieldName);
  if (mappedKey && INSURER_EXTRA_FIELD_CATALOG[mappedKey]) {
    return INSURER_EXTRA_FIELD_CATALOG[mappedKey];
  }
  if (hcKeyHint && isExplicitHcSourceKey(hcKeyHint)) return null;
  if (!hcKeyHint && isExplicitHcSourceKey(pdfFieldName)) return null;

  const rawRef = String(pdfFieldName || hcKeyHint || '').trim();
  if (!rawRef || /^(text|field|checkbox|check|box|campo|radio|btn|firma)\d*$/i.test(rawRef)) return null;
  const slug = normToken(rawRef);
  if (!slug || isExplicitHcSourceKey(slug)) return null;
  return {
    name: `aseg_dyn_${slug}`,
    label: humanizeLabel(labelHint || rawRef),
    type: 'text',
    pdfField: rawRef,
  };
}

function isParticularOrEmpty(insurerIdOrName?: string | null, entry?: CanonicalInsurerEntry): boolean {
  const raw = normalizeInsurerKey(entry?.alias || entry?.nombre || insurerIdOrName);
  if (!raw) return true;
  return (
    raw === 'particular' ||
    raw === 'consulta privada' ||
    raw === 'consultas privadas' ||
    raw === 'consulta_privada' ||
    raw === 'ninguna' ||
    raw.includes('sin seguro')
  );
}

const acroNamesCache = new Map<string, string[]>();
const publishedFieldsCache = new Map<string, FormatField[]>();
let templatesCache: InsuranceTemplate[] | null = null;
let templatesFetchPromise: Promise<InsuranceTemplate[]> | null = null;

async function loadTemplatesCached(): Promise<InsuranceTemplate[]> {
  if (templatesCache) return templatesCache;
  if (!templatesFetchPromise) {
    const tplDb = tenantDatabaseBridge.getGlobalPlatformFirestore('insurance_templates');
    templatesFetchPromise = getDocs(collection(tplDb, INSURANCE_TEMPLATES_COLLECTION))
      .then((snap) => {
        const list: InsuranceTemplate[] = [];
        snap.forEach((d) => {
          list.push({ id: d.id, ...(d.data() as Omit<InsuranceTemplate, 'id'>) });
        });
        templatesCache = list;
        return list;
      })
      .catch(() => [])
      .finally(() => {
        templatesFetchPromise = null;
      });
  }
  return templatesFetchPromise;
}

export function resolveInsurerExtraFieldsSync(args: {
  insurerIdOrName?: string | null;
  insurerEntry?: CanonicalInsurerEntry;
  templates?: InsuranceTemplate[];
  publishedFields?: FormatField[];
  acroFieldNames?: string[];
}): InsurerExtraFieldDef[] {
  const { insurerIdOrName, insurerEntry, templates, publishedFields, acroFieldNames } = args;
  if (isParticularOrEmpty(insurerIdOrName, insurerEntry)) return [];

  const out: InsurerExtraFieldDef[] = [];
  const seen = new Set<string>();
  const push = (def: InsurerExtraFieldDef | null) => {
    if (!def || !def.name || seen.has(def.name)) return;
    seen.add(def.name);
    out.push(def);
  };

  let hadExplicitSource = false;

  // 1. Formato publicado en el motor de aseguradoras
  const pubList = publishedFields || (insurerEntry?.id ? publishedFieldsCache.get(insurerEntry.id) : undefined);
  if (pubList && pubList.length > 0) {
    hadExplicitSource = true;
    for (const f of pubList) {
      const sourceKey = f.source.type === 'canonical' ? f.source.key : undefined;
      if (sourceKey && isExplicitHcSourceKey(sourceKey)) continue;
      push(mapPdfFieldNameToExtraField(f.pdfField || f.id, f.label || f.pdfField, sourceKey));
    }
  }

  // 2. Mapeo explícito en formatos[].fieldMap del catálogo de aseguradoras
  const formatos = Array.isArray(insurerEntry?.formatos) ? insurerEntry.formatos : [];
  for (const fmt of formatos) {
    if (Array.isArray(fmt.fieldMap) && fmt.fieldMap.length > 0) {
      hadExplicitSource = true;
      for (const b of fmt.fieldMap) {
        if (b.hcKey && isExplicitHcSourceKey(b.hcKey)) continue;
        push(mapPdfFieldNameToExtraField(b.pdfField || b.hcKey, b.pdfField, b.hcKey));
      }
    }
  }

  // 3. Plantillas dinámicas (insurance_templates)
  const tplList = templates || templatesCache || [];
  if (tplList.length > 0) {
    const entryAsConfig = insurerEntry
      ? {
          id: insurerEntry.id,
          nombre: insurerEntry.alias || insurerEntry.nombre,
          formatos,
        }
      : undefined;
    const matchedTpls = findMatchingTemplatesForInsurer(
      entryAsConfig,
      insurerEntry?.nombre || insurerIdOrName || undefined,
      tplList,
    );
    for (const tpl of matchedTpls) {
      if (tpl.fields.length > 0) {
        hadExplicitSource = true;
        for (const tf of tpl.fields) {
          if (tf.mappedHcField && isExplicitHcSourceKey(tf.mappedHcField)) continue;
          push(mapPdfFieldNameToExtraField(tf.id, tf.label, tf.mappedHcField));
        }
      }
    }
  }

  // 4. Nombres AcroForm cacheados del PDF adjunto
  const metaNames = Array.isArray(insurerEntry?.tplMeta?.acroFieldNames)
    ? (insurerEntry?.tplMeta?.acroFieldNames as string[])
    : [];
  const cacheKey = insurerEntry?.id || String(insurerIdOrName || '').trim();
  const cachedNames = cacheKey ? acroNamesCache.get(cacheKey) || [] : [];
  const combinedAcro = [...(acroFieldNames || []), ...metaNames, ...cachedNames];
  if (combinedAcro.length > 0) {
    hadExplicitSource = true;
    for (const nm of combinedAcro) {
      push(mapPdfFieldNameToExtraField(nm, nm, null));
    }
  }

  // 5. Fallback para formatos integrados cuyo PDF usa nombres de caja opacos (p. ej. Text113..Text154)
  if (!hadExplicitSource) {
    const builtinKey = detectBuiltinInsurerKey(insurerEntry?.id || insurerEntry?.nombre || insurerIdOrName);
    const builtinTpl = builtinKey ? getBuiltinTemplate(builtinKey) : undefined;
    if (builtinTpl) {
      for (const f of builtinTpl.fields) {
        const sourceKey = f.source.type === 'canonical' ? f.source.key : undefined;
        if (sourceKey && isExplicitHcSourceKey(sourceKey)) continue;
        push(mapPdfFieldNameToExtraField(f.pdfField || f.id, f.label || f.pdfField, sourceKey));
      }
    }
  }

  return out;
}

export async function resolveInsurerExtraFieldsAsync(args: {
  insurerIdOrName?: string | null;
  insurerEntry?: CanonicalInsurerEntry;
  templates?: InsuranceTemplate[];
}): Promise<InsurerExtraFieldDef[]> {
  const { insurerIdOrName, insurerEntry, templates } = args;
  if (isParticularOrEmpty(insurerIdOrName, insurerEntry)) return [];

  const lookupId = insurerEntry?.id || String(insurerIdOrName || '').trim();
  const displayName = insurerEntry?.alias || insurerEntry?.nombre || insurerIdOrName || '';

  const [pubMatch, loadedTpls] = await Promise.all([
    loadPublishedFormatForInsurer(lookupId, displayName).catch(() => null),
    templates ? Promise.resolve(templates) : loadTemplatesCached(),
  ]);

  if (pubMatch && lookupId) {
    publishedFieldsCache.set(lookupId, pubMatch.fields);
  }

  let acroNames = lookupId ? acroNamesCache.get(lookupId) : undefined;
  const formatos = Array.isArray(insurerEntry?.formatos) ? insurerEntry.formatos : [];
  const pdfFmt = formatos.find((f) => Boolean(f.pdfStoragePath || f.pdfUrl));
  const hasFieldMap = formatos.some((f) => Array.isArray(f.fieldMap) && f.fieldMap.length > 0);

  if (!pubMatch && !hasFieldMap && !acroNames && pdfFmt) {
    try {
      const pdfBytes = await fetchInsurerPdfBytes({
        storagePath: pdfFmt.pdfStoragePath,
        url: pdfFmt.pdfUrl,
      });
      const described = await describeAcroFormFields(pdfBytes);
      acroNames = described.filter((d) => d.kind !== 'other').map((d) => d.name);
      if (lookupId) acroNamesCache.set(lookupId, acroNames);
    } catch {
      // PDF plano o inaccesible; usar lo disponible sin fallar
    }
  }

  return resolveInsurerExtraFieldsSync({
    insurerIdOrName,
    insurerEntry,
    templates: loadedTpls,
    publishedFields: pubMatch?.fields,
    acroFieldNames: acroNames,
  });
}
