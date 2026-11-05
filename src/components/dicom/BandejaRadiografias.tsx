// Lista las placas que el puente de Orthanc escribió en Firestore
// (colección "radiografias") y abre el visor con la URL de Storage.

import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { getDownloadURL, ref } from 'firebase/storage';
import { Image as ImageIcon } from 'lucide-react';
import type { Theme } from '../../types';
import { db, storage } from '../../lib/firebase';
import { tenantService } from '../../services/tenantService';
import { tenantDatabaseBridge } from '../../services/tenantDatabaseBridge';
import { RadiografiaViewer } from './RadiografiaViewer';

type Placa = {
  id: string;
  storagePath: string;
  patientId: string;
  patientName: string;
  studyDate: string;
  studyDescription: string;
};

type Props = {
  theme: Theme;
};

function nombreLegible(crudo: string) {
  // DICOM guarda el nombre como APELLIDO^NOMBRE.
  return (crudo || 'Sin nombre').replace(/\^/g, ' ').trim();
}

export function BandejaRadiografias({ theme }: Props) {
  const [placas, setPlacas] = useState<Placa[]>([]);
  const [urlAbierta, setUrlAbierta] = useState<string | null>(null);
  const [abriendoId, setAbriendoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Escucha en vivo: cuando el script de la clínica sube una placa, aparece aquí.
    return onSnapshot(
      collection(db, 'radiografias'),
      (snap) => {
        const lista = snap.docs.map((doc) => {
          const data = doc.data();
          return {
            id: doc.id,
            storagePath: String(data.storagePath || ''),
            patientId: String(data.patientId || ''),
            patientName: String(data.patientName || ''),
            studyDate: String(data.studyDate || ''),
            studyDescription: String(data.studyDescription || ''),
          };
        });
        lista.sort((a, b) => b.studyDate.localeCompare(a.studyDate));
        setPlacas(lista);
        setError(null);
      },
      (err) => {
        console.error(err);
        setError('No se pudo leer la bandeja de radiografías. Revisa las reglas de Firestore y la sesión.');
      },
    );
  }, []);

  async function abrir(placa: Placa) {
    if (!placa.storagePath) return;
    setAbriendoId(placa.id);
    try {
      const url = await getDownloadURL(ref(storage, placa.storagePath));
      setUrlAbierta(url);
    } catch (err) {
      console.error(err);
      setError('La placa está en Firestore, pero Storage no entregó la URL. Revisa la regla de lectura de /dicom.');
    } finally {
      setAbriendoId(null);
    }
  }

  return (
    <section className={`rounded-xl border p-4 ${theme.panel} ${theme.border}`}>
      {urlAbierta && <RadiografiaViewer dicomUrl={urlAbierta} onClose={() => setUrlAbierta(null)} />}
      <h2 className={`font-bold mb-1 ${theme.text}`}>Placas recibidas de la Fuji</h2>
      <p className={`text-sm mb-3 ${theme.muted}`}>
        Llegan solas cuando Orthanc recibe la placa y el puente la sube a Storage.
      </p>
      {error && <p className="text-sm text-red-600 mb-2">{error}</p>}
      {placas.length === 0 ? (
        <p className={`text-sm ${theme.muted}`}>Todavía no hay placas en la bandeja.</p>
      ) : (
        <ul className="space-y-2">
          {placas.map((placa) => (
            <li key={placa.id} className={`flex items-center justify-between gap-3 text-sm ${theme.text}`}>
              <div>
                <span className="font-semibold">{nombreLegible(placa.patientName)}</span>
                <span className={`ml-2 ${theme.muted}`}>
                  {placa.patientId} · {placa.studyDate || 'sin fecha'} {placa.studyDescription}
                </span>
              </div>
              <button
                type="button"
                onClick={() => abrir(placa)}
                disabled={abriendoId === placa.id}
                className="text-xs font-bold bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full flex items-center gap-1"
              >
                <ImageIcon className="w-3 h-3" />
                {abriendoId === placa.id ? 'Abriendo…' : 'Ver'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
