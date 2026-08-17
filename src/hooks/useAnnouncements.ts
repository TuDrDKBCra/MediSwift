import { useCallback, useEffect, useState } from 'react';
import { collection, addDoc, onSnapshot, query, orderBy, limit, serverTimestamp, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Announcement } from '../types/comms';

export function useAnnouncements(enabled: boolean) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [latest, setLatest] = useState<Announcement | null>(null);

  useEffect(() => {
    if (!enabled) {
      setAnnouncements([]);
      setLatest(null);
      return;
    }
    const q = query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(20));
    const unsub = onSnapshot(q, (snap) => {
      const list: Announcement[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() } as Announcement));
      setAnnouncements(list);
      setLatest(list.find((a) => a.active) ?? null);
    });
    return unsub;
  }, [enabled]);

  const broadcast = useCallback(async (title: string, body: string, fromUid: string, fromName: string) => {
    await addDoc(collection(db, 'announcements'), {
      title: title.trim(),
      body: body.trim(),
      fromUid,
      fromName,
      createdAt: new Date().toISOString(),
      active: true,
      sentAt: serverTimestamp(),
    });
  }, []);

  const removeAnnouncement = useCallback(async (id: string) => {
    await deleteDoc(doc(db, 'announcements', id));
  }, []);

  const deactivateAnnouncement = useCallback(async (id: string) => {
    await updateDoc(doc(db, 'announcements', id), { active: false, updatedAt: serverTimestamp() });
  }, []);

  return { announcements, latest, broadcast, removeAnnouncement, deactivateAnnouncement };
}