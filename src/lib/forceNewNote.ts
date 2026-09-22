/** Robust signal for «Nueva nota» confirm dialog (avoids sessionStorage-only races). */

export const FORCE_NEW_NOTE_EVENT = 'mediswift:force-new-note';

const storageKey = (patientId: string) => `mediswift_force_new_note_${patientId}`;

/** Request confirm→blank note for a patient. Safe to call before or after Suite mounts. */
export function requestForceNewNote(patientId: string): void {
  if (!patientId) return;
  try {
    sessionStorage.setItem(storageKey(patientId), '1');
  } catch {
    /* storage unavailable — event still fires */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(FORCE_NEW_NOTE_EVENT, { detail: { patientId } }),
    );
  }
}

/** Peek without clearing (for useState initializer). */
export function peekForceNewNote(patientId: string): boolean {
  if (!patientId) return false;
  try {
    return sessionStorage.getItem(storageKey(patientId)) === '1';
  } catch {
    return false;
  }
}

/** Consume flag once (idempotent). Returns true if a pending request existed. */
export function consumeForceNewNote(patientId: string): boolean {
  if (!patientId) return false;
  try {
    const key = storageKey(patientId);
    if (sessionStorage.getItem(key) === '1') {
      sessionStorage.removeItem(key);
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

/** Clear without returning (after dialog shown). */
export function clearForceNewNote(patientId: string): void {
  if (!patientId) return;
  try {
    sessionStorage.removeItem(storageKey(patientId));
  } catch {
    /* ignore */
  }
}
