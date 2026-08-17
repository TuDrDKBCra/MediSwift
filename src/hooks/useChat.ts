import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  doc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import type { ChatMessage } from '../types/comms';

export function useChat(user: User | null, senderName: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setMessages([]);
      setLoading(false);
      return;
    }

    const q = query(collection(db, 'chat_messages'), orderBy('createdAt', 'asc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ChatMessage[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as ChatMessage));
        setMessages(list);
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, [user]);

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
      await addDoc(collection(db, 'chat_messages'), {
        fromUid: user.uid,
        fromName: senderName,
        toUid,
        toName,
        text: text.trim(),
        replyToId: replyToId ?? null,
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
      const unread = messages.filter((m) => m.fromUid === peerUid && m.toUid === user.uid && !m.read);
      if (!unread.length) return;
      const batch = writeBatch(db);
      unread.forEach((m) => {
        batch.update(doc(db, 'chat_messages', m.id), { read: true, readAt: new Date().toISOString() });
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