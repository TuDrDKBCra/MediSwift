import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Cie10CatalogFile, Cie10Entry } from '../types/cie10';
import { searchCie10Catalog, indexCie10Catalog } from '../utils/cie10Search';

const CATALOG_URL = '/data/cie10-catalog.json';
const STORAGE_KEY = 'mediswift_cie10_catalog_v1';

let memoryCache: Cie10Entry[] | null = null;
let loadPromise: Promise<Cie10Entry[]> | null = null;

function tuplesToEntries(tuples: [string, string][]): Cie10Entry[] {
  return tuples.map(([code, desc]) => ({ code, desc }));
}

function readSessionCache(): Cie10Entry[] | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Cie10CatalogFile;
    if (!parsed?.entries?.length) return null;
    return indexCie10Catalog(tuplesToEntries(parsed.entries));
  } catch {
    return null;
  }
}

function writeSessionCache(file: Cie10CatalogFile): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(file));
  } catch {
    // quota exceeded — seguir solo en memoria
  }
}

async function fetchCatalog(): Promise<Cie10Entry[]> {
  if (memoryCache) return memoryCache;

  const session = readSessionCache();
  if (session?.length) {
    memoryCache = session;
    return session;
  }

  if (!loadPromise) {
    loadPromise = fetch(CATALOG_URL)
      .then(async (res) => {
        if (!res.ok) throw new Error('No se pudo cargar el catálogo CIE-10');
        const file = (await res.json()) as Cie10CatalogFile;
        const entries = indexCie10Catalog(tuplesToEntries(file.entries ?? []));
        memoryCache = entries;
        writeSessionCache(file);
        return entries;
      })
      .finally(() => {
        loadPromise = null;
      });
  }

  return loadPromise;
}

/** Precarga el catálogo en segundo plano (opcional, p. ej. al abrir Nota médica). */
export function preloadCie10Catalog(): void {
  void fetchCatalog();
}

export function useCie10Catalog() {
  const [entries, setEntries] = useState<Cie10Entry[] | null>(memoryCache);
  const [loading, setLoading] = useState(!memoryCache);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (memoryCache) {
      setEntries(memoryCache);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchCatalog()
      .then((data) => {
        if (!cancelled) {
          setEntries(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error al cargar CIE-10');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const search = useCallback(
    (query: string, limit = 25) => {
      if (!entries) return [];
      return searchCie10Catalog(entries, query, limit);
    },
    [entries],
  );

  const count = useMemo(() => entries?.length ?? 0, [entries]);

  return {
    entries,
    count,
    loading,
    error,
    ready: !!entries?.length,
    search,
    reload: async () => {
      memoryCache = null;
      sessionStorage.removeItem(STORAGE_KEY);
      setLoading(true);
      setError(null);
      const data = await fetchCatalog();
      setEntries(data);
      setLoading(false);
      return data;
    },
  };
}