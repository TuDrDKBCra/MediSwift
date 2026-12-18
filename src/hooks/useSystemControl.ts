import { useCallback, useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import type { SystemControl } from '../types/comms';

function getSystemControlRef() {
  return doc(tenantDatabaseBridge.getGlobalPlatformFirestore('settings'), 'settings', 'system');
}

export function useSystemControl(enabled: boolean) {
  const [control, setControl] = useState<SystemControl>({ suspensionScheduled: false });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    const unsub = onSnapshot(getSystemControlRef(), (snap) => {
      setControl(snap.exists() ? (snap.data() as SystemControl) : { suspensionScheduled: false });
      setLoading(false);
    });
    return unsub;
  }, [enabled]);

  const scheduleSuspension = useCallback(async (message: string, scheduledBy: string) => {
    const noticeAt = new Date();
    const effectiveAt = new Date(noticeAt.getTime() + 7 * 24 * 60 * 60 * 1000);
    await setDoc(
      getSystemControlRef(),
      {
        suspensionScheduled: true,
        noticeAt: noticeAt.toISOString(),
        effectiveAt: effectiveAt.toISOString(),
        message: message.trim(),
        scheduledBy,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  }, []);

  const cancelSuspension = useCallback(async () => {
    await setDoc(
      getSystemControlRef(),
      { suspensionScheduled: false, message: null, noticeAt: null, effectiveAt: null, updatedAt: serverTimestamp() },
      { merge: true },
    );
  }, []);

  const isNoticePeriod = control.suspensionScheduled && control.noticeAt && control.effectiveAt
    ? Date.now() >= new Date(control.noticeAt).getTime() && Date.now() < new Date(control.effectiveAt).getTime()
    : false;

  const isSuspended = control.suspensionScheduled && control.effectiveAt
    ? Date.now() >= new Date(control.effectiveAt).getTime()
    : false;

  return { control, loading, scheduleSuspension, cancelSuspension, isNoticePeriod, isSuspended };
}