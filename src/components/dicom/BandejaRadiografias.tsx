// Lista las placas que el puente de Orthanc escribió en Firestore
// (colección "radiografias") y abre el visor con la URL de Storage.

import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { getDownloadURL, ref } from 'firebase/storage';
import { Image as ImageIcon, ExternalLink } from 'lucide-react';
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
  studyInstanceUid?: string;
  orthancId?: string;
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
            studyInstanceUid: String(data.studyInstanceUid || ''),
            orthancId: String(data.orthancId || ''),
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
      <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
        <h2 className={`font-bold ${theme.text}`}>Placas recibidas de la Fuji / PACS</h2>
        <a
          href="http://localhost:8042/stone-webviewer/index.html"
          target="_blank"
          rel="noreferrer"
          className="text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-1.5 transition"
          title="Abrir Stone Web Viewer en Orthanc"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Abrir Stone Web Viewer (PACS)</span>
        </a>
      </div>
      <p className={`text-sm mb-3 ${theme.muted}`}>
        Llegan solas cuando Orthanc recibe el estudio y el puente lo sube a Storage.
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
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => abrir(placa)}
                  disabled={abriendoId === placa.id}
                  className="text-xs font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300 px-3 py-1 rounded-full flex items-center gap-1 hover:bg-indigo-200 dark:hover:bg-indigo-800 transition cursor-pointer"
                >
                  <ImageIcon className="w-3 h-3" />
                  {abriendoId === placa.id ? 'Abriendo…' : 'Ver'}
                </button>
                {(placa.studyInstanceUid || placa.orthancId) && (
                  <a
                    href={`http://localhost:8042/stone-webviewer/index.html?study=${encodeURIComponent(placa.studyInstanceUid || placa.orthancId || '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-bold bg-slate-800 text-cyan-300 hover:bg-slate-700 px-2.5 py-1 rounded-full flex items-center gap-1 transition"
                    title="Abrir estudio en Stone Web Viewer (Reconstrucción 3D / Multicorte TC / RM)"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Stone Viewer</span>
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
