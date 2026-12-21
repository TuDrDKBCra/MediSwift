import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  limitToLast,
  serverTimestamp,
  doc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type { ChatMessage } from '../types/comms';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../services/tenantStorage';

export function useChat(user: User | null, senderName: string, enabled = true) {
  const [scopedMessages, setScopedMessages] = useState<{
    tenantId: string;
    items: ChatMessage[];
  }>({
    tenantId: '',
    items: [],
  });
  const [loading, setLoading] = useState(true);
  const [activeTenantId, setActiveTenantId] = useState<string>(() =>
    normalizeInstitutionId(tenantService.getActiveTenant().id)
  );

  // Escuchar cambios síncronos de inquilino/hospital para re-aislar al instante (0.00 ms)
  useEffect(() => {
    return tenantService.subscribe((t) => setActiveTenantId(normalizeInstitutionId(t.id)));
  }, []);

  useEffect(() => {
    if (!user || !enabled) {
      setScopedMessages({ tenantId: activeTenantId, items: [] });
      setLoading(false);
      return;
    }

    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const colPath = tenantDatabaseBridge.getCollectionNamespace('chat_messages', instId);

    setScopedMessages({ tenantId: instId, items: [] });
    setLoading(true);

    let targetDb: Firestore;
    try {
      targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    } catch (err) {
      console.error(`[useChat] Error de aislamiento (${instId}):`, err);
      setLoading(false);
      return;
    }

    const q = query(collection(targetDb, colPath), orderBy('createdAt', 'asc'), limitToLast(150));
    const msgMap = new Map<string, ChatMessage>();
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
        const changes = snap.docChanges();
        if (changes.length === 0 && msgMap.size > 0) {
          setLoading(false);
          return;
        }

        changes.forEach((ch) => {
          const d = ch.doc;
          if (ch.type === 'removed') {
            msgMap.delete(d.id);
            return;
          }
          const data = d.data() as ChatMessage & { tenantId?: string; clinicId?: string; institutionId?: string };
          if (data.institutionId && normalizeInstitutionId(data.institutionId) !== instId) return;
          if (data.tenantId && normalizeInstitutionId(data.tenantId) !== instId) return;
          if (data.clinicId && normalizeInstitutionId(data.clinicId) !== instId) return;
          msgMap.set(d.id, { ...data, id: d.id } as ChatMessage);
        });

        const list = Array.from(msgMap.values()).sort((a, b) =>
          String(a.createdAt || '').localeCompare(String(b.createdAt || '')),
        );
        setScopedMessages({ tenantId: instId, items: list });
        setLoading(false);
      },
      (err) => {
        console.error(`[useChat] Error fetching messages (${colPath}):`, err);
        setLoading(false);
      },
    );
    return unsub;
  }, [user, activeTenantId, enabled]);

  const messages =
    normalizeInstitutionId(scopedMessages.tenantId) === normalizeInstitutionId(activeTenantId)
      ? scopedMessages.items
      : [];

  const threadWith = useCallback(
    (peerUid: string) =>
      messages.filter(
        (m) =>
          (m.fromUid === user?.uid && m.toUid === peerUid) ||
          (m.fromUid === peerUid && m.toUid === user?.uid),
      ),
    [messages, user],
  );

  const sendMessage = useCallback(
    async (toUid: string, toName: string, text: string, replyToId?: string) => {
      if (!user || !text.trim()) return;
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const colPath = tenantDatabaseBridge.getCollectionNamespace('chat_messages', instId);
      await addDoc(collection(targetDb, colPath), {
        fromUid: user.uid,
        fromName: senderName,
        toUid,
        toName,
        text: text.trim(),
        replyToId: replyToId ?? null,
        institutionId: instId,
        tenantId: instId,
        clinicId: instId,
        createdAt: new Date().toISOString(),
        read: false,
        sentAt: serverTimestamp(),
      });
    },
    [user, senderName],
  );

  const markThreadAsRead = useCallback(
    async (peerUid: string) => {
      if (!user) return;
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const colPath = tenantDatabaseBridge.getCollectionNamespace('chat_messages', instId);
      const unread = messages.filter((m) => m.fromUid === peerUid && m.toUid === user.uid && !m.read);
      if (!unread.length) return;
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const batch = writeBatch(targetDb);
      unread.forEach((m) => {
        batch.update(doc(targetDb, colPath, m.id), { read: true, readAt: new Date().toISOString() });
      });
      await batch.commit();
    },
    [messages, user],
  );

  const unreadCount = useMemo(() => {
    if (!user) return 0;
    return messages.filter((m) => m.toUid === user.uid && !m.read).length;
  }, [messages, user]);

  const unreadByPeer = useCallback(
    (peerUid: string) => {
      if (!user) return 0;
      return messages.filter((m) => m.fromUid === peerUid && m.toUid === user.uid && !m.read).length;
    },
    [messages, user],
  );

  return { messages, loading, threadWith, sendMessage, markThreadAsRead, unreadCount, unreadByPeer };
}
