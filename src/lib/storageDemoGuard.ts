/**
 * Capa de datos del MODO OBSERVADOR para Firebase Storage (Vite resuelve `firebase/storage` aquí).
 * En modo observador no se sube, baja ni borra ningún archivo de la nube.
 */
import * as real from '@firebase/storage';
import { DemoModeBlockedError, isDemoSession } from './demoSession';

export * from '@firebase/storage';

type Fn = (...args: never[]) => unknown;
function guard<F extends Fn>(realFn: F, demoFn: (...args: Parameters<F>) => unknown): F {
  return ((...args: Parameters<F>) => (isDemoSession() ? demoFn(...args) : realFn(...args))) as unknown as F;
}
const reject = (op: string) => () => Promise.reject(new DemoModeBlockedError(`Storage ${op}`));

export const uploadBytes = guard(real.uploadBytes, reject('uploadBytes'));
export const uploadString = guard(real.uploadString, reject('uploadString'));
export const getDownloadURL = guard(real.getDownloadURL, reject('getDownloadURL'));
export const getBytes = guard(real.getBytes, reject('getBytes'));
export const getBlob = guard(real.getBlob, reject('getBlob'));
export const getMetadata = guard(real.getMetadata, reject('getMetadata'));
export const updateMetadata = guard(real.updateMetadata, reject('updateMetadata'));
export const deleteObject = guard(real.deleteObject, reject('deleteObject'));
export const listAll = guard(real.listAll, () => Promise.resolve({ prefixes: [], items: [] }));
export const list = guard(real.list, () => Promise.resolve({ prefixes: [], items: [] }));

export const uploadBytesResumable = guard(real.uploadBytesResumable, () => {
  const err = new DemoModeBlockedError('Storage uploadBytesResumable');
  const p = Promise.reject(err);
  p.catch(() => {});
  const task = {
    snapshot: { bytesTransferred: 0, totalBytes: 0, state: 'error' },
    on: (_evt: unknown, a?: unknown, b?: unknown) => {
      const onError = typeof a === 'object' && a ? (a as { error?: (e: unknown) => void }).error : (b as ((e: unknown) => void) | undefined);
      if (onError) queueMicrotask(() => onError(err));
      return () => {};
    },
    then: p.then.bind(p),
    catch: p.catch.bind(p),
    cancel: () => true,
    pause: () => false,
    resume: () => false,
  };
  return task;
});
