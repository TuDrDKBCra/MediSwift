import crypto from 'node:crypto';

export const GLOBAL_KEEP_COLLECTIONS = new Set([
  'institutions',
  'domain_routes',
  'platform_admins',
  'plantillas_pdf',
  'insurance_templates',
  'settings',
  'settings_backup',
  'users',
]);

const STANDARD_INSTITUTION_SUBCOLLECTIONS = new Set([
  'agenda',
  'audit_logs',
  'auxiliary_requests',
  'beds',
  'chat_messages',
  'insurers',
  'med_stock_movements',
  'meds',
  'pharmacy_requests',
  'presence',
  'purchase_orders',
  'radiografias',
  'staff',
  'suppliers',
]);

const DYNAMIC_HOSP_REGEX =
  /^hosp_([a-z0-9-]+)_(hc_pacientes_global|patients|meds|staff|beds|agenda|audit_logs|auxiliary_requests|chat_messages|insurers|med_stock_movements|pharmacy_requests|presence|purchase_orders|radiografias|suppliers)$/;

const MEDISWIFT_PREFIX_REGEX =
  /^mediswift_(hc_pacientes_global|patients|meds|staff|beds|agenda|audit_logs|auxiliary_requests|chat_messages|insurers|med_stock_movements|pharmacy_requests|presence|purchase_orders|radiografias|suppliers)$/;

const EPHEMERAL_HASH_KEYS = new Set([
  '_migrationMeta',
  'migratedFrom',
  'migratedAt',
  'institutionId',
]);

export function normalizeTenantId(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase();
}

/**
 * Clasifica una colección raíz en Firestore para determinar si debe migrarse
 * a `/institutions/{id}/{targetSubcollection}` o permanecer como plataforma global.
 */
export function classifyRootCollection(collectionId, opts = {}) {
  const id = String(collectionId || '').trim();
  if (!id) return null;

  const includeUsers = opts.includeUsers !== false;

  if (id === 'patients' || id === 'hc_pacientes_global') {
    return {
      sourceCollection: id,
      targetSubcollection: 'patients',
      isPatient: true,
      prefixTenant: null,
      keepSourceGlobal: false,
    };
  }

  if (id === 'cola_recepcion' || id === 'hc_papelera') {
    return {
      sourceCollection: id,
      targetSubcollection: 'ache_queue',
      isPatient: false,
      prefixTenant: null,
      keepSourceGlobal: false,
    };
  }

  if (STANDARD_INSTITUTION_SUBCOLLECTIONS.has(id)) {
    return {
      sourceCollection: id,
      targetSubcollection: id,
      isPatient: false,
      prefixTenant: null,
      keepSourceGlobal: false,
    };
  }

  if (id === 'users') {
    if (!includeUsers) return null;
    return {
      sourceCollection: id,
      targetSubcollection: 'employees',
      isPatient: false,
      prefixTenant: null,
      keepSourceGlobal: true,
    };
  }

  if (GLOBAL_KEEP_COLLECTIONS.has(id)) {
    return null;
  }

  const msMatch = MEDISWIFT_PREFIX_REGEX.exec(id);
  if (msMatch) {
    const rawSub = msMatch[1];
    const targetSubcollection =
      rawSub === 'hc_pacientes_global' || rawSub === 'patients' ? 'patients' : rawSub;
    return {
      sourceCollection: id,
      targetSubcollection,
      isPatient: targetSubcollection === 'patients',
      prefixTenant: 'mediswift-flagship',
      keepSourceGlobal: false,
    };
  }

  const hospMatch = DYNAMIC_HOSP_REGEX.exec(id);
  if (hospMatch) {
    const [, clinicId, rawSub] = hospMatch;
    const targetSubcollection =
      rawSub === 'hc_pacientes_global' || rawSub === 'patients' ? 'patients' : rawSub;
    return {
      sourceCollection: id,
      targetSubcollection,
      isPatient: targetSubcollection === 'patients',
      prefixTenant: normalizeTenantId(clinicId),
      keepSourceGlobal: false,
    };
  }

  return null;
}

/**
 * Resuelve el tenant destino con precedencia explícita y valida contra instituciones conocidas.
 */
export function resolveTargetTenant({
  collectionId,
  spec,
  docData,
  tenantMap,
  defaultTenant = 'medicaciudad',
  knownInstitutions,
  allowNewInstitution = false,
}) {
  const mapped = tenantMap && tenantMap[collectionId] ? normalizeTenantId(tenantMap[collectionId]) : '';
  const prefixed = spec?.prefixTenant ? normalizeTenantId(spec.prefixTenant) : '';
  const docTenant = normalizeTenantId(
    docData?.institutionId || docData?.tenantId || docData?.clinicId || '',
  );
  const fallback = normalizeTenantId(defaultTenant || 'medicaciudad');

  const tenantId = mapped || prefixed || docTenant || fallback;
  if (!tenantId) {
    return { ok: false, reason: 'CONFLICT_UNKNOWN_TENANT', tenantId: '' };
  }

  if (knownInstitutions && !allowNewInstitution) {
    const knownSet =
      knownInstitutions instanceof Set
        ? knownInstitutions
        : new Set(Array.from(knownInstitutions, (x) => normalizeTenantId(x)));
    if (!knownSet.has(tenantId)) {
      return { ok: false, reason: 'CONFLICT_UNKNOWN_TENANT', tenantId };
    }
  }

  return { ok: true, tenantId };
}

function isFirestoreTimestampLike(val) {
  if (!val || typeof val !== 'object') return false;
  if (
    typeof val.seconds === 'number' &&
    typeof val.nanoseconds === 'number' &&
    typeof val.toDate === 'function'
  ) {
    return true;
  }
  if (
    typeof val._seconds === 'number' &&
    typeof val._nanoseconds === 'number' &&
    typeof val.toDate === 'function'
  ) {
    return true;
  }
  return false;
}

function isGeoPointLike(val) {
  if (!val || typeof val !== 'object') return false;
  return (
    typeof val.latitude === 'number' &&
    typeof val.longitude === 'number' &&
    typeof val.isEqual === 'function' &&
    !isFirestoreTimestampLike(val)
  );
}

function isDocumentRefLike(val) {
  if (!val || typeof val !== 'object') return false;
  return typeof val.path === 'string' && typeof val.id === 'string' && Boolean(val.firestore);
}

/**
 * Codifica valores nativos de Firestore a JSON reversible sin pérdida de tipos.
 */
export function encodeFirestoreValue(val) {
  if (val === null || val === undefined) return val;
  if (typeof val === 'boolean' || typeof val === 'number' || typeof val === 'string') {
    return val;
  }
  if (val instanceof Date) {
    return { __fsType: 'Date', iso: val.toISOString() };
  }
  if (Buffer.isBuffer(val) || val instanceof Uint8Array) {
    return { __fsType: 'Bytes', base64: Buffer.from(val).toString('base64') };
  }
  if (isFirestoreTimestampLike(val)) {
    const seconds = typeof val.seconds === 'number' ? val.seconds : val._seconds;
    const nanoseconds = typeof val.nanoseconds === 'number' ? val.nanoseconds : val._nanoseconds;
    return { __fsType: 'Timestamp', seconds, nanoseconds };
  }
  if (isGeoPointLike(val)) {
    return { __fsType: 'GeoPoint', latitude: val.latitude, longitude: val.longitude };
  }
  if (isDocumentRefLike(val)) {
    return { __fsType: 'DocumentReference', path: val.path };
  }
  if (Array.isArray(val)) {
    return val.map((item) => encodeFirestoreValue(item));
  }
  if (typeof val === 'object') {
    const out = {};
    for (const key of Object.keys(val).sort()) {
      const v = val[key];
      if (v !== undefined) {
        out[key] = encodeFirestoreValue(v);
      }
    }
    return out;
  }
  return val;
}

/**
 * Decodifica JSON de respaldo reconstruyendo Timestamp, GeoPoint, DocumentReference, Bytes y Date.
 */
export function decodeFirestoreValue(val, firestoreTypes = {}) {
  if (val === null || val === undefined) return val;
  if (typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    return val.map((item) => decodeFirestoreValue(item, firestoreTypes));
  }

  if (typeof val.__fsType === 'string') {
    switch (val.__fsType) {
      case 'Timestamp': {
        if (firestoreTypes.Timestamp) {
          return new firestoreTypes.Timestamp(val.seconds, val.nanoseconds);
        }
        return new Date(val.seconds * 1000 + Math.floor((val.nanoseconds || 0) / 1e6));
      }
      case 'GeoPoint': {
        if (firestoreTypes.GeoPoint) {
          return new firestoreTypes.GeoPoint(val.latitude, val.longitude);
        }
        return { latitude: val.latitude, longitude: val.longitude };
      }
      case 'DocumentReference': {
        if (firestoreTypes.db && typeof val.path === 'string') {
          return firestoreTypes.db.doc(val.path);
        }
        return val.path;
      }
      case 'Bytes': {
        return Buffer.from(val.base64 || '', 'base64');
      }
      case 'Date': {
        return new Date(val.iso);
      }
      default:
        break;
    }
  }

  const out = {};
  for (const [key, inner] of Object.entries(val)) {
    out[key] = decodeFirestoreValue(inner, firestoreTypes);
  }
  return out;
}

function canonicalizeForHash(val, isRoot = false) {
  if (val === null || val === undefined) return null;
  if (val instanceof Date) {
    return { __fsType: 'Date', iso: val.toISOString() };
  }
  if (Buffer.isBuffer(val) || val instanceof Uint8Array) {
    return { __fsType: 'Bytes', base64: Buffer.from(val).toString('base64') };
  }
  if (isFirestoreTimestampLike(val)) {
    const seconds = typeof val.seconds === 'number' ? val.seconds : val._seconds;
    const nanoseconds = typeof val.nanoseconds === 'number' ? val.nanoseconds : val._nanoseconds;
    return { __fsType: 'Timestamp', seconds, nanoseconds };
  }
  if (isGeoPointLike(val)) {
    return { __fsType: 'GeoPoint', latitude: val.latitude, longitude: val.longitude };
  }
  if (isDocumentRefLike(val)) {
    return { __fsType: 'DocumentReference', path: val.path };
  }
  if (Array.isArray(val)) {
    return val.map((item) => canonicalizeForHash(item, false));
  }
  if (typeof val === 'object') {
    const out = {};
    for (const key of Object.keys(val).sort()) {
      if (isRoot && EPHEMERAL_HASH_KEYS.has(key)) continue;
      const v = val[key];
      if (v !== undefined) {
        out[key] = canonicalizeForHash(v, false);
      }
    }
    return out;
  }
  return val;
}

/**
 * Calcula un hash SHA-256 determinista del contenido real del documento.
 */
export function computeDocHash(data) {
  const canonical = canonicalizeForHash(data || {}, true);
  return crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

export function extractRev(data) {
  if (!data || typeof data !== 'object') return null;
  const raw = data.rev ?? data.revision ?? data?.data?.rev;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim() && Number.isFinite(Number(raw))) {
    return Number(raw);
  }
  return null;
}

function parseTimestampMs(val) {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val < 1e12 ? val * 1000 : val;
  }
  if (val instanceof Date) {
    return Number.isFinite(val.getTime()) ? val.getTime() : 0;
  }
  if (isFirestoreTimestampLike(val)) {
    const sec = typeof val.seconds === 'number' ? val.seconds : val._seconds;
    const ns = typeof val.nanoseconds === 'number' ? val.nanoseconds : val._nanoseconds;
    return sec * 1000 + Math.floor((ns || 0) / 1e6);
  }
  if (typeof val === 'object' && typeof val._seconds === 'number') {
    return val._seconds * 1000 + Math.floor((val._nanoseconds || 0) / 1e6);
  }
  if (typeof val === 'object' && val.__fsType === 'Timestamp' && typeof val.seconds === 'number') {
    return val.seconds * 1000 + Math.floor((val.nanoseconds || 0) / 1e6);
  }
  if (typeof val === 'string') {
    const ms = Date.parse(val);
    return Number.isFinite(ms) ? ms : 0;
  }
  return 0;
}

export function extractUpdatedAtMs(data) {
  if (!data || typeof data !== 'object') return 0;
  const candidates = [
    data.updatedAt,
    data.lastModifiedAt,
    data.hcAutosavedAt,
    data.guardado_local,
    data.deletedAt,
    data.createdAt,
    data.fechaIngreso,
    data?.data?.guardado_local,
  ];
  let best = 0;
  for (const c of candidates) {
    const ms = parseTimestampMs(c);
    if (ms > best) best = ms;
  }
  return best;
}

function normalizeNameTokens(rawName) {
  const clean = String(rawName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  if (!clean) return [];
  return clean.split(/\s+/).filter((t) => t.length >= 2);
}

function extractPatientIdentity(docData) {
  const nested = docData?.data && typeof docData.data === 'object' ? docData.data : {};
  const rawName =
    docData?.nombre ||
    [nested.nombres, nested.apellido_paterno, nested.apellido_materno]
      .filter(Boolean)
      .join(' ') ||
    '';
  const rawDob =
    docData?.fechaNacimiento ||
    docData?.fnac ||
    nested.fnac ||
    nested.fechaNacimiento ||
    '';
  const dob = String(rawDob || '').trim().slice(0, 10);
  const curp = String(docData?.curp || nested.curp || '')
    .trim()
    .toUpperCase();
  return {
    nameTokens: normalizeNameTokens(rawName),
    dob,
    curp,
  };
}

/**
 * Evita mezclar dos personas distintas que compartan por error el mismo ID de documento.
 */
export function arePatientIdentitiesCompatible(sourceData, targetData) {
  const a = extractPatientIdentity(sourceData || {});
  const b = extractPatientIdentity(targetData || {});

  if (a.curp && b.curp && a.curp !== b.curp) {
    return false;
  }
  if (a.dob && b.dob && a.dob !== b.dob) {
    return false;
  }

  const curpMatched = Boolean(a.curp && b.curp && a.curp === b.curp);
  const dobMatched = Boolean(a.dob && b.dob && a.dob === b.dob);

  if (a.nameTokens.length > 0 && b.nameTokens.length > 0) {
    const bSet = new Set(b.nameTokens);
    const shared = a.nameTokens.filter((t) => bSet.has(t));
    if (shared.length === 0 && !curpMatched && !dobMatched) {
      return false;
    }
  }

  return true;
}

/**
 * Evalúa qué operación corresponde para un documento legado contra su destino canónico.
 */
export function evaluateDocumentMigration({
  docId,
  spec,
  sourceData,
  targetData,
  targetTenant,
  peerInstitutionPatientIndex,
  allowCrossTenantIds,
}) {
  const sourceHash = computeDocHash(sourceData);

  if (
    spec?.isPatient &&
    peerInstitutionPatientIndex &&
    !targetData &&
    !(allowCrossTenantIds && allowCrossTenantIds.has(docId))
  ) {
    const tenantsWithId = peerInstitutionPatientIndex.get(docId);
    if (tenantsWithId && tenantsWithId.size > 0) {
      const otherTenants = Array.from(tenantsWithId).filter((t) => t !== targetTenant);
      if (otherTenants.length > 0) {
        return {
          action: 'CONFLICT_CROSS_TENANT_DUPLICATE',
          existingInTenants: otherTenants.sort(),
          sourceHash,
          targetHash: null,
        };
      }
    }
  }

  if (!targetData) {
    return {
      action: 'CREATE',
      sourceHash,
      targetHash: null,
    };
  }

  const targetHash = computeDocHash(targetData);

  if (sourceHash === targetHash) {
    return {
      action: 'SKIP_IDENTICAL',
      sourceHash,
      targetHash,
    };
  }

  if (spec?.isPatient && !arePatientIdentitiesCompatible(sourceData, targetData)) {
    return {
      action: 'CONFLICT_IDENTITY_MISMATCH',
      sourceHash,
      targetHash,
    };
  }

  const EPOCH_MS_THRESHOLD = 1e11;
  const sourceRev = extractRev(sourceData);
  const targetRev = extractRev(targetData);

  if (
    sourceRev !== null &&
    targetRev !== null &&
    sourceRev < EPOCH_MS_THRESHOLD &&
    targetRev < EPOCH_MS_THRESHOLD &&
    sourceRev !== targetRev
  ) {
    if (sourceRev > targetRev) {
      return { action: 'UPDATE_NEWER', sourceHash, targetHash };
    }
    return { action: 'SKIP_TARGET_NEWER', sourceHash, targetHash };
  }

  const sourceEffectiveMs = Math.max(
    extractUpdatedAtMs(sourceData),
    sourceRev !== null && sourceRev >= EPOCH_MS_THRESHOLD ? sourceRev : 0,
  );
  const targetEffectiveMs = Math.max(
    extractUpdatedAtMs(targetData),
    targetRev !== null && targetRev >= EPOCH_MS_THRESHOLD ? targetRev : 0,
  );

  if (sourceEffectiveMs > targetEffectiveMs) {
    return { action: 'UPDATE_NEWER', sourceHash, targetHash };
  }

  return { action: 'SKIP_TARGET_NEWER', sourceHash, targetHash };
}

/**
 * Construye el payload de destino preservando íntegramente todos los campos,
 * Timestamps, rev, bitácora de auditoría y banderas de papelera/soft-delete.
 * Cuando ya existe targetData compatible, fusiona sin borrar llaves HIS ni pisar campos poblados con vacíos.
 */
export function buildMigratedDocPayload(
  sourceData,
  { targetTenant, sourceCollection, sourceHash, targetData = null },
) {
  if (!targetData || typeof targetData !== 'object') {
    return {
      ...sourceData,
      institutionId: targetTenant,
      _migrationMeta: {
        sourceCollection,
        sourceHash,
        version: 1,
      },
    };
  }

  const merged = { ...targetData };
  for (const [key, val] of Object.entries(sourceData || {})) {
    if (val === undefined) continue;
    const existing = targetData[key];
    const existingNonEmpty =
      existing !== undefined && existing !== null && existing !== '';
    const incomingEmpty = val === null || val === '';
    if (existingNonEmpty && incomingEmpty) {
      continue;
    }
    merged[key] = val;
  }

  return {
    ...merged,
    institutionId: targetTenant,
    _migrationMeta: {
      sourceCollection,
      sourceHash,
      version: 1,
    },
  };
}
