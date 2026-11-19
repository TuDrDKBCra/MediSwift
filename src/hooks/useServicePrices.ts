import { useCallback, useEffect, useState, useMemo } from 'react';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { ServicePrice } from '../types/settings';
import { DEFAULT_SERVICE_PRICES } from '../constants/services';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { tenantService } from '../services/tenantService';
import { createTenantStorage, normalizeInstitutionId } from '../services/tenantStorage';

export function useServicePrices(enabled: boolean, targetInstitutionId?: string) {
  const [institutionId, setInstitutionId] = useState<string>(() =>
    normalizeInstitutionId(targetInstitutionId || tenantService.getActiveTenant().id),
  );

  useEffect(() => {
    if (targetInstitutionId) {
      setInstitutionId(normalizeInstitutionId(targetInstitutionId));
      return;
    }
    return tenantService.subscribe((t) => {
      setInstitutionId(normalizeInstitutionId(t.id));
    });
  }, [targetInstitutionId]);

  const storage = useMemo(() => createTenantStorage(institutionId), [institutionId]);

  const [prices, setPrices] = useState<ServicePrice[]>(() => {
    const cached = storage.getJSON<ServicePrice[]>('service_prices');
    if (cached && Array.isArray(cached) && cached.length > 0) {
      return cached;
    }
    return DEFAULT_SERVICE_PRICES;
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!enabled) {
      setPrices([]);
      setLoading(false);
      return;
    }

    const docPath = tenantDatabaseBridge.getInstitutionConfigDocPath('service_prices', institutionId);
    const docRef = doc(db, docPath);

    const unsub = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const items = (snap.data().items as ServicePrice[]) ?? [];
          setPrices(items);
          storage.setJSON('service_prices', items);
        } else {
          const cached = storage.getJSON<ServicePrice[]>('service_prices');
          if (cached && Array.isArray(cached) && cached.length > 0) {
            setPrices(cached);
          } else {
            setPrices(DEFAULT_SERVICE_PRICES);
            storage.setJSON('service_prices', DEFAULT_SERVICE_PRICES);
          }
        }
        setLoading(false);
      },
      (err) => {
        console.warn(`[useServicePrices] Error reading /config/service_prices for ${institutionId}:`, err);
        const cached = storage.getJSON<ServicePrice[]>('service_prices');
        if (cached && Array.isArray(cached) && cached.length > 0) {
          setPrices(cached);
        } else {
          setPrices(DEFAULT_SERVICE_PRICES);
        }
        setLoading(false);
      },
    );

    return unsub;
  }, [enabled, institutionId, storage]);

  const savePrices = useCallback(
    async (items: ServicePrice[]) => {
      const docPath = tenantDatabaseBridge.getInstitutionConfigDocPath('service_prices', institutionId);
      const docRef = doc(db, docPath);
      setPrices(items);
      storage.setJSON('service_prices', items);
      await setDoc(docRef, { items, updatedAt: serverTimestamp() }, { merge: true });
    },
    [institutionId, storage],
  );

  const activePrices = prices.filter((p) => p.activo);

  return { prices, activePrices, loading, savePrices };
}
