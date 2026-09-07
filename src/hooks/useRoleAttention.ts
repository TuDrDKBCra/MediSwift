import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Patient } from '../types';
import type { AppSection } from '../constants/navigation';
import type { Announcement } from '../types/comms';
import type { ClinicalTabId, UserRole } from '../types/auth';
import {
  type AttentionItem,
  type AttentionPriority,
  buildRoleAttentionItems,
  highestPriority,
  loadAttentionSeen,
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
  const [incomingFlash, setIncomingFlash] = useState<AttentionItem | null>(null);
  const prevVisibleRef = useRef<string>('');

  useEffect(() => {
    setSeen(loadAttentionSeen(uid));
  }, [uid]);

  const visible = useMemo(
    () => items.filter((item) => seen[item.id] !== item.fingerprint),
    [items, seen],
  );

  const dismiss = useCallback(
    (id: string, fingerprint: string) => {
      setSeen((prev) => {
        const next = { ...prev, [id]: fingerprint };
        persistAttentionSeen(uid, next);
        return next;
      });
    },
    [uid],
  );

  const dismissMany = useCallback(
    (targets: AttentionItem[]) => {
      if (!targets.length) return;
      setSeen((prev) => {
        const next = { ...prev };
        for (const item of targets) next[item.id] = item.fingerprint;
        persistAttentionSeen(uid, next);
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
    dismissItem,
    dismissSection,
    dismissClinicalTab,
    sectionPriority,
    clinicalTabPriority,
    incomingFlash,
  };
}
