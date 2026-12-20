const WIP_INDEX_KEY = 'mediswift_wip_ttl_index_v1';
const WIP_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 días
const MAX_WIP_KEYS = 60;

const MANAGED_PREFIXES = [
  'mediswift_wip_formato_',
  'mediswift_active_format_',
  'mediswift_split_insurance_',
];

function isManagedDraftKey(key: string): boolean {
  return MANAGED_PREFIXES.some((prefix) => key.startsWith(prefix));
}

/**
 * Purga borradores temporales antiguos en localStorage (>7 días o exceso >60 llaves)
 * para evitar degradación de rendimiento y cuota agotada con el paso de los meses.
 */
export function runLocalStorageMaintenance(nowMs = Date.now()): { removed: number; kept: number } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { removed: 0, kept: 0 };
  }
  try {
    const ls = window.localStorage;
    let index: Record<string, number> = {};
    try {
      const raw = ls.getItem(WIP_INDEX_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (parsed && typeof parsed === 'object') {
          index = parsed as Record<string, number>;
        }
      }
    } catch {
      index = {};
    }

    const activeKeys: string[] = [];
    for (let i = 0; i < ls.length; i += 1) {
      const k = ls.key(i);
      if (k && isManagedDraftKey(k)) {
        activeKeys.push(k);
        if (!index[k]) index[k] = nowMs;
      }
    }

    // Limpiar entradas huérfanas del índice
    const activeSet = new Set(activeKeys);
    for (const k of Object.keys(index)) {
      if (!activeSet.has(k)) delete index[k];
    }

    let removed = 0;
    const surviving: Array<{ key: string; ts: number }> = [];
    for (const k of activeKeys) {
      const ts = Number(index[k] || nowMs);
      if (nowMs - ts > WIP_TTL_MS) {
        ls.removeItem(k);
        delete index[k];
        removed += 1;
      } else {
        surviving.push({ key: k, ts });
      }
    }

    if (surviving.length > MAX_WIP_KEYS) {
      surviving.sort((a, b) => a.ts - b.ts);
      const excess = surviving.length - MAX_WIP_KEYS;
      for (let i = 0; i < excess; i += 1) {
        const drop = surviving[i];
        ls.removeItem(drop.key);
        delete index[drop.key];
        removed += 1;
      }
    }

    ls.setItem(WIP_INDEX_KEY, JSON.stringify(index));
    return { removed, kept: Object.keys(index).length };
  } catch {
    return { removed: 0, kept: 0 };
  }
}

export function scheduleLocalStorageMaintenance(): void {
  if (typeof window === 'undefined') return;
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void })
    .requestIdleCallback;
  if (typeof ric === 'function') {
    ric(() => {
      runLocalStorageMaintenance();
    }, { timeout: 4000 });
  } else {
    window.setTimeout(() => {
      runLocalStorageMaintenance();
    }, 3000);
  }
}
