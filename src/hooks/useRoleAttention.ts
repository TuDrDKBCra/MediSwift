import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Patient } from '../types';
import type { AppSection } from '../constants/navigation';
import type { Announcement } from '../types/comms';
import type { ClinicalTabId, UserRole } from '../types/auth';
import {
  type AttentionHistoryRecord,
  type AttentionItem,
  type AttentionPriority,
  buildRoleAttentionItems,
  highestPriority,
  loadAttentionHistory,
  loadAttentionSeen,
  MAX_ATTENTION_HISTORY_ITEMS,
  persistAttentionHistory,
  persistAttentionSeen,
} from '../constants/attention';

interface UseRoleAttentionInput {
  uid: string;
  role: UserRole | null;
  patients: Patient[];
  unreadMessages: number;
  pharmacyPending: number;
  connectionError: string | null;
  latestAnnouncement: Announcement | null;
  allowedSections: AppSection[];
}

export function useRoleAttention({
  uid,
  role,
  patients,
  unreadMessages,
  pharmacyPending,
  connectionError,
  latestAnnouncement,
  allowedSections,
}: UseRoleAttentionInput) {
  const items = useMemo(
    () =>
      buildRoleAttentionItems({
        role,
        patients,
        unreadMessages,
        pharmacyPending,
        connectionError,
        latestAnnouncement,
        allowedSections,
      }),
    [
      role,
      patients,
      unreadMessages,
      pharmacyPending,
      connectionError,
      latestAnnouncement,
      allowedSections,
    ],
  );

  const [seen, setSeen] = useState<Record<string, string>>(() => loadAttentionSeen(uid));
  const [history, setHistory] = useState<AttentionHistoryRecord[]>(() =>
    loadAttentionHistory(uid),
  );
  const [incomingFlash, setIncomingFlash] = useState<AttentionItem | null>(null);
  const prevVisibleRef = useRef<string>('');

  useEffect(() => {
    setSeen(loadAttentionSeen(uid));
    setHistory(loadAttentionHistory(uid));
  }, [uid]);

  // Sincronizar items activos dentro del histórico
  useEffect(() => {
    if (!items.length) return;
    setHistory((prevHistory) => {
      const existingTokens = new Set(prevHistory.map((h) => `${h.id}:${h.fingerprint}`));
      const toAdd: AttentionHistoryRecord[] = [];
      const nowIso = new Date().toISOString();

      for (const item of items) {
        const token = `${item.id}:${item.fingerprint}`;
        if (!existingTokens.has(token)) {
          const isDismissed = seen[item.id] === item.fingerprint;
          toAdd.push({
            ...item,
            createdAt: nowIso,
            seenAt: isDismissed ? nowIso : undefined,
            dismissed: isDismissed,
          });
        }
      }

      if (!toAdd.length) return prevHistory;
      const next = [...toAdd, ...prevHistory].slice(0, MAX_ATTENTION_HISTORY_ITEMS);
      persistAttentionHistory(uid, next);
      return next;
    });
  }, [items, seen, uid]);

  const visible = useMemo(
    () => items.filter((item) => seen[item.id] !== item.fingerprint),
    [items, seen],
  );

  const recentSeen = useMemo(() => {
    return history.filter((h) => h.dismissed).slice(0, 5);
  }, [history]);

  const dismiss = useCallback(
    (id: string, fingerprint: string) => {
      const nowIso = new Date().toISOString();
      setSeen((prev) => {
        const next = { ...prev, [id]: fingerprint };
        persistAttentionSeen(uid, next);
        return next;
      });
      setHistory((prevHistory) => {
        let matched = false;
        const next = prevHistory.map((h) => {
          if (h.id === id && h.fingerprint === fingerprint) {
            matched = true;
            return { ...h, seenAt: h.seenAt || nowIso, dismissed: true };
          }
          return h;
        });
        if (!matched) {
          const foundItem = items.find((i) => i.id === id && i.fingerprint === fingerprint);
          if (foundItem) {
            next.unshift({
              ...foundItem,
              createdAt: nowIso,
              seenAt: nowIso,
              dismissed: true,
            });
          }
        }
        persistAttentionHistory(uid, next);
        return next;
      });
    },
    [uid, items],
  );

  const dismissMany = useCallback(
    (targets: AttentionItem[]) => {
      if (!targets.length) return;
      const nowIso = new Date().toISOString();
      setSeen((prev) => {
        const next = { ...prev };
        for (const item of targets) next[item.id] = item.fingerprint;
        persistAttentionSeen(uid, next);
        return next;
      });
      setHistory((prevHistory) => {
        const targetTokens = new Set(targets.map((t) => `${t.id}:${t.fingerprint}`));
        const next = prevHistory.map((h) => {
          if (targetTokens.has(`${h.id}:${h.fingerprint}`)) {
            return { ...h, seenAt: h.seenAt || nowIso, dismissed: true };
          }
          return h;
        });
        persistAttentionHistory(uid, next);
        return next;
      });
    },
    [uid],
  );

  const dismissItem = useCallback(
    (item: AttentionItem) => dismiss(item.id, item.fingerprint),
    [dismiss],
  );

  const dismissSection = useCallback(
    (section: AppSection) => {
      dismissMany(items.filter((item) => item.section === section));
    },
    [dismissMany, items],
  );

  const dismissClinicalTab = useCallback(
    (tab: ClinicalTabId) => {
      dismissMany(items.filter((item) => item.clinicalTab === tab));
    },
    [dismissMany, items],
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    persistAttentionHistory(uid, []);
  }, [uid]);

  const sectionPriority = useCallback(
    (section: AppSection): AttentionPriority | null =>
      highestPriority(visible.filter((item) => item.section === section)),
    [visible],
  );

  const clinicalTabPriority = useCallback(
    (tab: ClinicalTabId): AttentionPriority | null =>
      highestPriority(visible.filter((item) => item.clinicalTab === tab)),
    [visible],
  );

  useEffect(() => {
    const key = visible.map((i) => `${i.id}:${i.fingerprint}`).join('|');
    const prev = prevVisibleRef.current;
    prevVisibleRef.current = key;
    if (!prev) return;
    const prevIds = new Set(prev.split('|').filter(Boolean));
    const fresh = visible.find((item) => {
      const token = `${item.id}:${item.fingerprint}`;
      return !prevIds.has(token) && (item.priority === 'critical' || item.priority === 'high');
    });
    setIncomingFlash(fresh ?? null);
  }, [visible]);

  return {
    items,
    visible,
    recentSeen,
    history,
    dismissItem,
    dismissMany,
    dismissSection,
    dismissClinicalTab,
    sectionPriority,
    clinicalTabPriority,
    incomingFlash,
    clearHistory,
  };
}
