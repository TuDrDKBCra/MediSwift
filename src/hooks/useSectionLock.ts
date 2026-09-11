import { useCallback, useEffect, useState } from 'react';

/**
 * Bloquea campos solo tras guardar/cancelar o por permiso read-only.
 * Al abrir/cambiar de paciente, arranca editable (no exige pulsar «Editar» primero).
 */
export function useSectionLock(hasSavedData: boolean, permissionReadOnly = false, resetKey?: string) {
  const [editing, setEditing] = useState(() => !permissionReadOnly);

  useEffect(() => {
    setEditing(!permissionReadOnly);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset on patient/tab key or permission
  }, [resetKey, permissionReadOnly]);

  const isLocked = permissionReadOnly || !editing;

  const startEdit = useCallback(() => {
    if (!permissionReadOnly) setEditing(true);
  }, [permissionReadOnly]);

  const lock = useCallback(() => setEditing(false), []);

  const cancelEdit = useCallback(() => {
    // Tras cancelar: mantener editable salvo read-only (hasSavedData ya no fuerza lock al abrir)
    void hasSavedData;
    setEditing(!permissionReadOnly);
  }, [hasSavedData, permissionReadOnly]);

  return {
    isLocked,
    editing,
    canEdit: !permissionReadOnly,
    startEdit,
    lock,
    cancelEdit,
  };
}
