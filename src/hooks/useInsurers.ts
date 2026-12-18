import { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, type Firestore } from 'firebase/firestore';
import * as E from '../engine/insurance';
import { subscribeFormats, subscribeInsurers, subscribeVersions, resolveInstitutionId } from '../insurance/insurersRepository';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import type { InsurerConfig } from '../types/settings';

/**
 * Aseguradoras del motor con aislamiento privado por institución (§5.1).
 */
export function useInsurers(enabled = true, institutionId?: string) {
  const [insurers, setInsurers] = useState<E.InsurerDoc[]>([]);
  const [status, setStatus] = useState<E.MigrationStatus>('legacy');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const instId = resolveInstitutionId(institutionId);

  useEffect(() => {
    setInsurers([]);
    if (!enabled) return;
    let tenantDb: Firestore;
    try {
      tenantDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de aislamiento.');
      setLoading(false);
      return;
    }
    const settingsDb = tenantDatabaseBridge.getGlobalPlatformFirestore('settings');
    const u1 = subscribeInsurers(
      (l) => { setInsurers(l); setError(null); setLoading(false); },
      (e) => { setError(e.message); setLoading(false); },
      tenantDb,
      instId,
    );
    const u2 = onSnapshot(doc(settingsDb, 'settings', 'insurers_migration'), (s) => setStatus((s.exists() ? s.data().status : 'legacy') as E.MigrationStatus), () => undefined);
    return () => { u1(); u2(); };
  }, [enabled, instId]);

  const source = E.resolveReadSource(status, insurers.length > 0);
  const view = useMemo<E.InsurerDoc[]>(() => {
    const banned = new Set(['axa', 'gnp', 'inbursa', 'banorte', 'metlife', 'monterrey', 'seguros-monterrey', 'qualitas-salud']);
    if (source === 'legacy') return E.INSURER_CATALOG.map((c) => E.insurerFromCatalog(c, 0));
    return [...insurers]
      .filter((i) => !banned.has(String(i.id || '').toLowerCase()))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [insurers, source]);

  return { insurers: view, collectionsCount: insurers.length, migrationStatus: status, source, loading: enabled && loading, error };
}

const NO_FORMATS: E.FormatDoc[] = [];
const NO_VERSIONS: E.FormatVersion[] = [];

export function useInsurerFormatsDocs(insurerId: string | null, institutionId?: string) {
  const [formats, setFormats] = useState<E.FormatDoc[]>([]);
  const instId = resolveInstitutionId(institutionId);
  useEffect(() => {
    setFormats([]);
    if (!insurerId) return;
    try {
      const tenantDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      return subscribeFormats(insurerId, setFormats, () => setFormats([]), tenantDb, instId);
    } catch {
      return undefined;
    }
  }, [insurerId, instId]);
  return insurerId ? formats : NO_FORMATS;
}

export function useFormatVersions(insurerId: string | null, formatId: string | null, institutionId?: string) {
  const [versions, setVersions] = useState<E.FormatVersion[]>([]);
  const instId = resolveInstitutionId(institutionId);
  useEffect(() => {
    setVersions([]);
    if (!insurerId || !formatId) return;
    try {
      const tenantDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      return subscribeVersions(insurerId, formatId, setVersions, () => setVersions([]), tenantDb, instId);
    } catch {
      return undefined;
    }
  }, [insurerId, formatId, instId]);
  return insurerId && formatId ? versions : NO_VERSIONS;
}

/** Puente: forma legada para consumidores que aún no leen colecciones. */
export function toLegacyConfig(l: E.LegacyInsurer[]): InsurerConfig[] {
  return l as unknown as InsurerConfig[];
}
