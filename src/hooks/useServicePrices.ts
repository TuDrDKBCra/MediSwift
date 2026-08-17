import { useCallback, useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { ServicePrice } from '../types/settings';
import { DEFAULT_SERVICE_PRICES } from '../constants/services';

const REF = doc(db, 'settings', 'servicePrices');

export function useServicePrices(enabled: boolean) {
  const [prices, setPrices] = useState<ServicePrice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!enabled) {
      setPrices([]);
      setLoading(false);
      return;
    }

    const unsub = onSnapshot(
      REF,
      (snap) => {
        if (snap.exists()) {
          const items = (snap.data().items as ServicePrice[]) ?? [];
          setPrices(items);
        } else {
          setPrices(DEFAULT_SERVICE_PRICES);
        }
        setLoading(false);
      },
      () => setLoading(false),
    );

    return unsub;
  }, [enabled]);

  const savePrices = useCallback(async (items: ServicePrice[]) => {
    await setDoc(REF, { items, updatedAt: serverTimestamp() }, { merge: true });
  }, []);

  const activePrices = prices.filter((p) => p.activo);

  return { prices, activePrices, loading, savePrices };
}