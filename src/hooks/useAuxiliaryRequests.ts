import { useState, useCallback, useEffect } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { AuxiliaryRequest, AuxiliaryRequestType } from '../types/auxiliary';

export function useAuxiliaryRequests(patientId?: string, type?: AuxiliaryRequestType) {
  const [requests, setRequests] = useState<AuxiliaryRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let q = query(collection(db, 'auxiliary_requests'));

    if (patientId && type) {
      q = query(
        collection(db, 'auxiliary_requests'),
        where('patientId', '==', patientId),
        where('type', '==', type),
        orderBy('requestedAt', 'desc')
      );
    } else if (patientId) {
      q = query(
        collection(db, 'auxiliary_requests'),
        where('patientId', '==', patientId),
        orderBy('requestedAt', 'desc')
      );
    } else if (type) {
      q = query(
        collection(db, 'auxiliary_requests'),
        where('type', '==', type),
        orderBy('requestedAt', 'desc')
      );
    } else {
      q = query(collection(db, 'auxiliary_requests'), orderBy('requestedAt', 'desc'));
    }

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const reqs = snapshot.docs.map((doc) => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
          } as AuxiliaryRequest;
        });
        setRequests(reqs);
        setLoading(false);
      },
      (err) => {
        console.error('Error fetching auxiliary requests:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [patientId, type]);

  const createRequest = useCallback(
    async (
      req: Omit<AuxiliaryRequest, 'id' | 'status' | 'requestedAt'>
    ) => {
      const id = crypto.randomUUID();
      const payload = {
        ...req,
        status: 'pendiente',
        requestedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'auxiliary_requests', id), payload);
      return id;
    },
    []
  );

  const completeRequest = useCallback(
    async (
      id: string,
      completedBy: string,
      resultsText: string,
      resultAttachments: { url: string; name: string }[] = []
    ) => {
      await updateDoc(doc(db, 'auxiliary_requests', id), {
        status: 'completado',
        completedBy,
        completedAt: new Date().toISOString(),
        resultsText,
        resultAttachments,
        updatedAt: serverTimestamp(),
      });
    },
    []
  );

  const cancelRequest = useCallback(
    async (id: string, cancelledBy: string, notes?: string) => {
      const payload: Record<string, unknown> = {
        status: 'cancelado',
        completedBy: cancelledBy,
        completedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      };
      if (notes) payload.notes = notes;

      await updateDoc(doc(db, 'auxiliary_requests', id), payload);
    },
    []
  );

  const updateRequest = useCallback(
    async (id: string, patch: Partial<AuxiliaryRequest>) => {
      const payload: Record<string, unknown> = {
        ...patch,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'auxiliary_requests', id), payload);
    },
    []
  );

  return {
    requests,
    loading,
    createRequest,
    completeRequest,
    cancelRequest,
    updateRequest,
  };
}
