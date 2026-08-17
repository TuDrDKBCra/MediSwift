import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../lib/firebase';
import type { PatientDocumentScan } from '../types';

export type PatientDocumentKind = 'identificacion' | 'pase-medico';

export const SCAN_ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf';
export const SCAN_MAX_BYTES = 8 * 1024 * 1024;

export function validateScanFile(file: File): string | null {
  const allowed = SCAN_ACCEPT.split(',').map((t) => t.trim());
  if (!allowed.includes(file.type)) {
    return 'Use imagen (JPG, PNG, WebP) o PDF.';
  }
  if (file.size > SCAN_MAX_BYTES) {
    return 'El archivo no debe superar 8 MB.';
  }
  return null;
}

export async function uploadPatientDocument(
  patientId: string,
  kind: PatientDocumentKind,
  file: File,
): Promise<PatientDocumentScan> {
  const error = validateScanFile(file);
  if (error) throw new Error(error);

  const safeName = file.name.replace(/[^\w.\-áéíóúñÁÉÍÓÚÑ ]+/g, '_').slice(0, 80);
  const storagePath = `pacientes/${patientId}/${kind}/${Date.now()}-${safeName}`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file, { contentType: file.type });
  const url = await getDownloadURL(storageRef);

  return {
    url,
    storagePath,
    fileName: file.name,
    contentType: file.type,
    uploadedAt: new Date().toISOString(),
  };
}