// Lista las placas que el puente de Orthanc escribió en Firestore
// (colección "radiografias") y abre el visor como ventana emergente integrada.

import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { getDownloadURL, ref } from 'firebase/storage';
import { Image as ImageIcon, Monitor, PlusCircle } from 'lucide-react';
import type { Theme } from '../../types';
import { db, storage } from '../../lib/firebase';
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
  const [estudioAbierto, setEstudioAbierto] = useState<{
    url?: string;
    title: string;
    studyInstanceUid?: string;
    orthancId?: string;
    initialMode: 'integrated' | 'stone';
  } | null>(null);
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

  async function abrir(placa: Placa, mode: 'integrated' | 'stone' = 'integrated') {
    setAbriendoId(placa.id);
    try {
      let url: string | undefined = undefined;
      if (placa.storagePath) {
        try {
          url = await getDownloadURL(ref(storage, placa.storagePath));
        } catch {
          // Si Storage no responde, continuará con los datos de Orthanc
        }
      }
      setEstudioAbierto({
        url,
        title: `${nombreLegible(placa.patientName)} · ${placa.studyDescription || 'Estudio DICOM'}`,
        studyInstanceUid: placa.studyInstanceUid,
        orthancId: placa.orthancId,
        initialMode: mode,
      });
    } catch (err) {
      console.error(err);
      setError('Error al preparar el estudio.');
    } finally {
      setAbriendoId(null);
    }
  }

  return (
    <section className={`rounded-xl border p-4 ${theme.panel} ${theme.border}`}>
      {estudioAbierto && (
        <RadiografiaViewer
          dicomUrl={estudioAbierto.url}
          title={estudioAbierto.title}
          studyInstanceUid={estudioAbierto.studyInstanceUid}
          orthancId={estudioAbierto.orthancId}
          initialMode={estudioAbierto.initialMode}
          onClose={() => setEstudioAbierto(null)}
        />
      )}
      <div className="flex items-center justify-between gap-3 mb-1 flex-wrap">
        <div>
          <h2 className={`font-bold ${theme.text}`}>Servicio de Imagenología y Diagnóstico por Imagen</h2>
          <p className={`text-sm ${theme.muted}`}>
            Estudios radiológicos digitales sincronizados (Radiografía, Tomografía TC y Resonancia Magnética RM).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setEstudioAbierto({
                title: 'Visor Multicorte · Cargar Estudio',
                initialMode: 'integrated',
              })
            }
            className="text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Importar Estudio DICOM</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setEstudioAbierto({
                title: 'Visor PACS Hospitalario',
                initialMode: 'stone',
              })
            }
            className="text-xs font-bold bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
            title="Abrir Visor PACS en ventana emergente"
          >
            <Monitor className="w-3.5 h-3.5 text-cyan-400" />
            <span>Visor PACS Avanzado</span>
          </button>
        </div>
      </div>
      {error && <p className="text-sm text-red-600 my-2">{error}</p>}
      {placas.length === 0 ? (
        <p className={`text-sm mt-3 ${theme.muted}`}>No hay estudios radiológicos pendientes de visualización.</p>
      ) : (
        <ul className="space-y-2 mt-3">
          {placas.map((placa) => (
            <li key={placa.id} className={`flex items-center justify-between gap-3 text-sm ${theme.text} p-2.5 rounded-lg bg-slate-50/50 dark:bg-slate-900/40 border ${theme.border}`}>
              <div>
                <span className="font-semibold">{nombreLegible(placa.patientName)}</span>
                <span className={`ml-2 ${theme.muted}`}>
                  {placa.patientId} · {placa.studyDate || 'sin fecha'} {placa.studyDescription}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => abrir(placa, 'integrated')}
                  disabled={abriendoId === placa.id}
                  className="text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                  title="Abrir en Visor Diagnóstico Integrado (Radiografía, Tomografía Multicorte, Resonancia)"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  {abriendoId === placa.id ? 'Abriendo…' : 'Visualizar Estudio'}
                </button>
                {(placa.studyInstanceUid || placa.orthancId) && (
                  <button
                    type="button"
                    onClick={() => abrir(placa, 'stone')}
                    className="text-xs font-bold bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                    title="Abrir con Visor PACS avanzado"
                  >
                    <Monitor className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Visor PACS</span>
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
