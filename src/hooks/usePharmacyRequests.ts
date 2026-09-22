import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  addDoc,
  onSnapshot,
  updateDoc,
  doc,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import type { PharmacyRequest, PharmacyRequestItem, RequestArea } from '../types/pharmacy';
import type { UserRole } from '../types/auth';

export function usePharmacyRequests(user: User | null, enabled: boolean) {
  const [requests, setRequests] = useState<PharmacyRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !enabled) {
      setRequests([]);
      setLoading(false);
      return;
    }

    const q = query(collection(db, 'pharmacy_requests'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: PharmacyRequest[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as PharmacyRequest));
        setRequests(list);
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, [user, enabled]);

  const createRequest = useCallback(
    async (data: {
      patientId: string;
      patientNombre: string;
      area: RequestArea;
      items: PharmacyRequestItem[];
      requestedBy: string;
      requestedByUid: string;
      requestedStaffId?: string | null;
      requesterRole: UserRole;
    }) => {
      if (!user || !data.items.length) return;
      await addDoc(collection(db, 'pharmacy_requests'), {
        ...data,
        status: 'pendiente',
        createdAt: new Date().toISOString(),
        sentAt: serverTimestamp(),
      });
    },
    [user],
  );

  const markDispatched = useCallback(
    async (requestId: string, dispatchedBy: string) => {
      await updateDoc(doc(db, 'pharmacy_requests', requestId), {
        status: 'despachado',
        dispatchedAt: new Date().toISOString(),
        dispatchedBy,
        updatedAt: serverTimestamp(),
      });
    },
    [],
  );

  const markAccepted = useCallback(async (requestId: string, acceptedBy: string) => {
    await updateDoc(doc(db, 'pharmacy_requests', requestId), {
      status: 'aceptada',
      acceptedAt: new Date().toISOString(),
      acceptedBy,
      updatedAt: serverTimestamp(),
    });
  }, []);

  const markRejected = useCallback(async (requestId: string, rejectedBy: string, notes?: string) => {
    await updateDoc(doc(db, 'pharmacy_requests', requestId), {
      status: 'cancelado',
      rejectedAt: new Date().toISOString(),
      rejectedBy,
      rejectNotes: notes ?? null,
      updatedAt: serverTimestamp(),
    });
  }, []);

  const pendingCount = requests.filter((r) => r.status === 'pendiente').length;
  const acceptedCount = requests.filter((r) => r.status === 'aceptada').length;

  return { requests, loading, pendingCount, acceptedCount, createRequest, markAccepted, markRejected, markDispatched };
}