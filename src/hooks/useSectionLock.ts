import { useCallback, useEffect, useState } from 'react';

export type UseSectionLockOptions = {
  /** Preferencia: abrir editable (default true). Si false, arranca bloqueado cuando hay datos. */
  preferUnlocked?: boolean;
};

/**
 * Bloquea campos solo tras guardar/cancelar o por permiso read-only.
 * Al abrir/cambiar de paciente, arranca editable (preferUnlocked, default true).
 */
export function useSectionLock(
  hasSavedData: boolean,
  permissionReadOnly = false,
  resetKey?: string,
  options?: UseSectionLockOptions,
) {
  const preferUnlocked = options?.preferUnlocked !== false;
  const [editing, setEditing] = useState(() => !permissionReadOnly && (preferUnlocked || !hasSavedData));

  useEffect(() => {
    setEditing(!permissionReadOnly && (preferUnlocked || !hasSavedData));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset on patient/tab key or permission
  }, [resetKey, permissionReadOnly, preferUnlocked]);

  const isLocked = permissionReadOnly || !editing;

  const startEdit = useCallback(() => {
    if (!permissionReadOnly) setEditing(true);
  }, [permissionReadOnly]);

  const lock = useCallback(() => setEditing(false), []);

  const cancelEdit = useCallback(() => {
    void hasSavedData;
    setEditing(!permissionReadOnly && preferUnlocked);
  }, [hasSavedData, permissionReadOnly, preferUnlocked]);

  return {
    isLocked,
    editing,
    canEdit: !permissionReadOnly,
    startEdit,
    lock,
    cancelEdit,
  };
}
