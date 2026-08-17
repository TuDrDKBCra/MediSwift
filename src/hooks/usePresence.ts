import { useCallback, useEffect, useState } from 'react';
import { collection, doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import type { UserProfile } from '../types/auth';
import type { PresenceRecord, SessionIdentity } from '../types/comms';

export function usePresence(
  user: User | null,
  profile: UserProfile | null,
  identity: SessionIdentity | null,
) {
  const [presenceList, setPresenceList] = useState<PresenceRecord[]>([]);

  const updatePresence = useCallback(async () => {
    if (!user || !profile) return;
    await setDoc(
      doc(db, 'presence', user.uid),
      {
        uid: user.uid,
        accountNombre: profile.nombre,
        role: profile.role,
        staffId: identity?.staffId ?? null,
        staffNombre: identity?.staffNombre ?? profile.nombre,
        area: identity?.area ?? profile.area ?? null,
        online: true,
        lastSeen: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  }, [user, profile, identity]);

  useEffect(() => {
    if (!user || !profile) return;

    updatePresence();
    const interval = setInterval(updatePresence, 30000);

    const unsub = onSnapshot(collection(db, 'presence'), (snap) => {
      const list: PresenceRecord[] = [];
      snap.forEach((d) => list.push(d.data() as PresenceRecord));
      list.sort((a, b) => (a.staffNombre ?? a.accountNombre).localeCompare(b.staffNombre ?? b.accountNombre, 'es'));
      setPresenceList(list);
    });

    return () => {
      clearInterval(interval);
      unsub();
      if (user) {
        setDoc(doc(db, 'presence', user.uid), { online: false, lastSeen: new Date().toISOString() }, { merge: true });
      }
    };
  }, [user, profile, updatePresence]);

  return { presenceList, updatePresence };
}