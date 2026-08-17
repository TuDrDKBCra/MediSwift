import { useCallback, useEffect, useState } from 'react';

/**
 * Bloquea campos cuando ya hay datos guardados.
 * Si no hay datos, deja abierto para capturar sin pulsar «Editar» primero.
 * Desbloquea con «Editar»; vuelve a bloquear al guardar o cancelar.
 */
export function useSectionLock(hasSavedData: boolean, permissionReadOnly = false, resetKey?: string) {
  const [editing, setEditing] = useState(() => !hasSavedData && !permissionReadOnly);

  // Solo al cambiar de paciente (o permiso): abrir si vacío, bloquear si ya hay datos
  useEffect(() => {
    setEditing(!hasSavedData && !permissionReadOnly);
    // hasSavedData se lee al montar/cambiar paciente; no re-bloquear en cada snapshot
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo resetKey / permissionReadOnly
  }, [resetKey, permissionReadOnly]);

  const isLocked = permissionReadOnly || !editing;

  const startEdit = useCallback(() => {
    if (!permissionReadOnly) setEditing(true);
  }, [permissionReadOnly]);

  const lock = useCallback(() => setEditing(false), []);

  const cancelEdit = useCallback(() => {
    // Tras cancelar: si no hay datos, permanece editable; si hay, bloquea
    setEditing(!hasSavedData && !permissionReadOnly);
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
